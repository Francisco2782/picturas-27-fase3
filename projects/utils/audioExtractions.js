const fs = require("fs");
const path = require("path");
const AudioExtraction = require("../controllers/audioExtraction");

const AUDIO_EXTRACTION_TTL_MS = 60 * 60 * 1000;
const IMAGE_ROOT = path.resolve(__dirname, "..", "images");

function resolveAudioExtractionPath(relativePath) {
  if (typeof relativePath !== "string" || path.isAbsolute(relativePath)) {
    throw new Error("Invalid audio extraction path");
  }
  const resolvedPath = path.resolve(IMAGE_ROOT, relativePath);
  if (!resolvedPath.startsWith(`${IMAGE_ROOT}${path.sep}`)) {
    throw new Error("Audio extraction path is outside the managed directory");
  }
  return resolvedPath;
}

async function removeAudioExtraction(extraction) {
  const filePath = resolveAudioExtractionPath(extraction.file_path);
  await fs.promises.rm(path.dirname(filePath), { recursive: true, force: true });
  await AudioExtraction.deleteById(extraction._id);
}

async function cleanupExpiredAudioExtractions() {
  const expired = await AudioExtraction.getExpired();
  for (const extraction of expired) {
    try {
      await removeAudioExtraction(extraction);
    } catch (error) {
      console.error(
        "[audio-extraction] Could not clean expired download:",
        error.message,
      );
    }
  }
}

module.exports = {
  AUDIO_EXTRACTION_TTL_MS,
  cleanupExpiredAudioExtractions,
  removeAudioExtraction,
  resolveAudioExtractionPath,
};
