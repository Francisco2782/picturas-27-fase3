// Testes do UC-VID-001 (aplicar uma ferramenta a um intervalo de um vídeo) que não
// precisam do Docker.
//   node --test tests/video/*.test.js
// Precisam de Node >= 18, ffmpeg/ffprobe e Python 3 com o Pillow (as dependências das
// ferramentas de imagem que só servem para o RabbitMQ são simuladas se faltarem).

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync, spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "../..");
const apply = require(path.join(ROOT, "projects/video/apply"));
const { makeJobs } = require(path.join(ROOT, "projects/video/jobs"));
const { makeResults } = require(path.join(ROOT, "projects/video/results"));
const { processApplyJob, runApplyTool, probeResult } = require(path.join(ROOT, "videoService/apply-worker"));

const { getApplyLimits, planApply, resultName, MSG } = apply;
const free = () => getApplyLimits("free");
const premium = () => getApplyLimits("premium");
const v20 = { name: "ferias.mp4", duration_s: 20, fps: 30, width: 1920, height: 1080 };
const err = (fn) => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error("devia ter falhado");
};
const bright = (extra = {}) => ({ tool: "brightness", params: { brightness: 1.5 }, ...extra });

// ================================================================= passo 5 (regras)

test("RN2, RN12, RN21 e REQ-049: limites iniciais e alteráveis por configuração", () => {
  assert.equal(free().maxIntervalSec, 30);
  assert.equal(premium().maxIntervalSec, 300);
  assert.equal(free().jobTimeoutSec, 600);
  assert.equal(premium().jobTimeoutSec, 3600);
  assert.equal(free().queueTimeoutSec, 300);
  process.env.VIDEO_APPLY_MAX_INTERVAL_FREE_S = "10";
  try {
    assert.equal(err(() => planApply(bright({ start: 0, end: 12 }), v20, free())).body.code, "INTERVAL_TOO_LONG");
  } finally {
    delete process.env.VIDEO_APPLY_MAX_INTERVAL_FREE_S;
  }
});

test("passo 5: pedido válido; FA1 sem intervalo usa o vídeo inteiro (end = null)", () => {
  assert.deepEqual(planApply(bright({ start: 2, end: 5 }), v20, free()), {
    tool: "brightness", params: { brightness: 1.5 }, start: 2, end: 5, intervalSec: 3,
  });
  const whole = planApply(bright(), v20, free());
  assert.equal(whole.start, 0);
  assert.equal(whole.end, null);
  assert.equal(whole.intervalSec, 20);
});

test("E2 / REQ-007 e RN13: início ≥ fim, fora da duração, < 1 s ou sem resolução de 0,1 s", () => {
  for (const [start, end] of [[5, 5], [6, 5], [10, 25], [2, 2.5], [-1, 3], [2.05, 4]]) {
    const e = err(() => planApply(bright({ start, end }), v20, free()));
    assert.equal(e.body.code, "INVALID_INTERVAL", `${start}-${end}`);
    assert.equal(e.body.error, "Intervalo inválido. O vídeo tem a duração de 20 s e o intervalo mínimo é de 1 s.");
  }
  assert.ok(planApply(bright({ start: 2, end: 3 }), v20, free())); // exatamente 1 s
});

test("E3 / REQ-008: intervalo acima do limite do perfil (também no FA1), Premium só ao Registado", () => {
  const e = err(() => planApply(bright({ start: 0, end: 31 }), { ...v20, duration_s: 60 }, free()));
  assert.equal(e.body.error, "Este pedido excede o limite do seu plano: intervalo até 30 s. Defina um intervalo mais curto.");
  assert.equal(e.body.suggestPremium, true);
  assert.equal(err(() => planApply(bright(), { ...v20, duration_s: 45 }, free())).body.code, "INTERVAL_TOO_LONG");
  const long = { ...v20, duration_s: 600 };
  assert.ok(planApply(bright({ start: 0, end: 300 }), long, premium()));
  const p = err(() => planApply(bright({ start: 0, end: 301 }), long, premium()));
  assert.equal(p.body.error, "Este pedido excede o limite do seu plano: intervalo até 5 min. Defina um intervalo mais curto.");
  assert.equal(p.body.suggestPremium, false);
});

