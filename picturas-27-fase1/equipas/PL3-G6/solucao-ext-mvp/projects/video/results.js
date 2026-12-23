// UC-VID-001, passo 10: regista o vídeo resultante como um vídeo novo do projeto.
//
// O resultado conta para o espaço de vídeos do dono do projeto (A7, REQ-040). Usa a
// mesma reserva de espaço do carregamento (UC-VID-002, RN13): se não couber, o vídeo
// não é registado e o trabalho passa a Falhou com a mensagem da E7 (REQ-036).
// O vídeo original nunca é alterado (RN7): o resultado é sempre um vídeo novo, com um
// nome único no projeto (UC-VID-002, RN9).

const path = require("path");
const { getVideoLimits } = require("./limits");
const { makeSpace } = require("./space");
const { resultName } = require("./apply");

function uniqueVideoName(name, existing) {
  const taken = new Set(existing.map((n) => String(n).toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let i = 1; ; i++) {
    const candidate = `${stem} (${i})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

function makeResults(deps) {
  const { ProjectModel, VideoUpload, users, deleteVideo, toObjectId, newId } = deps;
  const space = deps.space || makeSpace({ ProjectModel, VideoUpload, toObjectId });

  // Devolve { video, version } ou { error: "NO_SPACE" | "PROJECT_GONE" | "REGISTER" }
  async function register(job, result) {
    const ownerType = await users.getType(job.owner_id).catch(() => "free");
    const limits = getVideoLimits(ownerType === "premium" ? "premium" : "free");

    const record = await VideoUpload.create({
      owner_id: String(job.owner_id),
      project_id: String(job.project_id),
      file_name: result.key,
    });
    try {
      const reservation = await space.reserve(record._id, job.owner_id, result.size, limits);
      if (!reservation.ok) return { error: "NO_SPACE" };

      const video = {
        _id: newId(),
        name: resultName(job.video_name, job.tool),
        file_key: result.key,
        mime_type: result.mime_type || "video/mp4",
        size: result.size,
        sha256: result.sha256 || "",
        uploaded_by: toObjectId(job.requester_id),
        createdAt: new Date(),
        duration_s: result.duration_s ?? null,
        width: result.width ?? null,
        height: result.height ?? null,
        fps: result.fps ?? null,
        has_audio: result.has_audio ?? null,
        source: {
          video_id: String(job.video_id),
          video_name: job.video_name,
          tool: job.tool,
          params: job.params,
          start_s: job.start_s,
          end_s: job.end_s,
          job_id: String(job._id),
        },
      };

      for (let attempt = 0; attempt < 5; attempt++) {
        const fresh = await ProjectModel.findOne({ _id: job.project_id, user_id: job.owner_id }).lean();
        if (!fresh) return { error: "PROJECT_GONE" };
        const name = uniqueVideoName(video.name, (fresh.videos || []).map((v) => v.name));
        const updated = await ProjectModel.findOneAndUpdate(
          { _id: job.project_id, user_id: job.owner_id, "videos.name": { $ne: name } },
          { $push: { videos: { ...video, name } }, $inc: { version: 1 } },
          { new: true },
        ).exec();
        if (updated) return { video: { ...video, name }, version: updated.version };
      }
      return { error: "REGISTER" };
    } finally {
      // a reserva passa a espaço usado (vídeo registado) ou é libertada (REQ-CARREG-059/060)
      await VideoUpload.deleteOne({ _id: record._id }).catch(() => {});
    }
  }

  // Resultado que não fica no projeto (falhou, cancelado ou sem espaço): apaga o ficheiro
  function discard(job, result) {
    if (!result || !result.key) return Promise.resolve();
    return deleteVideo(job.owner_id, job.project_id, result.key).catch(() => {});
  }

  // Desfaz um registo (trabalho terminado entretanto por outra via)
  async function unregister(job, reg) {
    await ProjectModel.updateOne(
      { _id: job.project_id, user_id: job.owner_id },
      { $pull: { videos: { _id: reg.video._id } }, $inc: { version: 1 } },
    ).exec();
    await deleteVideo(job.owner_id, job.project_id, reg.video.file_key).catch(() => {});
  }

  return { register, discard, unregister };
}

module.exports = { makeResults, uniqueVideoName };
