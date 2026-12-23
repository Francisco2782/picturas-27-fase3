// Mensagens do UC-VID-002 (secção 2.4) e corpo dos erros devolvidos ao frontend.
// Formato do corpo: { code, error, ...detalhes }, como no resto das rotas de vídeo.

const { MB } = require("./limits");

const toMb = (bytes) => Math.ceil(bytes / MB);

function fmtDuration(seconds) {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

const MSG = {
  E1: "Formato não suportado. Os formatos aceites são MP4 e MOV.",
  E2: (sizeBytes, maxBytes) =>
    `O ficheiro tem ${toMb(sizeBytes)} MB e o limite do seu plano é de ${toMb(maxBytes)} MB.`,
  E3: "Não foi possível ler este vídeo. O ficheiro pode estar danificado ou usar um codec não suportado (são aceites vídeo H.264 e áudio AAC).",
  E4: ({ duration, width, height }, limits) =>
    `O vídeo tem ${fmtDuration(duration)} / ${width} × ${height} e o seu plano permite até ${fmtDuration(limits.maxDurationSec)} / ${limits.maxLongSide} × ${limits.maxShortSide}.`,
  E5: (sizeBytes, availableBytes) =>
    `Não tem espaço suficiente: este vídeo ocupa ${toMb(sizeBytes)} MB e tem ${Math.max(0, Math.floor(availableBytes / MB))} MB disponíveis.`,
  E6: "O carregamento foi interrompido. Tente novamente.",
  E7: "Não foi possível guardar o vídeo neste momento. Tente mais tarde.",
  E8: "Não tem permissão para adicionar vídeos a este projeto. Inicie sessão novamente ou peça acesso ao dono do projeto.",
  ANON: "Os utilizadores anónimos não podem carregar vídeos. Crie uma conta para continuar.",
};

// Erro com estado HTTP e corpo, lançado pela lógica do carregamento
class VideoUploadError extends Error {
  constructor(status, body) {
    super(body.error);
    this.status = status;
    this.body = body;
  }
}

// REQ-VID-CARREG-023: sugerir o Premium só quando o plano do DONO é Registado e a causa é
// tamanho, duração ou espaço (nunca a resolução).
const errors = {
  tooLarge: (sizeBytes, limits) =>
    new VideoUploadError(413, {
      code: "FILE_TOO_LARGE",
      error: MSG.E2(sizeBytes, limits.maxFileBytes),
      ownerType: limits.plan,
      suggestPremium: limits.plan === "free",
    }),
  noSpace: (sizeBytes, availableBytes, limits) =>
    new VideoUploadError(507, {
      code: "NO_SPACE",
      error: MSG.E5(sizeBytes, availableBytes),
      availableBytes: Math.max(0, availableBytes),
      ownerType: limits.plan,
      suggestPremium: limits.plan === "free",
    }),
  unreadable: () => new VideoUploadError(422, { code: "UNREADABLE", error: MSG.E3 }),
  limits: (meta, limits) => {
    const durationExceeded = meta.duration > limits.maxDurationSec;
    return new VideoUploadError(422, {
      code: "VIDEO_LIMITS",
      error: MSG.E4(meta, limits),
      ownerType: limits.plan,
      durationExceeded,
      suggestPremium: limits.plan === "free" && durationExceeded,
    });
  },
  noPermission: () => new VideoUploadError(403, { code: "NO_PERMISSION", error: MSG.E8 }),
  storage: () => new VideoUploadError(502, { code: "STORAGE_UNAVAILABLE", error: MSG.E7 }),
};

module.exports = { MSG, errors, VideoUploadError, fmtDuration, toMb };