test("RN6 / REQ-003: só brilho, contraste, saturação e binarização", () => {
  for (const tool of ["brightness", "contrast", "saturation", "binarization"]) assert.ok(apply.VIDEO_TOOLS[tool]);
  for (const tool of ["rotate", "resize", "cut", "border", "watermark", "text_ai", undefined]) {
    assert.equal(err(() => planApply({ tool, params: {} }, v20, free())).body.code, "INVALID_TOOL");
  }
  assert.deepEqual(apply.toolsForClient().map((t) => t.id), ["brightness", "contrast", "saturation", "binarization"]);
});

test("REQ-004 / 039: parâmetros com os mesmos valores das imagens; fora deles é recusado", () => {
  assert.ok(planApply({ tool: "contrast", params: { contrastFactor: 0 } }, v20, free()));
  assert.ok(planApply({ tool: "saturation", params: { saturationFactor: 2 } }, v20, free()));
  assert.ok(planApply({ tool: "binarization", params: { threshold: 255 } }, v20, free()));
  for (const req of [
    { tool: "brightness", params: { brightness: 2.5 } },
    { tool: "brightness", params: { brightness: -0.1 } },
    { tool: "brightness", params: {} },
    { tool: "binarization", params: { threshold: 300 } },
    { tool: "binarization", params: { threshold: 12.5 } },
  ]) {
    assert.equal(err(() => planApply(req, v20, free())).body.code, "INVALID_PARAMS");
  }
});

test("E1 / REQ-034: vídeo sem metadados (não lido no carregamento) não pode ser processado", () => {
  const e = err(() => planApply(bright(), { name: "x.mp4", duration_s: 10 }, free()));
  assert.equal(e.status, 422);
  assert.equal(e.body.error, MSG.E1);
});

test("RN7 / REQ-021: o resultado é um vídeo novo MP4 com o nome da ferramenta", () => {
  assert.equal(resultName("ferias.mov", "brightness"), "ferias_brilho.mp4");
  assert.equal(resultName("a.b.mp4", "binarization"), "a.b_binarizacao.mp4");
});

// ================================================================= passos 8 e 9 (ffmpeg + ferramentas)

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "apply-"));

// As ferramentas importam módulos que só servem para o RabbitMQ (pika, pytz, dotenv);
// se não estiverem instalados nesta máquina, usam-se versões vazias (no contentor estão)
function pythonEnv() {
  // PYTHONDONTWRITEBYTECODE: não deixar pastas __pycache__ no repositório
  const env = { ...process.env, PICTURAS_TOOLS_DIR: path.join(ROOT, "Tools"), PYTHONDONTWRITEBYTECODE: "1" };
  const ok = spawnSync("python3", ["-c", "import pytz, dotenv, pika"]).status === 0;
  if (!ok) {
    const stubs = path.join(TMP, "pystubs");
    fs.mkdirSync(path.join(stubs, "pika"), { recursive: true });
    fs.writeFileSync(path.join(stubs, "pytz.py"), "utc = None\n");
    fs.writeFileSync(path.join(stubs, "dotenv.py"), "def load_dotenv(*a, **k):\n    return False\n");
    fs.writeFileSync(
      path.join(stubs, "pika", "__init__.py"),
      "class PlainCredentials:\n    def __init__(self, *a, **k): pass\n" +
        "class ConnectionParameters:\n    def __init__(self, *a, **k): pass\n" +
        "class BlockingConnection:\n    def __init__(self, *a, **k): raise RuntimeError('stub')\n",
    );
    fs.writeFileSync(path.join(stubs, "pika", "exchange_type.py"), "class ExchangeType:\n    direct = 'direct'\n");
    env.PYTHONPATH = stubs;
  }
  return env;
}
const PYENV = pythonEnv();

