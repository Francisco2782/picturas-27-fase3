// Testes do UC-VID-003 (extrair fotogramas) que não precisam do Docker.
//   node --test tests/video/*.test.js
// Precisam de Node >= 18 e de ffmpeg/ffprobe.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "../..");
const { getExtractLimits, planExtraction, frameName, uniqueNames, MSG } = require(path.join(ROOT, "projects/video/extract"));
const { makeJobs } = require(path.join(ROOT, "projects/video/jobs"));
const { extractFrame, seekTime } = require(path.join(ROOT, "videoService/frames"));
const { processJob } = require(path.join(ROOT, "videoService/worker"));

const free = () => getExtractLimits("free");
const premium = () => getExtractLimits("premium");
const video20 = { duration_s: 20, fps: 30, name: "ferias.mp4" };
const plan = (req, video = video20, limits = free(), imgs = 0) => planExtraction(req, video, limits, imgs);
const err = (fn) => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error("devia ter falhado");
};

// ================================================================= passo 4 e RN

test("limites iniciais (RN2, RN3, RN10, RN19) e configuração (REQ-EXTR-053)", () => {
  assert.equal(free().maxFrames, 30);
  assert.equal(premium().maxFrames, 300);
  assert.equal(free().minStep, 0.1);
  assert.equal(free().maxStep, 60);
  assert.equal(free().jobTimeoutSec, 300);
  assert.equal(free().maxProjectImages, 500);
  process.env.VIDEO_EXTRACT_MAX_FRAMES_FREE = "20";
  try {
    assert.equal(free().maxFrames, 20);
    assert.equal(err(() => plan({ mode: "count", count: 25, format: "png" })).body.code, "TOO_MANY_FRAMES");
  } finally {
    delete process.env.VIDEO_EXTRACT_MAX_FRAMES_FREE;
  }
});

test("RN3 / REQ-EXTR-007: n.º de fotogramas = ⌊(fim − início) / X⌋ + 1", () => {
  assert.deepEqual(plan({ mode: "step", start: 0, end: 10, step: 2, format: "png" }).instants, [0, 2, 4, 6, 8, 10]);
  assert.equal(plan({ mode: "step", start: 2.5, end: 8, step: 0.5, format: "png" }).instants.length, 12);
  // sem erros de vírgula flutuante (0,1 + 0,2 ≠ 0,3)
  assert.deepEqual(plan({ mode: "step", start: 0.1, end: 0.4, step: 0.1, format: "png" }).instants, [0.1, 0.2, 0.3, 0.4]);
});

test("FA3 / REQ-EXTR-009: sem intervalo usa o vídeo inteiro", () => {
  assert.deepEqual(plan({ mode: "step", step: 5, format: "png" }).instants, [0, 5, 10, 15, 20]);
});

test("FA1 / REQ-EXTR-005: N fotogramas uniformes; N = 1 só o início", () => {
  assert.deepEqual(plan({ mode: "count", start: 0, end: 10, count: 3, format: "png" }).instants, [0, 5, 10]);
  assert.deepEqual(plan({ mode: "count", start: 0, end: 10, count: 1, format: "png" }).instants, [0]);
});

test("FA2 / REQ-EXTR-010: fotograma atual", () => {
  assert.deepEqual(plan({ mode: "single", at: 7.3, format: "jpg" }).instants, [7.3]);
});

test("E1 / REQ-EXTR-011: intervalo inválido", () => {
  for (const req of [
    { mode: "step", start: 5, end: 5, step: 1 },
    { mode: "step", start: 10, end: 25, step: 1 },
    { mode: "step", start: -1, end: 5, step: 1 },
    { mode: "single", at: 21 },
  ]) {
    const e = err(() => plan({ ...req, format: "png" }));
    assert.equal(e.body.code, "INVALID_INTERVAL");
    assert.equal(e.body.error, "Intervalo inválido. O vídeo tem a duração de 20 s.");
  }
});

test("REQ-EXTR-003: resolução de 0,1 s (2,55 não é aceite)", () => {
  assert.ok(plan({ mode: "step", start: 2.5, end: 8, step: 1, format: "png" }));
  assert.equal(err(() => plan({ mode: "step", start: 2.55, end: 8, step: 1, format: "png" })).body.code, "INVALID_INTERVAL");
});

