# PL5-G4 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 72 | 35 | 0 |

## Novos (72)

- `AGENTS.md`
- `Tools/subtitles_ai/Dockerfile`
- `Tools/subtitles_ai/app.py`
- `Tools/subtitles_ai/healthcheck.py`
- `Tools/subtitles_ai/requirements.txt`
- `Tools/subtitles_ai/transcription.py`
- `Tools/subtitles_ai/word_timing.py`
- `apiGateway/test/uploadExtensions.test.js`
- `apiGateway/utils/filename.js`
- `frontend/components/project-page/project-video-policy-status.tsx`
- `frontend/components/project-page/video-concat-clip-row.tsx`
- `frontend/components/project-page/video-concat-dialog.tsx`
- `frontend/components/project-page/video-download-menu.tsx`
- `frontend/components/project-page/video-selection-bar.tsx`
- `frontend/components/project-page/video-thumbnail.tsx`
- `frontend/components/toolbar/video-subtitles-tool.tsx`
- `frontend/components/toolbar/video-trim-tool.tsx`
- `frontend/hooks/use-concat-task.ts`
- `frontend/lib/project-video-policy.ts`
- `frontend/lib/subtitle-files.ts`
- `frontend/lib/video-concat.ts`
- `frontend/test/subtitleFiles.test.cjs`
- `frontend/test/videoSubtitlesPanel.test.cjs`
- `projects/controllers/subtitlesAI.js`
- `projects/controllers/videoConcat.js`
- `projects/controllers/videoDownload.js`
- `projects/controllers/videoPipeline.js`
- `projects/controllers/videoQuota.js`
- `projects/controllers/videoTaskLock.js`
- `projects/controllers/videoTasks.js`
- `projects/middleware/videoAccess.js`
- `projects/models/videoTask.js`
- `projects/routes/video.js`
- `projects/routes/videoConcat.js`
- `projects/scripts/fixFilenameEncoding.js`
- `projects/scripts/generateVideoThumbnails.js`
- `projects/test/filename.test.js`
- `projects/test/fixtures/palmeiras-whisper-small.json`
- `projects/test/fixtures/palmeiras-whisper-turbo.json`
- `projects/test/helpers/auth.js`
- `projects/test/subtitleCaptions.test.js`
- `projects/test/subtitleJson.integration.test.js`
- `projects/test/subtitlesValidation.test.js`
- `projects/test/uploadExtensions.test.js`
- `projects/test/video.test.js`
- `projects/test/videoAccess.integration.test.js`
- `projects/test/videoConcat.integration.test.js`
- `projects/test/videoConcat.test.js`
- `projects/test/videoConcatMedia.test.js`
- `projects/test/videoConcurrency.integration.test.js`
- `projects/test/videoThumbnail.test.js`
- `projects/test/videoTrim.test.js`
- `projects/test/videoUpload.integration.test.js`
- `projects/utils/filename.js`
- `projects/utils/subtitleCaptions.js`
- `projects/utils/subtitles.js`
- `projects/utils/video.js`
- `projects/utils/videoConcat.js`
- `projects/utils/videoThumbnail.js`
- `projects/utils/videoTrim.js`
- `projects/workers/videoTasksWorker.js`
- `tests/video/.gitignore`
- `tests/video/README-subtitle-manual-processing.md`
- `tests/video/generate-fixtures.cjs`
- `tests/video/video-system.e2e.test.cjs`
- `usecases/UC-concat.md`
- `usecases/UC-legendas.md`
- `usecases/UC-recorte.md`
- `usecases/UC-video-upload.md`
- `usecases/requisitos-1.md`
- `users/test/login.integration.test.js`
- `users/test/quota.integration.test.js`

## Alterados (35)

- `.env.example`
- `README.md`
- `Tools/cut_ai/requirements.txt`
- `apiGateway/app.js`
- `apiGateway/package.json`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/dashboard-sidebar/project-item.tsx`
- `frontend/components/image-preview.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/add-images-dialog.tsx`
- `frontend/components/project-page/project-image-list.tsx`
- `frontend/components/project-page/project-image.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/components/ui/carousel.tsx`
- `frontend/lib/mutations/projects.ts`
- `frontend/lib/projects.ts`
- `frontend/providers/project-provider.tsx`
- `imageStorageService/package.json`
- `imageStorageService/route/upload.js`
- `imageStorageService/services/uploadImage.js`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/middleware/shareAuth.js`
- `projects/models/project.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `projects/utils/caller.js`
- `projects/utils/imageStorage.js`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/package.json`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

