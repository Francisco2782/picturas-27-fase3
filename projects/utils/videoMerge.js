const MERGE_LIMITS = Object.freeze({
  free: Object.freeze({ maxVideos: 5, maxDurationS: 5 * 60 }),
  premium: Object.freeze({ maxVideos: 15, maxDurationS: 30 * 60 }),
});

function mergeError(code, status = 400) {
  const error = new Error(code);
  error.status = status;
  return error;
}

function validateMergeSelection({ videoIds, projectVideos, profile }) {
  const limits = MERGE_LIMITS[profile];
  if (!limits) throw mergeError("VIDEO_MERGE_UNAUTHORIZED", 403);
  if (!Array.isArray(videoIds) || videoIds.length < 2) {
    throw mergeError("VIDEO_MERGE_TOO_FEW_VIDEOS");
  }
  if (videoIds.length > limits.maxVideos) {
    throw mergeError("VIDEO_MERGE_TOO_MANY_VIDEOS");
  }
  if (new Set(videoIds).size !== videoIds.length) {
    throw mergeError("VIDEO_MERGE_DUPLICATE_VIDEO");
  }
  if (!Array.isArray(projectVideos)) {
    throw mergeError("VIDEO_MERGE_INVALID_PROJECT_VIDEOS");
  }

  const videos = videoIds.map((id) => {
    if (typeof id !== "string" || !id.trim()) {
      throw mergeError("VIDEO_MERGE_INVALID_VIDEO");
    }
    const video = projectVideos.find((item) => String(item._id) === id);
    if (!video || video.media_type !== "video") {
      throw mergeError("VIDEO_MERGE_NOT_FOUND", 404);
    }
    const duration = video.video && video.video.duration;
    const objectKey = video.og_img_key;
    if (!Number.isFinite(duration) || duration <= 0 ||
        typeof objectKey !== "string" || !objectKey.trim()) {
      throw mergeError("VIDEO_MERGE_INVALID_VIDEO");
    }
    return video;
  });

  const totalDurationS = videos.reduce(
    (sum, video) => sum + video.video.duration,
    0,
  );
  if (totalDurationS > limits.maxDurationS) {
    throw mergeError("VIDEO_MERGE_DURATION_EXCEEDED");
  }

  return {
    videos,
    totalDurationS,
    maxVideos: limits.maxVideos,
    maxDurationS: limits.maxDurationS,
  };
}

module.exports = { MERGE_LIMITS, validateMergeSelection };