test("REQ-EXTR-004/012: frequência entre 0,1 s e 60 s; N ≥ 1", () => {
  const long = { duration_s: 600, fps: 25, name: "x.mp4" };
  assert.ok(plan({ mode: "step", start: 0, end: 2, step: 0.1, format: "png" }));
  assert.ok(plan({ mode: "step", start: 0, end: 120, step: 60, format: "png" }, long));
  for (const step of [0, 0.05, 61]) {
    assert.equal(err(() => plan({ mode: "step", start: 0, end: 10, step, format: "png" })).body.code, "INVALID_STEP");
  }
  assert.equal(err(() => plan({ mode: "count", count: 0, format: "png" })).body.code, "INVALID_COUNT");
});

test("E2 / REQ-EXTR-013: limite do perfil (30 / 300), Premium sugerido ao Registado", () => {
  const long = { duration_s: 600, fps: 25, name: "x.mp4" };
  assert.equal(plan({ mode: "count", count: 30, format: "png" }).instants.length, 30);
  const e = err(() => plan({ mode: "count", count: 31, format: "png" }));
  assert.equal(e.body.error, MSG.E2(31, 30));
  assert.equal(e.body.suggestPremium, true);
  assert.equal(plan({ mode: "count", count: 300, format: "png" }, long, premium()).instants.length, 300);
  assert.equal(err(() => plan({ mode: "count", count: 301, format: "png" }, long, premium())).body.suggestPremium, false);
});

test("E8 / REQ-EXTR-054: limite de 500 imagens por projeto", () => {
  const e = err(() => plan({ mode: "count", count: 30, format: "png" }, video20, free(), 490));
  assert.equal(e.body.code, "PROJECT_IMAGE_LIMIT");
  assert.equal(e.body.error, "Este pedido geraria 30 fotogramas e o projeto só pode ter mais 10 imagens (limite: 500). Reduza o pedido ou remova imagens.");
  assert.equal(plan({ mode: "count", count: 10, format: "png" }, video20, free(), 490).instants.length, 10);
});

test("vídeo sem duração registada (carregado antes da validação) não pode ser usado", () => {
  assert.equal(err(() => plan({ mode: "count", count: 1, format: "png" }, { name: "a.mp4" })).body.code, "NO_METADATA");
});

test("RN6 / REQ-EXTR-026: nomes dos fotogramas", () => {
  assert.equal(frameName("ferias.mp4", 72.5, "png"), "ferias_01-12-5.png");
  assert.equal(frameName("ferias.mp4", 0, "jpg"), "ferias_00-00-0.jpg");
  assert.equal(frameName("a.b.mov", 3599.96, "png"), "a.b_60-00-0.png");
});

test("FA6 / REQ-EXTR-027: sufixo para nomes repetidos (no projeto e no próprio pedido)", () => {
  assert.deepEqual(uniqueNames(["ferias_00-05-0.png"], ["ferias_00-05-0.png"]), ["ferias_00-05-0 (1).png"]);
  assert.deepEqual(uniqueNames(["a.png", "a.png", "a.png"], []), ["a.png", "a (1).png", "a (2).png"]);
});

// ================================================================= passo 7 com ffmpeg

const SAMPLES = fs.mkdtempSync(path.join(os.tmpdir(), "extract-"));
const NUMBERED = path.join(SAMPLES, "numerado_30fps.mp4");
// vídeo de teste com o n.º do fotograma desenhado (testsrc2 mostra o contador)
execFileSync("ffmpeg", [
  "-hide_banner", "-loglevel", "error", "-y",
  "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30", "-t", "4",
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-g", "60", NUMBERED,
]);

function decodedFrame(n, out) {
  // referência: o fotograma n descodificado do vídeo inteiro, sem procura
  execFileSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-i", NUMBERED,
    "-vf", `select=eq(n\\,${n})`, "-frames:v", "1", "-c:v", "png", "-pix_fmt", "rgb24", out,
  ]);
}
const md5 = (f) => crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex");

test("REQ-EXTR-049 / 024: PNG idêntico, pixel a pixel, ao fotograma 60 (2,0 s a 30 fps), com a resolução original", async () => {
  const got = path.join(SAMPLES, "got.png");
  const ref = path.join(SAMPLES, "ref60.png");
  await extractFrame(NUMBERED, 2.0, { durationSec: 4, fps: 30, format: "png", outPath: got });
  decodedFrame(60, ref);
  assert.equal(md5(got), md5(ref));
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", got]));
  assert.equal(probe.streams[0].width, 1280);
  assert.equal(probe.streams[0].height, 720);
});

