"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { ArrowDown, ArrowUp, Combine } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useProjectInfo } from "@/providers/project-provider";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cancelVideoMerge, isVideo } from "@/lib/projects";
import { useMergeProjectVideos } from "@/lib/mutations/projects";
import { useVideoResult } from "./use-video-result";
import { ToolbarButton } from "./toolbar-button";

export default function MergeVideosTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [videoIds, setVideoIds] = useState<string[]>([]);
  const project = useProjectInfo();
  const session = useSession();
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
  const { progress, operationError, resetResult, cancelled } = useVideoResult(operationId, setOpen);
  const cancel = useMutation({
    mutationFn: (id: string) => cancelVideoMerge(
      session.user._id, project._id, session.token, project.version, id, ownerParam, shareId,
    ),
    retry: false,
  });
  const running = !cancelled && merge.isSuccess && progress < 100 && !operationError;
  const busy = merge.isPending || running;
  const conflict = isAxiosError(merge.error) && merge.error.response?.status === 409;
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

  return (
    <ToolbarButton
      open={open}
      setOpen={setOpen}
      tool={{ procedure: "merge", params: { videoIds } }}
      icon={Combine}
      label="Merge videos"
      disabled={disabled}
      saveDisabled={videoIds.length < 2 || busy}
      previewDisabled
      onDefault={() => setVideoIds([])}
      onSave={() => {
        cancel.reset();
        merge.reset();
        resetResult();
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
          The source videos remain unchanged. Find the merged video in Project Results.
        </p>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          {videos.map((video) => {
            const selectedIndex = videoIds.indexOf(video._id);
            return (
              <div key={video._id} className="flex items-center gap-2 text-sm">
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={busy}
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
                      disabled={selectedIndex === 0 || busy}
                      onClick={() => move(selectedIndex, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${video.name} down`}
                      disabled={selectedIndex === videoIds.length - 1 || busy}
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
            {conflict
              ? "This project is already processing videos. Wait for it to finish, then check Project Results."
              : "The merge could not be started. Check the selected videos and try again."}
          </p>
        )}
        {merge.isPending && <p className="text-xs">Starting merge…</p>}
        {merge.isSuccess && !operationError && !cancelled && (
          <p className="text-xs text-muted-foreground">
            {progress === 100
              ? "Merge complete. The result is available in Project Results."
              : `Merge in progress: ${progress}%.`}
          </p>
        )}
        {running && operationId && (
          <div className="space-y-2">
            <Button type="button" variant="outline" className="w-full"
              disabled={cancel.isPending || cancel.isSuccess}
              onClick={() => cancel.mutate(operationId)}>
              {cancel.isPending || cancel.isSuccess ? "Cancelling…" : "Cancel merge"}
            </Button>
            {cancel.isError && (
              <p role="alert" className="text-xs text-destructive">
                {isAxiosError(cancel.error) && cancel.error.response?.status === 409
                  ? "The merge is already finishing. Check Project Results."
                  : "Could not request cancellation. Try again."}
              </p>
            )}
          </div>
        )}
        {cancelled && <p role="status" className="text-xs">Merge cancelled. No result was added.</p>}
        {operationError && (
          <p role="alert" className="text-xs text-destructive">{operationError}</p>
        )}
      </div>
    </ToolbarButton>
  );
}
