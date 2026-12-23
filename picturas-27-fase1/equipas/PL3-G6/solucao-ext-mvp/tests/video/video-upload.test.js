// Testes do UC-VID-002 (fatia 2) que não precisam do Docker.
// Precisam de Node >= 18 e de ffmpeg/ffprobe (com libx264, libx265 e aac):
//
//   node --test tests/video/*.test.js
//
// Testam os módulos puros do serviço projects (limites, validação com ffprobe,
// mensagens, reserva de espaço, limpeza) e do img_storage (verificação do checksum).

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "../..");
const P = (m) => require(path.join(ROOT, "projects/video", m));

const { getVideoLimits, MB } = P("limits");
const { validateProbe, probe, decodesStart } = P("probe");
const { errors, MSG } = P("messages");
const { makeSpace } = P("space");
const { sweepOnce } = P("sweeper");
const { PartHasher, etagMatches } = require(path.join(ROOT, "imageStorageService/services/partHasher"));

// ------------------------------------------------------------------ amostras

const SAMPLES =
  process.env.VIDEO_SAMPLES || fs.mkdtempSync(path.join(os.tmpdir(), "video-samples-"));
if (!fs.existsSync(path.join(SAMPLES, "ok_h264_aac.mp4"))) {
  execFileSync(path.join(__dirname, "make-samples.sh"), [SAMPLES], { stdio: "ignore" });
}
const S = (n) => path.join(SAMPLES, n);
const free = () => getVideoLimits("free");
const premium = () => getVideoLimits("premium");

// ================================================================= limites (RN2, RN4, RN5, RN7)

test("limites por plano com os valores do caso de uso", () => {
  assert.equal(free().maxFileBytes, 200 * MB);
  assert.equal(premium().maxFileBytes, 1024 * MB);
  assert.equal(free().maxDurationSec, 600);
  assert.equal(premium().maxDurationSec, 3600);
  assert.equal(free().spaceBytes, 1024 * MB);
  assert.equal(premium().spaceBytes, 20480 * MB);
  assert.equal(free().maxFilesPerRequest, 5);
  assert.equal(getVideoLimits("anonymous"), null); // RN1
});

test("REQ-057: limites alteráveis por configuração", () => {
  process.env.VIDEO_MAX_SIZE_FREE_MB = "100";
  process.env.VIDEO_MAX_DURATION_FREE_MIN = "0.5";
  try {
    assert.equal(free().maxFileBytes, 100 * MB);
    assert.equal(free().maxDurationSec, 30);
  } finally {
    delete process.env.VIDEO_MAX_SIZE_FREE_MB;
    delete process.env.VIDEO_MAX_DURATION_FREE_MIN;
  }
});

// ================================================================= passo 6 (E3, E4)

test("REQ-019/022/024: MP4 e MOV H.264+AAC aceites, com metadados", async () => {
  for (const f of ["ok_h264_aac.mp4", "ok_h264_aac.mov"]) {
    const meta = validateProbe(await probe(S(f)), free());
    assert.equal(meta.width, 640);
    assert.equal(meta.height, 360);
    assert.equal(meta.fps, 25);
    assert.equal(meta.has_audio, true);
    assert.ok(Math.abs(meta.duration_s - 3) < 0.2);
    assert.equal(await decodesStart(S(f)), true);
  }
});

test("REQ-019: H.264 sem áudio é aceite", async () => {
  const meta = validateProbe(await probe(S("ok_sem_audio.mp4")), free());
  assert.equal(meta.has_audio, false);
});

test("REQ-022: vídeo vertical 1080×1920 é aceite", async () => {
  const meta = validateProbe(await probe(S("ok_vertical_1080x1920.mp4")), free());
  assert.deepEqual([meta.width, meta.height], [1080, 1920]);
});

test("REQ-019: H.265 e áudio não AAC são rejeitados com a mensagem da E3", async () => {
  for (const f of ["bad_h265.mp4", "bad_mp3_audio.mp4"]) {
    assert.throws(
      () => validateProbe(null, free()),
      (e) => e.status === 422 && e.body.code === "UNREADABLE",
    );
    const info = await probe(S(f));
    assert.throws(
      () => validateProbe(info, free()),
      (e) => e.status === 422 && e.body.error === MSG.E3,
      f,
    );
  }
});

