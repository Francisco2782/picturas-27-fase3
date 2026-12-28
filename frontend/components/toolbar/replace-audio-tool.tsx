"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useCanEditProject, useCurrentImage, usePreview, useProjectInfo } from "@/providers/project-provider";
import { isVideo } from "@/lib/projects";
import { useReplaceProjectVideoAudio } from "@/lib/mutations/projects";
import { useVideoResult } from "./use-video-result";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

export default function ReplaceAudioTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioStart, setAudioStart] = useState("");
  const [audioEnd, setAudioEnd] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const project = useProjectInfo();
  const canEdit = useCanEditProject();
  const preview = usePreview();
  const currentImage = useCurrentImage();
  const session = useSession();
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
  const { progress, operationError, resetResult } = useVideoResult(operationId, setOpen);

  const start = audioStart.trim() ? Number(audioStart) : undefined;
  const end = audioEnd.trim() ? Number(audioEnd) : undefined;
  const rangeError =
    (start !== undefined && (!Number.isFinite(start) || start < 0)) ||
    (end !== undefined && (!Number.isFinite(end) || end < 0))
      ? "Audio range values must be non-negative numbers."
      : start !== undefined && end !== undefined && end <= start
        ? "The end of the audio range must be after its start."
        : "";

  if (!currentImage || !isVideo(currentImage)) return null;

  const busy = replacement.isPending ||
    (replacement.isSuccess && progress < 100 && !operationError);
  const locked = disabled || !canEdit || Boolean(preview.waiting);
  const fileError = audioFile && !audioFile.size
    ? "This file is empty. Choose another file."
    : audioFile && !/\.(mp3|m4a|aac|mp4|mov|webm)$/i.test(audioFile.name)
      ? "Unsupported file. Choose MP3, M4A, AAC, MP4, MOV or WebM."
      : "";
  const ready = audioFile && !fileError && !rangeError && !busy && !locked;

  function selectFile(file?: File) {
    if (!file || busy || locked) return;
    replacement.reset();
    resetResult();
    setAudioFile(file);
    setOpen(true);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          disabled={locked}
          aria-label="Import and replace audio (this video)"
          title="Replace audio (this video)"
          className="size-8"
        >
          <FileUp className="size-4" />
        </Button>
      </DialogTrigger>
      {/* Keep the native picker mounted while focus moves to the system dialog. */}
      <input
        ref={fileInput}
        type="file"
        hidden
        accept=".mp3,.m4a,.aac,.mp4,.mov,.webm,audio/mpeg,audio/mp4,audio/aac,video/mp4,video/quicktime,video/webm"
        onChange={(event) => {
          selectFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <DialogContent className="max-h-[90dvh] w-[min(94vw,28rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Replace audio</DialogTitle>
          <DialogDescription className="break-all">
            Replace the sound in {currentImage.name}. Save creates a new video of the same length.
          </DialogDescription>
        </DialogHeader>
        <div
          className="min-w-0 space-y-2 rounded-lg border border-dashed p-3 text-center text-sm"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            event.stopPropagation();
            selectFile(event.dataTransfer.files[0]);
          }}
        >
          <Button type="button" variant="outline" disabled={busy || locked}
            onClick={() => fileInput.current?.click()}>
            {audioFile ? "Choose another file" : "Choose file"}
          </Button>
          <p role="status" className="break-all">
            {audioFile ? audioFile.name : "Or drop an MP3, M4A, AAC, MP4, MOV or WebM here."}
          </p>
          {fileError && <p role="alert" className="text-destructive">{fileError}</p>}
        </div>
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
        {replacement.isSuccess && !operationError && (
          <p className="text-xs text-muted-foreground">
            {progress === 100
              ? "Audio replacement complete. The result is available in Project Results."
              : `Audio replacement in progress: ${progress}%.`}
          </p>
        )}
        {operationError && (
          <p role="alert" className="text-xs text-destructive">{operationError}</p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => {
            setAudioFile(null);
            setAudioStart("");
            setAudioEnd("");
            replacement.reset();
            resetResult();
          }}>Reset</Button>
          <Button disabled={!ready} onClick={() => {
            if (!ready || !audioFile) return;
            resetResult();
            replacement.mutate({
              projectVersion: project.version,
              videoId: currentImage._id,
              audioFile,
              audioStartSeconds: start,
              audioEndSeconds: end,
            });
          }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
