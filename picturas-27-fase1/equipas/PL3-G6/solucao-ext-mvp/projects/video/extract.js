// UC-VID-003: extrair fotogramas de um vídeo como imagens do projeto.
// Regras puras (sem base de dados nem rede), para poderem ser testadas à parte:
// limites, validação do pedido (passo 4), cálculo dos instantes (RN3, FA1, FA2, FA3)
// e nomes dos fotogramas (RN6, FA6).
//
// Os tempos são tratados em décimas de segundo (inteiros), porque a RN4 fixa a
// resolução em 0,1 s e assim evitam-se erros de arredondamento (0,1 + 0,2 ≠ 0,3).

const path = require("path");

function envNumber(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

// REQ-VID-EXTR-053: limites alteráveis por configuração (valores iniciais da A4)
function getExtractLimits(type) {
  const premium = type === "premium";
  return {
    plan: premium ? "premium" : "free",
    // RN2
    maxFrames: Math.floor(
      envNumber(premium ? "VIDEO_EXTRACT_MAX_FRAMES_PREMIUM" : "VIDEO_EXTRACT_MAX_FRAMES_FREE", premium ? 300 : 30),
    ),
    // RN3 (em segundos)
    minStep: envNumber("VIDEO_EXTRACT_MIN_STEP_S", 0.1),
    maxStep: envNumber("VIDEO_EXTRACT_MAX_STEP_S", 60),
    // RN19
    maxProjectImages: Math.floor(envNumber("PROJECT_MAX_IMAGES", 500)),
    // RN10 (em segundos)
    jobTimeoutSec: Math.round(envNumber("VIDEO_JOB_TIMEOUT_MIN", 5) * 60),
  };
}

const MSG = {
  E1: (durationSec) =>
    `Intervalo inválido. O vídeo tem a duração de ${formatSeconds(durationSec)} s.`,
  E2: (n, max) =>
    `Este pedido gera ${n} fotogramas e o seu plano permite até ${max} por pedido. Reduza o intervalo ou aumente o espaçamento entre fotogramas.`,
  E3: "Atingiu o limite diário de operações.",
  E3_RESET: "A quota é reposta à meia-noite.",
  E4: "Não foi possível guardar os fotogramas. Tente mais tarde.",
  E5: "A extração falhou. Tente novamente.",
  E6: "Aguarde a conclusão do processamento em curso.",
  E7: "Aguarde a conclusão do processamento de vídeo em curso.",
  E8: (n, free, limit) =>
    `Este pedido geraria ${n} fotogramas e o projeto só pode ter mais ${Math.max(0, free)} imagens (limite: ${limit}). Reduza o pedido ou remova imagens.`,
  RN15: "Aguarde a conclusão da extração de fotogramas.",
  PREMIUM: "Com o plano Premium pode extrair mais fotogramas por pedido.",
};

// "12.5" e não "12.500000001"; vírgula decimal portuguesa
function formatSeconds(sec) {
  return String(Math.round(sec * 10) / 10).replace(".", ",");
}

class ExtractError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.body = { code, error: message, ...extra };
  }
}

const toTenths = (sec) => Math.round(sec * 10);

// RN4: resolução de 0,1 s (2,5 é aceite; 2,55 não)
function isTenth(value) {
  return Number.isFinite(value) && Math.abs(value * 10 - Math.round(value * 10)) < 1e-6;
}

/**
 * Valida o pedido (passo 4) e calcula os instantes a extrair.
 *
 * @param req      { mode: "step"|"count"|"single", start?, end?, step?, count?, at?, format }
 * @param video    { duration_s, fps }
 * @param limits   resultado de getExtractLimits() do perfil de quem pede (RN17)
 * @param projectImageCount  n.º de imagens que o projeto já tem (RN19)
 * @returns { instants: number[] (segundos), format: "png"|"jpg", start, end }
 * @throws ExtractError (E1, E2, E8 ou pedido mal formado)
 */
