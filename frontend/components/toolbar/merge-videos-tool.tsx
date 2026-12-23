"use client";

import { useState } from "react";
import { Combine } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useProjectInfo } from "@/providers/project-provider";
import { isVideo } from "@/lib/projects";
import { useMergeProjectVideos } from "@/lib/mutations/projects";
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
  const toggle = (id: string) => {
    setVideoIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  };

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
        merge.mutate(
          {
            projectVersion: project.version,
            videoIds,
          },
          { onSuccess: () => setOpen(false) },
        );
      }}
    >
      <div className="space-y-3 max-w-72">
        <p className="text-xs text-muted-foreground">
          Select at least two videos in the order they should appear.
          The source videos remain unchanged and the result is added to the library.
        </p>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          {videos.map((video) => (
            <label key={video._id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={videoIds.includes(video._id)}
                onChange={() => toggle(video._id)}
              />
              <span className="truncate">{video.name}</span>
            </label>
          ))}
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
        {merge.isSuccess && (
          <p className="text-xs text-muted-foreground">
            Merge queued. The result will appear in Project Results.
          </p>
        )}
      </div>
    </ToolbarButton>
  );
}