function makeVideo(name, { size = "640x360", seconds = 8, audio = true, ext = "mp4" } = {}) {
  const out = path.join(TMP, `${name}.${ext}`);
  const args = ["-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=size=${size}:rate=30`];
  if (audio) args.push("-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000");
  args.push("-t", String(seconds), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-g", "60");
  if (audio) args.push("-c:a", "aac", "-shortest");
  args.push(out);
  execFileSync("ffmpeg", args);
  return out;
}
const SRC = makeVideo("src");

async function applyTo(input, cfg, crf) {
  const output = path.join(TMP, `out-${crypto.randomUUID()}.mp4`);
  const env = { ...PYENV, ...(crf !== undefined ? { VIDEO_APPLY_CRF: String(crf) } : {}) };
  const progress = [];
  await withEnv(env, () => runApplyTool({ input, output, ...cfg }, { onProgress: (d, t) => progress.push([d, t]) }).promise);
  return { output, progress };
}
async function withEnv(env, fn) {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  try {
    return await fn();
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}

// PSNR de cada fotograma (ffmpeg, no formato do vídeo: yuv420p), de a contra b
function psnrPerFrame(a, b) {
  const stats = path.join(TMP, `psnr-${crypto.randomUUID()}.log`);
  execFileSync("ffmpeg", ["-v", "error", "-i", a, "-i", b, "-lavfi", `psnr=stats_file=${stats}`, "-f", "null", "-"]);
  return fs
    .readFileSync(stats, "utf8")
    .trim()
    .split("\n")
    .map((l) => {
      const v = /psnr_avg:(\S+)/.exec(l)[1];
      return v === "inf" ? 99 : Number(v);
    });
}
const inInterval = (i) => i >= 60 && i < 150; // [2,0 s; 5,0 s[ a 30 fps

const TOOLS = [
  ["brightness", { brightness: 1.5 }],
  ["contrast", { contrastFactor: 0.4 }],
  ["saturation", { saturationFactor: 0.2 }],
  ["binarization", { threshold: 128 }],
];

for (const [tool, params] of TOOLS) {
  test(`REQ-017 / 018 (${tool}): PSNR ≥ 40 dB dentro e fora do intervalo 2,0–5,0 s`, async () => {
    const cfg = { tool, params, start: 2, end: 5 };
    const { output } = await applyTo(SRC, cfg);
    // Referência do REQ-017: a mesma ferramenta, com os mesmos parâmetros, aplicada a cada
    // fotograma como imagem, e guardada sem perdas no formato do vídeo (yuv420p)
    const { output: ref } = await applyTo(SRC, cfg, 0);
    const vsRef = psnrPerFrame(output, ref);
    const vsOrig = psnrPerFrame(output, SRC);
    assert.equal(vsRef.length, 240);
    const inside = vsRef.filter((_, i) => inInterval(i));
    const outside = vsOrig.filter((_, i) => !inInterval(i));
    assert.equal(inside.length, 90);
    assert.ok(Math.min(...inside) >= 40, `dentro: ${Math.min(...inside)}`);
    assert.ok(Math.min(...outside) >= 40, `fora: ${Math.min(...outside)}`);
    // e a ferramenta foi mesmo aplicada: dentro do intervalo, o resultado difere do original
    assert.ok(Math.max(...vsOrig.filter((_, i) => inInterval(i))) < 35);
  });
}

test("REQ-019 / 056 / 057 / 058 / 059: duração, resolução, fps, áudio sem alterações e MP4 H.264", async () => {
  const { output, progress } = await applyTo(SRC, { tool: "brightness", params: { brightness: 0.6 }, start: 1, end: 3 });
  const meta = await probeResult(output);
  assert.ok(Math.abs(meta.duration_s - 8) <= 0.1);
  assert.equal(meta.width, 640);
  assert.equal(meta.height, 360);
  assert.equal(meta.fps, 30);
  assert.equal(meta.has_audio, true);
  const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", output]));
  const v = info.streams.find((s) => s.codec_type === "video");
  assert.equal(v.codec_name, "h264");
  assert.equal(v.pix_fmt, "yuv420p"); // reproduz-se no Chrome e no Firefox
  assert.match(info.format.format_name, /mp4/);
  // o áudio descodificado é igual, amostra a amostra
  const md5 = (f) => execFileSync("ffmpeg", ["-v", "error", "-i", f, "-map", "0:a", "-f", "md5", "-"]).toString().trim();
  assert.equal(md5(output), md5(SRC));
  // RN15 / REQ-024: progresso não decrescente, até 100 %
  const done = progress.map(([d]) => d);
  assert.deepEqual(done, [...done].sort((a, b) => a - b));
  assert.equal(progress.at(-1)[0], progress.at(-1)[1]);
});

test("REQ-058: sem áudio no original, sem áudio no resultado; REQ-020: MOV aceite", async () => {
  const mov = makeVideo("mudo", { audio: false, ext: "mov", seconds: 3 });
  const { output } = await applyTo(mov, { tool: "contrast", params: { contrastFactor: 1.5 }, start: 0, end: 1 });
  const meta = await probeResult(output);
  assert.equal(meta.has_audio, false);
  assert.ok(Math.abs(meta.duration_s - 3) <= 0.1);
});

test("FA1: sem fim definido, a ferramenta aplica-se até ao último fotograma", async () => {
  const short = makeVideo("curto", { seconds: 2 });
  const { output } = await applyTo(short, { tool: "binarization", params: { threshold: 128 }, start: 0, end: null });
  const vsOrig = psnrPerFrame(output, short);
  assert.equal(vsOrig.length, 60);
  assert.ok(Math.max(...vsOrig) < 35); // todos os fotogramas foram binarizados
});

test("E5: vídeo danificado faz o processamento falhar sem deixar resultado", async () => {
  const bad = path.join(TMP, "bad.mp4");
  fs.writeFileSync(bad, crypto.randomBytes(40_000));
  const output = path.join(TMP, "bad-out.mp4");
  await assert.rejects(
    withEnv(PYENV, () => runApplyTool({ input: bad, output, tool: "brightness", params: { brightness: 1.2 }, start: 0, end: 1 }).promise),
  );
});

// ================================================================= serviço de vídeo (trabalho)

function fakeStorage({ failUpload } = {}) {
  const st = {
    uploaded: [],
    deleted: [],
    videoInternalUrl: async () => "x",
    download: async (_u, out) => fs.copyFileSync(SRC, out),
    uploadVideoFile: async (_o, _p, file) => {
      if (failUpload) {
        const e = new Error("img_storage em baixo");
        e.code = "STORAGE";
        throw e;
      }
      const key = `${crypto.randomUUID()}.mp4`;
      st.uploaded.push({ key, size: fs.statSync(file).size });
      return { key, size: fs.statSync(file).size, sha256: "abc" };
    },
    deleteVideo: async (_o, _p, key) => st.deleted.push(key),
  };
  return st;
}
const applyJob = (over = {}) => ({
  jobId: "a1", type: "apply", ownerId: "o", projectId: "p", videoKey: "v.mp4",
  tool: "brightness", params: { brightness: 1.3 }, start: 2, end: 5, total: 240, ...over,
});

test("passos 8 a 10: processa, avisa que está a guardar (RN20) e devolve o resultado", async () => {
  const storage = fakeStorage();
  const msgs = [];
  const r = await withEnv(PYENV, () =>
    processApplyJob(applyJob(), { storage, publish: (m) => msgs.push(m), isCancelled: async () => false }),
  );
  assert.equal(r, "done");
  const types = msgs.map((m) => m.type);
  assert.equal(types[0], "video-job-progress");
  assert.ok(types.indexOf("video-job-saving") < types.indexOf("video-job-done"));
  const done = msgs.at(-1);
  assert.equal(done.result.key, storage.uploaded[0].key);
  assert.equal(done.result.width, 640);
  assert.equal(done.result.has_audio, true);
});

test("FA2 / RN17: cancelado a meio interrompe o processamento e não guarda nada", async () => {
  const long = makeVideo("longo", { seconds: 30 });
  const storage = fakeStorage();
  storage.download = async (_u, out) => fs.copyFileSync(long, out);
  const msgs = [];
  let calls = 0;
  const t0 = Date.now();
  const r = await withEnv(PYENV, () =>
    processApplyJob(applyJob({ start: 0, end: 30, total: 900 }), {
      storage,
      publish: (m) => msgs.push(m),
      isCancelled: async () => ++calls > 2, // pedido de cancelamento logo no início
      cancelPollMs: 200,
    }),
  );
  assert.equal(r, "cancelled");
  assert.ok(Date.now() - t0 < 10_000);
  assert.equal(storage.uploaded.length, 0);
  assert.ok(!msgs.some((m) => m.type === "video-job-saving" || m.type === "video-job-done"));
});

test("E5: armazenamento em baixo ao guardar → falha e nada fica guardado", async () => {
  const storage = fakeStorage({ failUpload: true });
  const msgs = [];
  const r = await withEnv(PYENV, () =>
    processApplyJob(applyJob({ start: 0, end: 1 }), { storage, publish: (m) => msgs.push(m), isCancelled: async () => false }),
  );
  assert.equal(r, "failed");
  assert.equal(msgs.at(-1).code, "STORAGE");
});

// ================================================================= serviço projects (trabalhos)

function fakeDb({ videos = [{ _id: "v1", name: "ferias.mp4", file_key: "v.mp4", duration_s: 20, fps: 30, width: 1920, height: 1080 }] } = {}) {
  const rows = [];
  let id = 0;
  const project = { _id: "p1", user_id: "o", imgs: [], videos: [...videos], version: 3 };
  const matches = (doc, q) =>
    Object.entries(q).every(([k, v]) => {
      if (v && typeof v === "object" && "$in" in v) return v.$in.includes(doc[k]);
      if (v && typeof v === "object" && "$ne" in v) return doc[k] !== v.$ne;
      return String(doc[k]) === String(v);
    });
  const apply_ = (doc, upd) => {
    for (const [k, v] of Object.entries(upd.$set || {})) doc[k] = v;
    for (const k of Object.keys(upd.$unset || {})) delete doc[k];
    for (const [k, v] of Object.entries(upd.$max || {})) doc[k] = Math.max(doc[k] || 0, v);
    return doc;
  };
  const q = (v) => ({ exec: async () => v, lean: async () => v });
  const VideoJob = {
    rows,
    countDocuments: async (f) => rows.filter((j) => matches(j, f)).length,
    create: async (doc) => {
      if (doc.active_key && rows.some((j) => j.active_key === doc.active_key)) {
        const e = new Error("dup");
        e.code = 11000;
        throw e;
      }
      const row = { _id: `job${++id}`, done: 0, frames: [], image_names: [], saving: false, ...doc };
      rows.push(row);
      return row;
    },
    findById: (jid) => q(rows.find((j) => j._id === String(jid)) || null),
    findOne: (f) => q(rows.find((j) => matches(j, f)) || null),
    find: (f) => ({ lean: async () => rows.filter((j) => matches(j, f)), sort: () => ({ limit: () => ({ lean: async () => rows.filter((j) => matches(j, f)) }) }) }),
    findOneAndUpdate: (f, upd) => q((() => { const j = rows.find((x) => matches(x, f)); return j ? apply_(j, upd) : null; })()),
    updateOne: (f, upd) => q((() => { const j = rows.find((x) => matches(x, f)); if (j) apply_(j, upd); return {}; })()),
  };
  const ProjectModel = { findOne: (f) => q(matches(project, f) ? project : null) };
  const quota = { available: 5, reserved: 0 };
  const users = {
    getType: async (uid) => (uid === "anon" ? "anonymous" : uid === "prem" ? "premium" : "free"),
    reserve: async () => (quota.available > 0 ? (quota.available--, quota.reserved++, true) : false),
    refund: async () => { quota.available++; },
  };
  const sent = [];
  const notes = [];
  const reg = { space: true, registered: [], discarded: [] };
  const results = {
    register: async (job, result) => {
      if (!reg.space) return { error: "NO_SPACE" };
      const video = { _id: "nv1", name: resultName(job.video_name, job.tool), file_key: result.key };
      reg.registered.push(video);
      project.videos.push(video);
      return { video, version: ++project.version };
    },
    discard: async (_job, result) => reg.discarded.push(result.key),
    unregister: async () => {},
  };
  const svc = { up: true };
  const jobs = makeJobs({
    VideoJob, ProjectModel, Process: { countDocuments: async () => 0 }, users,
    storage: { deleteImage: async () => {} },
    queue: { sendJob: (m) => sent.push(m), toolsAvailable: async () => svc.up },
    notify: (m) => notes.push(m),
    results,
  });
  return { jobs, VideoJob, quota, sent, notes, reg, svc, project };
}
const actx = (over = {}) => ({
  ownerId: "o", projectId: "p1", videoId: "v1", callerId: "o",
  body: { tool: "brightness", params: { brightness: 1.5 }, start: 2, end: 5 }, ...over,
});
const result = { key: "r.mp4", size: 1000, sha256: "s", duration_s: 20, width: 1920, height: 1080, fps: 30, has_audio: true };

test("passos 6 e 7 / REQ-050 / 015: reserva 1 operação e cria o trabalho Em fila", async () => {
  const db = fakeDb();
  const job = await db.jobs.createApply(actx());
  assert.equal(job.status, "queued");
  assert.equal(job.type, "apply");
  assert.equal(db.quota.available, 4);
  assert.deepEqual(
    { tool: db.sent[0].tool, start: db.sent[0].start, end: db.sent[0].end, type: db.sent[0].type },
    { tool: "brightness", start: 2, end: 5, type: "apply" },
  );
});

test("passo 10 / REQ-013, 021, 023: resultado registado como vídeo novo, operação consumida, aviso", async () => {
  const db = fakeDb();
  const job = await db.jobs.createApply(actx());
  await db.jobs.handleResult({ type: "video-job-progress", jobId: job._id, done: 120, total: 600 });
  assert.equal(db.VideoJob.rows[0].total, 600);
  await db.jobs.handleResult({ type: "video-job-saving", jobId: job._id });
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, result });
  const row = db.VideoJob.rows[0];
  assert.equal(row.status, "done");
  assert.equal(row.result_name, "ferias_brilho.mp4");
  assert.equal(db.quota.available, 4); // consumida, não devolvida
  assert.equal(db.project.videos.length, 2); // o original mantém-se (RN7)
  assert.ok(db.notes.some((n) => n.type === "project-op" && n.op.type === "VIDEO_ADDED"));
  assert.ok(db.notes.some((n) => n.type === "video-job" && n.job.status === "done"));
});

test("E7 / REQ-036: sem espaço para o resultado → Falhou, ficheiro apagado, operação devolvida", async () => {
  const db = fakeDb();
  db.reg.space = false;
  const job = await db.jobs.createApply(actx());
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, result });
  const row = db.VideoJob.rows[0];
  assert.equal(row.status, "failed");
  assert.equal(row.error_message, "Não tem espaço suficiente para guardar o vídeo resultante.");
  assert.deepEqual(db.reg.discarded, ["r.mp4"]);
  assert.equal(db.quota.available, 5);
});