function planExtraction(req, video, limits, projectImageCount) {
  const duration = Number(video && video.duration_s);
  if (!(duration > 0)) {
    throw new ExtractError(
      422,
      "NO_METADATA",
      "Este vídeo não tem a duração registada. Carregue-o de novo para poder extrair fotogramas.",
    );
  }
  const durationT = Math.floor(duration * 10 + 1e-6); // último instante válido, em décimas

  const format = req.format === "jpg" || req.format === "jpeg" ? "jpg" : req.format === "png" ? "png" : null;
  if (!format) throw new ExtractError(400, "BAD_FORMAT", "O formato tem de ser PNG ou JPEG.");

  const mode = req.mode;
  let instantsT;

  if (mode === "single") {
    // FA2: fotograma do instante em que o leitor está pausado
    const at = Number(req.at);
    if (!Number.isFinite(at) || at < 0 || toTenths(at) > durationT) {
      throw new ExtractError(400, "INVALID_INTERVAL", MSG.E1(duration));
    }
    instantsT = [toTenths(at)];
  } else if (mode === "step" || mode === "count") {
    // FA3: sem intervalo, o vídeo inteiro
    const start = req.start === undefined || req.start === null || req.start === "" ? 0 : Number(req.start);
    const end = req.end === undefined || req.end === null || req.end === "" ? durationT / 10 : Number(req.end);

    if (!isTenth(start) || !isTenth(end)) {
      throw new ExtractError(400, "INVALID_INTERVAL", "Os instantes têm de ser indicados com resolução de 0,1 s.");
    }
    const startT = toTenths(start);
    const endT = toTenths(end);
    // E1 / REQ-011: início ≥ fim, ou fora da duração do vídeo
    if (startT < 0 || startT >= endT || endT > durationT) {
      throw new ExtractError(400, "INVALID_INTERVAL", MSG.E1(duration));
    }

    if (mode === "step") {
      // RN3 / REQ-012: frequência entre 0,1 s e 60 s
      const step = Number(req.step);
      if (!isTenth(step) || step < limits.minStep - 1e-9 || step > limits.maxStep + 1e-9) {
        throw new ExtractError(
          400,
          "INVALID_STEP",
          `A frequência tem de estar entre ${formatSeconds(limits.minStep)} s e ${formatSeconds(limits.maxStep)} s.`,
        );
      }
      const stepT = toTenths(step);
      const n = Math.floor((endT - startT) / stepT) + 1; // RN3
      if (n > limits.maxFrames) throw tooMany(n, limits);
      instantsT = Array.from({ length: n }, (_, i) => startT + i * stepT);
    } else {
      // FA1: N fotogramas uniformes; o primeiro no início, o último no fim; N = 1 só o início
      const count = Number(req.count);
      if (!Number.isInteger(count) || count < 1) {
        throw new ExtractError(400, "INVALID_COUNT", "O número de fotogramas tem de ser um inteiro positivo.");
      }
      if (count > limits.maxFrames) throw tooMany(count, limits);
      instantsT =
        count === 1
          ? [startT]
          : Array.from({ length: count }, (_, i) => startT + (i * (endT - startT)) / (count - 1));
    }
  } else {
    throw new ExtractError(400, "BAD_MODE", "Modo de extração inválido.");
  }

  // E8 / RN19: total de imagens do projeto
  const free = limits.maxProjectImages - projectImageCount;
  if (instantsT.length > free) {
    throw new ExtractError(409, "PROJECT_IMAGE_LIMIT", MSG.E8(instantsT.length, free, limits.maxProjectImages));
  }

  return {
    format,
    instants: instantsT.map((t) => Math.round(t * 1000) / 10000), // segundos, até 0,001 s
  };
}

function tooMany(n, limits) {
  return new ExtractError(400, "TOO_MANY_FRAMES", MSG.E2(n, limits.maxFrames), {
    maxFrames: limits.maxFrames,
    suggestPremium: limits.plan === "free",
  });
}

// RN6: {nome do vídeo}_{mm-ss-d}.{png|jpg}, com o instante arredondado a 0,1 s
function frameName(videoName, seconds, format) {
  const base = path.basename(String(videoName || "video"), path.extname(String(videoName || "")));
  const t = Math.round(seconds * 10);
  const mm = Math.floor(t / 600);
  const ss = Math.floor((t % 600) / 10);
  const d = t % 10;
  const pad = (n) => String(n).padStart(2, "0");
  return `${base}_${pad(mm)}-${pad(ss)}-${d}.${format}`;
}

// FA6 / REQ-027: sufixo numérico quando o nome já existe no projeto ou no mesmo pedido
function uniqueNames(names, existing) {
  const taken = new Set(existing);
  return names.map((name) => {
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
    const ext = path.extname(name);
    const stem = name.slice(0, name.length - ext.length);
    for (let i = 1; ; i++) {
      const candidate = `${stem} (${i})${ext}`;
      if (!taken.has(candidate)) {
        taken.add(candidate);
        return candidate;
      }
    }
  });
}

module.exports = {
  getExtractLimits,
  planExtraction,
  frameName,
  uniqueNames,
  isTenth,
  formatSeconds,
  ExtractError,
  MSG,
};
