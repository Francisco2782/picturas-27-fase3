# PL5-G7 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 52 | 10 | 0 |

## Novos (52)

- `Documentacao/CONTEXTO_E_DECISOES_FASE1.md`
- `apiGateway/routes/videos.js`
- `frontend/app/dashboard/videos/page.tsx`
- `frontend/components/videos/anonymous-video-gate.tsx`
- `frontend/components/videos/delete-video-button.tsx`
- `frontend/components/videos/download-video-button.tsx`
- `frontend/components/videos/processing-requests.tsx`
- `frontend/components/videos/recent-uploads.tsx`
- `frontend/components/videos/trim-notifier.tsx`
- `frontend/components/videos/trim-video-dialog.tsx`
- `frontend/components/videos/upload-video-dialog.tsx`
- `frontend/components/videos/video-details-dialog.tsx`
- `frontend/components/videos/video-player-dialog.tsx`
- `frontend/components/videos/video-player.tsx`
- `frontend/lib/mutations/videos.ts`
- `frontend/lib/queries/videos.ts`
- `frontend/lib/videos.ts`
- `videos/.dockerignore`
- `videos/Dockerfile`
- `videos/app.js`
- `videos/bin/www`
- `videos/config/limits.js`
- `videos/config/playback.js`
- `videos/config/processing.js`
- `videos/models/job.js`
- `videos/models/playbackSession.js`
- `videos/models/securityEvent.js`
- `videos/models/video.js`
- `videos/package.json`
- `videos/repositories/mongoRepositories.js`
- `videos/routes/videos.js`
- `videos/services/mediaProbe.js`
- `videos/services/objectStorage.js`
- `videos/services/playbackService.js`
- `videos/services/processingService.js`
- `videos/services/quotaClient.js`
- `videos/services/tools/ffmpegAdapter.js`
- `videos/services/tools/trimTool.js`
- `videos/services/uploadRules.js`
- `videos/services/userProfiles.js`
- `videos/services/videoLibraryService.js`
- `videos/services/videoValidator.js`
- `videos/test/e2e/smoke.sh`
- `videos/test/helpers/fixtures.js`
- `videos/test/helpers/memoryRepositories.js`
- `videos/test/playbackService.test.js`
- `videos/test/processingService.test.js`
- `videos/test/uploadRules.test.js`
- `videos/test/videoLibraryService.test.js`
- `videos/test/videoValidator.test.js`
- `videos/utils/errors.js`
- `videos/utils/status.js`

## Alterados (10)

- `.gitignore`
- `apiGateway/app.js`
- `apiGateway/bin/www`
- `apiGateway/routes/users.js`
- `docker-compose.yaml`
- `frontend/components/dashboard-sidebar/dashboard-sidebar.tsx`
- `nginx/nginx.conf`
- `users/auth/auth.js`
- `users/controllers/user.js`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

