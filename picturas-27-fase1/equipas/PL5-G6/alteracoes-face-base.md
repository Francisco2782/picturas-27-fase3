# PL5-G6 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 80 | 31 | 0 |

## Novos (80)

- `Tools/compress/Dockerfile`
- `Tools/compress/compress.py`
- `Tools/compress/requirements.txt`
- `Tools/compress/test_job.py`
- `Tools/extract_frames/Dockerfile`
- `Tools/extract_frames/__init__.py`
- `Tools/extract_frames/extract_frames.py`
- `Tools/extract_frames/requirements.txt`
- `Tools/trim/Dockerfile`
- `Tools/trim/__init__.py`
- `Tools/trim/requirements.txt`
- `Tools/trim/trim.py`
- `backups/mongo/projects-2026-10-15-0902.gz`
- `backups/mongo/projects-2026-10-15-1004.gz`
- `backups/mongo/projects-2026-10-20-1653.gz`
- `backups/mongo/projects-2026-10-20-2330.gz`
- `backups/mongo/projects-2026-10-20-2341.gz`
- `backups/mongo/projects-2026-10-21-1316.gz`
- `backups/mongo/projects-2026-10-22-1442.gz`
- `backups/mongo/projects-2026-10-22-2001.gz`
- `backups/mongo/projects-2026-10-23-1316.gz`
- `backups/mongo/subscriptions-2026-10-15-0902.gz`
- `backups/mongo/subscriptions-2026-10-15-1004.gz`
- `backups/mongo/subscriptions-2026-10-20-1653.gz`
- `backups/mongo/subscriptions-2026-10-20-2330.gz`
- `backups/mongo/subscriptions-2026-10-20-2341.gz`
- `backups/mongo/subscriptions-2026-10-21-1316.gz`
- `backups/mongo/subscriptions-2026-10-22-1442.gz`
- `backups/mongo/subscriptions-2026-10-22-2001.gz`
- `backups/mongo/subscriptions-2026-10-23-1316.gz`
- `backups/mongo/users-2026-10-15-0902.gz`
- `backups/mongo/users-2026-10-15-1004.gz`
- `backups/mongo/users-2026-10-20-1653.gz`
- `backups/mongo/users-2026-10-20-2330.gz`
- `backups/mongo/users-2026-10-20-2341.gz`
- `backups/mongo/users-2026-10-21-1316.gz`
- `backups/mongo/users-2026-10-22-1442.gz`
- `backups/mongo/users-2026-10-22-2001.gz`
- `backups/mongo/users-2026-10-23-1316.gz`
- `frontend/components/project-page/add-video-dialog.tsx`
- `frontend/components/project-page/project-video-list.tsx`
- `frontend/components/project-page/project-video-view.tsx`
- `frontend/components/project-page/project-video.tsx`
- `frontend/components/toolbar/compress-tool.tsx`
- `frontend/components/toolbar/extract-frames-tool.tsx`
- `frontend/components/toolbar/trim-tool.tsx`
- `frontend/components/video-upload-list.tsx`
- `frontend/lib/mutations/videos.ts`
- `frontend/lib/use-video-upload-queue.ts`
- `frontend/lib/video-drop.ts`
- `frontend/lib/video-upload.ts`
- `frontend/next-env.d.ts`
- `imageStorageService/route/video.js`
- `imageStorageService/services/inspectVideo.js`
- `imageStorageService/services/uploadVideo.js`
- `projects/routes/projects.js.bak`
- `projects/routes/projects.js.results.bak`
- `rabbit.log`
- `tests/e2e/.gitignore`
- `tests/e2e/README.md`
- `tests/e2e/client.py`
- `tests/e2e/conftest.py`
- `tests/e2e/fixtures/clip_h264.mov`
- `tests/e2e/fixtures/clip_h264.mp4`
- `tests/e2e/fixtures/clip_hevc.mp4`
- `tests/e2e/fixtures/clip_vp8.webm`
- `tests/e2e/fixtures/clip_vp9.webm`
- `tests/e2e/fixtures/fake.mp4`
- `tests/e2e/fixtures/long_601s.mp4`
- `tests/e2e/fixtures/photo.png`
- `tests/e2e/make_fixtures.sh`
- `tests/e2e/pytest.ini`
- `tests/e2e/report.md`
- `tests/e2e/requirements.txt`
- `tests/e2e/run.sh`
- `tests/e2e/test_chain_status.py`
- `tests/e2e/test_compress.py`
- `tests/e2e/test_extract.py`
- `tests/e2e/test_trim.py`
- `tests/e2e/test_upload.py`

## Alterados (31)

- `Tools/utils/rabbit_mq.py`
- `Tools/utils/tool_msg.py`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/toolbar/applied-tools-list.tsx`
- `frontend/components/toolbar/sortable-tool-item.tsx`
- `frontend/components/toolbar/toolbar-button.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/lib/projects.ts`
- `frontend/lib/tool-types.ts`
- `frontend/lib/utils.ts`
- `frontend/providers/project-provider.tsx`
- `imageStorageService/Dockerfile`
- `imageStorageService/server.js`
- `imageStorageService/services/getPresignedUrl.js`
- `nginx/nginx.conf`
- `projects/controllers/project.js`
- `projects/models/project.js`
- `projects/models/result.js`
- `projects/routes/projects.js`
- `projects/utils/imageStorage.js`
- `projects/utils/project_msg.js`
- `projects/utils/rabbit_mq.js`
- `rabbitMQ/definitions.json`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

