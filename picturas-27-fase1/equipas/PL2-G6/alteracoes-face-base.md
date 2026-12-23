# PL2-G6 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 80 | 38 | 0 |

## Novos (80)

- `ALTERACOES_IMPLEMENTADAS.md`
- `Tools/privacy_blur/Dockerfile`
- `Tools/privacy_blur/__init__.py`
- `Tools/privacy_blur/privacy_blur.py`
- `Tools/privacy_blur/requirements.txt`
- `Tools/silence_removal/Dockerfile`
- `Tools/silence_removal/README.md`
- `Tools/silence_removal/analyzer.py`
- `Tools/silence_removal/cli.py`
- `Tools/silence_removal/config.py`
- `Tools/silence_removal/cutter.py`
- `Tools/silence_removal/errors.py`
- `Tools/silence_removal/media.py`
- `Tools/silence_removal/requirements.txt`
- `Tools/silence_removal/segments.py`
- `Tools/silence_removal/tests/e2e_api.py`
- `Tools/silence_removal/tests/e2e_robustness.py`
- `Tools/silence_removal/tests/e2e_video_requirements.py`
- `Tools/silence_removal/tests/prepare_ui_test.py`
- `Tools/silence_removal/tests/test_segments.py`
- `Tools/silence_removal/worker.py`
- `Tools/subtitle_generation/Dockerfile`
- `Tools/subtitle_generation/cli.py`
- `Tools/subtitle_generation/config.py`
- `Tools/subtitle_generation/errors.py`
- `Tools/subtitle_generation/media.py`
- `Tools/subtitle_generation/requirements.txt`
- `Tools/subtitle_generation/srt.py`
- `Tools/subtitle_generation/stt.py`
- `Tools/subtitle_generation/tests/test_limits.py`
- `Tools/subtitle_generation/tests/test_stt_timeline.py`
- `Tools/subtitle_generation/worker.py`
- `Tools/utils/tests/test_priority_queues.py`
- `Tools/utils/tests/test_tool_errors.py`
- `Tools/video_bg_remove/Dockerfile`
- `Tools/video_bg_remove/requirements.txt`
- `Tools/video_bg_remove/tests/test_keyframes.py`
- `Tools/video_bg_remove/video_bg_remove.py`
- `Tools/video_compression/Dockerfile`
- `Tools/video_compression/README.md`
- `Tools/video_compression/authorization.py`
- `Tools/video_compression/compressor.py`
- `Tools/video_compression/config.py`
- `Tools/video_compression/media.py`
- `Tools/video_compression/requirements.txt`
- `Tools/video_compression/tests/mongo_helpers.cjs`
- `Tools/video_compression/tests/test_api.cjs`
- `Tools/video_compression/tests/test_authorization.py`
- `Tools/video_compression/tests/test_compressor.py`
- `Tools/video_compression/tests/test_quota.cjs`
- `Tools/video_compression/tests/test_worker.py`
- `Tools/video_compression/worker.py`
- `apiGateway/routes/compression.js`
- `frontend/components/compression/compression-dialog.tsx`
- `frontend/components/silence/silence-removal-dialog.tsx`
- `frontend/components/silence/silence-timeline.tsx`
- `frontend/components/subtitles/subtitle-generation-dialog.tsx`
- `frontend/components/subtitles/subtitle-preview.tsx`
- `frontend/components/toolbar/privacy-blur-tool.tsx`
- `frontend/components/toolbar/silence-removal-tool.tsx`
- `frontend/components/toolbar/subtitle-generation-tool.tsx`
- `frontend/components/toolbar/video-bg-remove-tool.tsx`
- `frontend/components/toolbar/video-compression-tool.tsx`
- `frontend/lib/compression.ts`
- `frontend/lib/silence.ts`
- `frontend/lib/subtitles.ts`
- `frontend/lib/video-status.ts`
- `frontend/tests/compression.test.cjs`
- `frontend/tests/subtitles.test.cjs`
- `projects/models/compressionJob.js`
- `projects/models/silenceJob.js`
- `projects/models/subtitleJob.js`
- `projects/routes/compression.js`
- `projects/routes/silence.js`
- `projects/routes/subtitles.js`
- `projects/services/compressionAccess.js`
- `projects/tests/priority_queues.test.cjs`
- `projects/utils/compression_mq.js`
- `projects/utils/silence_mq.js`
- `projects/utils/subtitles_mq.js`

## Alterados (38)

- `.gitignore`
- `README.md`
- `Tools/utils/rabbit_mq.py`
- `Tools/utils/tool_msg.py`
- `apiGateway/app.js`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/image-preview.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/add-images-dialog.tsx`
- `frontend/components/project-page/project-image-list.tsx`
- `frontend/components/project-page/project-image.tsx`
- `frontend/components/toolbar/toolbar-button.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/lib/error-messages.ts`
- `frontend/lib/mutations/projects.ts`
- `frontend/lib/projects.ts`
- `frontend/lib/tool-types.ts`
- `frontend/providers/project-provider.tsx`
- `imageStorageService/route/upload.js`
- `imageStorageService/services/uploadImage.js`
- `nginx/nginx.conf`
- `projects/app.js`
- `projects/models/project.js`
- `projects/routes/projects.js`
- `projects/utils/imageFeatures.js`
- `projects/utils/imageStorage.js`
- `projects/utils/presence.js`
- `projects/utils/project_msg.js`
- `projects/utils/rabbit_mq.js`
- `rabbitMQ/definitions.json`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/users.js`
- `wsGateway/index.js`

## Removidos (0)

_(nenhum)_

