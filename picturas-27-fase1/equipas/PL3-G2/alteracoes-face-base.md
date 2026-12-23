# PL3-G2 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 76 | 46 | 14 |

## Novos (76)

- `REMOVE_SEGMENT_IMPLEMENTATION.md`
- `TRIM_IMPLEMENTATION.md`
- `apiGateway/test/video-speed.test.js`
- `frontend/components/project-page/add-video-dialog.tsx`
- `frontend/components/project-page/compile-videos-dialog.tsx`
- `frontend/components/project-page/project-video-card.tsx`
- `frontend/components/project-page/project-video-list.tsx`
- `frontend/components/project-page/remove-segment-video-dialog.tsx`
- `frontend/components/project-page/speed-video-dialog.tsx`
- `frontend/components/project-page/trim-video-dialog.tsx`
- `frontend/components/project-page/video-workspace.tsx`
- `frontend/lib/video-speed.ts`
- `frontend/test/video-speed.test.mjs`
- `mediaStorageService/Dockerfile`
- `mediaStorageService/package.json`
- `mediaStorageService/route/copy.js`
- `mediaStorageService/route/delete.js`
- `mediaStorageService/route/images.js`
- `mediaStorageService/route/upload.js`
- `mediaStorageService/route/video.js`
- `mediaStorageService/server.js`
- `mediaStorageService/services/copyFile.js`
- `mediaStorageService/services/createBucket.js`
- `mediaStorageService/services/deleteFile.js`
- `mediaStorageService/services/getPresignedUrl.js`
- `mediaStorageService/services/s3Client.js`
- `mediaStorageService/services/uploadImage.js`
- `mediaStorageService/utils/stages.js`
- `projects/models/compileJob.js`
- `projects/models/removeSegmentJob.js`
- `projects/models/trimJob.js`
- `projects/models/videoAudit.js`
- `projects/models/videoJob.js`
- `projects/models/videoStorageAccount.js`
- `projects/routes/removeSegment.js`
- `projects/routes/trim.js`
- `projects/routes/videos.js`
- `projects/test/video-speed.test.js`
- `projects/utils/compileQueue.js`
- `projects/utils/compileQuota.js`
- `projects/utils/compileRecovery.js`
- `projects/utils/removeSegmentQueue.js`
- `projects/utils/removeSegmentQuota.js`
- `projects/utils/removeSegmentRecovery.js`
- `projects/utils/trimQueue.js`
- `projects/utils/trimQuota.js`
- `projects/utils/trimRecovery.js`
- `projects/utils/videoQuota.js`
- `projects/utils/videoStorage.js`
- `tests/remove_segment_integration.py`
- `tests/trim_integration.py`
- `tests/video_upload_additional_test.py`
- `tests/video_upload_failure_test.py`
- `tests/video_upload_memory_test.py`
- `tests/video_upload_size_test.py`
- `tests/video_upload_smoke_test.py`
- `videoCompileWorker/Dockerfile`
- `videoCompileWorker/requirements.txt`
- `videoCompileWorker/test_worker.py`
- `videoCompileWorker/worker.py`
- `videoConsumerExample/Dockerfile`
- `videoConsumerExample/README.md`
- `videoConsumerExample/consumer.py`
- `videoConsumerExample/publish_test.py`
- `videoConsumerExample/requirements.txt`
- `videoRemoveSegmentWorker/Dockerfile`
- `videoRemoveSegmentWorker/requirements.txt`
- `videoRemoveSegmentWorker/worker.py`
- `videoSpeedWorker/Dockerfile`
- `videoSpeedWorker/requirements.txt`
- `videoSpeedWorker/test_worker.py`
- `videoSpeedWorker/worker.py`
- `videoTrimWorker/Dockerfile`
- `videoTrimWorker/requirements.txt`
- `videoTrimWorker/test_worker.py`
- `videoTrimWorker/worker.py`

## Alterados (46)

- `.gitignore`
- `apiGateway/auth/auth.js`
- `apiGateway/package.json`
- `apiGateway/routes/projects.js`
- `apiGateway/routes/users.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/account/page.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/app/globals.css`
- `frontend/app/share/[linkId]/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/assistant/ai-assistant-dialog.tsx`
- `frontend/components/assistant/ai-suggestion-editor.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/dashboard-sidebar/project-item.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/operations-counter.tsx`
- `frontend/components/presets/presets-dialog.tsx`
- `frontend/components/project-page/add-images-dialog.tsx`
- `frontend/components/project-page/project-image-list.tsx`
- `frontend/components/project-page/view-toggle.tsx`
- `frontend/components/projects/share-dialog.tsx`
- `frontend/components/toolbar/applied-tools-list.tsx`
- `frontend/components/toolbar/expand-ai-tool.tsx`
- `frontend/components/toolbar/toolbar-button.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/components/ui/slider.tsx`
- `frontend/lib/error-messages.ts`
- `frontend/lib/mutations/projects.ts`
- `frontend/lib/mutations/session.ts`
- `frontend/lib/projects.ts`
- `frontend/package.json`
- `frontend/providers/project-provider.tsx`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/models/project.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `projects/utils/rabbit_mq.js`
- `subscriptions/app.js`
- `users/app.js`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`

## Removidos (14)

- `imageStorageService/Dockerfile`
- `imageStorageService/package.json`
- `imageStorageService/route/copy.js`
- `imageStorageService/route/delete.js`
- `imageStorageService/route/images.js`
- `imageStorageService/route/upload.js`
- `imageStorageService/server.js`
- `imageStorageService/services/copyFile.js`
- `imageStorageService/services/createBucket.js`
- `imageStorageService/services/deleteFile.js`
- `imageStorageService/services/getPresignedUrl.js`
- `imageStorageService/services/s3Client.js`
- `imageStorageService/services/uploadImage.js`
- `imageStorageService/utils/stages.js`

