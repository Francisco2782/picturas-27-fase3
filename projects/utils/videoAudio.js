const path = require("path");

const REPLACEMENT_EXTENSIONS = new Set([
  ".mp3",
  ".m4a",
  ".aac",
  ".mp4",
  ".mov",
  ".webm",
]);

function audioError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateAudioReplacementFile(file, maxSizeBytes) {
  if (!file || !file.path || !Number.isFinite(file.size) || file.size <= 0) {
    throw audioError("A non-empty replacement audio file is required");
  }
  const extension = path.extname(file.originalname || "").toLowerCase();
  if (!REPLACEMENT_EXTENSIONS.has(extension)) {
    throw audioError("Use MP3, M4A/AAC, or a video file with an audio track");
  }
  if (file.size > maxSizeBytes) {
    throw audioError("The replacement file exceeds your profile size limit", 413);
  }
  return extension;
}

function parseAudioRange(start, end) {
  const parse = (value, label) => {
    if (value === undefined || value === null || value === "") return undefined;
    const number = typeof value === "string" && value.trim() !== ""
      ? Number(value)
      : value;
    if (!Number.isFinite(number) || number < 0) {
      throw audioError(`${label} must be a non-negative number`);
    }
    return number;
  };

  const audioStartSeconds = parse(start, "Audio start");
  const audioEndSeconds = parse(end, "Audio end");
  if (audioEndSeconds !== undefined && audioEndSeconds <= (audioStartSeconds ?? 0)) {
    throw audioError("Audio end must be after audio start");
  }
  return { audioStartSeconds, audioEndSeconds };
}

module.exports = {
  REPLACEMENT_EXTENSIONS,
  validateAudioReplacementFile,
  parseAudioRange,
};