test("REQ-EXTR-049: JPEG com PSNR ≥ 40 dB face ao fotograma descodificado", async () => {
  const got = path.join(SAMPLES, "got.jpg");
  const ref = path.join(SAMPLES, "ref60b.png");
  await extractFrame(NUMBERED, 2.0, { durationSec: 4, fps: 30, format: "jpg", outPath: got });
  decodedFrame(60, ref);
  const out = execFileSync("ffmpeg", ["-hide_banner", "-i", got, "-i", ref, "-lavfi", "psnr", "-f", "null", "-"], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
  // o ffmpeg escreve o resultado no stderr; execFileSync só devolve o stdout, por isso repete
  const res = require("child_process").spawnSync("ffmpeg", ["-hide_banner", "-i", got, "-i", ref, "-lavfi", "psnr", "-f", "null", "-"], { encoding: "utf8" });
  const m = /average:([\d.]+|inf)/.exec(res.stderr);
  assert.ok(m, out);
  assert.ok(m[1] === "inf" || Number(m[1]) >= 40, `PSNR ${m[1]}`);
});

test("o fim do vídeo é o último fotograma (FA1/FA3 com o último instante no fim)", async () => {
  assert.ok(Math.abs(seekTime(4, 4, 30) - (4 - 1 / 30)) < 1e-9);
  const got = path.join(SAMPLES, "last.png");
  await extractFrame(NUMBERED, 4.0, { durationSec: 4, fps: 30, format: "png", outPath: got });
  const ref = path.join(SAMPLES, "ref119.png");
  decodedFrame(119, ref); // 4 s a 30 fps: fotogramas 0..119
  assert.equal(md5(got), md5(ref));
});

test("E5: vídeo danificado falha com erro de extração", async () => {
  const bad = path.join(SAMPLES, "bad.mp4");
  fs.writeFileSync(bad, crypto.randomBytes(50_000));
  await assert.rejects(
    extractFrame(bad, 1, { durationSec: 4, fps: 30, format: "png", outPath: path.join(SAMPLES, "x.png") }),
    (e) => e.code === "EXTRACT",
  );
});

// ================================================================= serviço de vídeo (worker)

function fakeStorage({ failUploadAt } = {}) {
  const uploads = [];
  const deleted = [];
  return {
    uploads,
    deleted,
    videoInternalUrl: async () => "file://ignorado",
    download: async (_url, out) => fs.copyFileSync(NUMBERED, out),
    uploadFrame: async (_o, _p, file, format) => {
      if (failUploadAt !== undefined && uploads.length === failUploadAt) {
        const e = new Error("img_storage em baixo");
        e.code = "STORAGE";
        throw e;
      }
      const key = `${crypto.randomUUID()}.${format}`;
      uploads.push(key);
      return { key, sha256: md5(file), size: fs.statSync(file).size };
    },
    deleteFrame: async (_o, _p, key) => deleted.push(key),
  };
}
const job = (over = {}) => ({
  jobId: "j1", ownerId: "o", projectId: "p", videoKey: "v.mp4",
  duration: 4, fps: 30, instants: [0, 1, 2, 3], format: "png", ...over,
});

test("passo 7: extrai todos os instantes e reporta o progresso, sem diminuir (RN13, REQ-EXTR-043)", async () => {
  const storage = fakeStorage();
  const msgs = [];
  const r = await processJob(job(), {
    storage, frames: { extractFrame }, publish: (m) => msgs.push(m), isCancelled: async () => false,
  });
  assert.equal(r, "done");
  const progress = msgs.filter((m) => m.type === "video-job-progress").map((m) => m.done);
  assert.deepEqual(progress, [0, 1, 2, 3, 4]);
  const done = msgs.at(-1);
  assert.equal(done.type, "video-job-done");
  assert.equal(done.frames.length, 4);
  assert.deepEqual(done.frames.map((f) => f.t), [0, 1, 2, 3]);
});

test("FA4: cancelado a meio não conclui e apaga os fotogramas já guardados", async () => {
  const storage = fakeStorage();
  const msgs = [];
  let calls = 0;
  const r = await processJob(job(), {
    storage, frames: { extractFrame }, publish: (m) => msgs.push(m), isCancelled: async () => ++calls > 3, // 1.ª consulta antes de descarregar
  });
  assert.equal(r, "cancelled");
  assert.equal(storage.uploads.length, 2);
  assert.deepEqual(storage.deleted.sort(), [...storage.uploads].sort());
  assert.ok(!msgs.some((m) => m.type === "video-job-done"));
});

test("FA4: cancelado ainda Em fila não descarrega o vídeo nem extrai nada", async () => {
  const storage = fakeStorage();
  let downloaded = false;
  storage.download = async () => { downloaded = true; };
  const msgs = [];
  const r = await processJob(job(), { storage, frames: { extractFrame }, publish: (m) => msgs.push(m), isCancelled: async () => true });
  assert.equal(r, "cancelled");
  assert.equal(downloaded, false);
  assert.deepEqual(msgs.map((m) => m.type), ["video-job-cancelled"]);
});

test("E4: armazenamento em baixo → falha com código STORAGE e limpa o que guardou", async () => {
  const storage = fakeStorage({ failUploadAt: 2 });
  const msgs = [];
  const r = await processJob(job(), {
    storage, frames: { extractFrame }, publish: (m) => msgs.push(m), isCancelled: async () => false,
  });
  assert.equal(r, "failed");
  assert.equal(msgs.at(-1).code, "STORAGE");
  assert.deepEqual(storage.deleted.sort(), [...storage.uploads].sort());
});

// ================================================================= serviço projects (trabalhos)

// Base de dados falsa em memória, com o que jobs.js usa
function fakeDb({ imgs = 0, videos = [{ _id: "v1", name: "ferias.mp4", file_key: "v.mp4", duration_s: 20, fps: 30 }] } = {}) {
  const jobsCol = [];
  let id = 0;
  const project = {
    _id: "p1", user_id: "o",
    imgs: Array.from({ length: imgs }, (_, i) => ({ og_uri: `./x/src/img${i}.png`, og_img_key: `k${i}` })),
    videos, version: 3,
  };
  const matches = (doc, q) =>
    Object.entries(q).every(([k, v]) => {
      if (k === "imgs") return doc.imgs.length === v.$size;
      if (v && typeof v === "object" && "$in" in v) return v.$in.includes(doc[k]);
      if (v && typeof v === "object" && "$ne" in v) return doc[k] !== v.$ne;
      if (k === "_id") return String(doc._id) === String(v);
      return doc[k] === v || String(doc[k]) === String(v);
    });
  const apply = (doc, upd) => {
    for (const [k, v] of Object.entries(upd.$set || {})) doc[k] = v;
    for (const k of Object.keys(upd.$unset || {})) delete doc[k];
    for (const [k, v] of Object.entries(upd.$max || {})) doc[k] = Math.max(doc[k] || 0, v);
    for (const [k, v] of Object.entries(upd.$push || {})) {
      if (v && v.$each) doc[k].push(...v.$each);
      else doc[k].push(v);
    }
    for (const [k, v] of Object.entries(upd.$inc || {})) doc[k] = (doc[k] || 0) + v;
    return doc;
  };
  const q = (v) => ({ exec: async () => v, lean: async () => v });
  const VideoJob = {
    rows: jobsCol,
    countDocuments: async (f) => jobsCol.filter((j) => matches(j, f)).length,
    create: async (doc) => {
      if (doc.active_key && jobsCol.some((j) => j.active_key === doc.active_key)) {
        const e = new Error("dup");
        e.code = 11000;
        throw e;
      }
      const row = { _id: `job${++id}`, done: 0, frames: [], image_names: [], ...doc };
      jobsCol.push(row);
      return row;
    },
    findById: (jid) => q(jobsCol.find((j) => j._id === String(jid)) || null),
    findOne: (f) => q(jobsCol.find((j) => matches(j, f)) || null),
    find: (f) => ({ lean: async () => jobsCol.filter((j) => matches(j, f)), sort: () => ({ limit: () => ({ lean: async () => jobsCol.filter((j) => matches(j, f)) }) }) }),
    findOneAndUpdate: (f, upd) => q((() => { const j = jobsCol.find((x) => matches(x, f)); return j ? apply(j, upd) : null; })()),
    updateOne: (f, upd) => q((() => { const j = jobsCol.find((x) => matches(x, f)); if (j) apply(j, upd); return {}; })()),
  };
  const ProjectModel = {
    project,
    findOne: (f) => q(matches(project, f) ? project : null),
    findOneAndUpdate: (f, upd) => q(matches(project, f) ? apply(project, upd) : null),
  };
  const Process = { active: 0, countDocuments: async () => Process.active };
  const quota = { reserved: 0, refunded: 0, available: 5 };
  const users = {
    getType: async (id) => (id === "anon" ? "anonymous" : id === "prem" ? "premium" : "free"),
    reserve: async () => (quota.available > 0 ? (quota.available--, quota.reserved++, true) : false),
    refund: async () => { quota.available++; quota.refunded++; },
  };
  const deletedImages = [];
  const sent = [];
  const notes = [];
  const jobs = makeJobs({
    VideoJob, ProjectModel, Process, users,
    storage: { deleteImage: async (_o, _p, key) => deletedImages.push(key) },
    queue: { sendJob: (m) => sent.push(m) },
    notify: (m) => notes.push(m),
  });
  return { jobs, VideoJob, ProjectModel, Process, quota, deletedImages, sent, notes, project };
}
const ctx = (over = {}) => ({
  ownerId: "o", projectId: "p1", videoId: "v1", callerId: "o",
  body: { mode: "step", start: 0, end: 4, step: 2, format: "png" }, ...over,
});
const frames3 = [0, 2, 4].map((t, index) => ({ key: `f${index}.png`, t, index, sha256: "x" }));

test("passos 5 e 6: reserva 1 operação e cria o trabalho Em fila (REQ-EXTR-018)", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  assert.equal(job.status, "queued");
  assert.equal(job.total, 3);
  assert.equal(db.quota.available, 4);
  assert.equal(db.sent.length, 1);
  assert.deepEqual(db.sent[0].instants, [0, 2, 4]);
});