test("FA2 / REQ-027 / 037: cancelar antes de guardar → Cancelado, operação devolvida", async () => {
  const db = fakeDb();
  const job = await db.jobs.createApply(actx());
  const c = await db.jobs.cancel("o", "p1", job._id);
  assert.equal(c.status, "cancelled");
  assert.equal(db.quota.available, 5);
  // resultado que chegue depois é apagado e não entra no projeto
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, result });
  assert.equal(db.project.videos.length, 1);
  assert.deepEqual(db.reg.discarded, ["r.mp4"]);
});

test("RN20 / REQ-054: cancelar depois de começar a guardar, ou já terminado, é recusado", async () => {
  const db = fakeDb();
  const job = await db.jobs.createApply(actx());
  await db.jobs.handleResult({ type: "video-job-saving", jobId: job._id });
  await assert.rejects(db.jobs.cancel("o", "p1", job._id), (e) => e.body.error === "O processamento já terminou.");
  assert.equal(db.VideoJob.rows[0].status, "queued");
  await db.jobs.handleResult({ type: "video-job-done", jobId: job._id, result });
  await assert.rejects(db.jobs.cancel("o", "p1", job._id), (e) => e.body.error === "O processamento já terminou.");
});

test("E5 / REQ-032: falha do serviço → Falhou com a mensagem da E5 e operação devolvida", async () => {
  const db = fakeDb();
  const job = await db.jobs.createApply(actx());
  await db.jobs.handleResult({ type: "video-job-failed", jobId: job._id, code: "DECODE" });
  assert.equal(db.VideoJob.rows[0].error_message, "O processamento falhou. Tente novamente.");
  assert.equal(db.quota.available, 5);
});

