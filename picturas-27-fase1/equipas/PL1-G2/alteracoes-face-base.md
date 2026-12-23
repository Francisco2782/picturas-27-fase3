# PL1-G2 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 28 | 46 | 0 |

## Novos (28)

- `Tools/video_trim/Dockerfile`
- `Tools/video_trim/video_trim.py`
- `frontend/components/project-page/video-export-history-dialog.tsx`
- `frontend/components/project-page/video-export-status.tsx`
- `frontend/components/project-page/video-upload-status.tsx`
- `frontend/components/storage-counter.tsx`
- `frontend/components/toolbar/trim-tool.tsx`
- `frontend/components/video-file-preview.tsx`
- `frontend/lib/video.ts`
- `frontend/providers/video-export-provider.tsx`
- `frontend/providers/video-upload-provider.tsx`
- `imageStorageService/route/uploadStream.js`
- `imageStorageService/services/uploadStream.js`
- `projects/models/videoExport.js`
- `projects/routes/exports.js`
- `projects/routes/videos.js`
- `projects/utils/videoLimits.js`
- `projects/utils/videoTools.js`
- `projects/utils/videoValidation.js`
- `tests/README.md`
- `tests/generate_videos.sh`
- `tests/helpers/media.js`
- `tests/integration/api/api.test.js`
- `tests/integration/export/export.test.js`
- `tests/integration/trim/trim.test.js`
- `tests/integration/upload/upload.test.js`
- `tests/unit/export/export.test.js`
- `tests/unit/upload/upload.test.js`

## Alterados (46)

- `README.md`
- `Tools/utils/rabbit_mq.py`
- `Tools/utils/tool_msg.py`
- `apiGateway/bin/www`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/layout.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/dashboard-sidebar/dashboard-sidebar.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/dashboard-sidebar/project-item.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/project-image.tsx`
- `frontend/components/toolbar/applied-tools-list.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/lib/mutations/projects.ts`
- `frontend/lib/projects.ts`
- `frontend/lib/queries/projects.ts`
- `frontend/lib/tool-types.ts`
- `imageStorageService/route/copy.js`
- `imageStorageService/route/delete.js`
- `imageStorageService/route/images.js`
- `imageStorageService/route/upload.js`
- `imageStorageService/server.js`
- `imageStorageService/utils/stages.js`
- `nginx/nginx.conf`
- `package.json`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/bin/www`
- `projects/controllers/project.js`
- `projects/models/project.js`
- `projects/models/result.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `projects/utils/imageStorage.js`
- `projects/utils/project_msg.js`
- `projects/utils/rabbit_mq.js`
- `rabbitMQ/definitions.json`
- `users/auth/auth.js`
- `users/controllers/user.js`
- `users/package.json`
- `wsGateway/index.js`
- `wsGateway/utils/rabbit_mq.js`

## Removidos (0)

_(nenhum)_

