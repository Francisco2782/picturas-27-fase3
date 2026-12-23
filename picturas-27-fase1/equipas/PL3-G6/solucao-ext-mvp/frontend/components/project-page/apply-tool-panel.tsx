"use client";

import { useMemo, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { LoaderCircle, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useVideoJobs, videoJobsKey } from "@/hooks/use-video-jobs";
import { useUpdateSession } from "@/lib/mutations/session";
import type { ProjectVideo } from "@/lib/projects";
import { cn } from "@/lib/utils";
import {
  APPLY_MSG,
  checkApply,
  formatLimit,
  formatSecPublic,
  getExtractError,
  lastTenth,
  MSG_E3,
  MSG_E7,
  MSG_PREMIUM_QUOTA,
  requestApply,
  roundTenth,
  type VideoToolDef,
} from "@/lib/video-jobs";
import { useCanEditProject, useProjectInfo } from "@/providers/project-provider";
import { useSession } from "@/providers/session-provider";

const parseNum = (s: string): number | undefined => {
  const t = s.trim().replace(",", ".");
  return t === "" ? undefined : Number(t);
};

// Como no editor de imagens: fatores em percentagem (1,0 = 0 %), limiar em número
function formatValue(tool: VideoToolDef, v: number) {
  if (tool.max === 2 && tool.default === 1) return `${Math.round(v * 100 - 100)}%`;
  return String(v);
}

// UC-VID-001: aplicar uma ferramenta de imagem a um intervalo do vídeo aberto no pop-up.
// Passos 2 a 5: ferramenta (RN6), parâmetros (os das imagens, REQ-004), intervalo com
// resolução de 0,1 s (RN13, FA1 sem intervalo) e, no perfil Registado, o custo de
// 1 operação face às disponíveis (REQ-012).
export function ApplyToolPanel({
  video,
  videoRef,
  onRequested,
}: {
  video: ProjectVideo;
  videoRef: RefObject<HTMLVideoElement | null>;
  onRequested?: () => void;
}) {
  const session = useSession();
  const project = useProjectInfo();
  const canEdit = useCanEditProject();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();
  const updateSession = useUpdateSession();

  const pid = project._id;
  const ownerId = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const isAnonymous = session.user.type === "anonymous";

  const jobsQuery = useVideoJobs({
    uid: session.user._id,
    pid,
    token: session.token,
    ownerId,
    shareId,
    enabled: canEdit && !isAnonymous,
  });
  const info = jobsQuery.data?.apply ?? null;
  const tools = info?.tools ?? [];

  const [open, setOpen] = useState(false);
  const [toolId, setToolId] = useState<string>("brightness");
  const [values, setValues] = useState<Record<string, number>>({});
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const tool = tools.find((t) => t.id === toolId) ?? tools[0] ?? null;
  const value = tool ? (values[tool.id] ?? tool.default) : undefined;

  // E1: só os vídeos lidos com sucesso no carregamento têm estes metadados
  const readable =
    typeof video.duration_s === "number" && video.duration_s > 0 && !!video.fps && !!video.width && !!video.height;
  const duration = readable ? (video.duration_s as number) : 0;

  const check = useMemo(
    () => (readable ? checkApply({ start: parseNum(start), end: parseNum(end), value }, tool, duration, info) : null),
    [readable, start, end, value, tool, duration, info],
  );

  if (!canEdit || isAnonymous) return null; // RN1, RN16: sem acesso (a extração já explica)

  const remaining = session.user.remaining_operations;
  const isFree = session.user.type === "free";
  const noQuota = isFree && typeof remaining === "number" && remaining <= 0;
  // E8 (RN10) e E4
  const blocked = !readable
    ? APPLY_MSG.E1
    : jobsQuery.data?.callerHasActiveJob
      ? MSG_E7
      : noQuota
        ? MSG_E3 + MSG_PREMIUM_QUOTA
        : null;

  const setFromPlayer = (setter: (v: string) => void) => {
    const el = videoRef.current;
    if (el) setter(formatSecPublic(Math.min(roundTenth(el.currentTime), lastTenth(duration))));
  };

  const submit = async () => {
    if (!tool || value === undefined) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const s = parseNum(start);
      const e = parseNum(end);
      await requestApply({
        uid: session.user._id,
        pid,
        token: session.token,
        ownerId: ownerId === session.user._id ? undefined : ownerId,
        shareId,
        videoId: video._id,
        body: {
          tool: tool.id,
          params: { [tool.param]: value },
          ...(s !== undefined ? { start: s } : {}),
          ...(e !== undefined ? { end: e } : {}),
        },
      });
      qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
      if (isFree) updateSession.mutate({ userId: session.user._id, token: session.token }); // RN5: reservada
      toast({
        title: "Processamento pedido",
        description: "Pode acompanhar o progresso no topo do projeto. O vídeo original não é alterado.",
      });
      setOpen(false);
      onRequested?.();
    } catch (err) {
      setServerError(getExtractError(err));
      qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={open ? "secondary" : "outline"}
          size="sm"
          disabled={!!blocked && !open}
          onClick={() => setOpen((o) => !o)}
        >
          <Wand2 /> Aplicar ferramenta ao vídeo…
        </Button>
        {blocked && !open && blocked !== MSG_E7 && (
          <span className="text-xs text-amber-600 dark:text-amber-400">{blocked}</span>
        )}
      </div>

      {open && (
        <div className="flex flex-col gap-3 rounded-md border p-3">
          {/* passo 2 / REQ-003: só as ferramentas que não alteram as dimensões (RN6) */}
          <div className="flex flex-wrap gap-1">
            {tools.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setToolId(t.id)}
                className={cn(
                  "rounded-md border px-3 py-1 text-sm transition-colors",
                  tool?.id === t.id ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                {t.label}
              </button>
            ))}
            {tools.length === 0 && <LoaderCircle className="size-4 animate-spin" />}
          </div>

          {/* passo 3 / REQ-004: os mesmos parâmetros das imagens */}
          {tool && value !== undefined && (
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <span>{tool.label}</span>
                <span className="font-semibold tabular-nums">{formatValue(tool, value)}</span>
              </div>
              <Slider
                min={tool.min}
                max={tool.max}
                step={tool.step}
                value={[value]}
                onValueChange={(v: number[]) => setValues((old) => ({ ...old, [tool.id]: v[0] }))}
              />
            </div>
          )}

          {/* passo 4 / REQ-005, 006: intervalo com 0,1 s; vazio = vídeo inteiro (FA1) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="apply-start">Início (s)</Label>
              <div className="flex gap-1">
                <Input id="apply-start" inputMode="decimal" placeholder="0" value={start} onChange={(e) => setStart(e.target.value)} />
                <Button type="button" variant="ghost" size="sm" onClick={() => setFromPlayer(setStart)}>
                  Posição atual
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="apply-end">Fim (s)</Label>
              <div className="flex gap-1">
                <Input
                  id="apply-end"
                  inputMode="decimal"
                  placeholder={formatSecPublic(lastTenth(duration))}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
                <Button type="button" variant="ghost" size="sm" onClick={() => setFromPlayer(setEnd)}>
                  Posição atual
                </Button>
              </div>
            </div>
          </div>
          <p className="-mt-1 text-xs text-muted-foreground">
            Instantes com resolução de 0,1 s; intervalo mínimo de 1 s
            {info ? ` e máximo de ${formatLimit(info.maxIntervalSec)} no seu plano` : ""}. Sem intervalo, aplica-se ao
            vídeo inteiro. O resultado é guardado como um vídeo novo; o original não é alterado.
          </p>

          <div className="text-sm">
            {check?.error ? (
              <p className="text-destructive">
                {check.error}
                {check.suggestPremium ? APPLY_MSG.PREMIUM_INTERVAL : ""}
              </p>
            ) : check ? (
              <p>
                Vai aplicar <span className="font-semibold">{tool?.label.toLowerCase()}</span> a{" "}
                <span className="font-semibold">{formatSecPublic(check.intervalSec)} s</span> do vídeo.
              </p>
            ) : null}
            {/* REQ-012: o Registado sabe, antes de confirmar, que gasta 1 operação */}
            {isFree && typeof remaining === "number" && (
              <p className="mt-1 text-xs text-muted-foreground">
                Este pedido consome 1 das suas operações diárias (restam {remaining}).
              </p>
            )}
            {blocked && <p className="mt-1 text-amber-600 dark:text-amber-400">{blocked}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Fechar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={submitting || !!blocked || !check || !!check.error || jobsQuery.isLoading}
              onClick={submit}
            >
              {submitting && <LoaderCircle className="animate-spin" />} Aplicar
            </Button>
          </div>
        </div>
      )}

      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
    </div>
  );
}
