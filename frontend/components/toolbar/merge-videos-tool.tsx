"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Combine } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useProjectInfo } from "@/providers/project-provider";
import { isVideo } from "@/lib/projects";
import { useMergeProjectVideos } from "@/lib/mutations/projects";
import { useGetSocket } from "@/lib/queries/projects";
import { ToolbarButton } from "./toolbar-button";

export default function MergeVideosTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [videoIds, setVideoIds] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [operationError, setOperationError] = useState("");
  const project = useProjectInfo();
  const session = useSession();
  const socket = useGetSocket(session.token);
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const merge = useMergeProjectVideos(
    session.user._id,
    project._id,
    session.token,
    ownerParam,
    shareId,
  );

  const videos = project.imgs.filter((image) => isVideo(image));
  const operationId = merge.data?.operationId as string | undefined;
  const toggle = (id: string) => {
    setVideoIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  };
  const move = (index: number, direction: -1 | 1) => {
    setVideoIds((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  useEffect(() => {
    const activeSocket = socket.data;
    if (!activeSocket || !operationId) return;

    const onProgress = (payload: { operationId: string; percent: number }) => {
      if (payload.operationId === operationId) {
        setProgress(payload.percent);
      }
    };
    const onComplete = (payload: { operationId: string }) => {
      if (payload.operationId === operationId) setProgress(100);
    };
    const onError = (payload: { operationId: string; error_msg: string }) => {
      if (payload.operationId === operationId) {
        setOperationError(payload.error_msg || "Video merge failed.");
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

  return (
    <ToolbarButton
      open={open}
      setOpen={setOpen}
      tool={{ procedure: "merge", params: { videoIds } }}
      icon={Combine}
      label="Merge videos"
      disabled={disabled}
      saveDisabled={videoIds.length < 2 || merge.isPending}
      previewDisabled
      onDefault={() => setVideoIds([])}
      onSave={() => {
        merge.reset();
        setProgress(0);
        setOperationError("");
        merge.mutate(
          {
            projectVersion: project.version,
            videoIds,
          },
        );
      }}
    >
      <div className="space-y-3 max-w-72">
        <p className="text-xs text-muted-foreground">
          Select at least two videos in the order they should appear.
          The source videos remain unchanged and the result is added to the library.
        </p>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          {videos.map((video) => {
            const selectedIndex = videoIds.indexOf(video._id);
            return (
              <div key={video._id} className="flex items-center gap-2 text-sm">
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedIndex !== -1}
                    onChange={() => toggle(video._id)}
                  />
                  <span className="truncate">{video.name}</span>
                  {selectedIndex !== -1 && (
                    <span className="text-xs text-muted-foreground">
                      {selectedIndex + 1}
                    </span>
                  )}
                </label>
                {selectedIndex !== -1 && (
                  <span className="flex shrink-0">
                    <button
                      type="button"
                      aria-label={`Move ${video.name} up`}
                      disabled={selectedIndex === 0 || merge.isPending}
                      onClick={() => move(selectedIndex, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${video.name} down`}
                      disabled={selectedIndex === videoIds.length - 1 || merge.isPending}
                      onClick={() => move(selectedIndex, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {videoIds.length < 2 && (
          <p role="alert" className="text-xs text-destructive">
            Select at least two videos.
          </p>
        )}
        {merge.isError && (
          <p role="alert" className="text-xs text-destructive">
            The merge could not be started. Check the profile limits and video formats.
          </p>
        )}
        {merge.isPending && <p className="text-xs">Starting merge…</p>}
        {merge.isSuccess && (
          <p className="text-xs text-muted-foreground">
            {progress === 100
              ? "Merge complete. The result is available in Project Results."
              : `Merge in progress: ${progress}%.`}
          </p>
        )}
        {operationError && (
          <p role="alert" className="text-xs text-destructive">{operationError}</p>
        )}
      </div>
    </ToolbarButton>
  );
}
