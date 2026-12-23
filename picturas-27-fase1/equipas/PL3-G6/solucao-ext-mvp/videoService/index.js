// Serviço de processamento de vídeo: extração de fotogramas (UC-VID-003) e aplicação
// de ferramentas a um intervalo de um vídeo (UC-VID-001).
// Consome trabalhos da fila "video_queue" (um de cada vez) e publica o progresso e o
// resultado na fila "video_result_queue", que o serviço projects consome.

const amqp = require("amqplib");
const https = require("https");

const storage = require("./storage");
const frames = require("./frames");
const { processJob } = require("./worker");
const { processApplyJob } = require("./apply-worker");

const RABBIT = `amqp://${process.env.RABBITMQ_USER}:${process.env.RABBITMQ_PASS}@${process.env.RABBITMQ_HOST}:${process.env.RABBITMQ_PORT}`;
const EXCHANGE = "picturas";
const JOBS = "video_queue";
const RESULTS = "video_result_queue";
const PROJECTS = (process.env.PROJECTS_MS_URL || "https://projects:9001").replace(/\/$/, "");
const agent = new https.Agent({ rejectUnauthorized: false }); // certificados internos autoassinados

// FA4: o cancelamento é registado no serviço projects; o trabalho consulta o estado
// antes de cada fotograma. Se o projects não responder, o trabalho continua (o
// resultado é ignorado pelo projects se, entretanto, o trabalho tiver terminado).
function isCancelled(jobId) {
  return new Promise((resolve) => {
    const req = https.get(`${PROJECTS}/video-jobs/${encodeURIComponent(jobId)}/state`, { agent, timeout: 3000 }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => {
        try {
          const { status } = JSON.parse(body);
          resolve(status === "cancelled" || status === "failed");
        } catch (_) {
          resolve(false);
        }
      });
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(false));
  });
}

async function start() {
  const conn = await amqp.connect(RABBIT);
  conn.on("close", () => {
    console.error("[video_ms] ligação ao RabbitMQ fechada; a sair para o Docker reiniciar");
    process.exit(1);
  });
  const ch = await conn.createChannel();
  await ch.assertExchange(EXCHANGE, "direct", { durable: true });
  for (const q of [JOBS, RESULTS]) {
    await ch.assertQueue(q, { durable: true });
    await ch.bindQueue(q, EXCHANGE, q);
  }
  // REQ-EXTR-046: cada instância processa até VIDEO_MS_CONCURRENCY trabalhos em
  // simultâneo (3 por omissão, o alvo do MVP); para mais, arrancam-se mais instâncias
  await ch.prefetch(Math.max(1, Number(process.env.VIDEO_MS_CONCURRENCY) || 3));

  const publish = (msg) =>
    ch.publish(EXCHANGE, RESULTS, Buffer.from(JSON.stringify({ ...msg, timestamp: Date.now() })), {
      persistent: true,
    });

  console.log("[video_ms] à espera de trabalhos em", JOBS);
  await ch.consume(JOBS, async (msg) => {
    if (!msg) return;
    let job;
    try {
      job = JSON.parse(msg.content.toString());
    } catch (_) {
      ch.ack(msg);
      return;
    }
    if (job.type !== "extract" && job.type !== "apply") {
      ch.ack(msg);
      return;
    }
    console.log(
      job.type === "extract"
        ? `[video_ms] trabalho ${job.jobId}: extrair ${job.instants.length} fotogramas (${job.format})`
        : `[video_ms] trabalho ${job.jobId}: aplicar ${job.tool} de ${job.start}s a ${job.end ?? "fim"}`,
    );
    // sinal de vida a cada 4 s (por exemplo, enquanto descarrega um vídeo grande): o
    // projects distingue um trabalho lento de um serviço parado (REQ-EXTR-048) e volta a
    // enviar o progresso ao utilizador, que nunca fica mais de 5 s sem atualização (REQ-EXTR-043)
    const heartbeat = setInterval(() => publish({ type: "video-job-heartbeat", jobId: job.jobId }), 4_000);
    let result;
    try {
      result =
        job.type === "extract"
          ? await processJob(job, { storage, frames, publish, isCancelled })
          : await processApplyJob(job, { storage, publish, isCancelled }); // UC-VID-001
    } finally {
      clearInterval(heartbeat);
    }
    console.log(`[video_ms] trabalho ${job.jobId}: ${result}`);
    ch.ack(msg);
  });
}

start().catch((err) => {
  console.error("[video_ms] erro ao arrancar:", err.message);
  setTimeout(() => process.exit(1), 5000); // o Docker volta a arrancar (restart: on-failure)
});
