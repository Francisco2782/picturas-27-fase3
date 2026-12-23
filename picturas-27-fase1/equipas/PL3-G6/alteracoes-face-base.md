# PL3-G6 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `f3cad52` (2026-09-29, "Rename presigned URL functions to internal/public (#2)").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 41 | 22 | 0 |

## Novos (41)

- `frontend/components/project-page/add-video-dialog.tsx`
- `frontend/components/project-page/apply-tool-panel.tsx`
- `frontend/components/project-page/extract-frames-panel.tsx`
- `frontend/components/project-page/project-video-cards.tsx`
- `frontend/components/project-page/video-jobs-banner.tsx`
- `frontend/hooks/use-video-jobs.ts`
- `frontend/lib/video-jobs.ts`
- `frontend/lib/video.ts`
- `imageStorageService/route/video.js`
- `imageStorageService/services/partHasher.js`
- `imageStorageService/services/uploadVideo.js`
- `projects/models/videoJob.js`
- `projects/models/videoUpload.js`
- `projects/routes/videos.js`
- `projects/utils/videoStorage.js`
- `projects/video/apply.js`
- `projects/video/extract.js`
- `projects/video/jobs.js`
- `projects/video/jobsRuntime.js`
- `projects/video/limits.js`
- `projects/video/messages.js`
- `projects/video/probe.js`
- `projects/video/results.js`
- `projects/video/space.js`
- `projects/video/sweeper.js`
- `tests/video/.gitignore`
- `tests/video/apply.test.js`
- `tests/video/extract.test.js`
- `tests/video/make-samples.sh`
- `tests/video/video-upload.test.js`
- `videoService/.dockerignore`
- `videoService/Dockerfile`
- `videoService/Dockerfile.dockerignore`
- `videoService/apply-worker.js`
- `videoService/apply/apply_tool.py`
- `videoService/apply/tools_registry.py`
- `videoService/frames.js`
- `videoService/index.js`
- `videoService/package.json`
- `videoService/storage.js`
- `videoService/worker.js`

## Alterados (22)

- `apiGateway/auth/auth.js`
- `apiGateway/bin/www`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/share/[linkId]/page.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/project-image-list.tsx`
- `frontend/lib/error-messages.ts`
- `frontend/lib/projects.ts`
- `frontend/lib/utils.ts`
- `frontend/providers/project-provider.tsx`
- `imageStorageService/server.js`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/bin/www`
- `projects/models/project.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `rabbitMQ/definitions.json`
- `wsGateway/index.js`

## Removidos (0)

_(nenhum)_