test("RN1, E4, E6, E8 (RN10, contando as extrações), FA5", async () => {
  const db = fakeDb();
  await assert.rejects(db.jobs.createApply(actx({ callerId: "anon" })), (e) => e.body.code === "ANONYMOUS_NOT_ALLOWED");

  db.svc.up = false; // E6: serviço de vídeo sem instâncias
  await assert.rejects(db.jobs.createApply(actx()), (e) => e.body.error === "Esta ferramenta está temporariamente indisponível.");
  assert.equal(db.quota.available, 5); // não chegou a reservar
  db.svc.up = true;

  db.quota.available = 0; // E4
  await assert.rejects(db.jobs.createApply(actx()), (e) => e.body.code === "NO_OPERATIONS" && /meia-noite/.test(e.body.error) && e.body.suggestPremium);
  db.quota.available = 5;

  // E8: já tem uma extração de fotogramas (UC-VID-003) em curso
  await db.jobs.createExtract({ ownerId: "o", projectId: "p1", videoId: "v1", callerId: "o", body: { mode: "single", at: 1, format: "png" } });
  await assert.rejects(db.jobs.createApply(actx()), (e) => e.body.error === "Aguarde a conclusão do processamento de vídeo em curso.");

  const before = db.quota.reserved;
  await db.jobs.createApply(actx({ callerId: "prem" })); // FA5: Premium sem quota
  assert.equal(db.quota.reserved, before);
});