test("REQ-020: ficheiro estragado, cortado ou AVI renomeado é rejeitado (E3)", async () => {
  const avi = path.join(os.tmpdir(), "avi-renomeado.mp4");
  fs.copyFileSync(S("bad_container.avi"), avi);
  for (const f of [S("bad_random.mp4"), S("bad_truncated.mp4"), avi]) {
    const info = await probe(f);
    assert.throws(() => validateProbe(info, free()), (e) => e.body.code === "UNREADABLE", f);
  }
});

test("REQ-022/023: 2560×1440 rejeitado (E4) sem sugerir Premium", async () => {
  const info = await probe(S("bad_2560x1440.mp4"));
  assert.throws(
    () => validateProbe(info, free()),
    (e) =>
      e.body.code === "VIDEO_LIMITS" &&
      e.body.suggestPremium === false &&
      e.body.error === "O vídeo tem 0:01 / 2560 × 1440 e o seu plano permite até 10:00 / 1920 × 1080.",
  );
});

test("REQ-021/023: duração acima do limite (E4) sugere Premium só ao Registado", async () => {
  const info = await probe(S("ok_12s.mp4"));
  const curto = (l) => ({ ...l, maxDurationSec: 10 });
  assert.throws(() => validateProbe(info, curto(free())), (e) => e.body.suggestPremium === true);
  assert.throws(() => validateProbe(info, curto(premium())), (e) => e.body.suggestPremium === false);
  assert.ok(validateProbe(info, free())); // 12 s cabe nos 10 min
});

// ================================================================= mensagens (E2, E5)

test("E2 e E5 com o texto do caso de uso; Premium só se o dono for Registado", () => {
  const e2 = errors.tooLarge(300 * MB, free());
  assert.equal(e2.status, 413);
  assert.equal(e2.body.error, "O ficheiro tem 300 MB e o limite do seu plano é de 200 MB.");
  assert.equal(e2.body.suggestPremium, true);
  assert.equal(errors.tooLarge(2000 * MB, premium()).body.suggestPremium, false);

  const e5 = errors.noSpace(150 * MB, 124 * MB, free());
  assert.equal(e5.status, 507);
  assert.equal(e5.body.error, "Não tem espaço suficiente: este vídeo ocupa 150 MB e tem 124 MB disponíveis.");
});

// ================================================================= espaço e reserva (RN13)

// Modelos falsos em memória, só com o que o módulo space usa
function fakeModels({ videosOfOwner = [] } = {}) {
  const uploads = [];
  let nextId = 1;
  const id = () => ({ n: nextId++, toString() { return String(this.n); } });
  const cmp = (a, b) => a.n - b.n;

  const matches = (u, m) => {
    if (m.owner_id !== undefined && u.owner_id !== m.owner_id) return false;
    if (m.reserved !== undefined && u.reserved !== m.reserved) return false;
    if (m._id && m._id.$ne && u._id === m._id.$ne) return false;
    if (m.$or) {
      return m.$or.some((c) =>
        c.reservedAt && c.reservedAt.$lt
          ? u.reservedAt < c.reservedAt.$lt
          : u.reservedAt?.getTime() === c.reservedAt.getTime() && cmp(u._id, c._id.$lt) < 0,
      );
    }
    return true;
  };

  const VideoUpload = {
    uploads,
    add(doc) {
      const u = { _id: id(), reserved: false, bytes: 0, reservedAt: null, ...doc };
      uploads.push(u);
      return u;
    },
    aggregate: async ([{ $match }]) => {
      const total = uploads.filter((u) => matches(u, $match)).reduce((s, u) => s + u.bytes, 0);
      return total ? [{ total }] : [];
    },
    updateOne: (q, { $set }) => ({
      exec: async () => Object.assign(uploads.find((u) => u._id === q._id), $set),
    }),
  };
  const ProjectModel = {
    aggregate: async () => {
      const total = videosOfOwner.reduce((s, v) => s + v, 0);
      return total ? [{ total }] : [];
    },
  };
  return { ProjectModel, VideoUpload, toObjectId: (x) => x };
}

