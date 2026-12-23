// UC-VID-003: processamento de um trabalho de extração de fotogramas.
//
// O serviço projects valida o pedido, reserva a operação e envia o trabalho para a
// fila (passos 4 a 6). Aqui:
//   passo 7 - descarrega o vídeo, extrai os fotogramas nos instantes calculados e
//             reporta o progresso (fotogramas extraídos / total, RN13);
//   passo 8 - guarda cada fotograma no armazenamento; o registo no projeto é feito
//             pelo serviço projects, de uma só vez, no fim (RN12).
// Entre fotogramas, confirma se o trabalho foi cancelado (FA4, RN13: ≤ 10 s).
// As dependências são injetadas para a lógica poder ser testada sem RabbitMQ.

const fs = require("fs");
const os = require("os");
const path = require("path");

async function processJob(job, deps) {
  const { storage, frames, publish, isCancelled } = deps;
  const tmpRoot = deps.tmpDir || os.tmpdir();
  const dir = fs.mkdtempSync(path.join(tmpRoot, `job-${job.jobId}-`));
  const uploaded = [];
  const total = job.instants.length;

  const cleanupUploaded = async () => {
    for (const f of uploaded) {
      await storage.deleteFrame(job.ownerId, job.projectId, f.key).catch(() => {});
    }
  };

  try {
    // cancelado enquanto estava Em fila: nem chega a descarregar o vídeo
    if (await isCancelled(job.jobId)) {
      publish({ type: "video-job-cancelled", jobId: job.jobId });
      return "cancelled";
    }
    publish({ type: "video-job-progress", jobId: job.jobId, status: "processing", done: 0, total });

    const url = await storage.videoInternalUrl(job.ownerId, job.projectId, job.videoKey);
    const input = path.join(dir, `video${path.extname(job.videoKey) || ".mp4"}`);
    await storage.download(url, input);

    for (let i = 0; i < total; i++) {
      if (await isCancelled(job.jobId)) {
        await cleanupUploaded();
        publish({ type: "video-job-cancelled", jobId: job.jobId });
        return "cancelled";
      }

      const t = job.instants[i];
      const out = path.join(dir, `frame-${i}.${job.format}`);
      await frames.extractFrame(input, t, {
        durationSec: job.duration,
        fps: job.fps,
        format: job.format,
        outPath: out,
      });

      const stored = await storage.uploadFrame(job.ownerId, job.projectId, out, job.format);
      const frame = { key: stored.key, t, sha256: stored.sha256, size: stored.size, index: i };
      uploaded.push(frame);
      fs.rmSync(out, { force: true });

      // cada fotograma guardado é reportado, para o projects o poder apagar se o
      // trabalho acabar cancelado ou falhado (REQ-VID-EXTR-050)
      publish({
        type: "video-job-progress",
        jobId: job.jobId,
        status: "processing",
        done: i + 1,
        total,
        frame,
      });
    }

    // última verificação: se foi cancelado durante o último fotograma, não conclui
    if (await isCancelled(job.jobId)) {
      await cleanupUploaded();
      publish({ type: "video-job-cancelled", jobId: job.jobId });
      return "cancelled";
    }

    publish({ type: "video-job-done", jobId: job.jobId, frames: uploaded });
    return "done";
  } catch (err) {
    // E4 (armazenamento) ou E5 (vídeo danificado / ffmpeg): nada fica no projeto
    await cleanupUploaded();
    publish({
      type: "video-job-failed",
      jobId: job.jobId,
      code: err.code === "STORAGE" ? "STORAGE" : "EXTRACT",
      detail: String(err.message || err).slice(0, 300),
    });
    return "failed";
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { processJob };
