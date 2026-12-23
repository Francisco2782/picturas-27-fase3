"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Check, FileVideo, LoaderCircle, Video, X } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "@/providers/session-provider";
import {
  useCanEditProject,
  useProjectInfo,
} from "@/providers/project-provider";
import { fetchVideoLimits, uploadProjectVideo } from "@/lib/projects";
import { cn } from "@/lib/utils";
import {
  VIDEO_MAX_FILES,
  formatBytes,
  formatDuration,
  formatMB,
  getVideoUploadError,
  noSpaceMessage,
  planLabel,
  sanitizeBase,
  splitName,
  uniqueVideoName,
  validateVideoFile,
  type VideoPlan,
} from "@/lib/video";

type ItemStatus = "ready" | "uploading" | "done" | "error" | "cancelled";

interface UploadItem {
  id: string;
  file: File;
  base: string; // nome sem extensão (editável)
  ext: string; // ".mp4" | ".mov"
  renamed: boolean; // nome proposto por já existir um igual (FA2)
  status: ItemStatus;
  progress: number;
  message?: string;
}

const isActive = (s: ItemStatus) => s === "ready" || s === "uploading";

export function AddVideoDialog() {
  const session = useSession();
  const canEdit = useCanEditProject();
  const project = useProjectInfo();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const controllers = useRef(new Map<string, AbortController>());
  const itemsRef = useRef<UploadItem[]>([]);
  itemsRef.current = items;

  const pid = project._id;
  const ownerId = searchParams.get("owner") ?? session.user._id;
  const shareId = searchParams.get("share") ?? undefined;
  const isOwner = ownerId === session.user._id;

  // Passo 1 / REQ-003, 004, 057: limites e espaço vêm do servidor; num projeto
  // partilhado são os do dono (RN8, FA4)
  const limitsQuery = useQuery({
    queryKey: ["videoLimits", pid, ownerId, shareId, session.token],
    queryFn: () =>
      fetchVideoLimits({
        uid: session.user._id,
        pid,
        token: session.token,
        ownerId: isOwner ? undefined : ownerId,
        shareId,
      }),
    enabled: open && canEdit && session.user.type !== "anonymous",
  });
  const limits = limitsQuery.data ?? null;
  const plan: VideoPlan | null = limits?.plan ?? null;
  const maxFiles = limits?.maxFilesPerRequest ?? VIDEO_MAX_FILES;

  const projectVideoNames = useMemo(
    () => (project.videos ?? []).map((v) => v.name.toLowerCase()),
    [project.videos],
  );

  const uploading = items.some((i) => i.status === "uploading");
  const readyCount = items.filter((i) => i.status === "ready").length;
  const finished = items.length > 0 && items.every((i) => !isActive(i.status));

  const overallProgress = useMemo(() => {
    const relevant = items.filter(
      (i) => i.status === "uploading" || i.status === "done",
    );
    if (relevant.length === 0) return 0;
    return Math.round(
      relevant.reduce((acc, i) => acc + i.progress, 0) / relevant.length,
    );
  }, [items]);

  const patchItem = useCallback((id: string, changes: Partial<UploadItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...changes } : i)));
  }, []);

  // REQ-046: pedir confirmação antes de fechar a página com um envio em curso
  useEffect(() => {
    if (!uploading) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [uploading]);

  // Sair da página (navegação interna) interrompe os envios (A10, E6)
  useEffect(() => {
    const map = controllers.current;
    return () => {
      map.forEach((c) => c.abort());
    };
  }, []);

  const addFiles = useCallback(
    (files: File[]) => {
      setSelectionError(null);
      if (files.length === 0) return;

      const current = itemsRef.current;
      const batchDone =
        current.length > 0 && current.every((i) => !isActive(i.status));
      const base = batchDone ? [] : current;

      // REQ-007: mais de 5 ficheiros → não adiciona nenhum
      if (base.length + files.length > maxFiles) {
        setSelectionError(
          `Só pode carregar até ${maxFiles} vídeos de cada vez. Nenhum ficheiro foi adicionado.`,
        );
        return;
      }

      const taken = new Set<string>([
        ...projectVideoNames,
        ...base.map((i) => `${i.base}${i.ext}`.toLowerCase()),
      ]);

      const added: UploadItem[] = files.map((file) => {
        const { base: b, ext } = splitName(file.name);
        // E1, E2 e, para cada ficheiro isolado, E5 (REQ-010, 011, 012)
        const error =
          validateVideoFile(file, limits?.maxFileBytes ?? null, plan) ??
          (limits && file.size > limits.availableBytes
            ? noSpaceMessage(file.size, limits.availableBytes, plan)
            : null);
        if (error) {
          return {
            id: crypto.randomUUID(),
            file,
            base: b,
            ext,
            renamed: false,
            status: "error",
            progress: 0,
            message: error,
          };
        }
        const finalName = uniqueVideoName(sanitizeBase(b), ext, taken);
        taken.add(finalName.toLowerCase());
        const finalBase = splitName(finalName).base;
        return {
          id: crypto.randomUUID(),
          file,
          base: finalBase,
          ext,
          renamed: finalBase !== b,
          status: "ready",
          progress: 0,
        };
      });

      setItems([...base, ...added]);
    },
    [projectVideoNames, limits, plan, maxFiles],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted) => addFiles(accepted),
    multiple: true,
    disabled: uploading || !limits,
  });

  async function uploadOne(id: string, file: File): Promise<boolean> {
    const controller = new AbortController();
    controllers.current.set(id, controller);
    try {
      await uploadProjectVideo({
        uid: session.user._id,
        pid,
        token: session.token,
        file,
        ownerId,
        shareId,
        signal: controller.signal,
        // Só chega a 100 % quando o servidor responde (validar e guardar demora um pouco)
        onProgress: (p) =>
          setItems((prev) =>
            prev.map((i) =>
              i.id === id
                ? { ...i, progress: Math.max(i.progress, Math.min(p, 99)) }
                : i,
            ),
          ),
      });
      patchItem(id, { status: "done", progress: 100, message: undefined });
      return true;
    } catch (error) {
      if (controller.signal.aborted || axios.isCancel(error)) {
        patchItem(id, {
          status: "cancelled",
          message: "Carregamento cancelado.",
        });
      } else {
        patchItem(id, { status: "error", message: getVideoUploadError(error) });
      }
      return false;
    } finally {
      controllers.current.delete(id);
    }
  }

  async function startUpload() {
    const queue = itemsRef.current.filter((i) => i.status === "ready");
    if (queue.length === 0) return;
    setSelectionError(null);

    // FA1 / REQ-012: o conjunto tem de caber no espaço disponível; se não couber,
    // indica quanto falta e não inicia o carregamento
    if (limits) {
      const total = queue.reduce((acc, i) => acc + i.file.size, 0);
      if (total > limits.availableBytes) {
        const missing = total - limits.availableBytes;
        setSelectionError(
          `Os vídeos escolhidos ocupam ${formatBytes(total)} e tem ${formatBytes(limits.availableBytes)} disponíveis (faltam ${formatBytes(missing)}). Retire alguns ficheiros da lista.`,
        );
        return;
      }
    }

    // Nomes finais (FA2): se entretanto o nome passou a existir, acrescenta sufixo
    const taken = new Set(projectVideoNames);
    const prepared = queue.map((item) => {
      const name = uniqueVideoName(sanitizeBase(item.base), item.ext, taken);
      taken.add(name.toLowerCase());
      const file =
        name === item.file.name
          ? item.file
          : new File([item.file], name, {
              type: item.file.type,
              lastModified: item.file.lastModified,
            });
      return { id: item.id, name, file };
    });

    setItems((prev) =>
      prev.map((i) => {
        const p = prepared.find((x) => x.id === i.id);
        return p
          ? {
              ...i,
              base: splitName(p.name).base,
              renamed: false,
              status: "uploading",
              progress: 0,
              message: undefined,
            }
          : i;
      }),
    );

    // FA1: um pedido por ficheiro, em paralelo e de forma independente
    const results = await Promise.all(
      prepared.map((p) => uploadOne(p.id, p.file)),
    );
    const ok = results.filter(Boolean).length;
    const failed = results.length - ok;

    qc.invalidateQueries({
      queryKey: ["project", session.user._id, pid, session.token],
      refetchType: "all",
    });
    // espaço usado mudou (REQ-025)
    qc.invalidateQueries({ queryKey: ["videoLimits", pid] });

    if (failed === 0) {
      toast({
        title: "Carregamento concluído",
        description:
          ok === 1
            ? `${prepared[0].name} foi adicionado ao projeto.`
            : `${ok} vídeos foram adicionados ao projeto.`,
      });
    } else {
      toast({
        title: `${ok} carregado(s), ${failed} rejeitado(s)`,
        description: "Veja o motivo de cada ficheiro na janela de carregamento.",
        variant: ok === 0 ? "destructive" : "default",
      });
    }
  }

  function cancelAll() {
    controllers.current.forEach((c) => c.abort());
  }

  function removeOrCancel(item: UploadItem) {
    if (item.status === "uploading") {
      controllers.current.get(item.id)?.abort();
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  }

  // RN1 / RN12 / REQ-035: a opção não aparece a anónimos nem a links só de leitura
  if (!canEdit || session.user.type === "anonymous") return null;

  const doneCount = items.filter((i) => i.status === "done").length;
  const rejectedCount = items.filter(
    (i) => i.status === "error" || i.status === "cancelled",
  ).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="inline-flex" variant="outline">
          {uploading ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <Video />
          )}
          {uploading ? `A enviar… ${overallProgress}%` : "Add Video"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Carregar vídeo</DialogTitle>
          <DialogDescription>
            Formatos aceites: MP4 e MOV (vídeo H.264, áudio AAC). Até{" "}
            {maxFiles} ficheiros de cada vez.
          </DialogDescription>
        </DialogHeader>

        {limitsQuery.isLoading && (
          <p className="text-xs text-muted-foreground">A obter os limites do plano…</p>
        )}
        {limitsQuery.isError && (
          <p className="text-xs text-destructive">
            Não foi possível obter os limites do plano. Tente mais tarde.
          </p>
        )}
        {limits && (
          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
            <p>
              {isOwner ? "Limites do plano" : "Limites do plano do dono do projeto"}{" "}
              {planLabel(limits.plan)}: {formatBytes(limits.maxFileBytes)} por ficheiro,{" "}
              {formatDuration(limits.maxDurationSec)} de duração, até {limits.maxLongSide}×
              {limits.maxShortSide} px.
            </p>
            <p>
              Espaço de vídeos disponível: {formatMB(limits.availableBytes)} de{" "}
              {formatMB(limits.spaceBytes)}
              {limits.reservedBytes > 0
                ? ` (${formatBytes(limits.reservedBytes)} reservados por carregamentos em curso)`
                : ""}
              .
            </p>
            <Progress
              value={Math.min(
                100,
                ((limits.usedBytes + limits.reservedBytes) / limits.spaceBytes) * 100,
              )}
              className="h-1.5"
            />
          </div>
        )}

        <div
          {...getRootProps()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
            isDragActive
              ? "border-primary bg-primary/10 text-primary"
              : "border-neutral-400 text-neutral-400 hover:bg-sidebar",
            (uploading || !limits) && "pointer-events-none opacity-50",
          )}
        >
          <input
            {...getInputProps({
              accept: ".mp4,.mov,video/mp4,video/quicktime",
            })}
          />
          <Video size={40} />
          <p className="font-medium">
            Arraste vídeos para aqui ou clique para escolher
          </p>
        </div>

        {selectionError && (
          <p className="text-sm text-destructive">{selectionError}</p>
        )}

        {finished && items.length > 1 && (
          <p className="text-sm font-medium">
            Resumo: {doneCount} carregado(s), {rejectedCount} rejeitado(s) ou
            cancelado(s).
          </p>
        )}

        {items.length > 0 && (
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2 rounded-lg border p-3"
              >
                <div className="flex items-center gap-2">
                  <FileVideo className="size-5 shrink-0 text-primary" />
                  {item.status === "ready" ? (
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      <Input
                        value={item.base}
                        className="h-8"
                        onChange={(e) =>
                          patchItem(item.id, {
                            base: e.target.value,
                            renamed: false,
                          })
                        }
                      />
                      <span className="text-sm text-muted-foreground">
                        {item.ext}
                      </span>
                    </div>
                  ) : (
                    <p className="flex-1 truncate text-sm font-medium">
                      {item.base}
                      {item.ext}
                    </p>
                  )}
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatBytes(item.file.size)}
                  </span>
                  <button
                    type="button"
                    aria-label={
                      item.status === "uploading"
                        ? "Cancelar envio"
                        : "Remover da lista"
                    }
                    className="text-foreground/50 hover:text-foreground"
                    onClick={() => removeOrCancel(item)}
                  >
                    <X className="size-4" />
                  </button>
                </div>

                {item.status === "ready" && item.renamed && (
                  <p className="text-xs text-muted-foreground">
                    Já existe um vídeo com este nome no projeto. Foi proposto
                    outro nome; pode editá-lo.
                  </p>
                )}

                {item.status === "uploading" && (
                  <div className="flex flex-col gap-1">
                    <Progress value={item.progress} />
                    <p className="text-xs text-muted-foreground">
                      {item.progress >= 99
                        ? "A validar e guardar…"
                        : `${item.progress}%`}
                    </p>
                  </div>
                )}

                {item.status === "done" && (
                  <p className="flex items-center gap-1 text-xs text-green-600">
                    <Check className="size-3" /> Carregado
                  </p>
                )}

                {(item.status === "error" || item.status === "cancelled") && (
                  <p className="text-xs text-destructive">{item.message}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {uploading && (
            <Button variant="outline" onClick={cancelAll}>
              Cancelar tudo
            </Button>
          )}
          {finished && (
            <Button variant="outline" onClick={() => setItems([])}>
              Limpar lista
            </Button>
          )}
          <Button
            onClick={startUpload}
            disabled={readyCount === 0 || uploading}
          >
            Enviar{readyCount > 0 ? ` (${readyCount})` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
