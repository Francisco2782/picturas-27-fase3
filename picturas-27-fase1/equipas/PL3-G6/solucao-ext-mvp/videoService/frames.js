// UC-VID-003, passo 7: extração de um fotograma com ffmpeg.
//
// O "-ss" antes do "-i" faz uma procura exata: o ffmpeg salta para a imagem-chave
// anterior e descodifica até ao instante pedido, por isso o fotograma é o que está
// visível nesse instante (REQ-VID-EXTR-049), com a resolução original (REQ-024).

const { execFile } = require("child_process");
const fs = require("fs");

const TIMEOUT_MS = 60_000;

function run(args) {
  return new Promise((resolve) => {
    execFile("ffmpeg", args, { timeout: TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 }, (error, _out, stderr) =>
      resolve({ ok: !error, stderr: String(stderr || "") }),
    );
  });
}

// O último instante com imagem é a duração menos um fotograma: pedir exatamente o fim
// do vídeo (FA1, FA3: "o último no fim do intervalo") não devolveria nenhuma imagem.
function seekTime(seconds, durationSec, fps) {
  const frame = 1 / (fps > 0 ? fps : 25);
  const last = Math.max(0, durationSec - frame);
  return Math.min(Math.max(0, seconds), last);
}

/**
 * Extrai o fotograma do instante `seconds` de `input` para `outPath`.
 * format: "png" (sem perdas) ou "jpg" (qualidade alta, PSNR ≥ 40 dB, REQ-049).
 * Devolve true se o ficheiro foi criado.
 */
async function extractFrame(input, seconds, { durationSec, fps, format, outPath }) {
  // arredondado para baixo: arredondar para cima podia saltar para depois do último fotograma
  const t = (Math.floor(seekTime(seconds, durationSec, fps) * 1000) / 1000).toFixed(3);
  const codec =
    format === "png"
      ? ["-c:v", "png", "-pix_fmt", "rgb24"]
      : ["-c:v", "mjpeg", "-q:v", "2", "-pix_fmt", "yuvj420p"];
  const { ok, stderr } = await run([
    "-v", "error",
    "-ss", t,
    "-i", input,
    "-frames:v", "1",
    "-an",
    ...codec,
    "-y", outPath,
  ]);
  // a duração registada pode ser um pouco maior do que a do fluxo de vídeo (por ex.
  // quando o áudio é mais longo): nesse caso usa-se o último fotograma do vídeo
  let res = { ok, stderr };
  if (!written(outPath) && Number(t) >= durationSec - 1) {
    res = await run([
      "-v", "error", "-sseof", "-1", "-i", input, "-an", "-update", "1", ...codec, "-y", outPath,
    ]);
  }
  if (!res.ok || !written(outPath)) {
    const err = new Error(`ffmpeg falhou no instante ${t}s: ${res.stderr.trim().slice(0, 300)}`);
    err.code = "EXTRACT";
    throw err;
  }
  return true;
}

function written(f) {
  return fs.existsSync(f) && fs.statSync(f).size > 0;
}

module.exports = { extractFrame, seekTime };