test("passos 8 e 9: regista as imagens de uma vez, por ordem, com os nomes da RN6 (REQ-EXTR-025/026/028)", async () => {
  const db = fakeDb({ imgs: 2 });
  const job = await db.jobs.createExtract(ctx());
  await db.jobs.handleResult({ type: "video-job-progress", jobId: job._id, done: 1, total: 3, frame: frames3[0] });
  assert.equal(db.project.imgs.length, 2); // RN12: nada aparece a meio
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, frames: [frames3[2], frames3[0], frames3[1]] });
  assert.equal(db.project.imgs.length, 5);
  assert.deepEqual(
    db.project.imgs.slice(2).map((i) => path.basename(i.og_uri)),
    ["ferias_00-00-0.png", "ferias_00-02-0.png", "ferias_00-04-0.png"],
  );
  assert.equal(db.project.version, 4);
  assert.equal(db.VideoJob.rows[0].status, "done");
  assert.equal(db.quota.refunded, 0); // a operação fica consumida (REQ-EXTR-019)
  assert.ok(db.notes.some((n) => n.type === "project-op" && n.op.type === "IMAGES_ADDED"));
});

test("FA6 no registo: nome já existente no projeto recebe sufixo", async () => {
  const db = fakeDb();
  db.project.imgs.push({ og_uri: "./x/src/ferias_00-00-0.png" });
  const job = await db.jobs.createExtract(ctx());
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, frames: frames3 });
  assert.equal(path.basename(db.project.imgs[1].og_uri), "ferias_00-00-0 (1).png");
});

