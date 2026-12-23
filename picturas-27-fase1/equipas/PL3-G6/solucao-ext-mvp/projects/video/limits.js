// Limites de vídeo por plano (UC-VID-002: RN2, RN4, RN5, RN7).
// Os valores vêm das variáveis de ambiente do serviço projects no docker-compose.yaml
// (REQ-VID-CARREG-057, DQ-010); os valores por omissão são os do caso de uso (A4).

const MB = 1024 * 1024;

function envNumber(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

// "anonymous" não tem limites: não pode carregar vídeos (RN1)
function normalizePlan(type) {
  if (type === "premium") return "premium";
  if (type === "free") return "free";
  return null;
}

function getVideoLimits(type) {
  const plan = normalizePlan(type);
  if (!plan) return null;
  const premium = plan === "premium";

  return {
    plan,
    maxFileBytes: Math.floor(
      envNumber(premium ? "VIDEO_MAX_SIZE_PREMIUM_MB" : "VIDEO_MAX_SIZE_FREE_MB", premium ? 1024 : 200) * MB,
    ),
    maxDurationSec: Math.round(
      envNumber(premium ? "VIDEO_MAX_DURATION_PREMIUM_MIN" : "VIDEO_MAX_DURATION_FREE_MIN", premium ? 60 : 10) * 60,
    ),
    // RN4: a resolução máxima é igual nos dois planos (lado maior / lado menor)
    maxLongSide: envNumber("VIDEO_MAX_LONG_SIDE_PX", 1920),
    maxShortSide: envNumber("VIDEO_MAX_SHORT_SIDE_PX", 1080),
    spaceBytes: Math.floor(
      envNumber(premium ? "VIDEO_SPACE_PREMIUM_MB" : "VIDEO_SPACE_FREE_MB", premium ? 20480 : 1024) * MB,
    ),
    maxFilesPerRequest: envNumber("VIDEO_MAX_FILES_PER_REQUEST", 5),
    acceptedExtensions: [".mp4", ".mov"],
    videoCodecs: ["h264"],
    audioCodecs: ["aac"],
  };
}

module.exports = { getVideoLimits, normalizePlan, MB };
