"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Film, Play, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "@/providers/session-provider";
import { useCanEditProject, useProjectInfo } from "@/providers/project-provider";
import { deleteProjectVideo, type ProjectVideo } from "@/lib/projects";
import { formatBytes, formatDuration } from "@/lib/video";
import { ExtractFramesPanel } from "./extract-frames-panel";
import { ApplyToolPanel } from "./apply-tool-panel";
import { formatSecPublic, TOOL_LABEL } from "@/lib/video-jobs";

// REQ-VID-APLIC-002: duração, resolução e taxa de fotogramas
function metaOf(v: ProjectVideo): string {
  return [
    formatBytes(v.size),
    typeof v.duration_s === "number" ? formatDuration(v.duration_s) : null,
    v.width && v.height ? `${v.width}×${v.height}` : null,
    v.fps ? `${Math.round(v.fps * 100) / 100} fps` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// UC-VID-001: de onde vem um vídeo processado
function sourceOf(v: ProjectVideo): string | null {
  const s = v.source;
  if (!s) return null;
  const tool = TOOL_LABEL[s.tool] ?? s.tool;
  const range =
    s.start_s === null && s.end_s === null
      ? "ao vídeo inteiro"
      : `de ${formatSecPublic(s.start_s ?? 0)} s a ${s.end_s === null ? "fim" : `${formatSecPublic(s.end_s)} s`}`;
  return `${tool} aplicado a ${s.video_name}, ${range}`;
}

// Cartões de vídeo para a grelha, sem depender do contexto do projeto: serve o editor
// e a página de partilha. Clicar abre um pop-up e o vídeo começa a tocar.
// Com onRemove, cada cartão mostra um botão para remover (só quem pode editar).
// Com renderPlayerExtra, o pop-up mostra mais conteúdo por baixo do leitor (no editor:
// a extração de fotogramas do UC-VID-003).
export function VideoCardsGrid({
  videos,
  onRemove,
  renderPlayerExtra,
}: {
  videos: ProjectVideo[];
  onRemove?: (video: ProjectVideo) => void;
  renderPlayerExtra?: (
    video: ProjectVideo,
    player: RefObject<HTMLVideoElement | null>,
    close: () => void,
  ) => ReactNode;
}) {
  const [playing, setPlaying] = useState<ProjectVideo | null>(null);
  const playerRef = useRef<HTMLVideoElement | null>(null);

  if (videos.length === 0) return null;

  return (
    <>
      {videos.map((v) => (
        <div key={v._id} className="relative aspect-square">
          <button
            type="button"
            className="size-full"
            onClick={() => setPlaying(v)}
            title={v.name}
          >
            <Card className="group relative size-full overflow-hidden bg-black">
              {v.url ? (
                // #t=0.1 faz o browser mostrar uma imagem do vídeo como miniatura
                <video
                  src={`${v.url}#t=0.1`}
                  preload="metadata"
                  muted
                  playsInline
                  className="pointer-events-none size-full object-contain"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-white/60">
                  <Film className="size-10" />
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
                <span className="rounded-full bg-black/60 p-3">
                  <Play className="size-6 text-white" />
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 text-left">
                <p className="truncate text-xs font-medium text-white">{v.name}</p>
                <p className="text-[10px] text-white/70">{metaOf(v)}</p>
              </div>
            </Card>
          </button>
          {onRemove && (
            <button
              type="button"
              aria-label={`Remover ${v.name}`}
              title="Remover vídeo"
              className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white transition-colors hover:bg-red-600"
              onClick={() => onRemove(v)}
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      ))}

      <Dialog
        open={playing !== null}
        onOpenChange={(open) => {
          if (!open) setPlaying(null);
        }}
      >
        <DialogContent className="max-h-[95vh] overflow-y-auto sm:max-w-[760px]">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{playing?.name}</DialogTitle>
            <DialogDescription>
              {playing ? metaOf(playing) : ""}
              {playing && sourceOf(playing) ? <span className="block">{sourceOf(playing)}</span> : null}
            </DialogDescription>
          </DialogHeader>
          {playing?.url ? (
            <video
              ref={playerRef}
              key={playing._id}
              src={playing.url}
              controls
              autoPlay
              playsInline
              className="max-h-[55vh] w-full rounded-md bg-black"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Este vídeo não está disponível neste momento.
            </p>
          )}
          {/* UC-VID-001, REQ-026: descarregar o vídeo (processado ou original) */}
          {playing?.url && (
            <div className="flex justify-end">
              <a
                href={playing.url}
                download={playing.name}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <Download className="size-4" /> Descarregar vídeo
              </a>
            </div>
          )}
          {playing && renderPlayerExtra?.(playing, playerRef, () => setPlaying(null))}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Cartões dos vídeos do projeto aberto no editor (mesma grelha das imagens).
export function ProjectVideoCards() {
  const project = useProjectInfo();
  const canEdit = useCanEditProject();
  const session = useSession();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [toRemove, setToRemove] = useState<ProjectVideo | null>(null);
  const [removing, setRemoving] = useState(false);

  const ownerId = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const isOwner = ownerId === session.user._id;
  const videos = project.videos ?? [];

  const confirmRemove = async () => {
    if (!toRemove) return;
    setRemoving(true);
    try {
      await deleteProjectVideo({
        uid: session.user._id,
        pid: project._id,
        token: session.token,
        videoId: toRemove._id,
        ownerId: isOwner ? undefined : ownerId,
        shareId,
      });
      // o projeto e o espaço de vídeos disponível mudaram
      qc.invalidateQueries({ queryKey: ["project"] });
      qc.invalidateQueries({ queryKey: ["videoLimits"] });
      toast({
        title: "Vídeo removido",
        description: `${toRemove.name} foi removido do projeto e o espaço ficou livre.`,
      });
    } catch (e) {
      // ex.: 409 enquanto há fotogramas a ser extraídos deste vídeo (UC-VID-003)
      const data = axios.isAxiosError(e) ? (e.response?.data as { error?: unknown } | undefined) : undefined;
      toast({
        title: "Não foi possível remover o vídeo",
        description: typeof data?.error === "string" ? data.error : "Tente novamente daqui a pouco.",
        variant: "destructive",
      });
    } finally {
      setRemoving(false);
      setToRemove(null);
    }
  };

  return (
    <>
      <VideoCardsGrid
        videos={videos}
        onRemove={canEdit ? setToRemove : undefined}
        // UC-VID-003 (extrair fotogramas) e UC-VID-001 (aplicar ferramenta) a partir do pop-up
        renderPlayerExtra={(video, player, close) => (
          <div key={video._id} className="flex flex-col gap-3">
            <ExtractFramesPanel video={video} videoRef={player} onRequested={close} />
            <ApplyToolPanel video={video} videoRef={player} onRequested={close} />
          </div>
        )}
      />

      <AlertDialog
        open={toRemove !== null}
        onOpenChange={(open) => {
          if (!open && !removing) setToRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover vídeo?</AlertDialogTitle>
            <AlertDialogDescription>
              {toRemove?.name} vai ser removido do projeto. Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={removing}
              onClick={(e) => {
                e.preventDefault();
                void confirmRemove();
              }}
            >
              {removing ? "A remover…" : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
