"use client";

import { useMemo, useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Camera, Images, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useVideoJobs, videoJobsKey } from "@/hooks/use-video-jobs";
import { useUpdateSession } from "@/lib/mutations/session";
import type { ProjectVideo } from "@/lib/projects";
import { cn } from "@/lib/utils";
import {
  aiCostWarning,
  frameName,
  getExtractError,
  MSG_E6,
  MSG_E7,
  MSG_E3,
  MSG_PREMIUM,
  MSG_PREMIUM_QUOTA,
  previewExtraction,
  requestExtraction,
  lastTenth,
  roundTenth,
  type ExtractRequest,
  type FrameFormat,
} from "@/lib/video-jobs";
import { useCanEditProject, useProjectInfo } from "@/providers/project-provider";
import { useSession } from "@/providers/session-provider";

const AI_PROCEDURES = ["bg_remove_ai", "cut_ai", "obj_ai", "people_ai", "text_ai", "upgrade_ai", "expand_ai"];

// "2,5" ou "2.5"; vazio = não indicado
const parseNum = (s: string): number | undefined => {
  const t = s.trim().replace(",", ".");
  return t === "" ? undefined : Number(t);
};
const fmt = (n: number) => String(roundTenth(n)).replace(".", ",");

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-md border p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded px-3 py-1 text-sm transition-colors",
            value === o.value ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// UC-VID-003: pedido de extração de fotogramas a partir do vídeo aberto no pop-up.
