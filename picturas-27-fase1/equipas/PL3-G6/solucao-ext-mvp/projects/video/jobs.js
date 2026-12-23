// Trabalhos de vídeo, do lado do serviço projects:
//   UC-VID-003 (extrair fotogramas) e UC-VID-001 (aplicar uma ferramenta a um intervalo).
//
//   createExtract - UC-VID-003, passos 4 a 6: valida, reserva a operação, Em fila
//   createApply   - UC-VID-001, passos 5 a 7: valida, reserva a operação, Em fila
//   handleResult  - progresso, registo do resultado (imagens de uma vez, RN12 do 003;
//                   vídeo novo com o espaço do dono, E7 do 001), conclusão, falhas
//   cancel        - FA4 do 003; FA2 e RN20 do 001
//   watchdog      - tempos máximos (RN10 do 003; RN12 e RN21 do 001) e serviço parado
//
// Fábrica com dependências injetadas, para a lógica poder ser testada sem MongoDB,
// RabbitMQ nem os outros serviços.

const path = require("path");
const { getExtractLimits, planExtraction, frameName, uniqueNames, ExtractError, MSG } = require("./extract");
const apply = require("./apply");

const ACTIVE = ["queued", "processing"];
const HEARTBEAT_LIMIT_MS = Number(process.env.VIDEO_JOB_HEARTBEAT_S || 90) * 1000;
const QUEUE_LIMIT_MS = Number(process.env.VIDEO_JOB_QUEUE_TIMEOUT_MIN || 10) * 60_000;

function summary(job) {
  return {
    _id: String(job._id),
    video_id: job.video_id,
    video_name: job.video_name,
    requester_id: job.requester_id,
    status: job.status,
    done: job.done,
    total: job.total,
    format: job.format,
    error_code: job.error_code,
    error_message: job.error_message,
    image_count: (job.image_names || []).length,
    type: job.type || "extract",
    tool: job.tool || null,
    result_name: job.result_name || null,
    result_video_id: job.result_video_id || null,
    start_s: job.start_s ?? null,
    end_s: job.end_s ?? null,
    saving: !!job.saving,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
  };
}

