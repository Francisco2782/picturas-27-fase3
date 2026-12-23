# PL2-G1 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 42 | 24 | 0 |

## Novos (42)

- `Tools/video_filters/Dockerfile`
- `Tools/video_filters/requirements.txt`
- `Tools/video_filters/test_claim_https.py`
- `Tools/video_filters/test_cut.py`
- `Tools/video_filters/test_heartbeat.py`
- `Tools/video_filters/test_speed.py`
- `Tools/video_filters/test_worker_callback.py`
- `Tools/video_filters/video_filters.py`
- `Tools/video_filters/worker.py`
- `frontend/components/project-page/video-cut-panel.tsx`
- `frontend/components/project-page/video-filters-panel.tsx`
- `frontend/components/project-page/video-speed-panel.tsx`
- `frontend/lib/pending-video.ts`
- `imageStorageService/middleware/videoInternalAuth.js`
- `imageStorageService/route/videoDelete.js`
- `imageStorageService/route/videoOutput.js`
- `imageStorageService/route/videoSource.js`
- `imageStorageService/route/videos.js`
- `imageStorageService/services/uploadVideo.js`
- `imageStorageService/services/validateVideo.js`
- `projects/middleware/videoAuth.js`
- `projects/middleware/videoEditor.js`
- `projects/middleware/videoProjectOwner.js`
- `projects/middleware/videoProjectVersion.js`
- `projects/middleware/videoUpload.js`
- `projects/models/videoProcess.js`
- `projects/routes/videoClaim.js`
- `projects/routes/videoCut.js`
- `projects/routes/videoSpeed.js`
- `projects/routes/videos.js`
- `projects/test-https-startup.js`
- `projects/test-video-consumer-cleanup.js`
- `projects/test-video-publication-uncertain.js`
- `projects/utils/videoCleanup.js`
- `projects/utils/videoLimits.js`
- `projects/utils/videoQueue.js`
- `projects/utils/videoQuota.js`
- `projects/utils/videoQuotaRecovery.js`
- `projects/utils/videoSource.js`
- `projects/utils/videoStorage.js`
- `projects/utils/video_results.js`
- `projects/utils/video_results.js.backup`

## Alterados (24)

- `.gitignore`
- `apiGateway/auth/auth.js`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/app/share/[linkId]/page.tsx`
- `frontend/bun.lockb`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/projects/share-dialog.tsx`
- `frontend/lib/projects.ts`
- `imageStorageService/Dockerfile`
- `imageStorageService/server.js`
- `nginx/nginx.conf`
- `projects/app.js`
- `projects/bin/www`
- `projects/controllers/project.js`
- `projects/middleware/shareAuth.js`
- `projects/models/project.js`
- `projects/routes/projects.js`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

