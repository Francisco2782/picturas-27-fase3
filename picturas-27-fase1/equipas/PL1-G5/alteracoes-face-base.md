# PL1-G5 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 138 | 29 | 0 |

## Novos (138)

- `.claude/settings.json`
- `apiGateway/routes/videos.js`
- `backups/mongo/projects-2026-09-30-1045.gz`
- `backups/mongo/projects-2026-10-07-1732.gz`
- `backups/mongo/projects-2026-10-07-1736.gz`
- `backups/mongo/projects-2026-10-09-0910.gz`
- `backups/mongo/projects-2026-10-09-1608.gz`
- `backups/mongo/projects-2026-10-14-1654.gz`
- `backups/mongo/projects-2026-10-15-2157.gz`
- `backups/mongo/projects-2026-10-15-2206.gz`
- `backups/mongo/projects-2026-10-16-1409.gz`
- `backups/mongo/projects-2026-10-16-1536.gz`
- `backups/mongo/projects-2026-10-16-2108.gz`
- `backups/mongo/projects-2026-10-17-0833.gz`
- `backups/mongo/projects-2026-10-17-1049.gz`
- `backups/mongo/projects-2026-10-17-1102.gz`
- `backups/mongo/projects-2026-10-17-1921.gz`
- `backups/mongo/projects-2026-10-18-1123.gz`
- `backups/mongo/projects-2026-10-19-1837.gz`
- `backups/mongo/projects-2026-10-20-0825.gz`
- `backups/mongo/projects-2026-10-21-1515.gz`
- `backups/mongo/projects-2026-10-22-1651.gz`
- `backups/mongo/projects-2026-10-23-1059.gz`
- `backups/mongo/subscriptions-2026-09-30-1045.gz`
- `backups/mongo/subscriptions-2026-10-07-1732.gz`
- `backups/mongo/subscriptions-2026-10-07-1736.gz`
- `backups/mongo/subscriptions-2026-10-09-0910.gz`
- `backups/mongo/subscriptions-2026-10-09-1608.gz`
- `backups/mongo/subscriptions-2026-10-14-1654.gz`
- `backups/mongo/subscriptions-2026-10-15-2157.gz`
- `backups/mongo/subscriptions-2026-10-15-2206.gz`
- `backups/mongo/subscriptions-2026-10-16-1409.gz`
- `backups/mongo/subscriptions-2026-10-16-1536.gz`
- `backups/mongo/subscriptions-2026-10-16-2108.gz`
- `backups/mongo/subscriptions-2026-10-17-0833.gz`
- `backups/mongo/subscriptions-2026-10-17-1049.gz`
- `backups/mongo/subscriptions-2026-10-17-1102.gz`
- `backups/mongo/subscriptions-2026-10-17-1921.gz`
- `backups/mongo/subscriptions-2026-10-18-1123.gz`
- `backups/mongo/subscriptions-2026-10-19-1837.gz`
- `backups/mongo/subscriptions-2026-10-20-0825.gz`
- `backups/mongo/subscriptions-2026-10-21-1515.gz`
- `backups/mongo/subscriptions-2026-10-22-1651.gz`
- `backups/mongo/subscriptions-2026-10-23-1059.gz`
- `backups/mongo/users-2026-09-30-1045.gz`
- `backups/mongo/users-2026-10-07-1732.gz`
- `backups/mongo/users-2026-10-07-1736.gz`
- `backups/mongo/users-2026-10-09-0910.gz`
- `backups/mongo/users-2026-10-09-1608.gz`
- `backups/mongo/users-2026-10-14-1654.gz`
- `backups/mongo/users-2026-10-15-2157.gz`
- `backups/mongo/users-2026-10-15-2206.gz`
- `backups/mongo/users-2026-10-16-1409.gz`
- `backups/mongo/users-2026-10-16-1536.gz`
- `backups/mongo/users-2026-10-16-2108.gz`
- `backups/mongo/users-2026-10-17-0833.gz`
- `backups/mongo/users-2026-10-17-1049.gz`
- `backups/mongo/users-2026-10-17-1102.gz`
- `backups/mongo/users-2026-10-17-1921.gz`
- `backups/mongo/users-2026-10-18-1123.gz`
- `backups/mongo/users-2026-10-19-1837.gz`
- `backups/mongo/users-2026-10-20-0825.gz`
- `backups/mongo/users-2026-10-21-1515.gz`
- `backups/mongo/users-2026-10-22-1651.gz`
- `backups/mongo/users-2026-10-23-1059.gz`
- `frontend/components/project-page/video-project-editor.tsx`
- `frontend/hooks/use-video-job-toasts.tsx`
- `frontend/lib/local-video-validation.ts`
- `frontend/lib/videos.ts`
- `frontend/providers/video-jobs-provider.tsx`
- `frontend/providers/video-trim-provider.tsx`
- `imageStorageService/route/usage.js`
- `projects/.dockerignore`
- `projects/middleware/videoAuth.js`
- `projects/middleware/videoProjectAuth.js`
- `projects/middleware/videoProjectIsolation.js`
- `projects/models/video.js`
- `projects/models/videoAccount.js`
- `projects/models/videoFilter.js`
- `projects/models/videoSubtitle.js`
- `projects/models/videoTrim.js`
- `projects/models/videoUpload.js`
- `projects/routes/videoDeletion.js`
- `projects/routes/videoFilters.js`
- `projects/routes/videoSubtitles.js`
- `projects/routes/videoTrim.js`
- `projects/routes/videoUploads.js`
- `projects/routes/videos.js`
- `projects/test/fixtures/.gitkeep`
- `projects/test/fixtures/invalid-video.mp4`
- `projects/test/fixtures/traffic-5s.mov`
- `projects/test/fixtures/traffic-5s.mp4`
- `projects/test/fixtures/traffic-short.mp4`
- `projects/test/fixtures/traffic-voiceover.mp4`
- `projects/test/speechClient.test.js`
- `projects/test/videoDeletion.test.js`
- `projects/test/videoFilterIntegration.test.js`
- `projects/test/videoFilterJob.test.js`
- `projects/test/videoFilterPresets.test.js`
- `projects/test/videoFilterPreview.test.js`
- `projects/test/videoFilterRoute.test.js`
- `projects/test/videoFilterStorage.test.js`
- `projects/test/videoProcessingLimit.test.js`
- `projects/test/videoProjectAuth.test.js`
- `projects/test/videoRecovery.test.js`
- `projects/test/videoSubtitleFormat.test.js`
- `projects/test/videoSubtitleIntegration.test.js`
- `projects/test/videoSubtitleJob.test.js`
- `projects/test/videoSubtitleProcess.test.js`
- `projects/test/videoSubtitleRoute.test.js`
- `projects/test/videoTrimIntegration.test.js`
- `projects/test/videoTrimJob.test.js`
- `projects/test/videoTrimRoute.test.js`
- `projects/test/videoUploadDuplicate.test.js`
- `projects/test/videoUploadReservations.test.js`
- `projects/test/videoUploadValidation.test.js`
- `projects/test/videoUploadsRoute.test.js`
- `projects/utils/speechClient.js`
- `projects/utils/videoDuplicate.js`
- `projects/utils/videoFilterFfmpeg.js`
- `projects/utils/videoFilterJob.js`
- `projects/utils/videoFilterPresets.js`
- `projects/utils/videoFilterPreview.js`
- `projects/utils/videoFilterProcessing.js`
- `projects/utils/videoFilterStorage.js`
- `projects/utils/videoLimits.js`
- `projects/utils/videoMessages.js`
- `projects/utils/videoMetadata.js`
- `projects/utils/videoProcessingLimit.js`
- `projects/utils/videoProjectDeletion.js`
- `projects/utils/videoReservations.js`
- `projects/utils/videoSubtitleFormat.js`
- `projects/utils/videoSubtitleJob.js`
- `projects/utils/videoThumbnail.js`
- `projects/utils/videoTrim.js`
- `subtitlesService/Dockerfile`
- `subtitlesService/requirements.txt`
- `subtitlesService/server.py`

## Alterados (29)

- `.gitignore`
- `apiGateway/app.js`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/layout.tsx`
- `frontend/components/dashboard-sidebar/dashboard-sidebar.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/dashboard-sidebar/project-item.tsx`
- `frontend/hooks/use-toast.ts`
- `frontend/lib/mutations/session.ts`
- `frontend/lib/projects.ts`
- `frontend/providers/session-provider.tsx`
- `imageStorageService/package.json`
- `imageStorageService/route/copy.js`
- `imageStorageService/route/delete.js`
- `imageStorageService/route/images.js`
- `imageStorageService/route/upload.js`
- `imageStorageService/server.js`
- `imageStorageService/services/copyFile.js`
- `imageStorageService/services/uploadImage.js`
- `imageStorageService/utils/stages.js`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/models/project.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `projects/utils/imageStorage.js`

## Removidos (0)

_(nenhum)_

