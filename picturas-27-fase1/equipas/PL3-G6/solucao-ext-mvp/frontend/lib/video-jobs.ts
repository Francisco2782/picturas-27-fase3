// Trabalhos de vídeo: extração de fotogramas (UC-VID-003) e aplicação de uma ferramenta
// a um intervalo do vídeo (UC-VID-001).
// O servidor (serviço projects) é quem valida; as verificações aqui servem só para
// mostrar ao utilizador, antes de confirmar, o que o pedido vai fazer (por exemplo o
// n.º de fotogramas, REQ-VID-EXTR-007) e para responder depressa a erros óbvios.

import axios from "axios";
import { api } from "./axios";

export type VideoJobStatus = "queued" | "processing" | "done" | "cancelled" | "failed";
export type FrameFormat = "png" | "jpg";
export type ExtractMode = "step" | "count" | "single";

export type VideoJobType = "extract" | "apply";

export interface VideoJob {
  _id: string;
  type?: VideoJobType;
  tool?: string | null;
  result_name?: string | null;
  result_video_id?: string | null;
  start_s?: number | null;
  end_s?: number | null;
  saving?: boolean;
  video_id: string;
  video_name: string;
  requester_id: string;
  status: VideoJobStatus;
  done: number;
  total: number;
  format: FrameFormat;
  error_code: string | null;
  error_message: string | null;
  image_count: number;
  createdAt: string;
  finishedAt: string | null;
}

export interface ExtractLimits {
  plan: "free" | "premium";
  maxFrames: number;
  minStep: number;
  maxStep: number;
  maxProjectImages: number;
}