function makeJobs(deps) {
  const { VideoJob, ProjectModel, Process, users, storage, queue, notify } = deps;
  const results = deps.results; // UC-VID-001: registo do vídeo resultante
  const now = () => (deps.now ? deps.now() : Date.now());

  const emit = (job) => notify({ type: "video-job", projectId: job.project_id, job: summary(job) });

  // E6: há um Apply das imagens em curso no projeto (as pré-visualizações não contam)
  async function applyInProgress(ownerId, projectId) {
    const n = await Process.countDocuments({
      user_id: ownerId,
      project_id: projectId,
      cache_key: { $exists: false },
    });
    return n > 0;
  }

  // RN15 do UC-VID-003: há uma extração em curso no projeto (o UC-VID-001 não bloqueia
  // o Apply das imagens: o processamento de vídeo corre num serviço à parte, REQ-APLIC-043)
  async function extractionInProgress(projectId) {
    const n = await VideoJob.countDocuments({
      project_id: String(projectId),
      type: { $ne: "apply" },
      status: { $in: ACTIVE },
    });
    return n > 0;
  }

  // RN14 do UC-VID-002: um vídeo não pode ser removido enquanto está a ser processado
  // (UC-VID-001) ou a ter fotogramas extraídos (UC-VID-003). Devolve o tipo do trabalho.
  async function activeJobForVideo(projectId, videoId) {
    const job = await VideoJob.findOne({
      project_id: String(projectId),
      video_id: String(videoId),
      status: { $in: ACTIVE },
    }).lean();
    return job ? job.type || "extract" : null;
  }

  async function extractionInProgressForVideo(projectId, videoId) {
    return (await activeJobForVideo(projectId, videoId)) !== null;
  }

  async function deleteFrames(job) {
    for (const f of job.frames || []) {
      await storage.deleteImage(job.owner_id, job.project_id, f.key).catch(() => {});
    }
  }

  // Termina um trabalho ativo como cancelado ou falhado: liberta a operação reservada
  // (REQ-EXTR-020) e apaga os fotogramas já guardados (REQ-EXTR-029, 050).
  async function finishUnsuccessful(jobId, status, errorCode, errorMessage, extraFilter = {}) {
    const job = await VideoJob.findOneAndUpdate(
      { _id: jobId, status: { $in: ACTIVE }, ...extraFilter },
      {
        $set: { status, error_code: errorCode, error_message: errorMessage, finishedAt: new Date(now()) },
        $unset: { active_key: 1 },
      },
      { new: true },
    ).exec();
    if (!job) return null; // já tinha terminado
    if (job.quota_reserved) await users.refund(job.requester_id).catch(() => {});
    await deleteFrames(job);
    emit(job);
    return job;
  }

  /**
   * Passos 4 a 6. Devolve o resumo do trabalho criado (Em fila).
   * ctx: { ownerId, projectId, videoId, callerId, body }
   */
  async function createExtract(ctx) {
    const { ownerId, projectId, videoId, callerId, body } = ctx;

    // RN1 / REQ-EXTR-014; RN17: limites de quem pede
    const callerType = await users.getType(callerId);
    if (callerType !== "free" && callerType !== "premium") {
      throw new ExtractError(403, "ANONYMOUS_NOT_ALLOWED", "O perfil anónimo não pode extrair fotogramas.");
    }
    const limits = getExtractLimits(callerType);

    const project = await ProjectModel.findOne({ _id: projectId, user_id: ownerId }).lean();
    if (!project) throw new ExtractError(404, "NOT_FOUND", "Projeto não encontrado.");
    const video = (project.videos || []).find((v) => String(v._id) === String(videoId));
    if (!video) throw new ExtractError(404, "VIDEO_NOT_FOUND", "Vídeo não encontrado.");

    // E6 / REQ-EXTR-037
    if (await applyInProgress(ownerId, projectId)) {
      throw new ExtractError(409, "APPLY_IN_PROGRESS", MSG.E6);
    }
    // E7 / REQ-EXTR-022 (verificação rápida; a garantia é o índice único de active_key)
    if (await VideoJob.countDocuments({ active_key: String(callerId) })) {
      throw new ExtractError(409, "VIDEO_JOB_IN_PROGRESS", MSG.E7);
    }

    // Passo 4: E1, E2, E8, frequência e formato (REQ-EXTR-011 a 013, 054)
    const plan = planExtraction(body || {}, video, limits, (project.imgs || []).length);

    // Passo 5: reserva de 1 operação (RN5, E3); o Premium não tem quota (FA7)
    let reserved = false;
    if (limits.plan === "free") {
      const ok = await users.reserve(callerId);
      if (!ok) {
        throw new ExtractError(409, "NO_OPERATIONS", `${MSG.E3} ${MSG.E3_RESET}`, { suggestPremium: true });
      }
      reserved = true;
    }

    // Passo 6: trabalho Em fila
    let job;
    try {
      job = await VideoJob.create({
        owner_id: String(ownerId),
        project_id: String(projectId),
        video_id: String(videoId),
        video_name: video.name,
        requester_id: String(callerId),
        requester_plan: limits.plan,
        status: "queued",
        active_key: String(callerId),
        format: plan.format,
        instants: plan.instants,
        total: plan.instants.length,
        quota_reserved: reserved,
        createdAt: new Date(now()),
        lastHeartbeat: new Date(now()),
      });
    } catch (err) {
      if (reserved) await users.refund(callerId).catch(() => {});
      if (err && err.code === 11000) throw new ExtractError(409, "VIDEO_JOB_IN_PROGRESS", MSG.E7);
      throw err;
    }

    queue.sendJob({
      type: "extract",
      jobId: String(job._id),
      ownerId: String(ownerId),
      projectId: String(projectId),
      videoKey: video.file_key,
      duration: video.duration_s,
      fps: video.fps || null,
      instants: plan.instants,
      format: plan.format,
    });

    emit(job);
    return summary(job);
  }

  /**
   * UC-VID-001, passos 5 a 7. Devolve o resumo do trabalho criado (Em fila).
   * ctx: { ownerId, projectId, videoId, callerId, body: { tool, params, start?, end? } }
   */
  async function createApply(ctx) {
    const { ownerId, projectId, videoId, callerId, body } = ctx;

    // RN1 / REQ-009; RN19 / REQ-051: limites e quota de quem pede
    const callerType = await users.getType(callerId);
    if (callerType !== "free" && callerType !== "premium") {
      throw new apply.ApplyError(403, "ANONYMOUS_NOT_ALLOWED", "O perfil anónimo não pode aplicar ferramentas a vídeos.");
    }
    const limits = apply.getApplyLimits(callerType);

    const project = await ProjectModel.findOne({ _id: projectId, user_id: ownerId }).lean();
    if (!project) throw new apply.ApplyError(404, "NOT_FOUND", "Projeto não encontrado.");
    const video = (project.videos || []).find((v) => String(v._id) === String(videoId));
    if (!video) throw new apply.ApplyError(404, "VIDEO_NOT_FOUND", "Vídeo não encontrado.");

    // E8 / RN10 / REQ-014 (verificação rápida; a garantia é o índice único de active_key)
    if (await VideoJob.countDocuments({ active_key: String(callerId) })) {
      throw new apply.ApplyError(409, "VIDEO_JOB_IN_PROGRESS", apply.MSG.E8);
    }

    // Passo 5: E1, E2, E3, ferramenta e parâmetros (REQ-007, 008, 034, 039)
    const plan = apply.planApply(body || {}, video, limits);

    // E6 / REQ-035: o serviço que aplica as ferramentas a vídeo não está disponível
    if (queue.toolsAvailable && !(await queue.toolsAvailable())) {
      throw new apply.ApplyError(503, "TOOL_UNAVAILABLE", apply.MSG.E6);
    }

    // Passo 6: reserva de 1 operação (RN4, RN5, E4); o Premium não tem quota (FA5)
    let reserved = false;
    if (limits.plan === "free") {
      const ok = await users.reserve(callerId);
      if (!ok) {
        throw new apply.ApplyError(409, "NO_OPERATIONS", `${apply.MSG.E4} ${apply.MSG.E4_RESET}`, { suggestPremium: true });
      }
      reserved = true;
    }

    // Passo 7: trabalho Em fila
    const totalFrames = Math.max(1, Math.round(Number(video.duration_s) * Number(video.fps)));
    let job;
    try {
      job = await VideoJob.create({
        type: "apply",
        owner_id: String(ownerId),
        project_id: String(projectId),
        video_id: String(videoId),
        video_name: video.name,
        requester_id: String(callerId),
        requester_plan: limits.plan,
        status: "queued",
        active_key: String(callerId),
        tool: plan.tool,
        params: plan.params,
        start_s: plan.start,
        end_s: plan.end,
        total: totalFrames,
        quota_reserved: reserved,
        createdAt: new Date(now()),
        lastHeartbeat: new Date(now()),
      });
    } catch (err) {
      if (reserved) await users.refund(callerId).catch(() => {});
      if (err && err.code === 11000) throw new apply.ApplyError(409, "VIDEO_JOB_IN_PROGRESS", apply.MSG.E8);
      throw err;
    }

    queue.sendJob({
      type: "apply",
      jobId: String(job._id),
      ownerId: String(ownerId),
      projectId: String(projectId),
      videoKey: video.file_key,
      tool: plan.tool,
      params: plan.params,
      start: plan.start,
      end: plan.end,
      total: totalFrames,
    });

    emit(job);
    return summary(job);
  }

  // UC-VID-001, passo 10: regista o vídeo resultante (ou explica porque não foi possível)
  async function finishApply(job, result) {
    let reg;
    try {
      reg = await results.register(job, result);
    } catch (e) {
      console.error("[VIDEO-JOBS] registo do resultado falhou:", e && e.message);
      reg = { error: "REGISTER" };
    }
    if (reg.error) {
      await results.discard(job, result);
      await finishUnsuccessful(
        job._id,
        "failed",
        reg.error,
        reg.error === "NO_SPACE" ? apply.MSG.E7 : reg.error === "PROJECT_GONE" ? "O projeto foi eliminado." : apply.MSG.E5,
      );
      return;
    }
    const doneJob = await VideoJob.findOneAndUpdate(
      { _id: job._id, status: { $in: ACTIVE } },
      {
        $set: {
          status: "done",
          done: job.total,
          result_video_id: String(reg.video._id),
          result_name: reg.video.name,
          finishedAt: new Date(now()),
        },
        $unset: { active_key: 1 },
      },
      { new: true },
    ).exec();
    if (!doneJob) {
      // cancelado entretanto (não devia acontecer depois de "a guardar", RN20)
      await results.unregister(job, reg).catch(() => {});
      return;
    }
    // Passo 10: a operação reservada fica consumida (REQ-013); Concluído e aviso (REQ-023)
    emit(doneJob);
    notify({
      type: "project-op",
      projectId: job.project_id,
      ownerId: job.owner_id,
      op: {
        opId: null,
        type: "VIDEO_ADDED",
        actorId: job.requester_id,
        newVersion: reg.version,
        payload: { video: { _id: String(reg.video._id), name: reg.video.name }, source: "video-apply" },
      },
    });
  }

  // Passo 8: acrescenta todos os fotogramas ao projeto de uma vez (RN12), pela ordem
  // temporal (REQ-025), com os nomes da RN6 e sufixo se já existirem (FA6). Incrementa a
  // versão do projeto para os colaboradores verem as imagens novas (secção 4.2).
  async function registerFrames(job, frames) {
    const ordered = [...frames].sort((a, b) => a.index - b.index);
    const limits = getExtractLimits(job.requester_plan);

    for (let attempt = 0; attempt < 5; attempt++) {
      const project = await ProjectModel.findOne({ _id: job.project_id, user_id: job.owner_id }).lean();
      if (!project) return { error: "PROJECT_GONE" };

      const imgs = project.imgs || [];
      // RN19 outra vez: podem ter sido acrescentadas imagens durante a extração
      if (imgs.length + ordered.length > limits.maxProjectImages) {
        return {
          error: "PROJECT_IMAGE_LIMIT",
          message: MSG.E8(ordered.length, limits.maxProjectImages - imgs.length, limits.maxProjectImages),
        };
      }

      const existing = imgs.map((i) => path.basename(i.og_uri));
      const names = uniqueNames(
        ordered.map((f) => frameName(job.video_name, f.t, job.format)),
        existing,
      );
      const base = `./images/users/${job.owner_id}/projects/${job.project_id}`;
      const newImgs = ordered.map((f, i) => ({
        og_uri: `${base}/src/${names[i]}`,
        new_uri: `${base}/out/${names[i]}`,
        og_img_key: f.key,
        og_sha256: f.sha256 || "",
      }));

      // só regista se o n.º de imagens não mudou desde a leitura (senão os nomes podiam repetir)
      const updated = await ProjectModel.findOneAndUpdate(
        { _id: job.project_id, user_id: job.owner_id, imgs: { $size: imgs.length } },
        { $push: { imgs: { $each: newImgs } }, $inc: { version: 1 } },
        { new: true },
      ).exec();
      if (updated) return { names, version: updated.version };
    }
    return { error: "CONFLICT" };
  }

  // Mensagens vindas do serviço de vídeo (fila video_result_queue)
  async function handleResult(msg) {
    if (!msg || !msg.jobId) return;
    const job = await VideoJob.findById(msg.jobId).exec();
    if (!job) {
      // trabalho desconhecido: não deixar fotogramas perdidos no armazenamento
      return;
    }
    const active = ACTIVE.includes(job.status);

    if (msg.type === "video-job-heartbeat") {
      if (active) {
        await VideoJob.updateOne({ _id: job._id }, { $set: { lastHeartbeat: new Date(now()) } }).exec();
        // REQ-EXTR-043: o progresso chega ao utilizador pelo menos a cada 5 s, mesmo
        // enquanto o serviço de vídeo ainda descarrega o vídeo ou extrai um fotograma lento
        if (job.status === "processing") emit(job);
      }
      return;
    }

    if (msg.type === "video-job-progress") {
      if (!active) {
        // chegou depois de cancelado/falhado: apaga o fotograma que acabou de ser guardado
        if (msg.frame) await storage.deleteImage(job.owner_id, job.project_id, msg.frame.key).catch(() => {});
        return;
      }
      const update = {
        $set: { status: "processing", lastHeartbeat: new Date(now()) },
        $max: { done: Number(msg.done) || 0 },
      };
      // UC-VID-001: o serviço de vídeo conhece o n.º exato de fotogramas
      if (job.type === "apply" && Number(msg.total) > 0) update.$set.total = Number(msg.total);
      if (!job.startedAt) update.$set.startedAt = new Date(now());
      if (msg.frame && !(job.frames || []).some((f) => f.index === msg.frame.index)) {
        update.$push = { frames: msg.frame };
      }
      const updated = await VideoJob.findOneAndUpdate(
        { _id: job._id, status: { $in: ACTIVE } },
        update,
        { new: true },
      ).exec();
      if (updated) emit(updated);
      else if (msg.frame) await storage.deleteImage(job.owner_id, job.project_id, msg.frame.key).catch(() => {});
      return;
    }

    // UC-VID-001, RN20: começou a guardar o resultado; o cancelamento passa a ser recusado
    if (msg.type === "video-job-saving") {
      if (active) await VideoJob.updateOne({ _id: job._id }, { $set: { saving: true, lastHeartbeat: new Date(now()) } }).exec();
      return;
    }

    if (msg.type === "video-job-done" && job.type === "apply") {
      if (!active || !msg.result) {
        // terminou entretanto (por ex. vigilância): o resultado não fica no projeto
        if (msg.result) await results.discard(job, msg.result);
        return;
      }
      await finishApply(job, msg.result);
      return;
    }

    if (msg.type === "video-job-done") {
      const frames = Array.isArray(msg.frames) ? msg.frames : [];
      if (!active) {
        for (const f of frames) await storage.deleteImage(job.owner_id, job.project_id, f.key).catch(() => {});
        return;
      }
      const reg = await registerFrames(job, frames);
      if (reg.error) {
        job.frames = frames;
        await VideoJob.updateOne({ _id: job._id }, { $set: { frames } }).exec();
        await finishUnsuccessful(
          job._id,
          "failed",
          reg.error,
          reg.message || (reg.error === "PROJECT_GONE" ? "O projeto foi eliminado." : MSG.E4),
        );
        return;
      }
      // Passo 9: a operação reservada fica consumida (nada a devolver); Concluído
      const doneJob = await VideoJob.findOneAndUpdate(
        { _id: job._id, status: { $in: ACTIVE } },
        {
          $set: {
            status: "done",
            done: frames.length,
            frames,
            image_names: reg.names,
            finishedAt: new Date(now()),
          },
          $unset: { active_key: 1 },
        },
        { new: true },
      ).exec();
      if (doneJob) {
        emit(doneJob);
        notify({
          type: "project-op",
          projectId: job.project_id,
          ownerId: job.owner_id,
          op: {
            opId: null,
            type: "IMAGES_ADDED",
            actorId: job.requester_id,
            newVersion: reg.version,
            payload: { count: reg.names.length, source: "video-extract" },
          },
        });
      }
      return;
    }

    if (msg.type === "video-job-failed") {
      const message =
        job.type === "apply"
          ? apply.MSG.E5 // UC-VID-001, E5
          : msg.code === "STORAGE"
            ? MSG.E4
            : MSG.E5; // UC-VID-003, E4 ou E5
      await finishUnsuccessful(job._id, "failed", msg.code || "EXTRACT", message);
      return;
    }

    // "video-job-cancelled": o serviço de vídeo confirmou que parou; nada a fazer
  }

  // FA4 / REQ-EXTR-032, 044
  async function cancel(ownerId, projectId, jobId) {
    const job = await VideoJob.findOne({ _id: jobId, owner_id: String(ownerId), project_id: String(projectId) }).exec();
    if (!job) throw new ExtractError(404, "NOT_FOUND", "Trabalho não encontrado.");
    if (job.type === "apply") {
      // UC-VID-001, RN20 / REQ-054: depois de começar a guardar, ou num estado final, é recusado
      const finished = await finishUnsuccessful(job._id, "cancelled", "CANCELLED", "Processamento cancelado.", {
        saving: { $ne: true },
      });
      if (!finished) throw new apply.ApplyError(409, "ALREADY_FINISHED", apply.MSG.RN20);
      return summary(finished);
    }
    const finished = await finishUnsuccessful(job._id, "cancelled", "CANCELLED", "Extração cancelada.");
    if (!finished) {
      throw new ExtractError(409, "ALREADY_FINISHED", "A extração já terminou.");
    }
    return summary(finished);
  }

  // Tempos máximos e serviço parado:
  //   UC-VID-003: RN10 (5 min A processar), REQ-EXTR-048
  //   UC-VID-001: RN12 (10 min Registado / 60 min Premium), RN21 / REQ-055 (Em fila),
  //               REQ-044 (serviço parado: Falhou em ≤ 2 min)
  async function watchdog() {
    const t = now();
    const stale = await VideoJob.find({ status: { $in: ACTIVE } }).lean();
    for (const job of stale) {
      const isApply = job.type === "apply";
      const lim = isApply ? apply.getApplyLimits(job.requester_plan) : null;
      const timeoutSec = isApply ? lim.jobTimeoutSec : getExtractLimits("free").jobTimeoutSec;
      const queueLimitMs = isApply ? lim.queueTimeoutSec * 1000 : QUEUE_LIMIT_MS;
      const failMsg = isApply ? apply.MSG.E5 : MSG.E5;
      const started = job.startedAt ? new Date(job.startedAt).getTime() : null;
      const beat = new Date(job.lastHeartbeat || job.createdAt).getTime();
      if (job.status === "processing" && started && t - started > timeoutSec * 1000) {
        await finishUnsuccessful(job._id, "failed", "TIMEOUT", failMsg);
      } else if (job.status === "processing" && t - beat > HEARTBEAT_LIMIT_MS) {
        await finishUnsuccessful(job._id, "failed", "SERVICE_DOWN", failMsg);
      } else if (job.status === "queued" && t - new Date(job.createdAt).getTime() > queueLimitMs) {
        await finishUnsuccessful(job._id, "failed", isApply ? "QUEUE_TIMEOUT" : "SERVICE_DOWN", failMsg);
      }
    }
  }

  // FA5 / REQ-EXTR-033: estado das extrações do projeto para quem regressa à página
  async function listForProject(ownerId, projectId, callerId) {
    const jobs = await VideoJob.find({ owner_id: String(ownerId), project_id: String(projectId) })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    const callerActive = callerId
      ? await VideoJob.countDocuments({ active_key: String(callerId) })
      : 0;
    // passo 2 / REQ-EXTR-002: limites do perfil de quem pede (RN2, RN3), para o formulário;
    // UC-VID-001, passos 2 a 4: ferramentas aplicáveis a vídeo e limite do intervalo (RN2)
    let limits = null;
    let applyInfo = null;
    if (callerId) {
      const type = await users.getType(callerId).catch(() => null);
      if (type && type !== "anonymous") {
        const l = getExtractLimits(type);
        limits = { plan: l.plan, maxFrames: l.maxFrames, minStep: l.minStep, maxStep: l.maxStep, maxProjectImages: l.maxProjectImages };
        const a = apply.getApplyLimits(type);
        applyInfo = {
          plan: a.plan,
          maxIntervalSec: a.maxIntervalSec,
          minIntervalSec: a.minIntervalSec,
          tools: apply.toolsForClient(),
        };
      }
    }
    return {
      jobs: jobs.map(summary),
      applyInProgress: await applyInProgress(ownerId, projectId),
      callerHasActiveJob: callerActive > 0,
      limits,
      apply: applyInfo,
    };
  }

  async function stateOf(jobId) {
    const job = await VideoJob.findById(jobId, { status: 1 }).lean();
    return job ? job.status : null;
  }

  return {
    createExtract,
    createApply,
    handleResult,
    cancel,
    watchdog,
    listForProject,
    stateOf,
    extractionInProgress,
    extractionInProgressForVideo,
    activeJobForVideo,
    applyInProgress,
    registerFrames,
    summary,
  };
}

module.exports = { makeJobs, summary, ACTIVE };
