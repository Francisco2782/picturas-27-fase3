"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchVideoJobs, isActiveJob, type VideoJobsInfo } from "@/lib/video-jobs";

// Estado das extrações de fotogramas do projeto (UC-VID-003, FA5).
// A mesma cache é partilhada pela página (botão Apply, RN15), pelo aviso de progresso
// e pelo formulário de extração. As atualizações chegam pelo WebSocket (evento
// "video-job", tratado em VideoJobsBanner); enquanto há um trabalho ativo também se
// pergunta ao servidor de 3 em 3 s, para o caso de alguma mensagem se perder.
export const videoJobsKey = (pid: string) => ["videoJobs", pid] as const;

export function useVideoJobs(params: {
  uid: string;
  pid: string;
  token: string;
  ownerId?: string;
  shareId?: string;
  enabled?: boolean;
}) {
  const { uid, pid, token, ownerId, shareId, enabled = true } = params;
  const isOwner = !ownerId || ownerId === uid;
  return useQuery<VideoJobsInfo>({
    queryKey: [...videoJobsKey(pid), ownerId, shareId, token],
    queryFn: () =>
      fetchVideoJobs({ uid, pid, token, ownerId: isOwner ? undefined : ownerId, shareId }),
    enabled: enabled && !!token,
    refetchInterval: (query) =>
      query.state.data?.jobs.some(isActiveJob) ? 3000 : false,
    refetchOnWindowFocus: true,
  });
}
