"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Film, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useVideoJobs, videoJobsKey } from "@/hooks/use-video-jobs";
import { useGetSocket } from "@/lib/queries/projects";
import { useUpdateSession } from "@/lib/mutations/session";
import {
  cancelVideoJob,
  getExtractError,
  isActiveJob,
  STATUS_LABEL,
  TOOL_LABEL,
  type VideoJob,
  type VideoJobsInfo,
} from "@/lib/video-jobs";
import { useCanEditProject, useProjectInfo } from "@/providers/project-provider";
import { useSession } from "@/providers/session-provider";

// Aviso com o estado das extrações de fotogramas do projeto (UC-VID-003):
// passo 7 (progresso fotogramas extraídos / total, RN13), FA4 (cancelar),
// FA5 (o estado continua visível ao voltar ao projeto) e passo 10 (aviso de conclusão).
const RECENT_MS = 10 * 60 * 1000;

export function VideoJobsBanner() {
  const session = useSession();
  const project = useProjectInfo();
  const canEdit = useCanEditProject();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();
  const updateSession = useUpdateSession();
  const socket = useGetSocket(session.token);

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
    enabled: !isAnonymous,
  });

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [cancelling, setCancelling] = useState<string | null>(null);

  // Último estado conhecido de cada trabalho, para avisar só uma vez de cada mudança
  const known = useRef(new Map<string, VideoJob["status"]>());
  const primed = useRef(false);

  const onJobUpdate = useRef<(job: VideoJob) => void>(() => {});
  onJobUpdate.current = (job: VideoJob) => {
    const before = known.current.get(job._id);
    known.current.set(job._id, job.status);
    if (before === job.status || isActiveJob(job)) return;
    // antes da primeira resposta do servidor não se sabe o que é novo
    if (!primed.current) return;

    const mine = job.requester_id === session.user._id;
    if (job.type === "apply") {
      // UC-VID-001: passo 10 (REQ-023), E5/E7 e FA2
      if (job.status === "done") {
        qc.invalidateQueries({ queryKey: ["project"] });
        qc.invalidateQueries({ queryKey: ["videoLimits"] });
        toast({
          title: "Vídeo processado",
          description: `"${job.result_name ?? "Vídeo novo"}" foi adicionado ao projeto. O original não foi alterado.`,
        });
      } else if (job.status === "failed") {
        toast({
          title: "O processamento falhou",
          description: job.error_message ?? "O processamento falhou. Tente novamente.",
          variant: "destructive",
        });
      } else if (job.status === "cancelled" && mine) {
        toast({ title: "Processamento cancelado", description: "Não foi criado nenhum vídeo novo." });
      }
    } else if (job.status === "done") {
      // passo 10: as imagens já estão no projeto
      qc.invalidateQueries({ queryKey: ["project"] });
      toast({
        title: "Fotogramas extraídos",
        description: `${job.image_count || job.total} imagem(ns) de "${job.video_name}" adicionada(s) ao projeto.`,
      });
    } else if (job.status === "failed") {
      toast({
        title: "A extração falhou",
        description: job.error_message ?? "A extração falhou. Tente novamente.",
        variant: "destructive",
      });
    } else if (job.status === "cancelled" && mine) {
      toast({ title: "Extração cancelada", description: "Nenhuma imagem foi adicionada ao projeto." });
    }
    // RN5: a operação reservada é consumida (Concluído) ou devolvida (Cancelado/Falhou)
    if (mine && session.user.type === "free") {
      updateSession.mutate({ userId: session.user._id, token: session.token });
    }
  };

  // Estados iniciais (vindos do servidor) e mudanças vistas nas atualizações periódicas
  useEffect(() => {
    const jobs = jobsQuery.data?.jobs;
    if (!jobs) return;
    if (!primed.current) {
      for (const j of jobs) known.current.set(j._id, j.status);
      primed.current = true;
      return;
    }
    for (const j of jobs) onJobUpdate.current(j);
  }, [jobsQuery.data]);

  // Atualizações em tempo real pelo WebSocket
  useEffect(() => {
    const s = socket.data;
    if (!s) return;
    const handler = (msg: { projectId?: string; job?: VideoJob }) => {
      if (!msg?.job || String(msg.projectId) !== String(pid)) return;
      const job = msg.job;
      qc.setQueriesData<VideoJobsInfo>({ queryKey: videoJobsKey(pid) }, (old) => {
        if (!old) return old;
        const exists = old.jobs.some((j) => j._id === job._id);
        const jobs = exists ? old.jobs.map((j) => (j._id === job._id ? { ...j, ...job } : j)) : [job, ...old.jobs];
        return {
          ...old,
          jobs,
          // RN9: 1 trabalho de vídeo por utilizador, por isso o fim deste liberta o utilizador
          callerHasActiveJob:
            job.requester_id === session.user._id ? isActiveJob(job) : old.callerHasActiveJob,
        };
      });
      onJobUpdate.current(job);
      if (!isActiveJob(job)) qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
    };
    s.on("video-job", handler);
    return () => {
      s.off("video-job", handler);
    };
  }, [socket.data, pid, qc, session.user._id]);

  if (isAnonymous || !jobsQuery.data) return null;

  const now = Date.now();
  const visible = jobsQuery.data.jobs.filter(
    (j) =>
      isActiveJob(j) ||
      (!dismissed.has(j._id) && j.finishedAt && now - new Date(j.finishedAt).getTime() < RECENT_MS),
  );
  if (visible.length === 0) return null;

  const cancel = async (job: VideoJob) => {
    setCancelling(job._id);
    try {
      await cancelVideoJob({
        uid: session.user._id,
        pid,
        token: session.token,
        ownerId: ownerId === session.user._id ? undefined : ownerId,
        shareId,
        jobId: job._id,
      });
      qc.invalidateQueries({ queryKey: videoJobsKey(pid) });
    } catch (e) {
      toast({ title: "Não foi possível cancelar", description: getExtractError(e), variant: "destructive" });
    } finally {
      setCancelling(null);
    }
  };

  return (
    <div className="flex flex-col gap-2 border-b bg-muted/40 px-4 py-2">
      {visible.map((job) => {
        const active = isActiveJob(job);
        const pct = job.total > 0 ? Math.round((job.done * 100) / job.total) : 0;
        return (
          <div key={job._id} className="flex flex-wrap items-center gap-3 text-sm">
            {active ? (
              <LoaderCircle className="size-4 shrink-0 animate-spin" />
            ) : (
              <Film className="size-4 shrink-0" />
            )}
            <span className="min-w-0 truncate">
              {job.type === "apply" ? (
                <>
                  {TOOL_LABEL[job.tool ?? ""] ?? "Ferramenta"} em <span className="font-medium">{job.video_name}</span>
                </>
              ) : (
                <>
                  Fotogramas de <span className="font-medium">{job.video_name}</span>
                </>
              )}
            </span>
            <span
              className={
                job.status === "failed"
                  ? "font-medium text-destructive"
                  : "font-medium"
              }
            >
              {STATUS_LABEL[job.status]}
            </span>
            {job.status === "processing" && (
              <>
                <Progress value={pct} className="h-2 w-40" />
                <span className="tabular-nums text-muted-foreground">
                  {/* UC-VID-001 (RN15): percentagem; UC-VID-003 (RN13): fotogramas */}
                  {job.type === "apply" ? (job.saving ? "a guardar…" : `${Math.min(100, pct)} %`) : `${job.done}/${job.total}`}
                </span>
              </>
            )}
            {job.status === "queued" && job.type !== "apply" && (
              <span className="text-muted-foreground">{job.total} fotograma(s)</span>
            )}
            {job.status === "done" && (
              <span className="text-muted-foreground">
                {job.type === "apply"
                  ? `vídeo "${job.result_name ?? ""}" adicionado ao projeto`
                  : `${job.image_count || job.total} imagem(ns) adicionada(s) ao projeto`}
              </span>
            )}
            {job.status === "failed" && job.error_message && (
              <span className="text-destructive">{job.error_message}</span>
            )}
            <span className="ml-auto flex items-center gap-2">
              {active && canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={cancelling === job._id || !!job.saving} // RN20 do UC-VID-001
                  onClick={() => cancel(job)}
                >
                  Cancelar
                </Button>
              )}
              {!active && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7"
                  title="Fechar"
                  onClick={() => setDismissed((d) => new Set(d).add(job._id))}
                >
                  <X className="size-4" />
                </Button>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