test("FA4 / REQ-EXTR-020/029: cancelar liberta a operação, apaga os fotogramas e não acrescenta imagens", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  await db.jobs.handleResult({ type: "video-job-progress", jobId: job._id, done: 1, total: 3, frame: frames3[0] });
  const c = await db.jobs.cancel("o", "p1", job._id);
  assert.equal(c.status, "cancelled");
  assert.equal(db.quota.available, 5);
  assert.deepEqual(db.deletedImages, ["f0.png"]);
  // resultado que chega depois do cancelamento é ignorado e limpo
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, frames: frames3 });
  assert.equal(db.project.imgs.length, 0);
  assert.ok(db.deletedImages.includes("f2.png"));
});

test("E4/E5: falha do serviço de vídeo passa a Falhou e liberta a operação", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  await db.jobs.handleResult({ type: "video-job-failed", jobId: job._id, code: "STORAGE" });
  assert.equal(db.VideoJob.rows[0].status, "failed");
  assert.equal(db.VideoJob.rows[0].error_message, MSG.E4);
  assert.equal(db.quota.available, 5);
});

test("RN1 / E3 / E6 / E7: anónimo, sem quota, Apply em curso, outro trabalho em curso", async () => {
  const db = fakeDb();
  await assert.rejects(db.jobs.createExtract(ctx({ callerId: "anon" })), (e) => e.body.code === "ANONYMOUS_NOT_ALLOWED");

  db.quota.available = 0;
  await assert.rejects(db.jobs.createExtract(ctx()), (e) => e.body.code === "NO_OPERATIONS" && /meia-noite/.test(e.body.error));
  db.quota.available = 5;

  db.Process.active = 1;
  await assert.rejects(db.jobs.createExtract(ctx()), (e) => e.body.error === MSG.E6);
  db.Process.active = 0;

  await db.jobs.createExtract(ctx());
  await assert.rejects(db.jobs.createExtract(ctx()), (e) => e.body.error === MSG.E7);
  assert.equal(db.quota.available, 4); // o segundo pedido não ficou com a operação
});

