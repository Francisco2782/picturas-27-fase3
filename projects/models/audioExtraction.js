const mongoose = require("mongoose");

const audioExtractionSchema = new mongoose.Schema(
  {
    operation_id: { type: String, required: true, unique: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    runner_id: { type: String, required: true },
    project_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    file_path: { type: String, required: true },
    file_name: { type: String, required: true },
    expires_at: { type: Date, required: true, index: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("audio_extraction", audioExtractionSchema);
