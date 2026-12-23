"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLines } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useSession } from "@/providers/session-provider";
import { useCurrentImage, useProjectInfo } from "@/providers/project-provider";
import { checkExtractedAudioStatus, downloadExtractedAudio, isVideo } from "@/lib/projects";
import { useExtractProjectVideoAudio } from "@/lib/mutations/projects";
import { useGetSocket } from "@/lib/queries/projects";
import { ToolbarButton } from "./toolbar-button";

export default function ExtractAudioTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusPending, setStatusPending] = useState(false);
  const [downloadPending, setDownloadPending] = useState(false);
  const [downloadReady, setDownloadReady] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [operationError, setOperationError] = useState("");
  const statusCheckInProgress = useRef(false);
  const downloadReadyRef = useRef(false);
  const downloadComplete = useRef(false);
  const operationFailed = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const project = useProjectInfo();
  const currentImage = useCurrentImage();
  const session = useSession();
  const socket = useGetSocket(session.token);
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const extraction = useExtractProjectVideoAudio(
    session.user._id,
    project._id,
    session.token,
    ownerParam,
    shareId,
  );
  const operationId = extraction.data?.operationId;

  const checkStatus = useCallback(async (id: string) => {
    if (
      statusCheckInProgress.current ||
      downloadReadyRef.current ||
      operationFailed.current
    ) return;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    statusCheckInProgress.current = true;
    setStatusPending(true);

    try {
      const status = await checkExtractedAudioStatus({
        uid: session.user._id,
        pid: project._id,
        token: session.token,
        ownerId: ownerParam,
        shareId,
        operationId: id,
      });
      statusCheckInProgress.current = false;
      setStatusPending(false);
      if (operationFailed.current) return;
      if (status === 202) {
        retryTimer.current = setTimeout(() => {
          void checkStatus(id);
        }, 2000);
      } else if (status === 204) {
        setProgress(100);
        downloadReadyRef.current = true;
        setDownloadReady(true);
      } else {
        throw new Error(
          status === 410
            ? "The temporary audio download has expired."
            : "The extracted audio is no longer available.",
        );
      }
    } catch (error) {
      statusCheckInProgress.current = false;
      setStatusPending(false);
      if (operationFailed.current) return;
      setOperationError(
        error instanceof Error ? error.message : "Could not check audio extraction status.",
      );
    }
  }, [ownerParam, project._id, session.token, session.user._id, shareId]);

  useEffect(() => {
    if (!operationId) return;
    statusCheckInProgress.current = false;
    downloadReadyRef.current = false;
    downloadComplete.current = false;
    operationFailed.current = false;
    setDownloadReady(false);
    setDownloaded(false);
    setOperationError("");
    void checkStatus(operationId);
  }, [operationId, checkStatus]);

  useEffect(() => {
    const activeSocket = socket.data;
    if (!activeSocket || !operationId) return;

    const onProgress = (payload: { operationId: string; percent: number }) => {
      if (payload.operationId === operationId) setProgress(payload.percent);
    };
    const onComplete = (payload: { operationId: string }) => {
      if (payload.operationId === operationId) {
        setProgress(100);
        void checkStatus(operationId);
      }
    };
    const onError = (payload: { operationId: string; error_msg: string }) => {
      if (payload.operationId !== operationId) return;
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = null;
      operationFailed.current = true;
      statusCheckInProgress.current = false;
      setStatusPending(false);
      setOperationError(payload.error_msg || "Audio extraction failed.");
    };

    activeSocket.on("video-progress", onProgress);
    activeSocket.on("video-operation-complete", onComplete);
    activeSocket.on("video-operation-error", onError);
    return () => {
      activeSocket.off("video-progress", onProgress);
      activeSocket.off("video-operation-complete", onComplete);
      activeSocket.off("video-operation-error", onError);
    };
  }, [socket.data, operationId, checkStatus]);

  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  if (!currentImage || !isVideo(currentImage)) return null;

  const resetExtraction = () => {
    extraction.reset();
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    statusCheckInProgress.current = false;
    downloadReadyRef.current = false;
    downloadComplete.current = false;
    operationFailed.current = false;
    setProgress(0);
    setStatusPending(false);
    setDownloadPending(false);
    setDownloadReady(false);
    setDownloaded(false);
    setOperationError("");
  };

  const handleDownload = async () => {
    if (!operationId || !downloadReady || downloadComplete.current) return;
    downloadComplete.current = true;
    setDownloadPending(true);
    try {
      const result = await downloadExtractedAudio({
        uid: session.user._id,
        pid: project._id,
        token: session.token,
        ownerId: ownerParam,
        shareId,
        operationId,
      });
      if (result.status !== 200) {
        downloadComplete.current = false;
        downloadReadyRef.current = false;
        setDownloadReady(false);
        throw new Error("The audio download is no longer available.");
      }

      const url = URL.createObjectURL(result.file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.fileName || "extracted-audio.m4a";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloaded(true);
      downloadReadyRef.current = false;
      setDownloadReady(false);
    } catch (error) {
      downloadComplete.current = false;
      setOperationError(
        error instanceof Error ? error.message : "Could not download extracted audio.",
      );
    } finally {
      setDownloadPending(false);
    }
  };

  return (
    <ToolbarButton
      open={open}
      setOpen={setOpen}
      tool={{ procedure: "extract_audio", params: { imgId: currentImage._id } }}
      icon={AudioLines}
      label="Extract audio (this video)"
      disabled={disabled}
      saveDisabled={
        extraction.isPending ||
        statusPending ||
        downloadPending ||
        (extraction.isSuccess && !operationError)
      }
      previewDisabled
      onDefault={resetExtraction}
      onSave={() => {
        resetExtraction();
        extraction.mutate({
          projectVersion: project.version,
          videoId: currentImage._id,
        });
      }}
    >
      <div className="max-w-72 space-y-3">
        <p className="text-xs text-muted-foreground">
          Extract the first audio track as an AAC/M4A file. The authenticated download is
          temporary and is not added to Project Results.
        </p>
        {extraction.isPending && <p className="text-xs">Starting audio extraction…</p>}
        {extraction.isError && (
          <p role="alert" className="text-xs text-destructive">
            Could not start extraction. Check your account limits and the selected video.
          </p>
        )}
        {extraction.isSuccess && !operationError && (
          <p className="text-xs text-muted-foreground">
            {downloaded
              ? "Audio downloaded."
              : downloadReady
                ? "Ready to download. Available for one hour."
                : statusPending
                  ? "Checking extraction progress…"
                  : `Extracting audio: ${progress}%.`}
          </p>
        )}
        {downloadReady && !downloaded && (
          <Button
            type="button"
            size="sm"
            onClick={() => void handleDownload()}
            disabled={downloadPending}
          >
            {downloadPending ? "Downloading…" : "Download M4A"}
          </Button>
        )}
        {operationError && (
          <p role="alert" className="text-xs text-destructive">{operationError}</p>
        )}
      </div>
    </ToolbarButton>
  );
}
