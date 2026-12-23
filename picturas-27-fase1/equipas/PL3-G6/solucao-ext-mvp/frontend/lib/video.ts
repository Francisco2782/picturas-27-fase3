// Utilitários de vídeo (UC-VID-002).
// Os limites vêm do servidor (GET .../video/limits), que os lê da configuração do
// serviço projects (REQ-VID-CARREG-057) e, num projeto partilhado, devolve os do
// dono (RN8). As verificações feitas aqui servem só para responder depressa ao
// utilizador; quem decide é o servidor (A3).

import axios from "axios";

export const VIDEO_ACCEPTED_EXTENSIONS = [".mp4", ".mov"];
export const VIDEO_MAX_FILES = 5; // RN7 (valor por omissão, antes de os limites chegarem)

const MB = 1024 * 1024;

export type VideoPlan = "free" | "premium";

// Resposta de GET /projects/:owner/:project/video/limits
export interface VideoLimitsInfo {
  plan: VideoPlan;
  maxFileBytes: number;
  maxDurationSec: number;
  maxLongSide: number;
  maxShortSide: number;
  maxFilesPerRequest: number;
  acceptedExtensions: string[];
  spaceBytes: number;
  usedBytes: number;
  reservedBytes: number;
  availableBytes: number;
}

export const planLabel = (plan: VideoPlan) => (plan === "premium" ? "Premium" : "Registado");

// ---- Mensagens (documento UC-VID-002 v1.3, secção 2.4) ----
export const MSG_E1 =
  "Formato não suportado. Os formatos aceites são MP4 e MOV.";
export const MSG_E6 = "O carregamento foi interrompido. Tente novamente.";
export const MSG_E7 =
  "Não foi possível guardar o vídeo neste momento. Tente mais tarde.";
export const MSG_E8 =
  "Não tem permissão para adicionar vídeos a este projeto. Inicie sessão novamente ou peça acesso ao dono do projeto.";
// REQ-VID-CARREG-023: só quando o plano do DONO é Registado
export const MSG_PREMIUM_HINT =
  " Com o plano Premium do dono do projeto, os limites são maiores.";
// E5 (UC-VID-002 v1.4): sugerir remover vídeos (FA6) ou eliminar projetos que já não usa
export const MSG_E5_HINT =
  " Pode remover vídeos ou eliminar projetos que já não usa para libertar espaço.";

export function noSpaceMessage(
  size: number,
  available: number,
  plan: VideoPlan | null,
): string {
  const msg = `Não tem espaço suficiente: este vídeo ocupa ${Math.ceil(size / MB)} MB e tem ${Math.max(0, Math.floor(available / MB))} MB disponíveis.`;
  return msg + MSG_E5_HINT + (plan === "free" ? MSG_PREMIUM_HINT : "");
}

function trim1(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes >= 1024 * MB) return `${(bytes / (1024 * MB)).toFixed(2)} GB`;
  if (bytes >= MB) return `${trim1(bytes / MB)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

// Espaço de vídeos sempre em MB, para os dois valores serem comparáveis
// ("1018 MB de 1024 MB" em vez de "1018 MB de 1.00 GB")
export function formatMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  return `${Math.floor(bytes / MB)} MB`;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "—";
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function splitName(name: string): { base: string; ext: string } {
  const i = name.lastIndexOf(".");
  if (i <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, i), ext: name.slice(i).toLowerCase() };
}

export function sanitizeBase(base: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return cleaned.length > 0 ? cleaned : "video";
}

// Nome único no projeto (RN9), sem distinguir maiúsculas. Mesmo formato do servidor: "nome (1).mp4".
export function uniqueVideoName(
  base: string,
  ext: string,
  taken: Set<string>,
): string {
  const first = `${base}${ext}`;
  if (!taken.has(first.toLowerCase())) return first;
  let n = 1;
  while (taken.has(`${base} (${n})${ext}`.toLowerCase())) n++;
  return `${base} (${n})${ext}`;
}

export function tooLargeMessage(
  size: number,
  maxBytes: number,
  plan: VideoPlan | null,
): string {
  const msg = `O ficheiro tem ${Math.ceil(size / MB)} MB e o limite do seu plano é de ${Math.round(maxBytes / MB)} MB.`;
  // REQ-023: só sugere Premium quando o plano do DONO é Registado
  return plan === "free" ? msg + MSG_PREMIUM_HINT : msg;
}

// Verificações do passo 3 (extensão e tamanho). Devolve a mensagem de erro ou null.
// maxBytes = null quando o limite não é conhecido (projeto partilhado: conta o plano do dono, RN8;
// nesse caso quem decide é o servidor).
export function validateVideoFile(
  file: File,
  maxBytes: number | null,
  plan: VideoPlan | null,
): string | null {
  const { ext } = splitName(file.name);
  if (!VIDEO_ACCEPTED_EXTENSIONS.includes(ext)) return MSG_E1;
  if (file.size <= 0) return "O ficheiro está vazio.";
  if (maxBytes !== null && file.size > maxBytes)
    return tooLargeMessage(file.size, maxBytes, plan);
  return null;
}

type ServerErrorBody = {
  error?: unknown;
  code?: unknown;
  ownerType?: unknown;
  suggestPremium?: unknown;
};

function bodyOf(error: unknown): ServerErrorBody {
  if (!axios.isAxiosError(error)) return {};
  const data = error.response?.data;
  return data && typeof data === "object" ? (data as ServerErrorBody) : {};
}

// Traduz uma falha do carregamento para a mensagem a mostrar (E1 a E8).
// O servidor já devolve o texto do caso de uso em "error"; aqui acrescentam-se as
// sugestões (Premium só se o plano do dono for Registado, REQ-023; remover vídeos ou
// eliminar projetos na E5).
// Nota: se o servidor recusa a meio de um envio grande, fecha a ligação e o browser
// pode não chegar a ver o corpo do erro: nesse caso aparece como erro de rede (E6).
export function getVideoUploadError(error: unknown): string {
  if (!axios.isAxiosError(error)) return MSG_E6;
  if (!error.response) return MSG_E6;

  const status = error.response.status;
  const body = bodyOf(error);
  const serverMsg = typeof body.error === "string" ? body.error : undefined;
  const premium = body.suggestPremium === true ? MSG_PREMIUM_HINT : "";

  switch (status) {
    case 413: // E2
      return (serverMsg ?? "O ficheiro excede o limite do seu plano.") + premium;
    case 415: // E1
      return MSG_E1;
    case 422: // E3, E4
      return (serverMsg ?? "Não foi possível ler este vídeo.") + premium;
    case 507: // E5
      return (serverMsg ?? "Não tem espaço suficiente.") + MSG_E5_HINT + premium;
    case 401: // E8
      return MSG_E8;
    case 403:
      return body.code === "ANONYMOUS_NOT_ALLOWED"
        ? (serverMsg ?? "Os utilizadores anónimos não podem carregar vídeos.")
        : MSG_E8;
    case 400:
      return serverMsg ?? "O pedido de carregamento não é válido.";
    default: // E7
      return MSG_E7;
  }
}