// Passos 2 a 5 (intervalo, frequência ou quantidade, formato, n.º de fotogramas
// calculado antes de confirmar) e FA2 (guardar o fotograma que está a ser mostrado).
export function ExtractFramesPanel({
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
  const info = jobsQuery.data;
  const limits = info?.limits ?? null;

  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [mode, setMode] = useState<"step" | "count">("step");
  const [step, setStep] = useState("1");
  const [count, setCount] = useState("10");
  const [format, setFormat] = useState<FrameFormat>("png");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const duration = typeof video.duration_s === "number" && video.duration_s > 0 ? video.duration_s : null;
  const imageCount = project.imgs?.length ?? 0;
  const hasAiTools = (project.tools ?? []).some((t) => AI_PROCEDURES.includes(t.procedure));

  const request: ExtractRequest = useMemo(
    () => ({
      mode,
      start: parseNum(start),
      end: parseNum(end),
      step: mode === "step" ? parseNum(step) : undefined,
      count: mode === "count" ? parseNum(count) : undefined,
      format,
    }),
    [mode, start, end, step, count, format],
  );

  const preview = useMemo(
    () => (duration === null ? null : previewExtraction(request, duration, limits, imageCount)),
    [request, duration, limits, imageCount],
  );

  if (!canEdit) return null;

  if (isAnonymous) {
    // RN1
    return (
      <p className="text-sm text-muted-foreground">
        Inicie sessão com uma conta registada para extrair fotogramas deste vídeo.
      </p>
    );
  }

  if (duration === null) {
    return (
      <p className="text-sm text-muted-foreground">
        Não é possível extrair fotogramas deste vídeo porque a duração não está registada. Volte a carregá-lo.
      </p>
    );
  }

  // E3 (quota já esgotada, só Registado), E6 (Apply em curso), E7 (outro trabalho de vídeo do utilizador)
  const remaining = session.user.remaining_operations;
  const noQuota = session.user.type === "free" && typeof remaining === "number" && remaining <= 0;
  const blocked = info?.applyInProgress
    ? MSG_E6
    : info?.callerHasActiveJob
      ? MSG_E7
      : noQuota
        ? MSG_E3 + MSG_PREMIUM_QUOTA
        : null;
  const isFree = session.user.type === "free";

  const submit = async (body: ExtractRequest) => {
    setSubmitting(true);
    setServerError(null);
    try {
      await requestExtraction({
        uid: session.user._id,
        pid,
        token: session.token,
        ownerId: ownerId === session.user._id ? undefined : ownerId,
        shareId,
        videoId: video._id,
        body,
      });
      qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
      if (session.user.type === "free") {
        // RN5: a operação ficou reservada
        updateSession.mutate({ userId: session.user._id, token: session.token });
      }
      toast({
        title: "Extração pedida",
        description: "Pode acompanhar o progresso no topo do projeto.",
      });
      setOpen(false);
      onRequested?.();
    } catch (e) {
      const msg = getExtractError(e);
      setServerError(msg);
      qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
    } finally {
      setSubmitting(false);
    }
  };

  // FA2: o fotograma que está a ser mostrado no leitor
  const saveCurrent = () => {
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    const maxT = lastTenth(duration);
    const at = Math.min(Math.max(0, roundTenth(el.currentTime)), maxT);
    submit({ mode: "single", at, format });
  };

  const setFromPlayer = (setter: (v: string) => void) => {
    const el = videoRef.current;
    if (el) setter(fmt(Math.min(roundTenth(el.currentTime), lastTenth(duration))));
  };

  const busy = submitting || jobsQuery.isLoading;
  const names =
    preview && !preview.error && preview.instants.length > 0
      ? [
          frameName(video.name, preview.instants[0], format),
          preview.instants.length > 1
            ? frameName(video.name, preview.instants[preview.instants.length - 1], format)
            : null,
        ]
      : null;

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy || !!blocked}
          onClick={saveCurrent}
          title="Guarda como imagem do projeto o fotograma que está a ser mostrado"
        >
          {submitting ? <LoaderCircle className="animate-spin" /> : <Camera />} Guardar este fotograma
        </Button>
        <Button
          type="button"
          variant={open ? "secondary" : "outline"}
          size="sm"
          disabled={!!blocked && !open}
          onClick={() => setOpen((o) => !o)}
        >
          <Images /> Extrair fotogramas…
        </Button>
        <span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          Formato
          <Segmented
            value={format}
            onChange={setFormat}
            options={[
              { value: "png", label: "PNG" },
              { value: "jpg", label: "JPEG" },
            ]}
          />
        </span>
      </div>

      {blocked && <p className="text-sm text-amber-600 dark:text-amber-400">{blocked}</p>}

      {/* passo 5 / REQ-VID-EXTR-017: o Registado sabe, antes de pedir (também no FA2), que gasta 1 operação */}
      {isFree && !blocked && typeof remaining === "number" && (
        <p className="text-xs text-muted-foreground">
          Cada pedido de extração usa 1 das suas operações diárias (restam {remaining}).
        </p>
      )}

      {open && (
        <div className="flex flex-col gap-3 rounded-md border p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="extract-start">Início (s)</Label>
              <div className="flex gap-1">
                <Input
                  id="extract-start"
                  inputMode="decimal"
                  placeholder="0"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
                <Button type="button" variant="ghost" size="sm" onClick={() => setFromPlayer(setStart)}>
                  Posição atual
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="extract-end">Fim (s)</Label>
              <div className="flex gap-1">
                <Input
                  id="extract-end"
                  inputMode="decimal"
                  placeholder={fmt(lastTenth(duration))}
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
            Instantes com resolução de 0,1 s. Sem intervalo, usa o vídeo inteiro (0 a {fmt(lastTenth(duration))} s).
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "step", label: "A cada X segundos" },
                { value: "count", label: "N fotogramas" },
              ]}
            />
            {mode === "step" ? (
              <span className="flex items-center gap-1 text-sm">
                a cada
                <Input
                  aria-label="Segundos entre fotogramas"
                  inputMode="decimal"
                  className="w-20"
                  value={step}
                  onChange={(e) => setStep(e.target.value)}
                />
                s
              </span>
            ) : (
              <span className="flex items-center gap-1 text-sm">
                <Input
                  aria-label="Número de fotogramas"
                  inputMode="numeric"
                  className="w-20"
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                />
                fotogramas distribuídos uniformemente
              </span>
            )}
          </div>

          {/* passo 4: n.º de fotogramas e limite do perfil, antes de confirmar */}
          <div className="text-sm">
            {preview?.error ? (
              <p className="text-destructive">
                {preview.error}
                {preview.suggestPremium ? MSG_PREMIUM : ""}
              </p>
            ) : (
              <p>
                Vai gerar <span className="font-semibold">{preview?.count ?? 0}</span> fotograma(s)
                {limits ? ` (limite do seu plano: ${limits.maxFrames} por pedido)` : ""}.
              </p>
            )}
            {names && (
              <p className="truncate text-xs text-muted-foreground">
                {names[0]}
                {names[1] ? ` … ${names[1]}` : ""}
              </p>
            )}
            {isFree && typeof remaining === "number" && preview && !preview.error && preview.count > 0 && (
              <p className={cn("mt-1 text-xs", hasAiTools ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                {aiCostWarning(preview.count, Math.max(0, remaining - 1))}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Fechar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy || !!blocked || !preview || !!preview.error || preview.count === 0}
              onClick={() => submit(request)}
            >
              {submitting && <LoaderCircle className="animate-spin" />} Extrair
            </Button>
          </div>
        </div>
      )}

      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
    </div>
  );
}
