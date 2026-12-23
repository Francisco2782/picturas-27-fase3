// UC-VID-002: carregar vídeo para um projeto.
//
// Recebe o pedido multipart do gateway em streaming (busboy), sem o ficheiro passar
// pela memória, e envia-o ao img_storage (passo 4). Depois:
//   passo 5 - repete a verificação do tamanho e reserva o espaço de vídeos (RN13);
//   passo 6 - valida o vídeo com ffprobe/ffmpeg (RN3, RN4; E3, E4);
//   passo 7 - revê a permissão (E8) e regista o vídeo no projeto com os metadados,
//             convertendo a reserva em espaço usado.
// Se alguma coisa falhar, o ficheiro é apagado e a reserva libertada.

const express = require("express");
const router = express.Router();

const fs = require("fs");
const path = require("path");
const https = require("https");
const axios = require("axios");
const busboy = require("busboy");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("crypto");

const Project = require("../controllers/project");
const ProjectModel = require("../models/project");
const VideoUpload = require("../models/videoUpload");
const { getCallerId } = require("../utils/caller");
const { checkSharePermission, requireEditPermission } = require("../middleware/shareAuth");
const enforcePresenceLimit = require("../middleware/enforcePresenceLimit");
const storage = require("../utils/videoStorage");
const { send_msg_project_op } = require("../utils/project_msg");

const { getVideoLimits, MB } = require("../video/limits");
const { MSG, errors, VideoUploadError } = require("../video/messages");
const { probe, decodesStart, validateProbe } = require("../video/probe");
const { makeSpace } = require("../video/space");
const { startSweeper } = require("../video/sweeper");

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
  cert: fs.readFileSync(__dirname + "/../certs/selfsigned.crt"),
  key: fs.readFileSync(__dirname + "/../certs/selfsigned.key"),
});

const USERS_MS = process.env.USERS_MS_URL || "https://users:10001/";

// RN3: só MP4 e MOV. A extensão é que decide, porque os browsers variam no tipo MIME.
const MIME_BY_EXT = { mp4: "video/mp4", mov: "video/quicktime" };

// Margem para os cabeçalhos do pedido multipart, na comparação com o Content-Length
const MULTIPART_MARGIN = MB;

// O registo do carregamento é atualizado a cada minuto, para a limpeza não o apagar
const HEARTBEAT_MS = 60_000;

const toObjectId = (id) => {
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch (_) {
    return null;
  }
};

const space = makeSpace({ ProjectModel, VideoUpload, toObjectId });

// REQ-VID-CARREG-048: limpeza dos carregamentos abandonados
startSweeper({
  VideoUpload,
  deleteVideo: (owner, project, file) => storage.deleteVideo(owner, project, file),
});

async function getUserType(userId) {
  const resp = await axios.get(USERS_MS + `${userId}/type`, { httpsAgent });
  return resp.data.type; // "anonymous" | "free" | "premium"
}