test("RN12 / RN21 / REQ-033, 044, 055: vigilância por perfil, serviço parado e tempo em fila", async () => {
  const db = fakeDb();
  const mk = async (callerId, patch) => {
    const j = await db.jobs.createApply(actx({ callerId }));
    Object.assign(db.VideoJob.rows.find((r) => r._id === j._id), patch);
    return db.VideoJob.rows.find((r) => r._id === j._id);
  };
  const ago = (min) => new Date(Date.now() - min * 60_000);
  const freeLong = await mk("u1", { status: "processing", startedAt: ago(11), lastHeartbeat: new Date() });
  const premOk = await mk("prem", { status: "processing", startedAt: ago(11), lastHeartbeat: new Date() });
  const stopped = await mk("u2", { status: "processing", startedAt: ago(1), lastHeartbeat: ago(2) });
  const queued = await mk("u3", { createdAt: ago(6) });
  await db.jobs.watchdog();
  assert.equal(freeLong.status, "failed");
  assert.equal(freeLong.error_code, "TIMEOUT");
  assert.equal(premOk.status, "processing"); // Premium: 60 min
  assert.equal(stopped.error_code, "SERVICE_DOWN");
  assert.equal(queued.error_code, "QUEUE_TIMEOUT");
});

test("UC-VID-003 RN15 não é afetado: um trabalho de vídeo não bloqueia o Apply das imagens", async () => {
  const db = fakeDb();
  await db.jobs.createApply(actx());
  assert.equal(await db.jobs.extractionInProgress("p1"), false);
  assert.equal(await db.jobs.activeJobForVideo("p1", "v1"), "apply"); // remoção do vídeo bloqueada
});

