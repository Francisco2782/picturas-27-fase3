const AudioExtraction = require("../models/audioExtraction");

module.exports.create = (extraction) => AudioExtraction.create(extraction);

module.exports.getOne = (user_id, project_id, operation_id, runner_id) =>
  AudioExtraction.findOne({
    user_id,
    project_id,
    operation_id,
    runner_id,
  }).exec();

module.exports.getExpired = (now = new Date()) =>
  AudioExtraction.find({ expires_at: { $lte: now } }).exec();

module.exports.deleteById = (id) => AudioExtraction.deleteOne({ _id: id }).exec();

module.exports.deleteByOperationId = (operation_id) =>
  AudioExtraction.deleteOne({ operation_id }).exec();
