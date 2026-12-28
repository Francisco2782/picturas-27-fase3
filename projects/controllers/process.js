var Process = require("../models/process");

module.exports.getAll = async () => {
  return await Process.find().sort({ _id: 1 }).exec();
};

module.exports.getProject = async (user_id, project_id) => {
  return await Process.find({ user_id: user_id, project_id: project_id })
    .sort({ _id: 1 })
    .exec();
};

module.exports.getOne = async (user_id, project_id, process_id) => {
  return await Process.findOne({
    user_id: user_id,
    project_id: project_id,
    _id: process_id,
  }).exec();
};

module.exports.getOneByMsgId = async (msg_id) => {
  return await Process.findOne({ msg_id }).exec();
};

module.exports.create = async (process) => {
  return await Process.create(process);
};

module.exports.update = (user_id, project_id, process_id, process) => {
  return Process.updateOne(
    { user_id: user_id, project_id: project_id, _id: process_id },
    process,
  );
};

module.exports.delete = (user_id, project_id, process_id) => {
  return Process.deleteOne({
    user_id: user_id,
    project_id: project_id,
    _id: process_id,
  });
};

module.exports.countByProjectAndToken = async (project_id, token) => {
  return await Process.countDocuments({ project_id, token }).exec();
};


// Both transitions compete on one process document. Only the winning state
// may authorize publication, even if the worker has already sent its reply.
module.exports.requestMergeCancellation = (user_id, project_id, runner_id, msg_id) =>
  Process.findOneAndUpdate(
    { user_id, project_id, runner_id, msg_id, cache_key: "video_merge",
      mergeState: { $ne: "finishing" } },
    { $set: { mergeState: "cancelling" } },
    { new: true },
  ).exec();

module.exports.claimMergeReply = (_id) =>
  Process.findOneAndUpdate(
    { _id, cache_key: "video_merge", mergeState: { $ne: "finishing" } },
    { $set: { mergeState: "finishing" } },
    { new: false },
  ).exec();
