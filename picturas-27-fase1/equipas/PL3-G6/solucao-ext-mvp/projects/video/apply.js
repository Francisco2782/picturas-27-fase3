// UC-VID-001: regras do pedido de aplicação de uma ferramenta a um vídeo (passo 5).
// Funções puras, testadas sem os outros serviços. Os textos das mensagens são os do
// caso de uso (secção 2.4).

const { isTenth, formatSeconds } = require("./extract");

function envNumber(name, def) {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : def;
}

// RN2, RN12, RN21 (valores iniciais do MVP, alteráveis por configuração: REQ-049)
function getApplyLimits(type) {
  const premium = type === "premium";
  return {
    plan: premium ? "premium" : "free",
    maxIntervalSec: envNumber(premium ? "VIDEO_APPLY_MAX_INTERVAL_PREMIUM_S" : "VIDEO_APPLY_MAX_INTERVAL_FREE_S", premium ? 300 : 30),
    minIntervalSec: 1, // RN13
    jobTimeoutSec: Math.round(
      envNumber(premium ? "VIDEO_APPLY_TIMEOUT_PREMIUM_MIN" : "VIDEO_APPLY_TIMEOUT_FREE_MIN", premium ? 60 : 10) * 60,
    ),
    queueTimeoutSec: Math.round(envNumber("VIDEO_APPLY_QUEUE_TIMEOUT_MIN", 5) * 60),
  };
}

// RN6 / REQ-003: ferramentas que não alteram as dimensões do fotograma, com os mesmos
// parâmetros (nome, intervalo e passo) das ferramentas de imagem no editor (REQ-004, 039).
// Para tornar outra ferramenta aplicável a vídeo, acrescenta-se aqui a definição e uma
// linha no registo do serviço de vídeo (videoService/apply/tools_registry.py): REQ-047.
const VIDEO_TOOLS = {
  brightness: { label: "Brilho", suffix: "brilho", param: "brightness", min: 0, max: 2, step: 0.01, default: 1 },
  contrast: { label: "Contraste", suffix: "contraste", param: "contrastFactor", min: 0, max: 2, step: 0.01, default: 1 },
  saturation: { label: "Saturação", suffix: "saturacao", param: "saturationFactor", min: 0, max: 2, step: 0.01, default: 1 },
  binarization: { label: "Binarização", suffix: "binarizacao", param: "threshold", min: 0, max: 255, step: 1, default: 128 },
};

const MSG = {
  E1: "Não foi possível ler este vídeo. O ficheiro pode estar danificado ou usar um codec não suportado.",
  E2: (durationSec) =>
    `Intervalo inválido. O vídeo tem a duração de ${formatSeconds(durationSec)} s e o intervalo mínimo é de 1 s.`,
  E3: (maxSec) =>
    `Este pedido excede o limite do seu plano: intervalo até ${formatLimit(maxSec)}. Defina um intervalo mais curto.`,
  E4: "Atingiu o limite diário de operações.",
  E4_RESET: "A quota é reposta à meia-noite.",
  E5: "O processamento falhou. Tente novamente.",
  E6: "Esta ferramenta está temporariamente indisponível.",
  E7: "Não tem espaço suficiente para guardar o vídeo resultante.",
  E8: "Aguarde a conclusão do processamento de vídeo em curso.",
  RN20: "O processamento já terminou.",
  PREMIUM_INTERVAL: "Com o plano Premium pode processar intervalos até 5 min.",
};

// "30 s", "5 min", "1 min 30 s"
function formatLimit(sec) {
  const s = Math.round(sec);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

class ApplyError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.body = { code, error: message, ...extra };
  }
}

/**
 * Passo 5: valida o pedido e devolve { tool, params, start, end } (end = null: até ao fim).
 * req   { tool, params, start?, end? }  (sem intervalo: o vídeo inteiro, FA1)
 * video { duration_s, fps, width, height }
 */
