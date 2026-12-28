import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/providers/session-provider";
import { useProjectInfo } from "@/providers/project-provider";
import { useGetSocket } from "@/lib/queries/projects";

export function useVideoResult(operationId: string | undefined, close: (open: boolean) => void) {
  const [progress, setProgress] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [operationError, setOperationError] = useState("");
  const session = useSession();
  const project = useProjectInfo();
  const socket = useGetSocket(session.token).data;
  const queryClient = useQueryClient();
  const router = useRouter();
  const search = useSearchParams();

  useEffect(() => {
    if (!socket || !operationId) return;
    const onProgress = (event: { operationId: string; percent: number }) => {
      // The worker can reach 100% before the result is stored.
      if (event.operationId === operationId)
        setProgress((current) => Math.max(current, Math.min(99, event.percent)));
    };
    const onComplete = (event: { operationId: string }) => {
      if (event.operationId !== operationId) return;
      setProgress(100);
      queryClient.invalidateQueries({
        queryKey: ["projectResults", session.user._id, project._id],
      });
      close(false);
      const params = new URLSearchParams(search.toString());
      params.set("mode", "results");
      params.set("view", "grid");
      router.push(`?${params}`);
    };
    const onError = (event: { operationId: string; error_msg: string; error_code?: string }) => {
      if (event.operationId !== operationId) return;
      if (event.error_code === "MERGE_CANCELLED") setCancelled(true);
      else setOperationError(event.error_msg || "Video processing failed.");
    };
    socket.on("video-progress", onProgress);
    socket.on("video-operation-complete", onComplete);
    socket.on("video-operation-error", onError);
    return () => {
      socket.off("video-progress", onProgress);
      socket.off("video-operation-complete", onComplete);
      socket.off("video-operation-error", onError);
    };
  }, [socket, operationId, project._id, session.user._id, queryClient, router, search, close]);

  function resetResult() {
    setCancelled(false);
    setProgress(0);
    setOperationError("");
  }
  return { progress, operationError, resetResult, cancelled };
}
