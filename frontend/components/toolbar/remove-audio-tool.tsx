"use client";

import { VolumeX } from "lucide-react";
import { useCallback } from "react";
import { useCurrentImage, useProjectInfo } from "@/providers/project-provider";
import { isVideo, ProjectToolResponse } from "@/lib/projects";
import { RemoveAudioToolParams } from "@/lib/tool-types";
import { ToolbarButton } from "./toolbar-button";

export default function RemoveAudioTool({ disabled }: { disabled: boolean }) {
  const project = useProjectInfo();
  const currentImage = useCurrentImage();
  const videoId = currentImage?._id ?? "";
  const matchTool = useCallback(
    (tool: ProjectToolResponse) =>
      tool.procedure === "remove_audio" &&
      String((tool.params as RemoveAudioToolParams).imgId ?? "") === String(videoId),
    [videoId],
  );
  const selectedTool = project.tools.find(matchTool);

  if (!currentImage || !isVideo(currentImage)) return null;

  return (
    <ToolbarButton
      tool={{ procedure: "remove_audio", params: { imgId: videoId } }}
      matchTool={matchTool}
      noParams
      disabled={disabled || (currentImage.video?.audio_codec === null && !selectedTool)}
      icon={VolumeX}
      label={selectedTool ? "Restore audio (this video)" : "Remove audio (this video)"}
    />
  );
}
