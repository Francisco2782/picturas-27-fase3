const fs = require("fs");
const path = require("path");
const AudioExtraction = require("../controllers/audioExtraction");

const AUDIO_EXTRACTION_TTL_MS = 60 * 60 * 1000;
const IMAGE_ROOT = path.resolve(__dirname, "..", "images");

// Cleanup removes the entire operation directory, so validate its full layout.
const EXTRACTION_PATH = /^users\/([^/]+)\/projects\/([^/]+)\/audio-extract-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\/extracted\.m4a$/;

function resolveAudioExtractionPath({ file_path, user_id, project_id }) {
  const match = typeof file_path === "string" && EXTRACTION_PATH.exec(file_path);
  if (!match || match[1] !== String(user_id) || match[2] !== String(project_id) ||
      path.normalize(file_path) !== file_path) {
    throw new Error("Invalid audio extraction path");
  }
  return path.join(IMAGE_ROOT, file_path);
}

async function removeAudioExtraction(extraction) {
  const filePath = resolveAudioExtractionPath(extraction);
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
