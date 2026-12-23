// UC-VID-002, passo 6: leitura e validação do vídeo com ffprobe/ffmpeg.
// O ffprobe lê só os metadados e o ffmpeg descodifica apenas o primeiro segundo,
// por isso o tempo não depende do tamanho do ficheiro (A5, REQ-VID-CARREG-041).
// O ficheiro é lido diretamente do armazenamento, por um URL interno assinado.

const { execFile } = require("child_process");
const { errors } = require("./messages");

const TIMEOUT_MS = 30_000;

function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(
      cmd,
      args,
      { timeout: TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout, stderr) => resolve({ ok: !error, stdout, stderr }),
    );
  });
}

// JSON do ffprobe, ou null se o ficheiro não puder ser lido
async function probe(input) {
  const { ok, stdout } = await run("ffprobe", [
    "-v", "error",
    "-print_format", "json",
    "-show_format",
    "-show_streams",
    input,
  ]);
  if (!ok) return null;
  try {
    return JSON.parse(stdout);
  } catch (_) {
    return null;
  }
}

// REQ-VID-CARREG-020: o início do vídeo tem de poder ser descodificado
async function decodesStart(input) {
  const { ok, stderr } = await run("ffmpeg", [
    "-v", "error",
    "-xerror",
    "-t", "1",
    "-i", input,
    "-map", "0:v:0",
    "-f", "null",
    "-",
  ]);
  return ok && !String(stderr).trim();
}

function parseRate(rate) {
  if (typeof rate !== "string" || !rate.includes("/")) return null;
  const [n, d] = rate.split("/").map(Number);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0 || n === 0) return null;
  return Math.round((n / d) * 100) / 100;
}

// Valida o resultado do ffprobe (RN3, RN4) e devolve os metadados a registar no
// projeto (passo 7, REQ-VID-CARREG-024). Lança VideoUploadError (E3 ou E4).
function validateProbe(info, limits) {
  if (!info || !info.format || !Array.isArray(info.streams)) throw errors.unreadable();

  // RN3: contentor MP4 ou MOV (o ffprobe reporta ambos como "mov,mp4,m4a,...")
  const formatName = String(info.format.format_name || "");
  if (!formatName.split(",").some((f) => f === "mov" || f === "mp4")) throw errors.unreadable();

  // primeira faixa de vídeo que não seja uma capa (imagem anexada)
  const video = info.streams.find(
    (s) => s.codec_type === "video" && !(s.disposition && s.disposition.attached_pic),
  );
  if (!video || !limits.videoCodecs.includes(video.codec_name)) throw errors.unreadable();

  // o áudio é opcional, mas, se existir, tem de ser AAC
  const audios = info.streams.filter((s) => s.codec_type === "audio");
  if (audios.some((a) => !limits.audioCodecs.includes(a.codec_name))) throw errors.unreadable();

  const duration = Number(info.format.duration || video.duration);
  const width = Number(video.width);
  const height = Number(video.height);
  if (!(duration > 0) || !(width > 0) || !(height > 0)) throw errors.unreadable();

  const meta = {
    duration_s: Math.round(duration * 1000) / 1000,
    width,
    height,
    fps: parseRate(video.avg_frame_rate) || parseRate(video.r_frame_rate),
    has_audio: audios.length > 0,
  };

  // RN4: lado maior e lado menor, para aceitar vídeos verticais (1080 × 1920)
  const longSide = Math.max(width, height);
  const shortSide = Math.min(width, height);
  if (
    duration > limits.maxDurationSec ||
    longSide > limits.maxLongSide ||
    shortSide > limits.maxShortSide
  ) {
    throw errors.limits({ duration, width, height }, limits);
  }

  return meta;
}

module.exports = { probe, decodesStart, validateProbe, parseRate };
