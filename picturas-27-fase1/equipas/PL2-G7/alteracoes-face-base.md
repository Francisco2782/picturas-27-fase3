# PL2-G7 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 48 | 23 | 0 |

## Novos (48)

- `.claude/skills/picturas-traceability/SKILL.md`
- `.claude/skills/picturas-video-operation/SKILL.md`
- `.claude/skills/picturas-video-tests/SKILL.md`
- `AGENTS.md`
- `apiGateway/routes/videoConversions.js`
- `apiGateway/routes/videos.js`
- `apiGateway/test/videos.gateway.test.js`
- `docs/testes-fase1.md`
- `frontend/components/convert-video-dialog.tsx`
- `frontend/components/extract-frames-dialog.tsx`
- `frontend/components/image-library.tsx`
- `frontend/components/project-library.tsx`
- `frontend/components/trim-video-dialog.tsx`
- `frontend/components/video-conversion-tasks.tsx`
- `frontend/components/video-library.tsx`
- `frontend/lib/videos.ts`
- `frontend/providers/video-conversion-provider.tsx`
- `frontend/providers/video-task-provider.tsx`
- `frontend/providers/video-upload-provider.tsx`
- `imageStorageService/.dockerignore`
- `imageStorageService/config/videoConversion.js`
- `imageStorageService/middleware/internalAuth.js`
- `imageStorageService/models/video.js`
- `imageStorageService/models/videoConversionTask.js`
- `imageStorageService/models/videoTask.js`
- `imageStorageService/route/videoConversions.js`
- `imageStorageService/route/videos.js`
- `imageStorageService/services/videoConversionAccess.js`
- `imageStorageService/services/videoConversionDownload.js`
- `imageStorageService/services/videoConversionMedia.js`
- `imageStorageService/services/videoConversionWorker.js`
- `imageStorageService/services/videoFrameExtractionWorker.js`
- `imageStorageService/services/videoMetadata.js`
- `imageStorageService/services/videoTaskBilling.js`
- `imageStorageService/services/videoTrimWorker.js`
- `imageStorageService/services/videoWorker.js`
- `imageStorageService/test/e2e/videoApi.e2e.js`
- `imageStorageService/test/helpers/fakes.js`
- `imageStorageService/test/helpers/ffmpeg.js`
- `imageStorageService/test/helpers/https.js`
- `imageStorageService/test/helpers/server.js`
- `imageStorageService/test/videoFrameExtractionWorker.test.js`
- `imageStorageService/test/videoMetadata.test.js`
- `imageStorageService/test/videoTrimWorker.test.js`
- `imageStorageService/test/videoWorker.test.js`
- `imageStorageService/test/videos.route.test.js`
- `users/routes/conversionQuota.js`
- `users/services/operationQuota.js`

## Alterados (23)

- `README.md`
- `apiGateway/app.js`
- `apiGateway/package.json`
- `apiGateway/routes/users.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/layout.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/components/dashboard-sidebar/dashboard-sidebar.tsx`
- `frontend/components/operations-counter.tsx`
- `frontend/lib/projects.ts`
- `frontend/lib/queries/session.ts`
- `frontend/lib/session.ts`
- `frontend/tailwind.config.ts`
- `imageStorageService/Dockerfile`
- `imageStorageService/package.json`
- `imageStorageService/server.js`
- `imageStorageService/services/getPresignedUrl.js`
- `nginx/nginx.conf`
- `projects/routes/projects.js`
- `users/app.js`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