function planApply(req, video, limits) {
  const duration = Number(video && video.duration_s);
  // E1 / REQ-034: o vídeo tem de ter sido lido com sucesso no carregamento
  if (!(duration > 0) || !(Number(video.fps) > 0) || !video.width || !video.height) {
    throw new ApplyError(422, "UNREADABLE_VIDEO", MSG.E1);
  }

  // RN6 / REQ-003
  const def = VIDEO_TOOLS[req && req.tool];
  if (!def) throw new ApplyError(400, "INVALID_TOOL", "Esta ferramenta não pode ser aplicada a vídeo.");

  // REQ-039: parâmetros dentro dos valores permitidos para a ferramenta
  const value = Number(req.params && req.params[def.param]);
  if (!Number.isFinite(value) || value < def.min || value > def.max) {
    throw new ApplyError(
      400,
      "INVALID_PARAMS",
      `O parâmetro da ferramenta ${def.label.toLowerCase()} tem de estar entre ${def.min} e ${def.max}.`,
    );
  }
  if (def.step === 1 && !Number.isInteger(value)) {
    throw new ApplyError(400, "INVALID_PARAMS", `O parâmetro da ferramenta ${def.label.toLowerCase()} tem de ser um número inteiro.`);
  }

  // FA1: sem intervalo, o vídeo inteiro
  const durationT = Math.floor(duration * 10 + 1e-6); // último instante válido, em décimas
  const blank = (v) => v === undefined || v === null || v === "";
  const start = blank(req.start) ? 0 : Number(req.start);
  const wholeToEnd = blank(req.end);
  const end = wholeToEnd ? duration : Number(req.end);

  // RN13 / REQ-005: resolução de 0,1 s; E2 / REQ-007
  if (!Number.isFinite(start) || !Number.isFinite(end) || !isTenth(start) || (!wholeToEnd && !isTenth(end))) {
    throw new ApplyError(400, "INVALID_INTERVAL", MSG.E2(duration));
  }
  const startT = Math.round(start * 10);
  const endT = wholeToEnd ? duration * 10 : Math.round(end * 10);
  if (startT < 0 || startT >= endT || (!wholeToEnd && endT > durationT) || endT - startT < limits.minIntervalSec * 10 - 1e-6) {
    throw new ApplyError(400, "INVALID_INTERVAL", MSG.E2(duration));
  }

  // E3 / REQ-008: duração do intervalo acima do limite do perfil (também no FA1)
  if ((endT - startT) / 10 > limits.maxIntervalSec + 1e-6) {
    throw new ApplyError(400, "INTERVAL_TOO_LONG", MSG.E3(limits.maxIntervalSec), {
      maxIntervalSec: limits.maxIntervalSec,
      suggestPremium: limits.plan === "free",
    });
  }

  return {
    tool: req.tool,
    params: { [def.param]: value },
    start: startT / 10,
    end: wholeToEnd ? null : endT / 10,
    intervalSec: (endT - startT) / 10,
  };
}

// Nome do vídeo resultante: {nome do original}_{ferramenta}.mp4 (RN3: o resultado é MP4).
// Se já existir, o registo acrescenta o sufixo numérico do UC-VID-002 (RN9).
function resultName(videoName, tool) {
  const name = String(videoName || "video");
  const i = name.lastIndexOf(".");
  const base = i > 0 ? name.slice(0, i) : name;
  return `${base}_${VIDEO_TOOLS[tool] ? VIDEO_TOOLS[tool].suffix : tool}.mp4`;
}

// Para o formulário (passos 2 e 3)
function toolsForClient() {
  return Object.entries(VIDEO_TOOLS).map(([id, d]) => ({
    id,
    label: d.label,
    param: d.param,
    min: d.min,
    max: d.max,
    step: d.step,
    default: d.default,
  }));
}

module.exports = {
  getApplyLimits,
  planApply,
  resultName,
  toolsForClient,
  formatLimit,
  VIDEO_TOOLS,
  ApplyError,
  MSG,
};
