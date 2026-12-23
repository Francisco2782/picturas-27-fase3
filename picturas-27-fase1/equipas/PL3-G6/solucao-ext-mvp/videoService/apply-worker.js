// UC-VID-001: processamento de um trabalho de aplicação de uma ferramenta a um vídeo.
//
// O serviço projects valida o pedido, reserva a operação e envia o trabalho para a fila
// (passos 5 a 7). Aqui:
//   passo 8  - descarrega o vídeo e aplica a ferramenta aos fotogramas do intervalo,
//              enviando a percentagem de progresso (RN15);
//   passo 9  - reconstrói o vídeo (feito pelo apply/apply_tool.py, com o ffmpeg);
//   passo 10 - guarda o vídeo resultante na área de vídeos do projeto. O registo no
//              projeto (com a verificação do espaço de vídeos, E7) é feito pelo projects.
// O cancelamento (FA2) é verificado de 2 em 2 s e interrompe logo o processamento
// (RN17: ≤ 10 s). Depois de começar a guardar o resultado já não é possível cancelar
// (RN20): o serviço avisa o projects com "video-job-saving".
// As dependências são injetadas para a lógica poder ser testada sem RabbitMQ.

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, execFile } = require("child_process");

const SCRIPT = path.join(__dirname, "apply", "apply_tool.py");
const CANCEL_POLL_MS = 2000;
const PROGRESS_MIN_MS = 1000;

// Corre o apply_tool.py. onProgress(done, total); devolve uma função para o interromper.
function runApplyTool(cfg, { onProgress, env } = {}) {
  let child;
  const promise = new Promise((resolve, reject) => {
    child = spawn("python3", [SCRIPT, JSON.stringify(cfg)], {
      env: { ...process.env, ...(env || {}) },
      stdio: ["ignore", "pipe", "pipe"],
      // grupo de processos próprio: ao cancelar, param também os ffmpeg lançados pelo Python
      detached: true,
    });
    let errTail = "";
    let buf = "";
    child.stderr.on("data", (chunk) => {
      buf += chunk.toString();
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        const m = /^PROGRESS (\d+) (\d+)/.exec(line);
        if (m) onProgress && onProgress(Number(m[1]), Number(m[2]));
        else errTail = (errTail + line + "\n").slice(-600);
      }
    });
    child.stdout.resume();
    child.on("error", reject);
    child.on("close", (code, signal) => {
      if (code === 0) return resolve();
      const err = new Error(signal ? `interrompido (${signal})` : `apply_tool saiu com ${code}: ${errTail.trim()}`);
      err.code = signal ? "KILLED" : code === 3 ? "DECODE" : "TOOL";
      reject(err);
    });
  });
  const kill = () => {
    if (!child || child.exitCode !== null) return;
    try {
      process.kill(-child.pid, "SIGKILL"); // o Python e os dois ffmpeg
    } catch (_) {
      child.kill("SIGKILL");
    }
  };
  return { promise, kill };
}

function probeResult(file) {
  return new Promise((resolve, reject) => {
    execFile(
      "ffprobe",
      ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file],
      { maxBuffer: 4 * 1024 * 1024 },
      (err, out) => {
        if (err) return reject(err);
        try {
          const data = JSON.parse(out);
          const v = data.streams.find((s) => s.codec_type === "video");
          const [n, d] = String(v.avg_frame_rate || v.r_frame_rate || "0/1").split("/").map(Number);
          resolve({
            duration_s: Number(v.duration || data.format.duration) || null,
            width: v.width,
            height: v.height,
            fps: d ? Math.round((n / d) * 1000) / 1000 : null,
            has_audio: data.streams.some((s) => s.codec_type === "audio"),
          });
        } catch (e) {
          reject(e);
        }
      },
    );
  });
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash("sha256");
    fs.createReadStream(file)
      .on("data", (c) => h.update(c))
      .on("end", () => resolve(h.digest("hex")))
      .on("error", reject);
  });
}

async function processApplyJob(job, deps) {
  const { storage, publish, isCancelled } = deps;
  const run = deps.runApplyTool || runApplyTool;
  const dir = fs.mkdtempSync(path.join(deps.tmpDir || os.tmpdir(), `apply-${job.jobId}-`));
  let uploaded = null;
  let stopPolling = () => {};

  try {
    // cancelado enquanto estava Em fila: nem chega a descarregar o vídeo
    if (await isCancelled(job.jobId)) {
      publish({ type: "video-job-cancelled", jobId: job.jobId });
      return "cancelled";
    }
    publish({ type: "video-job-progress", jobId: job.jobId, status: "processing", done: 0, total: job.total || 0 });

    const url = await storage.videoInternalUrl(job.ownerId, job.projectId, job.videoKey);
    const input = path.join(dir, `input${path.extname(job.videoKey) || ".mp4"}`);
    await storage.download(url, input);

    // Passos 8 e 9
    const output = path.join(dir, "output.mp4");
    let cancelled = false;
    let lastSent = 0;
    const handle = run(
      { input, output, tool: job.tool, params: job.params, start: job.start, end: job.end },
      {
        onProgress: (done, total) => {
          const t = Date.now();
          if (t - lastSent < PROGRESS_MIN_MS && done < total) return;
          lastSent = t;
          publish({ type: "video-job-progress", jobId: job.jobId, status: "processing", done, total });
        },
      },
    );
    const timer = setInterval(async () => {
      if (cancelled) return;
      if (await isCancelled(job.jobId)) {
        cancelled = true;
        handle.kill();
      }
    }, deps.cancelPollMs || CANCEL_POLL_MS);
    stopPolling = () => clearInterval(timer);

    try {
      await handle.promise;
    } catch (err) {
      if (cancelled) {
        publish({ type: "video-job-cancelled", jobId: job.jobId });
        return "cancelled";
      }
      throw err;
    } finally {
      stopPolling();
    }
    if (cancelled || (await isCancelled(job.jobId))) {
      publish({ type: "video-job-cancelled", jobId: job.jobId });
      return "cancelled";
    }

    // Passo 10: a partir daqui o cancelamento é recusado (RN20)
    publish({ type: "video-job-saving", jobId: job.jobId });
    const meta = await probeResult(output);
    const sha256 = await sha256File(output);
    uploaded = await storage.uploadVideoFile(job.ownerId, job.projectId, output);
    publish({
      type: "video-job-done",
      jobId: job.jobId,
      result: { key: uploaded.key, size: uploaded.size, sha256: uploaded.sha256 || sha256, mime_type: "video/mp4", ...meta },
    });
    return "done";
  } catch (err) {
    // E5: o vídeo original nunca é alterado; o resultado parcial é descartado
    if (uploaded) await storage.deleteVideo(job.ownerId, job.projectId, uploaded.key).catch(() => {});
    publish({
      type: "video-job-failed",
      jobId: job.jobId,
      code: err.code === "STORAGE" ? "STORAGE" : err.code === "DECODE" ? "DECODE" : "TOOL",
      detail: String(err.message || err).slice(0, 300),
    });
    return "failed";
  } finally {
    stopPolling();
    fs.rmSync(dir, { recursive: true, force: true }); // REQ-046: temporários removidos
  }
}

module.exports = { processApplyJob, runApplyTool, probeResult };
