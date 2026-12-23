# PL2-G5 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 73 | 34 | 0 |

## Novos (73)

- `.claude/skills/nova-ferramenta-video/SKILL.md`
- `.claude/skills/testes/SKILL.md`
- `CLAUDE.md`
- `Tools/blur_faces/Dockerfile`
- `Tools/blur_faces/blur_faces.py`
- `Tools/blur_faces/blur_faces_rules.py`
- `Tools/blur_faces/models/face_detection_yunet_2023mar.onnx`
- `Tools/blur_faces/requirements.txt`
- `Tools/blur_faces/test_blur_faces_rules.py`
- `Tools/extract_frames/Dockerfile`
- `Tools/extract_frames/extract_frames.py`
- `Tools/extract_frames/frames.py`
- `Tools/extract_frames/test_frames.py`
- `Tools/trim/Dockerfile`
- `Tools/trim/test_trim_rules.py`
- `Tools/trim/trim.py`
- `Tools/trim/trim_rules.py`
- `Tools/utils/test_video.py`
- `Tools/utils/video.py`
- `Tools/video_convert/Dockerfile`
- `Tools/video_convert/convert_rules.py`
- `Tools/video_convert/requirements.txt`
- `Tools/video_convert/test_convert_rules.py`
- `Tools/video_convert/video_convert.py`
- `Tools/video_subtitles/Dockerfile`
- `Tools/video_subtitles/requirements.txt`
- `Tools/video_subtitles/smoke_inference.py`
- `Tools/video_subtitles/smoke_transport.py`
- `Tools/video_subtitles/subtitles_rules.py`
- `Tools/video_subtitles/test_subtitles.py`
- `Tools/video_subtitles/video_subtitles.py`
- `frontend/components/media-view.tsx`
- `frontend/components/toolbar/blur-faces-tool.tsx`
- `frontend/components/toolbar/extract-frames-tool.tsx`
- `frontend/components/toolbar/trim-tool.tsx`
- `frontend/components/toolbar/video-convert-tool.tsx`
- `frontend/components/toolbar/video-subtitles-tool.tsx`
- `frontend/hooks/use-video-subtitles.ts`
- `frontend/lib/blur-faces.ts`
- `frontend/lib/frames.ts`
- `frontend/lib/subtitles.ts`
- `frontend/lib/trim.ts`
- `frontend/test/fixtures/subtitles.webm`
- `frontend/test/subtitles-player.cjs`
- `imageStorageService/test/subtitlesStorage.cjs`
- `projects/controllers/subtitles.js`
- `projects/models/subtitles.js`
- `projects/routes/subtitles.js`
- `projects/services/subtitleRuntime.js`
- `projects/services/subtitles.js`
- `projects/test/blurFaces.test.js`
- `projects/test/e2e/blur.sh`
- `projects/test/e2e/convert.sh`
- `projects/test/e2e/frames.sh`
- `projects/test/e2e/run.sh`
- `projects/test/e2e/subtitles.sh`
- `projects/test/e2e/trim.sh`
- `projects/test/frames.test.js`
- `projects/test/subtitles.test.js`
- `projects/test/subtitlesAccess.test.js`
- `projects/test/subtitlesPipeline.test.js`
- `projects/test/toolCapabilities.test.js`
- `projects/test/trim.test.js`
- `projects/test/videoConvert.test.js`
- `projects/utils/blurFaces.js`
- `projects/utils/frames.js`
- `projects/utils/media.js`
- `projects/utils/pendingReplies.js`
- `projects/utils/subtitlesTool.js`
- `projects/utils/tempFiles.js`
- `projects/utils/toolCapabilities.js`
- `projects/utils/trim.js`
- `projects/utils/videoConvert.js`

## Alterados (34)

- `README.md`
- `Tools/utils/rabbit_mq.py`
- `Tools/utils/requirements.txt`
- `Tools/utils/tool_msg.py`
- `apiGateway/routes/projects.js`
- `docker-compose.yaml`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/image-preview.tsx`
- `frontend/components/image-submission-area.tsx`
- `frontend/components/project-page/add-images-dialog.tsx`
- `frontend/components/project-page/project-image.tsx`
- `frontend/components/toolbar/toolbar-button.tsx`
- `frontend/components/toolbar/toolbar.tsx`
- `frontend/components/ui/slider.tsx`
- `frontend/lib/mutations/projects.ts`
- `frontend/lib/projects.ts`
- `frontend/lib/tool-types.ts`
- `frontend/lib/utils.ts`
- `imageStorageService/route/upload.js`
- `imageStorageService/services/uploadImage.js`
- `imageStorageService/utils/stages.js`
- `nginx/nginx.conf`
- `projects/Dockerfile`
- `projects/app.js`
- `projects/controllers/result.js`
- `projects/models/project.js`
- `projects/models/result.js`
- `projects/package.json`
- `projects/routes/projects.js`
- `projects/utils/imageStorage.js`
- `projects/utils/project_msg.js`
- `rabbitMQ/definitions.json`
- `wsGateway/index.js`

## Removidos (0)

_(nenhum)_

