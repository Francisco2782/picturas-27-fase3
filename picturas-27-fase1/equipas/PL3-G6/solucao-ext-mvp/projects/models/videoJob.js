const mongoose = require("mongoose");

// Trabalho de processamento de vídeo: extração de fotogramas (UC-VID-003, "extract") ou
// aplicação de uma ferramenta a um intervalo (UC-VID-001, "apply").
// RN11: o estado é sempre um de queued (Em fila), processing (A processar),
// done (Concluído), cancelled (Cancelado) ou failed (Falhou).
const frameSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // objeto na área "src" do projeto
    t: { type: Number, required: true }, // instante, em segundos
    index: { type: Number, required: true },
    sha256: { type: String, default: null },
    size: { type: Number, default: null },
  },
  { _id: false },
);

const videoJobSchema = new mongoose.Schema({
  type: { type: String, enum: ["extract", "apply"], default: "extract" },
  owner_id: { type: String, required: true, index: true },
  project_id: { type: String, required: true, index: true },
  video_id: { type: String, required: true },
  video_name: { type: String, required: true },
  requester_id: { type: String, required: true },
  requester_plan: { type: String, enum: ["free", "premium"], required: true },
  status: {
    type: String,
    enum: ["queued", "processing", "done", "cancelled", "failed"],
    default: "queued",
    index: true,
  },
  // RN9: 1 processamento de vídeo em curso por utilizador. Este campo só existe
  // enquanto o trabalho está ativo e tem um índice único, por isso dois pedidos
  // simultâneos do mesmo utilizador não conseguem criar dois trabalhos.
  active_key: { type: String, default: undefined },
  format: { type: String, enum: ["png", "jpg"], default: undefined }, // só "extract"
  instants: { type: [Number], default: [] },
  total: { type: Number, required: true },
  done: { type: Number, default: 0 },
  frames: { type: [frameSchema], default: [] },
  image_names: { type: [String], default: [] },
  quota_reserved: { type: Boolean, default: false },
  // UC-VID-001
  tool: { type: String, default: null },
  params: { type: mongoose.Schema.Types.Mixed, default: undefined },
  start_s: { type: Number, default: null },
  end_s: { type: Number, default: null }, // null: até ao fim do vídeo (FA1)
  saving: { type: Boolean, default: false }, // RN20: a guardar o resultado
  result_video_id: { type: String, default: null },
  result_name: { type: String, default: null },
  error_code: { type: String, default: null },
  error_message: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  startedAt: { type: Date, default: null },
  finishedAt: { type: Date, default: null },
  lastHeartbeat: { type: Date, default: Date.now },
});

videoJobSchema.index({ active_key: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("video_job", videoJobSchema);
