# PL5-G5 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 69 | 27 | 0 |

## Novos (69)

- `.github/workflows/uc-vid-003.yml`
- `Docs/defeitos-conhecidos.md`
- `Docs/testes/video_teste.mp4`
- `Tools/utils/image_operations.py`
- `Tools/video_apply/Dockerfile`
- `Tools/video_apply/processing.py`
- `Tools/video_apply/requirements.txt`
- `Tools/video_apply/video_apply.py`
- `Tools/video_trim/Dockerfile`
- `Tools/video_trim/requirements.txt`
- `Tools/video_trim/video_trim.py`
- `apiGateway/routes/videos.js`
- `frontend/components/project-page/import-video-dialog.tsx`
- `frontend/components/project-page/project-video-tiles.tsx`
- `frontend/components/project-page/trim-submit.tsx`
- `frontend/components/project-page/video-apply-panel.tsx`
- `frontend/components/project-page/video-tools-panel.tsx`
- `frontend/components/project-page/video-tracks.tsx`
- `frontend/components/toolbar/video-tools.tsx`
- `frontend/components/video-imports-indicator.tsx`
- `frontend/lib/queries/video-jobs.ts`
- `frontend/lib/queries/videos.ts`
- `frontend/lib/video-apply.ts`
- `frontend/lib/video-imports.ts`
- `frontend/lib/video-jobs.ts`
- `frontend/lib/videos.ts`
- `frontend/providers/current-video-provider.tsx`
- `imageStorageService/route/video.js`
- `imageStorageService/services/uploadVideo.js`
- `projects/controllers/video.js`
- `projects/controllers/videoJob.js`
- `projects/models/video.js`
- `projects/models/videoJob.js`
- `projects/routes/videoJobs.js`
- `projects/routes/videos.js`
- `projects/utils/videoApply.js`
- `projects/utils/videoBroker.js`
- `projects/utils/videoImport.js`
- `projects/utils/videoJobs.js`
- `projects/utils/videoLimits.js`
- `projects/utils/videoLocks.js`
- `projects/utils/videoNames.js`
- `projects/utils/videoProbe.js`
- `projects/utils/videoTracks.js`
- `tests/browser/.gitignore`
- `tests/browser/browser_common.py`
- `tests/browser/check_quota_message.py`
- `tests/browser/resultados.md`
- `tests/browser/test_browser.py`
- `tests/qualidade/apiclient.py`
- `tests/qualidade/resultados-pedido-parado.md`
- `tests/qualidade/resultados.md`
- `tests/qualidade/test_quality_requirements.py`
- `tests/qualidade/test_stalled_job.py`
- `tests/uc-vid-001/checklist-manual.md`
- `tests/uc-vid-001/resultados.md`
- `tests/uc-vid-001/test_trim_requirements.py`
- `tests/uc-vid-002/.gitignore`
- `tests/uc-vid-002/resultados.md`
- `tests/uc-vid-002/test_import_requirements.py`
- `tests/uc-vid-003/api.test.cjs`
- `tests/uc-vid-003/checklist-manual.md`
- `tests/uc-vid-003/gateway.test.cjs`
- `tests/uc-vid-003/quota-mongo.test.cjs`
- `tests/uc-vid-003/resultados.md`
- `tests/uc-vid-003/test_processing.py`
- `tests/uc-vid-003/test_worker.py`
- `tests/video-tracks/resultados.md`
- `tests/video-tracks/tracks.test.cjs`

## Alterados (27)

- `README.md`
- `Tools/binarization/binarization.py`
- `Tools/resize/resize.py`
- `Tools/rotate/rotate.py`
- `apiGateway/app.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/layout.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/add-images-dialog.tsx`
- `frontend/components/project-page/project-image-list.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `imageStorageService/server.js`
- `imageStorageService/utils/stages.js`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/routes/projects.js`
- `projects/utils/imageStorage.js`
- `rabbitMQ/definitions.json`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`
- `wsGateway/index.js`

## Removidos (0)

_(nenhum)_