test("REQ-004: espaço disponível = limite - usado - reservado", async () => {
  const m = fakeModels({ videosOfOwner: [300 * MB] });
  m.VideoUpload.add({ owner_id: "o", reserved: true, bytes: 50 * MB });
  const space = makeSpace(m);
  const u = await space.usage("o", free());
  assert.equal(u.usedBytes, 300 * MB);
  assert.equal(u.reservedBytes, 50 * MB);
  assert.equal(u.availableBytes, (1024 - 350) * MB);
});

test("REQ-058: de dois carregamentos simultâneos que não cabem, o segundo é rejeitado", async () => {
  // dono Registado com 900 MB usados e dois carregamentos de 80 MB (critério do REQ-058)
  const m = fakeModels({ videosOfOwner: [900 * MB] });
  const space = makeSpace(m);
  const a = m.VideoUpload.add({ owner_id: "o" });
  const b = m.VideoUpload.add({ owner_id: "o" });

  const ra = await space.reserve(a._id, "o", 80 * MB, free());
  const rb = await space.reserve(b._id, "o", 80 * MB, free());
  assert.equal(ra.ok, true);
  assert.equal(rb.ok, false);
  assert.ok(rb.availableBytes < 80 * MB);
  assert.equal(b.reserved, false); // REQ-060: a reserva rejeitada é libertada
  assert.equal(a.reserved, true);
});

test("REQ-060: libertar a reserva devolve o espaço", async () => {
  const m = fakeModels({ videosOfOwner: [900 * MB] });
  const space = makeSpace(m);
  const a = m.VideoUpload.add({ owner_id: "o" });
  await space.reserve(a._id, "o", 80 * MB, free());
  assert.equal((await space.usage("o", free())).reservedBytes, 80 * MB);
  await space.release(a._id);
  assert.equal((await space.usage("o", free())).reservedBytes, 0);
  assert.equal((await space.usage("o", free())).usedBytes, 900 * MB);
});

// ================================================================= checksum (REQ-054)

function awsEtag(buf, partSize) {
  if (buf.length <= partSize) return crypto.createHash("md5").update(buf).digest("hex");
  const md5s = [];
  for (let i = 0; i < buf.length; i += partSize) {
    md5s.push(crypto.createHash("md5").update(buf.subarray(i, i + partSize)).digest());
  }
  return crypto.createHash("md5").update(Buffer.concat(md5s)).digest("hex") + `-${md5s.length}`;
}

test("REQ-054: o checksum calculado na receção corresponde ao ETag do S3", () => {
  const part = 1024; // parte pequena para o teste; no serviço são 8 MB
  for (const size of [10, 1024, 1025, 5000, 4096]) {
    const data = crypto.randomBytes(size);
    const h = new PartHasher(part);
    // pedaços de tamanho irregular, como chegam pela rede
    for (let i = 0; i < size; ) {
      const n = 1 + Math.floor(Math.random() * 700);
      h.update(data.subarray(i, i + n));
      i += n;
    }
    const r = h.finish();
    assert.equal(r.bytes, size);
    assert.equal(r.sha256, crypto.createHash("sha256").update(data).digest("hex"));
    assert.ok(etagMatches(`"${awsEtag(data, part)}"`, r), `size ${size}`);
    // um byte diferente no armazenamento já não corresponde
    const other = Buffer.from(data);
    other[0] ^= 1;
    assert.equal(etagMatches(awsEtag(other, part), r), false);
  }
});

// ================================================================= limpeza (REQ-048)

test("REQ-048: a limpeza apaga carregamentos parados e mantém os ativos", async () => {
  const now = Date.now();
  const rows = [
    { _id: 1, owner_id: "o", project_id: "p", file_name: "velho.mp4", lastActivity: new Date(now - 60 * 60_000) },
    { _id: 2, owner_id: "o", project_id: "p", file_name: "ativo.mp4", lastActivity: new Date(now - 60_000) },
  ];
  const deleted = [];
  const VideoUpload = {
    find: (q) => ({ lean: async () => rows.filter((r) => r.lastActivity < q.lastActivity.$lt) }),
    deleteOne: async ({ _id }) => rows.splice(rows.findIndex((r) => r._id === _id), 1),
  };
  const n = await sweepOnce({ VideoUpload, deleteVideo: async (o, p, f) => deleted.push(f) }, now);
  assert.equal(n, 1);
  assert.deepEqual(deleted, ["velho.mp4"]);
  assert.deepEqual(rows.map((r) => r.file_name), ["ativo.mp4"]);
});