// UC-VID-001: ferramenta aplicável a vídeo (RN6), com os parâmetros das imagens (REQ-004)
export interface VideoToolDef {
  id: string;
  label: string;
  param: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface ApplyInfo {
  plan: "free" | "premium";
  maxIntervalSec: number;
  minIntervalSec: number;
  tools: VideoToolDef[];
}

export interface VideoJobsInfo {
  jobs: VideoJob[];
  applyInProgress: boolean;
  callerHasActiveJob: boolean;
  limits: ExtractLimits | null;
  apply?: ApplyInfo | null;
}

export interface ApplyRequest {
  tool: string;
  params: Record<string, number>;
  start?: number;
  end?: number;
}

export interface ExtractRequest {
  mode: ExtractMode;
  start?: number;
  end?: number;
  step?: number;
  count?: number;
  at?: number;
  format: FrameFormat;
}

// RN11: nomes dos estados mostrados ao utilizador
export const STATUS_LABEL: Record<VideoJobStatus, string> = {
  queued: "Em fila",
  processing: "A processar",
  done: "Concluído",
  cancelled: "Cancelado",
  failed: "Falhou",
};

export const isActiveJob = (j: Pick<VideoJob, "status">) =>
  j.status === "queued" || j.status === "processing";

// Nomes das ferramentas aplicáveis a vídeo, para os avisos (o formulário usa os do servidor)
export const TOOL_LABEL: Record<string, string> = {
  brightness: "Brilho",
  contrast: "Contraste",
  saturation: "Saturação",
  binarization: "Binarização",
};

// ---- Mensagens do UC-VID-001 (secção 2.4)
export const APPLY_MSG = {
  E1: "Não foi possível ler este vídeo. O ficheiro pode estar danificado ou usar um codec não suportado.",
  E2: (durationSec: number) =>
    `Intervalo inválido. O vídeo tem a duração de ${formatSecPublic(durationSec)} s e o intervalo mínimo é de 1 s.`,
  E3: (maxSec: number) =>
    `Este pedido excede o limite do seu plano: intervalo até ${formatLimit(maxSec)}. Defina um intervalo mais curto.`,
  PREMIUM_INTERVAL: " Com o plano Premium pode processar intervalos até 5 min.",
};

export function formatLimit(sec: number): string {
  const s = Math.round(sec);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

// ---- Mensagens (documento UC-VID-003, secção de exceções)
export const MSG_E6 = "Aguarde a conclusão do processamento em curso.";
export const MSG_E7 = "Aguarde a conclusão do processamento de vídeo em curso.";
export const MSG_RN15 = "Aguarde a conclusão da extração de fotogramas.";
export const MSG_PREMIUM = " Com o plano Premium pode extrair mais fotogramas por pedido.";
// E3: sugestão do Premium quando a quota diária está esgotada
export const MSG_PREMIUM_QUOTA = " Com o plano Premium não há limite diário de operações.";
export const MSG_E3 = "Atingiu o limite diário de operações. A quota é reposta à meia-noite.";
// Passo 2 / RN14 / REQ-VID-EXTR-008 (só Registado): custo de aplicar uma ferramenta de IA
// a todos os fotogramas, face às operações disponíveis nesse dia
export const aiCostWarning = (n: number, remaining: number) =>
  `Aplicar uma ferramenta de IA a todos os fotogramas custaria ${n} operaç${n === 1 ? "ão" : "ões"}; depois desta extração fica${remaining === 1 ? "" : "m"} com ${remaining} disponíve${remaining === 1 ? "l" : "is"} hoje.`;

const formatSec = (s: number) => String(Math.round(s * 10) / 10).replace(".", ",");
export const formatSecPublic = formatSec;

// Trabalha em décimas de segundo, como o servidor (REQ-VID-EXTR-003)
const tenths = (x: number) => Math.round(x * 10);
export const isTenth = (x: number) => Number.isFinite(x) && Math.abs(x * 10 - Math.round(x * 10)) < 1e-6;
export const roundTenth = (x: number) => Math.round(x * 10) / 10;
// último instante pedível: a duração arredondada para baixo a 0,1 s (como no servidor)
export const lastTenth = (durationSec: number) => Math.floor(durationSec * 10 + 1e-6) / 10;

// acima disto só interessa o número (o pedido vai ser recusado pela E2)
const MAX_PREVIEW = 10_000;

/**
 * Número de fotogramas que o pedido gera, ou a mensagem de erro (E1, E2, E8 e
 * validações de frequência/quantidade). Igual às regras do servidor.
 */
export function previewExtraction(
  req: ExtractRequest,
  durationSec: number,
  limits: ExtractLimits | null,
  projectImageCount: number,
): { count: number; instants: number[]; error: string | null; suggestPremium: boolean } {
  const fail = (error: string, suggestPremium = false) => ({ count: 0, instants: [], error, suggestPremium });
  const E1 = `Intervalo inválido. O vídeo tem a duração de ${formatSec(durationSec)} s.`;
  const durT = Math.round(lastTenth(durationSec) * 10); // último instante válido, em décimas
  let instantsT: number[];
  let n: number;

  if (req.mode === "single") {
    const at = req.at ?? 0;
    if (!isTenth(at) || at < 0 || tenths(at) > durT) return fail(E1);
    instantsT = [tenths(at)];
    n = 1;
  } else {
    const start = req.start ?? 0;
    const end = req.end ?? durT / 10; // FA3: o vídeo inteiro
    if (!Number.isFinite(start) || !Number.isFinite(end)) return fail(E1);
    if (!isTenth(start) || !isTenth(end)) return fail("Os instantes têm de ser indicados com resolução de 0,1 s.");
    const sT = tenths(start);
    const eT = tenths(end);
    if (sT < 0 || sT >= eT || eT > durT) return fail(E1);

    if (req.mode === "step") {
      const step = req.step ?? NaN;
      const min = limits?.minStep ?? 0.1;
      const max = limits?.maxStep ?? 60;
      if (!isTenth(step) || step < min - 1e-9 || step > max + 1e-9)
        return fail(`A frequência tem de estar entre ${formatSec(min)} s e ${formatSec(max)} s.`);
      n = Math.floor((eT - sT) / tenths(step)) + 1; // RN3
      instantsT = n > MAX_PREVIEW ? [] : Array.from({ length: n }, (_, i) => sT + i * tenths(step));
    } else {
      const count = req.count ?? NaN;
      if (!Number.isInteger(count) || count < 1) return fail("O número de fotogramas tem de ser um inteiro positivo.");
      n = count;
      instantsT =
        count === 1
          ? [sT]
          : count > MAX_PREVIEW
            ? []
            : Array.from({ length: count }, (_, i) => sT + (i * (eT - sT)) / (count - 1));
    }
  }

  if (limits && n > limits.maxFrames) {
    return {
      ...fail(
        `Este pedido gera ${n} fotogramas e o seu plano permite até ${limits.maxFrames} por pedido. Reduza o intervalo ou aumente o espaçamento entre fotogramas.`,
        limits.plan === "free",
      ),
      count: n,
    };
  }
  if (limits) {
    const free = limits.maxProjectImages - projectImageCount;
    if (n > free)
      return {
        ...fail(
          `Este pedido geraria ${n} fotogramas e o projeto só pode ter mais ${Math.max(0, free)} imagens (limite: ${limits.maxProjectImages}). Reduza o pedido ou remova imagens.`,
        ),
        count: n,
      };
  }
  return { count: n, instants: instantsT.map((t) => t / 10), error: null, suggestPremium: false };
}

// RN6: {nome do vídeo}_{mm-ss-d}.{png|jpg}
export function frameName(videoName: string, seconds: number, format: FrameFormat): string {
  const i = videoName.lastIndexOf(".");
  const base = i > 0 ? videoName.slice(0, i) : videoName;
  const t = Math.round(seconds * 10);
  const mm = String(Math.floor(t / 600)).padStart(2, "0");
  const ss = String(Math.floor((t % 600) / 10)).padStart(2, "0");
  return `${base}_${mm}-${ss}-${t % 10}.${format}`;
}

// ---- API (via API Gateway)

function buildQuery(ownerId?: string, shareId?: string) {
  if (!shareId) return "";
  const search = new URLSearchParams();
  if (ownerId) search.set("owner", ownerId);
  search.set("share", shareId);
  return `?${search.toString()}`;
}

type Target = { uid: string; pid: string; token: string; ownerId?: string; shareId?: string };
const pathUid = ({ uid, ownerId, shareId }: Target) => (shareId ? ownerId! : uid);

export const fetchVideoJobs = async (t: Target): Promise<VideoJobsInfo> => {
  const r = await api.get<VideoJobsInfo>(`/projects/${pathUid(t)}/${t.pid}/video-jobs${buildQuery(t.ownerId, t.shareId)}`, {
    headers: { Authorization: `Bearer ${t.token}` },
  });
  return r.data;
};

export const requestExtraction = async (t: Target & { videoId: string; body: ExtractRequest }): Promise<VideoJob> => {
  const r = await api.post<VideoJob>(
    `/projects/${pathUid(t)}/${t.pid}/video/${t.videoId}/extract${buildQuery(t.ownerId, t.shareId)}`,
    t.body,
    { headers: { Authorization: `Bearer ${t.token}` } },
  );
  return r.data;
};

export const cancelVideoJob = async (t: Target & { jobId: string }): Promise<VideoJob> => {
  const r = await api.post<VideoJob>(
    `/projects/${pathUid(t)}/${t.pid}/video-jobs/${t.jobId}/cancel${buildQuery(t.ownerId, t.shareId)}`,
    {},
    { headers: { Authorization: `Bearer ${t.token}` } },
  );
  return r.data;
};

// UC-VID-001, passos 5 a 7
export const requestApply = async (t: Target & { videoId: string; body: ApplyRequest }): Promise<VideoJob> => {
  const r = await api.post<VideoJob>(
    `/projects/${pathUid(t)}/${t.pid}/video/${t.videoId}/apply${buildQuery(t.ownerId, t.shareId)}`,
    t.body,
    { headers: { Authorization: `Bearer ${t.token}` } },
  );
  return r.data;
};

/**
 * UC-VID-001, passo 5 (as mesmas regras do servidor): devolve a mensagem de erro, ou null.
 * start/end indefinidos = vídeo inteiro (FA1).
 */
export function checkApply(
  req: { start?: number; end?: number; value?: number },
  tool: VideoToolDef | null,
  durationSec: number,
  info: ApplyInfo | null,
): { error: string | null; suggestPremium: boolean; intervalSec: number } {
  const fail = (error: string, suggestPremium = false) => ({ error, suggestPremium, intervalSec: 0 });
  if (!tool) return fail("Escolha uma ferramenta.");
  const v = req.value;
  if (v === undefined || !Number.isFinite(v) || v < tool.min || v > tool.max || (tool.step === 1 && !Number.isInteger(v)))
    return fail(`O valor tem de estar entre ${tool.min} e ${tool.max}.`);
  const start = req.start ?? 0;
  const wholeToEnd = req.end === undefined;
  const end = wholeToEnd ? durationSec : req.end!;
  if (!Number.isFinite(start) || !Number.isFinite(end) || !isTenth(start) || (!wholeToEnd && !isTenth(end)))
    return fail(APPLY_MSG.E2(durationSec));
  const sT = tenths(start);
  const eT = wholeToEnd ? durationSec * 10 : tenths(end);
  const durT = Math.round(lastTenth(durationSec) * 10);
  const minT = (info?.minIntervalSec ?? 1) * 10;
  if (sT < 0 || sT >= eT || (!wholeToEnd && eT > durT) || eT - sT < minT - 1e-6) return fail(APPLY_MSG.E2(durationSec));
  const intervalSec = (eT - sT) / 10;
  if (info && intervalSec > info.maxIntervalSec + 1e-6)
    return { ...fail(APPLY_MSG.E3(info.maxIntervalSec), info.plan === "free"), intervalSec };
  return { error: null, suggestPremium: false, intervalSec };
}

// Mensagem a mostrar quando o pedido é recusado (E1 a E8, RN1, RN16)
export function getExtractError(error: unknown): string {
  if (!axios.isAxiosError(error) || !error.response) return "A extração falhou. Tente novamente.";
  const data = (error.response.data ?? {}) as { error?: unknown; code?: unknown; suggestPremium?: unknown };
  const msg = typeof data.error === "string" ? data.error : null;
  if (error.response.status === 401 || error.response.status === 403)
    return msg ?? "Não tem permissão para extrair fotogramas neste projeto.";
  // Premium: pela quota (E3 do 003, E4 do 001), pelo intervalo (E3 do 001) ou pelos fotogramas (E2 do 003)
  const premium =
    data.suggestPremium !== true
      ? ""
      : data.code === "NO_OPERATIONS"
        ? MSG_PREMIUM_QUOTA
        : data.code === "INTERVAL_TOO_LONG"
          ? APPLY_MSG.PREMIUM_INTERVAL
          : MSG_PREMIUM;
  return (msg ?? "A extração falhou. Tente novamente.") + premium;
}