test("listForProject: ferramentas e limite do intervalo de quem pede (passos 2 a 4)", async () => {
  const db = fakeDb();
  const free_ = await db.jobs.listForProject("o", "p1", "o");
  assert.equal(free_.apply.maxIntervalSec, 30);
  assert.equal(free_.apply.tools.length, 4);
  assert.equal((await db.jobs.listForProject("o", "p1", "prem")).apply.maxIntervalSec, 300);
  assert.equal((await db.jobs.listForProject("o", "p1", "anon")).apply, null);
});

// ================================================================= registo do resultado

test("REQ-040 / E7 e nome único: o resultado conta para o espaço do dono", async () => {
  const project = { _id: "p1", user_id: "o", videos: [{ name: "ferias_brilho.mp4", size: 100 }], version: 1 };
  const uploads = [];
  const deleted = [];
  let free_ = 5000;
  const deps = {
    ProjectModel: {
      findOne: () => ({ lean: async () => project }),
      findOneAndUpdate: (_f, upd) => ({
        exec: async () => {
          project.videos.push(upd.$push.videos);
          project.version++;
          return project;
        },
      }),
      updateOne: () => ({ exec: async () => ({}) }),
    },
    VideoUpload: {
      create: async (doc) => (uploads.push(doc), { _id: "u1", ...doc }),
      deleteOne: async () => uploads.pop(),
    },
    users: { getType: async () => "free" },
    toObjectId: (x) => x,
    newId: () => "new",
    deleteVideo: async (_o, _p, k) => deleted.push(k),
    space: { reserve: async (_id, _o, bytes) => (bytes <= free_ ? { ok: true } : { ok: false, availableBytes: free_ }) },
  };
  const results = makeResults(deps);
  const job = { _id: "j", owner_id: "o", project_id: "p1", video_id: "v1", video_name: "ferias.mp4", tool: "brightness", requester_id: "o", params: { brightness: 1.2 }, start_s: 2, end_s: 5 };
  const r = await results.register(job, { key: "k.mp4", size: 1000, sha256: "s", duration_s: 20 });
  assert.equal(r.video.name, "ferias_brilho (1).mp4"); // RN9 do UC-VID-002
  assert.equal(r.video.source.tool, "brightness");
  assert.equal(uploads.length, 0); // a reserva passou a espaço usado
  free_ = 10;
  assert.deepEqual(await results.register(job, { key: "k2.mp4", size: 1000 }), { error: "NO_SPACE" });
});

test("E5: se a codificação falhar a meio, o processamento termina com erro e não fica parado", async () => {
  // a pasta de saída não existe: o codificador termina logo e o descodificador tem de ser parado
  const t0 = Date.now();
  await assert.rejects(
    withEnv(PYENV, () =>
      runApplyTool({ input: SRC, output: path.join(TMP, "nao-existe", "x.mp4"), tool: "brightness", params: { brightness: 1.2 }, start: 0, end: 1 }).promise,
    ),
    (e) => e.code === "TOOL",
  );
  assert.ok(Date.now() - t0 < 20_000);
});
