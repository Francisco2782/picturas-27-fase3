const axios = require("axios");

// UC-VID-002: chamadas do serviço projects à rota /video do imageStorageService.
// O img_storage fala HTTP simples na rede interna do Docker (porta 11000).
const IMG_STORAGE_URL = (
  process.env.IMG_STORAGE_URL || "http://img_storage:11000"
).replace(/\/$/, "");

const base = (userId, projectId) =>
  `${IMG_STORAGE_URL}/video/${encodeURIComponent(userId)}/${encodeURIComponent(projectId)}`;

/**
 * Envia o stream do vídeo (sem o guardar em memória) para <projeto>/video/<fileName>.
 * Devolve a resposta completa (sem lançar por códigos 4xx/5xx): o chamador
 * decide o que fazer com 201, 413, 415, etc.
 */
function uploadVideoStream(ownerId, projectId, fileName, stream, { mimeType, maxBytes, signal }) {
  return axios.put(`${base(ownerId, projectId)}/${fileName}`, stream, {
    headers: { "Content-Type": mimeType, "X-Max-Bytes": String(maxBytes) },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    maxRedirects: 0, // com redirects, o axios guardaria o corpo em memória
    validateStatus: () => true,
    signal,
  });
}

// Apaga o ficheiro de um vídeo (falhado, abandonado, ou de um projeto eliminado)
function deleteVideo(ownerId, projectId, fileName) {
  return axios.delete(`${base(ownerId, projectId)}/${fileName}`, {
    validateStatus: () => true,
  });
}

// URL assinado: "public" para o browser (via nginx /s3), "internal" para o ffprobe
async function getVideoUrl(ownerId, projectId, fileName, access = "public") {
  const resp = await axios.get(`${base(ownerId, projectId)}/${fileName}/url`, {
    params: { access },
  });
  return resp.data.url;
}

const getVideoPublicUrl = (ownerId, projectId, fileName) =>
  getVideoUrl(ownerId, projectId, fileName, "public");

// Vídeos de um projeto prontos para o cliente, com URL assinado (REQ-VID-CARREG-051).
// Se o endereço de um vídeo não puder ser obtido, o vídeo aparece sem URL ("não
// disponível neste momento") em vez de o projeto inteiro deixar de abrir.
async function listVideosWithUrls(ownerId, projectId, videos) {
  const out = [];
  for (const v of videos || []) {
    let url = null;
    try {
      url = await getVideoPublicUrl(ownerId, projectId, v.file_key);
    } catch (_) {
      console.error("[VIDEO] URL indisponível para", v.file_key);
    }
    out.push({
      _id: v._id,
      name: v.name,
      url,
      size: v.size,
      mime_type: v.mime_type,
      duration_s: v.duration_s,
      width: v.width,
      height: v.height,
      fps: v.fps,
      has_audio: v.has_audio,
      source: v.source || null, // UC-VID-001: origem de um vídeo processado
    });
  }
  return out;
}

module.exports = {
  uploadVideoStream,
  deleteVideo,
  getVideoUrl,
  getVideoPublicUrl,
  listVideosWithUrls,
};
