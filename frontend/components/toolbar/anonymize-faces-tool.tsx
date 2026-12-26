"use client";

import { useEffect, useState } from "react";
import { ScanFace } from "lucide-react";
import { ToolbarButton } from "./toolbar-button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useCurrentImage, useProjectInfo, useUnsavedChanges } from "@/providers/project-provider";
import { isVideo } from "@/lib/projects";
import { AnonymizeFacesParams } from "@/lib/tool-types";

const defaults: AnonymizeFacesParams = { mode: "blur", strength: 5, padding: 20 };

export default function AnonymizeFacesTool({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [params, setParams] = useState<AnonymizeFacesParams>(defaults);
  const project = useProjectInfo();
  const selected = useCurrentImage();
  const { setHasUnsavedChanges } = useUnsavedChanges();

  useEffect(() => {
    const saved = project.tools.find((tool) => tool.procedure === "anonymize_faces");
    setParams(saved
      ? { ...defaults, ...(saved.params as AnonymizeFacesParams) }
      : defaults);
  }, [open, project.tools]);

  const update = (changes: Partial<AnonymizeFacesParams>) => {
    setParams((current) => ({ ...current, ...changes }));
    setHasUnsavedChanges(true);
  };
  const valid = Number.isFinite(params.strength) && params.strength >= 1 &&
    params.strength <= 10 && Number.isFinite(params.padding) &&
    params.padding >= 0 && params.padding <= 100;

  return (
    <ToolbarButton
      open={open}
      setOpen={setOpen}
      icon={ScanFace}
      label="Anonymize faces"
      disabled={disabled}
      saveDisabled={!valid}
      previewDisabled={!valid || !isVideo(selected ?? undefined)}
      tool={{ procedure: "anonymize_faces", params }}
      onDefault={() => {
        setParams(defaults);
        setHasUnsavedChanges(false);
      }}
    >
      <div className="max-w-72 space-y-3">
        <p className="text-xs text-muted-foreground">
          Blur or pixelate detected faces in every video in this project.
          Images are not processed by this tool.
        </p>
        <Label htmlFor="face-mode">Anonymization mode</Label>
        <select
          id="face-mode"
          className="w-full rounded border bg-background p-2 text-sm"
          value={params.mode}
          onChange={(event) =>
            update({ mode: event.target.value as AnonymizeFacesParams["mode"] })
          }
        >
          <option value="blur">Blur</option>
          <option value="pixelate">Pixelate</option>
        </select>
        <Label htmlFor="face-strength">Strength (1–10)</Label>
        <Input
          id="face-strength"
          type="number"
          min={1}
          max={10}
          step={1}
          value={Number.isNaN(params.strength) ? "" : params.strength}
          onChange={(event) => update({ strength: event.target.valueAsNumber })}
        />
        <Label htmlFor="face-padding">Face padding (0–100%)</Label>
        <Input
          id="face-padding"
          type="number"
          min={0}
          max={100}
          step={1}
          value={Number.isNaN(params.padding) ? "" : params.padding}
          onChange={(event) => update({ padding: event.target.valueAsNumber })}
        />
        {!valid && (
          <p role="alert" className="text-xs text-destructive">
            Strength must be 1–10 and padding 0–100%.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Preview shows one frame. Face detection can miss faces and does not
          guarantee complete anonymization. Review the result before sharing it.
          Applying this tool uses one operation per video.
        </p>
      </div>
    </ToolbarButton>
  );
}