test("FA7: Premium não usa quota", async () => {
  const db = fakeDb();
  await db.jobs.createExtract(ctx({ callerId: "prem" }));
  assert.equal(db.quota.reserved, 0);
});

test("RN15: há extração em curso no projeto enquanto o trabalho está ativo", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  assert.equal(await db.jobs.extractionInProgress("p1"), true);
  await db.jobs.cancel("o", "p1", job._id);
  assert.equal(await db.jobs.extractionInProgress("p1"), false);
});

test("RN10 / REQ-EXTR-048: a vigilância passa a Falhou trabalhos parados", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  const row = db.VideoJob.rows[0];
  row.status = "processing";
  row.startedAt = new Date(Date.now() - 6 * 60_000); // 6 min > 5 min
  row.lastHeartbeat = new Date();
  await db.jobs.watchdog();
  assert.equal(row.status, "failed");
  assert.equal(row.error_code, "TIMEOUT");
  assert.equal(db.quota.available, 5);

  const job2 = await db.jobs.createExtract(ctx());
  const row2 = db.VideoJob.rows.find((r) => r._id === job2._id);
  row2.status = "processing";
  row2.startedAt = new Date();
  row2.lastHeartbeat = new Date(Date.now() - 100_000); // sem sinal há 100 s
  await db.jobs.watchdog();
  assert.equal(row2.error_code, "SERVICE_DOWN");
  assert.ok(job);
});

test("passo 2: a lista de trabalhos traz os limites do perfil de quem pede", async () => {
  const db = fakeDb();
  assert.equal((await db.jobs.listForProject("o", "p1", "o")).limits.maxFrames, 30);
  assert.equal((await db.jobs.listForProject("o", "p1", "prem")).limits.maxFrames, 300);
  assert.equal((await db.jobs.listForProject("o", "p1", "anon")).limits, null);
});

test("remover um vídeo: bloqueado só enquanto há extração desse vídeo", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  assert.equal(await db.jobs.extractionInProgressForVideo("p1", "v1"), true);
  assert.equal(await db.jobs.extractionInProgressForVideo("p1", "outro"), false);
  await db.jobs.cancel("o", "p1", job._id);
  assert.equal(await db.jobs.extractionInProgressForVideo("p1", "v1"), false);
});

test("REQ-EXTR-043: o sinal de vida volta a enviar o progresso enquanto está A processar", async () => {
  const db = fakeDb();
  const job = await db.jobs.createExtract(ctx());
  await db.jobs.handleResult({ type: "video-job-progress", jobId: job._id, done: 0, total: 3 });
  const before = db.notes.filter((n) => n.type === "video-job").length;
  await db.jobs.handleResult({ type: "video-job-heartbeat", jobId: job._id });
  const after = db.notes.filter((n) => n.type === "video-job");
  assert.equal(after.length, before + 1);
  assert.equal(after.at(-1).job.status, "processing");
});

test("REQ-EXTR-046: 3 extrações em simultâneo terminam todas, cada uma com os seus fotogramas", async () => {
  const runs = [1, 2, 3].map((n) => {
    const storage = fakeStorage();
    const msgs = [];
    return processJob(job({ jobId: `j${n}`, instants: [0, 1, 2] }), {
      storage, frames: { extractFrame }, publish: (m) => msgs.push(m), isCancelled: async () => false,
    }).then((r) => ({ r, msgs, storage }));
  });
  const results = await Promise.all(runs);
  for (const { r, msgs, storage } of results) {
    assert.equal(r, "done");
    assert.equal(msgs.at(-1).frames.length, 3);
    assert.equal(storage.uploads.length, 3);
  }
});
