const mongoose = require("mongoose");

// UC-VID-002: carregamento de vídeo em curso.
// - É criado antes de o envio começar, com o nome do objeto no armazenamento, para que a
//   limpeza periódica o possa apagar se o serviço cair a meio (REQ-VID-CARREG-048).
// - A partir do passo 5 guarda também o espaço reservado (RN13, REQ-VID-CARREG-058), que
//   conta como indisponível para outros carregamentos do mesmo dono.
// - É apagado quando o vídeo é registado (a reserva passa a espaço usado, REQ-059) ou
//   quando o carregamento falha ou é cancelado (a reserva é libertada, REQ-060).
const videoUploadSchema = new mongoose.Schema({
  owner_id: { type: String, required: true, index: true },
  project_id: { type: String, required: true },
  file_name: { type: String, required: true },
  bytes: { type: Number, default: 0 },
  reserved: { type: Boolean, default: false },
  reservedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
  lastActivity: { type: Date, default: Date.now, index: true },
});

module.exports = mongoose.model("video_upload", videoUploadSchema);