// RN9: nome único no projeto. "video.mp4" -> "video (1).mp4" -> "video (2).mp4"
function uniqueName(name, existing) {
  const taken = new Set(existing.map((n) => String(n).toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let i = 1; ; i++) {
    const candidate = `${stem} (${i})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

function cleanName(filename) {
  return path
    .basename(String(filename || "").replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);
}

// Quem chama tem de ter sessão; sem link de partilha, só o dono (RN12)
function requireCaller(req, res, next) {
  const callerId = getCallerId(req);
  if (!callerId) return res.status(401).jsonp({ code: "UNAUTHORIZED", error: MSG.E8 });
  if (!req.sharedPermission && String(callerId) !== String(req.params.user)) {
    return res.status(403).jsonp({ code: "NO_PERMISSION", error: MSG.E8 });
  }
  req.callerId = callerId;
  next();
}

// E8 / REQ-VID-CARREG-034: no fim do envio, a sessão tem de continuar válida e o link
// de partilha (se for o caso) tem de continuar a dar permissão de edição.
async function permissionStillValid(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const payload = jwt.decode(auth.slice("Bearer ".length));
    if (payload && payload.exp && payload.exp * 1000 < Date.now()) return false;
  }

  const shareId = req.query.share;
  if (shareId) {
    const project = await Project.getOneByShareId(shareId);
    if (!project || String(project._id) !== String(req.params.project)) return false;
    const link = (project.sharedLinks || []).find((l) => l.id === shareId);
    return !!link && !link.revoked && link.permission === "edit";
  }

  return !!(await Project.getOne(req.params.user, req.params.project));
}

// Passo 7: acrescenta o vídeo ao projeto de forma atómica e incrementa a versão do
// projeto (secção 4.2). Se, entretanto, outro carregamento registou o mesmo nome, é
// acrescentado um sufixo sem perguntar ao utilizador (FA2, REQ-VID-CARREG-015).
async function registerVideo(ownerId, projectId, video) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const fresh = await Project.getOne(ownerId, projectId);
    if (!fresh) throw errors.noPermission();

    const name = uniqueName(video.name, (fresh.videos || []).map((v) => v.name));
    const updated = await ProjectModel.findOneAndUpdate(
      { _id: projectId, user_id: ownerId, "videos.name": { $ne: name } },
      { $push: { videos: { ...video, name } }, $inc: { version: 1 } },
      { new: true },
    ).exec();

    if (updated) return { video: { ...video, name }, version: updated.version };
  }
  throw errors.storage();
}

// Apaga os ficheiros dos vídeos de um projeto e os carregamentos em curso nesse projeto.
// Usado quando o projeto é eliminado (A9, REQ-VID-CARREG-039).
async function deleteProjectVideos(ownerId, projectId, videos) {
  for (const v of videos || []) {
    if (v && v.file_key) {
      await storage.deleteVideo(ownerId, projectId, v.file_key).catch(() => {});
    }
  }
  const pending = await VideoUpload.find({ project_id: String(projectId) }).lean();
  for (const u of pending) {
    await storage.deleteVideo(ownerId, projectId, u.file_name).catch(() => {});
    await VideoUpload.deleteOne({ _id: u._id });
  }
}

// ---------------------------------------------------------------------------------

/**
 * Limites do plano do dono e espaço de vídeos (UC-VID-002, passo 1)
 * REQ-VID-CARREG-003, 004, 057; FA4 (num projeto partilhado, os do dono, RN8)
 */
router.get(
  "/:user/:project/video/limits",
  checkSharePermission,
  requireCaller,
  async (req, res) => {
    try {
      const project = req.sharedProject || (await Project.getOne(req.params.user, req.params.project));
      if (!project) return res.status(404).jsonp({ code: "NOT_FOUND", error: "Project not found" });

      const ownerType = await getUserType(req.params.user);
      const limits = getVideoLimits(ownerType);
      if (!limits) return res.status(403).jsonp({ code: "ANONYMOUS_NOT_ALLOWED", error: MSG.ANON });

      const usage = await space.usage(req.params.user, limits);
      return res.status(200).jsonp({ ...limits, ...usage });
    } catch (err) {
      console.error("[VIDEO] limites:", err.message);
      return res.status(502).jsonp({ code: "USERS_UNAVAILABLE", error: MSG.E7 });
    }
  },
);

/**
 * Add video to project (UC-VID-002)
 * @body multipart/form-data com um único ficheiro (campo "video")
 * @returns 201 { _id, name, size, sha256, duration_s, width, height, fps, has_audio } e X-Project-Version
 *
 * Um ficheiro por pedido: para vários vídeos (FA1, até 5, RN7) o frontend faz
 * um pedido por ficheiro. Não usa requireProjectVersion: o registo é um $push
 * atómico, por isso carregamentos em paralelo não colidem (409); a versão do
 * projeto é incrementada no mesmo passo e devolvida no cabeçalho.
 */
router.post(
  "/:user/:project/video",
  checkSharePermission, // RN12: link só de leitura é recusado aqui
  requireEditPermission,
  enforcePresenceLimit,
  async (req, res) => {
    const ownerId = req.params.user;
    const projectId = req.params.project;

    let done = false;
    const reply = (status, body, headers) => {
      if (done || res.headersSent) return;
      done = true;
      // Num erro o corpo do pedido (o vídeo) pode não ter sido lido todo: fecha a
      // ligação para ela não ser reutilizada com dados do pedido anterior por ler.
      if (status >= 400) res.set("Connection", "close");
      if (headers) res.set(headers);
      res.status(status).jsonp(body);
    };
    const fail = (err) => {
      if (err instanceof VideoUploadError) return reply(err.status, err.body);
      console.error("[VIDEO] erro:", err && err.message);
      return reply(502, { code: "STORAGE_UNAVAILABLE", error: MSG.E7 });
    };

    try {
      // --- Quem pede e de quem são os limites (RN1, RN8) ---
      const callerId = getCallerId(req);
      if (!callerId) return reply(401, { code: "UNAUTHORIZED", error: MSG.E8 });
      if (!req.sharedPermission && String(callerId) !== String(ownerId)) {
        return reply(403, { code: "NO_PERMISSION", error: MSG.E8 });
      }

      let callerType;
      let ownerType;
      try {
        callerType = await getUserType(callerId);
        ownerType = String(callerId) === String(ownerId) ? callerType : await getUserType(ownerId);
      } catch (_) {
        return reply(502, { code: "USERS_UNAVAILABLE", error: MSG.E7 });
      }

      const limits = getVideoLimits(ownerType); // limites do DONO (RN8, FA4, FA5)
      if (callerType === "anonymous" || !limits) {
        return reply(403, { code: "ANONYMOUS_NOT_ALLOWED", error: MSG.ANON });
      }

      if (!/^multipart\/form-data/i.test(req.headers["content-type"] || "")) {
        return reply(400, { code: "BAD_REQUEST", error: "Pedido multipart/form-data esperado." });
      }

      // Recusa antes de ler um byte quando o tamanho declarado já excede (REQ-VID-CARREG-050)
      // ou não cabe no espaço disponível (E5, REQ-VID-CARREG-012). A margem cobre o
      // cabeçalho multipart.
      const declared = Number(req.headers["content-length"]);
      if (Number.isFinite(declared)) {
        const fileEstimate = Math.max(0, declared - MULTIPART_MARGIN);
        if (declared > limits.maxFileBytes + MULTIPART_MARGIN) {
          return fail(errors.tooLarge(declared, limits));
        }
        const usage = await space.usage(ownerId, limits);
        if (fileEstimate > usage.availableBytes) {
          return fail(errors.noSpace(fileEstimate, usage.availableBytes, limits));
        }
      }

      const project = await Project.getOne(ownerId, projectId);
      if (!project) return reply(404, { code: "NOT_FOUND", error: "Project not found" });

      // --- Receção em streaming ---
      const controller = new AbortController();
      let fileStream = null;
      res.on("close", () => {
        // cliente desligou ou cancelou a meio (FA3, E6): aborta o envio ao armazenamento
        if (!res.writableEnded) {
          controller.abort();
          if (fileStream) fileStream.destroy();
        }
      });

      let bb;
      try {
        bb = busboy({
          headers: req.headers,
          defParamCharset: "utf8", // nomes com acentos
          limits: { files: 1, fields: 5 },
        });
      } catch (_) {
        return reply(400, { code: "BAD_REQUEST", error: "Pedido multipart inválido." });
      }

      let gotFile = false;

      bb.on("file", async (_field, file, info) => {
        if (gotFile) return file.resume();
        gotFile = true;
        fileStream = file;

        const original = cleanName(info.filename);
        const ext = path.extname(original).slice(1).toLowerCase();
        const mimeType = MIME_BY_EXT[ext];

        if (!original || !mimeType) {
          file.resume();
          req.unpipe(bb);
          return reply(415, { code: "UNSUPPORTED_FORMAT", error: MSG.E1 });
        }

        // Registo do carregamento, antes de o primeiro byte chegar ao armazenamento,
        // para a limpeza periódica poder apagar o ficheiro se o serviço cair (REQ-048)
        const fileName = `${randomUUID()}.${ext}`;
        let record;
        try {
          record = await VideoUpload.create({
            owner_id: String(ownerId),
            project_id: String(projectId),
            file_name: fileName,
          });
        } catch (_) {
          file.resume();
          return reply(502, { code: "STORAGE_UNAVAILABLE", error: MSG.E7 });
        }
        const heartbeat = setInterval(() => {
          VideoUpload.updateOne({ _id: record._id }, { $set: { lastActivity: new Date() } })
            .exec()
            .catch(() => {});
        }, HEARTBEAT_MS);

        let registered = false;
        try {
          // Passo 4: para o armazenamento, em streaming (A11, REQ-VID-CARREG-042)
          let up;
          try {
            up = await storage.uploadVideoStream(ownerId, projectId, fileName, file, {
              mimeType,
              maxBytes: limits.maxFileBytes,
              signal: controller.signal,
            });
          } catch (e) {
            // cliente já não está à espera de resposta (E6)
            if (res.destroyed || controller.signal.aborted) return;
            throw errors.storage();
          }

          if (up.status === 413) {
            throw errors.tooLarge(
              Number.isFinite(declared) ? declared : limits.maxFileBytes + 1,
              limits,
            );
          }
          if (up.status === 415) return reply(415, { code: "UNSUPPORTED_FORMAT", error: MSG.E1 });
          if (up.status !== 201) throw errors.storage(); // E7 (inclui hash diferente, REQ-054)
          const stored = up.data;

          // Passo 5: repete no servidor a verificação do tamanho e reserva o espaço
          if (stored.size > limits.maxFileBytes) throw errors.tooLarge(stored.size, limits);
          const reservation = await space.reserve(record._id, ownerId, stored.size, limits);
          if (!reservation.ok) {
            throw errors.noSpace(stored.size, reservation.availableBytes, limits);
          }

          // Passo 6: formato, codecs, leitura do início, duração e resolução (E3, E4)
          const input = await storage.getVideoUrl(ownerId, projectId, fileName, "internal");
          const meta = validateProbe(await probe(input), limits);
          if (!(await decodesStart(input))) throw errors.unreadable();

          // E8: a sessão ou a permissão podem ter deixado de ser válidas a meio
          if (!(await permissionStillValid(req))) throw errors.noPermission();

          // Passo 7: regista o vídeo com os metadados (o ficheiro não volta a ser copiado);
          // a reserva passa a espaço usado quando o registo do carregamento é apagado (REQ-059)
          const video = {
            _id: new mongoose.Types.ObjectId(),
            name: original,
            file_key: fileName,
            mime_type: mimeType,
            size: stored.size,
            sha256: stored.sha256,
            uploaded_by: toObjectId(callerId),
            createdAt: new Date(),
            ...meta,
          };
          const result = await registerVideo(ownerId, projectId, video);
          registered = true;

          // Secção 4.2: avisa os outros colaboradores com o projeto aberto (WebSocket),
          // como as ferramentas já fazem; o frontend recarrega o projeto e passa a
          // mostrar o vídeo novo, com a versão atualizada.
          try {
            send_msg_project_op({
              projectId,
              ownerId,
              op: {
                opId: req.headers["x-op-id"] || null,
                type: "VIDEO_ADDED",
                actorId: callerId,
                baseVersion: result.version - 1,
                newVersion: result.version,
                payload: { video: { _id: result.video._id, name: result.video.name } },
              },
            });
          } catch (e) {
            // o vídeo já está registado; sem o aviso, os outros só o veem ao recarregar
            console.error("[VIDEO] aviso aos colaboradores falhou:", e.message);
          }

          return reply(
            201,
            {
              _id: result.video._id,
              name: result.video.name,
              size: result.video.size,
              sha256: result.video.sha256,
              mime_type: result.video.mime_type,
              createdAt: result.video.createdAt,
              duration_s: result.video.duration_s,
              width: result.video.width,
              height: result.video.height,
              fps: result.video.fps,
              has_audio: result.video.has_audio,
            },
            { "X-Project-Version": String(result.version) },
          );
        } catch (err) {
          return fail(err);
        } finally {
          clearInterval(heartbeat);
          // Nada de vídeos inválidos ou parciais no armazenamento (pós-condição mínima)
          if (!registered) {
            await storage.deleteVideo(ownerId, projectId, fileName).catch(() => {});
          }
          // Reserva convertida (sucesso) ou libertada (falha): REQ-059, REQ-060
          await VideoUpload.deleteOne({ _id: record._id }).catch(() => {});
        }
      });

      bb.on("close", () => {
        if (!gotFile) reply(400, { code: "NO_FILE", error: "No file found" });
      });
      bb.on("error", () => {
        if (res.destroyed) return;
        reply(400, { code: "BAD_REQUEST", error: "Pedido multipart inválido." });
      });

      req.pipe(bb);
    } catch (err) {
      return fail(err);
    }
  },
);

/**
 * Remove um vídeo do projeto.
 * Tira o vídeo do projeto de forma atómica ($pull + versão) e só depois apaga o ficheiro.
 * O espaço usado é a soma dos vídeos registados, por isso fica logo livre para o dono.
 * Qualquer pessoa com permissão de edição (dono ou link de edição) pode remover.
 * @returns 204 e X-Project-Version
 */
router.delete(
  "/:user/:project/video/:video",
  checkSharePermission, // link só de leitura é recusado em requireEditPermission
  requireEditPermission,
  enforcePresenceLimit,
  async (req, res) => {
    const ownerId = req.params.user;
    const projectId = req.params.project;

    try {
      const callerId = getCallerId(req);
      if (!callerId) return res.status(401).jsonp({ code: "UNAUTHORIZED", error: MSG.E8 });
      if (!req.sharedPermission && String(callerId) !== String(ownerId)) {
        return res.status(403).jsonp({ code: "NO_PERMISSION", error: MSG.E8 });
      }

      const videoId = toObjectId(req.params.video);
      if (!videoId) return res.status(404).jsonp({ code: "NOT_FOUND", error: "Video not found" });

      const project = await Project.getOne(ownerId, projectId);
      if (!project) return res.status(404).jsonp({ code: "NOT_FOUND", error: "Project not found" });

      const video = (project.videos || []).find((v) => String(v._id) === String(videoId));
      if (!video) return res.status(404).jsonp({ code: "NOT_FOUND", error: "Video not found" });

      // UC-VID-003: não remove um vídeo de que estão a ser extraídos fotogramas
      // UC-VID-002, RN14: nem durante uma extração (UC-VID-003) nem durante a aplicação
      // de uma ferramenta (UC-VID-001) a este vídeo
      const busy = await jobs.activeJobForVideo(projectId, videoId);
      if (busy) {
        return res.status(409).jsonp(
          busy === "apply"
            ? { code: "VIDEO_JOB_IN_PROGRESS", error: APPLY_MSG.E8 }
            : { code: "EXTRACTION_IN_PROGRESS", error: EXTRACT_MSG.RN15 },
        );
      }

      // Atómico: se outro pedido já o removeu, este não encontra o vídeo
      const updated = await ProjectModel.findOneAndUpdate(
        { _id: projectId, user_id: ownerId, "videos._id": videoId },
        { $pull: { videos: { _id: videoId } }, $inc: { version: 1 } },
        { new: true },
      ).exec();
      if (!updated) return res.status(404).jsonp({ code: "NOT_FOUND", error: "Video not found" });

      // O vídeo já saiu do projeto; se o ficheiro não for apagado agora, fica órfão no
      // armazenamento mas não conta para o espaço (só se regista, sem falhar o pedido)
      await storage.deleteVideo(ownerId, projectId, video.file_key).catch((e) => {
        console.error("[VIDEO] ficheiro não apagado:", video.file_key, e && e.message);
      });

      try {
        send_msg_project_op({
          projectId,
          ownerId,
          op: {
            opId: req.headers["x-op-id"] || null,
            type: "VIDEO_REMOVED",
            actorId: callerId,
            baseVersion: updated.version - 1,
            newVersion: updated.version,
            payload: { videoId: String(videoId) },
          },
        });
      } catch (e) {
        console.error("[VIDEO] aviso aos colaboradores falhou:", e.message);
      }

      res.set("X-Project-Version", String(updated.version));
      return res.sendStatus(204);
    } catch (err) {
      console.error("[VIDEO] remover:", err && err.message);
      return res.status(502).jsonp({ code: "STORAGE_UNAVAILABLE", error: MSG.E7 });
    }
  },
);

// ---------------------------------------------------------------------------------
// UC-VID-003: extrair fotogramas de um vídeo como imagens do projeto
// ---------------------------------------------------------------------------------

const { jobs } = require("../video/jobsRuntime");
const { ExtractError, MSG: EXTRACT_MSG } = require("../video/extract");
const { ApplyError, MSG: APPLY_MSG } = require("../video/apply");

function sendExtractError(res, err) {
  if (err instanceof ExtractError || err instanceof ApplyError) return res.status(err.status).jsonp(err.body);
  console.error("[VIDEO-JOBS] erro:", err && err.message);
  return res.status(502).jsonp({ code: "UNAVAILABLE", error: EXTRACT_MSG.E5 });
}

/**
 * Pedido de extração (passos 3 a 6)
 * @body { mode: "step"|"count"|"single", start?, end?, step?, count?, at?, format: "png"|"jpg" }
 * @returns 202 com o trabalho Em fila (REQ-EXTR-042: ≤ 2 s)
 */
router.post(
  "/:user/:project/video/:video/extract",
  checkSharePermission,
  requireCaller,
  requireEditPermission, // RN16: link só de leitura é recusado
  enforcePresenceLimit,
  async (req, res) => {
    try {
      const job = await jobs.createExtract({
        ownerId: req.params.user,
        projectId: req.params.project,
        videoId: req.params.video,
        callerId: req.callerId,
        body: req.body,
      });
      return res.status(202).jsonp(job);
    } catch (err) {
      return sendExtractError(res, err);
    }
  },
);

/**
 * UC-VID-001: aplicar uma ferramenta a um intervalo do vídeo (passos 5 a 7)
 * @body { tool: "brightness"|"contrast"|"saturation"|"binarization", params: {...}, start?, end? }
 * @returns 202 com o trabalho Em fila (RN14 / REQ-APLIC-015: ≤ 2 s, qualquer que seja o vídeo)
 */
router.post(
  "/:user/:project/video/:video/apply",
  checkSharePermission,
  requireCaller,
  requireEditPermission, // RN16 / REQ-APLIC-010: link só de leitura é recusado
  enforcePresenceLimit,
  async (req, res) => {
    try {
      const job = await jobs.createApply({
        ownerId: req.params.user,
        projectId: req.params.project,
        videoId: req.params.video,
        callerId: req.callerId,
        body: req.body,
      });
      return res.status(202).jsonp(job);
    } catch (err) {
      if (!(err instanceof ExtractError || err instanceof ApplyError)) {
        console.error("[VIDEO-JOBS] erro:", err && err.message);
        return res.status(502).jsonp({ code: "UNAVAILABLE", error: APPLY_MSG.E5 });
      }
      return sendExtractError(res, err);
    }
  },
);

// FA5 / REQ-EXTR-033 e UC-VID-001 FA3 / REQ-APLIC-029: estado dos trabalhos de vídeo do
// projeto (e se há um Apply em curso, E6 do 003)
router.get("/:user/:project/video-jobs", checkSharePermission, requireCaller, async (req, res) => {
  try {
    return res.status(200).jsonp(await jobs.listForProject(req.params.user, req.params.project, req.callerId));
  } catch (err) {
    return sendExtractError(res, err);
  }
});

// FA4 / REQ-EXTR-032 (UC-VID-003); FA2 / REQ-APLIC-027 e 054 (UC-VID-001)
router.post(
  "/:user/:project/video-jobs/:job/cancel",
  checkSharePermission,
  requireCaller,
  requireEditPermission,
  async (req, res) => {
    try {
      return res.status(200).jsonp(await jobs.cancel(req.params.user, req.params.project, req.params.job));
    } catch (err) {
      return sendExtractError(res, err);
    }
  },
);

// Interno: o serviço de vídeo consulta o estado antes de cada fotograma (cancelamento).
// Não é exposto pelo API Gateway.
router.get("/video-jobs/:job/state", async (req, res) => {
  try {
    const status = await jobs.stateOf(req.params.job);
    if (!status) return res.status(404).jsonp({ status: null });
    return res.status(200).jsonp({ status });
  } catch (_) {
    return res.status(404).jsonp({ status: null });
  }
});

// RN15 / REQ-EXTR-038: o Apply das imagens fica indisponível durante uma extração
async function blockApplyDuringExtraction(req, res, next) {
  try {
    if (await jobs.extractionInProgress(req.params.project)) {
      return res.status(409).jsonp({ code: "EXTRACTION_IN_PROGRESS", error: EXTRACT_MSG.RN15 });
    }
  } catch (_) {
    // em caso de dúvida não bloqueia o Apply existente
  }
  return next();
}

module.exports = router;
module.exports.deleteProjectVideos = deleteProjectVideos;
module.exports.blockApplyDuringExtraction = blockApplyDuringExtraction;
