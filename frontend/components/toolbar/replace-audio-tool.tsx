"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useCurrentImage, useProjectInfo } from "@/providers/project-provider";
import { isVideo } from "@/lib/projects";
import { useReplaceProjectVideoAudio } from "@/lib/mutations/projects";
import { useGetSocket } from "@/lib/queries/projects";
import { ToolbarButton } from "./toolbar-button";

export default function ReplaceAudioTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioStart, setAudioStart] = useState("");
  const [audioEnd, setAudioEnd] = useState("");
  const [progress, setProgress] = useState(0);
  const [operationError, setOperationError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const project = useProjectInfo();
  const currentImage = useCurrentImage();
  const session = useSession();
  const socket = useGetSocket(session.token);
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const replacement = useReplaceProjectVideoAudio(
    session.user._id,
    project._id,
    session.token,
    ownerParam,
    shareId,
  );
  const operationId = replacement.data?.operationId;

  const start = audioStart.trim() ? Number(audioStart) : undefined;
  const end = audioEnd.trim() ? Number(audioEnd) : undefined;
  const rangeError =
    (start !== undefined && (!Number.isFinite(start) || start < 0)) ||
    (end !== undefined && (!Number.isFinite(end) || end < 0))
      ? "Audio range values must be non-negative numbers."
      : start !== undefined && end !== undefined && end <= start
        ? "The end of the audio range must be after its start."
        : "";

  useEffect(() => {
    const activeSocket = socket.data;
    if (!activeSocket || !operationId) return;

    const onProgress = (payload: { operationId: string; percent: number }) => {
      if (payload.operationId === operationId) setProgress(payload.percent);
    };
    const onComplete = (payload: { operationId: string }) => {
      if (payload.operationId === operationId) setProgress(100);
    };
    const onError = (payload: { operationId: string; error_msg: string }) => {
      if (payload.operationId === operationId) {
        setOperationError(payload.error_msg || "Audio replacement failed.");
      }
    };

    activeSocket.on("video-progress", onProgress);
    activeSocket.on("video-operation-complete", onComplete);
    activeSocket.on("video-operation-error", onError);
    return () => {
      activeSocket.off("video-progress", onProgress);
      activeSocket.off("video-operation-complete", onComplete);
      activeSocket.off("video-operation-error", onError);
    };
  }, [socket.data, operationId]);

  if (!currentImage || !isVideo(currentImage)) return null;

  return (
    <ToolbarButton
      open={open}
      setOpen={setOpen}
      tool={{ procedure: "replace_audio", params: { imgId: currentImage._id } }}
      icon={AudioLines}
      label="Replace audio (this video)"
      disabled={disabled}
      saveDisabled={
        !audioFile ||
        Boolean(rangeError) ||
        replacement.isPending ||
        (replacement.isSuccess && progress < 100 && !operationError)
      }
      previewDisabled
      onDefault={() => {
        setAudioFile(null);
        setAudioStart("");
        setAudioEnd("");
        if (fileInput.current) fileInput.current.value = "";
      }}
      onSave={() => {
        if (!audioFile || !currentImage || rangeError) return;
        replacement.reset();
        setProgress(0);
        setOperationError("");
        replacement.mutate({
          projectVersion: project.version,
          videoId: currentImage._id,
          audioFile,
          audioStartSeconds: start,
          audioEndSeconds: end,
        });
      }}
    >
      <div className="max-w-72 space-y-3">
        <p className="text-xs text-muted-foreground">
          Select an audio file to replace this video&apos;s audio. The video duration is kept;
          shorter replacement audio is padded with silence.
        </p>
        <label className="block space-y-1 text-xs">
          <span>Audio file</span>
          <input
            ref={fileInput}
            type="file"
            accept=".mp3,.m4a,.aac,.mp4,.mov,.webm,audio/*,video/mp4,video/quicktime,video/webm"
            onChange={(event) => setAudioFile(event.currentTarget.files?.[0] ?? null)}
            className="block w-full text-xs"
          />
        </label>
        {audioFile && (
          <p className="truncate text-xs text-muted-foreground">{audioFile.name}</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs">
            <span>Start (seconds, optional)</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={audioStart}
              onChange={(event) => setAudioStart(event.currentTarget.value)}
              className="w-full rounded border bg-background px-2 py-1"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span>End (seconds, optional)</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={audioEnd}
              onChange={(event) => setAudioEnd(event.currentTarget.value)}
              className="w-full rounded border bg-background px-2 py-1"
            />
          </label>
        </div>
        {rangeError && (
          <p role="alert" className="text-xs text-destructive">{rangeError}</p>
        )}
        {replacement.isError && (
          <p role="alert" className="text-xs text-destructive">
            Could not start audio replacement. Check your account limits and the selected file.
          </p>
        )}
        {replacement.isPending && <p className="text-xs">Uploading replacement audio…</p>}
        {replacement.isSuccess && (
          <p className="text-xs text-muted-foreground">
            {progress === 100
              ? "Audio replacement complete. The result is available in Project Results."
              : `Audio replacement in progress: ${progress}%.`}
          </p>
        )}
        {operationError && (
          <p role="alert" className="text-xs text-destructive">{operationError}</p>
        )}
      </div>
    </ToolbarButton>
  );
}
