// Ligação dos trabalhos de vídeo (UC-VID-003 e UC-VID-001) ao resto do sistema (MongoDB,
// users-ms, img_storage, RabbitMQ e gateway de WebSocket). A lógica está em ./jobs.js.

const https = require("https");
const axios = require("axios");
const amqp = require("amqplib/callback_api");

const VideoJob = require("../models/videoJob");
const ProjectModel = require("../models/project");
const Process = require("../models/process");
const VideoUpload = require("../models/videoUpload");
const mongoose = require("mongoose");
const { makeJobs } = require("./jobs");
const { makeResults } = require("./results");
const videoStorage = require("../utils/videoStorage");

const USERS_MS = (process.env.USERS_MS_URL || "https://users:10001/").replace(/\/?$/, "/");
const IMG_STORAGE = (process.env.IMG_STORAGE_URL || "http://img_storage:11000").replace(/\/$/, "");
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const RABBIT = `amqp://${process.env.RABBITMQ_USER}:${process.env.RABBITMQ_PASS}@${process.env.RABBITMQ_HOST}:${process.env.RABBITMQ_PORT}`;
const EXCHANGE = "picturas";
const JOBS_QUEUE = "video_queue";
const RESULTS_QUEUE = "video_result_queue";
const WS_QUEUE = "ws_queue";

// ---- RabbitMQ: uma ligação persistente (os trabalhos geram uma mensagem por fotograma)
let channel = null;
const pending = [];

function connect(onMessage) {
  amqp.connect(RABBIT, (err, conn) => {
    if (err) {
      console.error("[VIDEO-JOBS] RabbitMQ indisponível, nova tentativa em 5 s:", err.message);
      return setTimeout(() => connect(onMessage), 5000);
    }
    conn.on("error", () => {});
    conn.on("close", () => {
      channel = null;
      setTimeout(() => connect(onMessage), 5000);
    });
    conn.createChannel((err2, ch) => {
      if (err2) return conn.close();
      ch.assertExchange(EXCHANGE, "direct", { durable: true });
      for (const q of [JOBS_QUEUE, RESULTS_QUEUE]) {
        ch.assertQueue(q, { durable: true });
        ch.bindQueue(q, EXCHANGE, q);
      }
      channel = ch;
      while (pending.length) publish(...pending.shift());

      ch.consume(RESULTS_QUEUE, (msg) => {
        if (!msg) return;
        let content = null;
        try {
          content = JSON.parse(msg.content.toString());
        } catch (_) {}
        Promise.resolve(content && onMessage(content))
          .catch((e) => console.error("[VIDEO-JOBS] erro a tratar resultado:", e.message))
          .finally(() => ch.ack(msg));
      });
    });
  });
}

function publish(queue, msg) {
  if (!channel) {
    pending.push([queue, msg]);
    return;
  }
  channel.publish(EXCHANGE, queue, Buffer.from(JSON.stringify(msg)), { persistent: true });
}

// ---- users-ms: tipo de perfil e quota diária (RN5)
const users = {
  async getType(userId) {
    const resp = await axios.get(`${USERS_MS}${userId}/type`, { httpsAgent });
    return resp.data.type;
  },
  // reserva 1 operação (passa a contar como usada; é devolvida se o trabalho não terminar)
  async reserve(userId) {
    try {
      const resp = await axios.get(`${USERS_MS}${userId}/process/1`, { httpsAgent });
      return resp.data === true;
    } catch (_) {
      return false; // 701: sem operações disponíveis (E3)
    }
  },
  refund(userId) {
    return axios.post(`${USERS_MS}${userId}/process/refund/1`, {}, { httpsAgent });
  },
};

const storage = {
  deleteImage(ownerId, projectId, key) {
    return axios.delete(`${IMG_STORAGE}/delete/${ownerId}/${projectId}/src/${key}`);
  },
};

// UC-VID-001, E6: há pelo menos uma instância do serviço de vídeo a consumir a fila
function toolsAvailable() {
  return new Promise((resolve) => {
    if (!channel) return resolve(false);
    try {
      channel.checkQueue(JOBS_QUEUE, (err, ok) => resolve(!err && ok && ok.consumerCount > 0));
    } catch (_) {
      resolve(false);
    }
  });
}

const toObjectId = (id) => {
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch (_) {
    return null;
  }
};

const results = makeResults({
  ProjectModel,
  VideoUpload,
  users,
  toObjectId,
  newId: () => new mongoose.Types.ObjectId(),
  deleteVideo: (ownerId, projectId, key) => videoStorage.deleteVideo(ownerId, projectId, key),
});

const jobs = makeJobs({
  VideoJob,
  ProjectModel,
  Process,
  users,
  storage,
  results,
  queue: { sendJob: (msg) => publish(JOBS_QUEUE, msg), toolsAvailable },
  notify: (msg) => publish(WS_QUEUE, { ...msg, timestamp: Date.now() }),
});

let started = false;
function startVideoJobs() {
  if (started) return;
  started = true;
  connect((msg) => jobs.handleResult(msg));
  // RN10 / REQ-EXTR-048: verificação periódica dos trabalhos parados
  setInterval(() => jobs.watchdog().catch((e) => console.error("[VIDEO-JOBS] watchdog:", e.message)), 15_000).unref();
}

module.exports = { jobs, startVideoJobs };
