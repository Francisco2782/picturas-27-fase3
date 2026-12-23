# PL5-G2 — alterações face à base

Comparação, ficheiro a ficheiro, entre a solução entregue na Fase 1 (`solucao-ext-mvp/`) e o commit do repositório oficial [picturas-um/picturas-27](https://github.com/picturas-um/picturas-27) mais próximo dela: `781a63e` (2026-10-07, "Add Python cache files to .gitignore").

A lista é gerada automaticamente: indica onde procurar, não o que é relevante. Ficheiros alterados podem diferir apenas em formatação ou fins de linha.

| Novos | Alterados | Removidos |
|---:|---:|---:|
| 64 | 51 | 0 |

## Novos (64)

- `apiGateway/routes/videoAccess.js`
- `apiGateway/routes/videoAudio.js`
- `apiGateway/routes/videoConcat.js`
- `apiGateway/routes/videoFrames.js`
- `apiGateway/routes/videoTrim.js`
- `frontend/app/video/page.tsx`
- `frontend/components/project-page/video-project-view.tsx`
- `frontend/components/ui/number-input.tsx`
- `frontend/components/video/video-audio-editor.tsx`
- `frontend/components/video/video-concat-editor.tsx`
- `frontend/components/video/video-editor-header.tsx`
- `frontend/components/video/video-editor.tsx`
- `frontend/components/video/video-frames-editor.tsx`
- `frontend/components/video/video-operation-tabs.tsx`
- `frontend/components/video/video-saved-results.tsx`
- `frontend/components/video/video-trim-editor.tsx`
- `frontend/lib/video.ts`
- `projects/routes/videoResults.js`
- `users/routes/videoQuota.js`
- `users/services/operationQuota.js`
- `videoProcessing/Dockerfile`
- `videoProcessing/README.md`
- `videoProcessing/alteracoes-condicoes.md`
- `videoProcessing/requirements.txt`
- `videoProcessing/server.py`
- `videoProcessing/tests/integration/README.md`
- `videoProcessing/tests/integration/audio.js`
- `videoProcessing/tests/integration/browser-audio.js`
- `videoProcessing/tests/integration/browser.compose.yaml`
- `videoProcessing/tests/integration/browser.js`
- `videoProcessing/tests/integration/compose.yaml`
- `videoProcessing/tests/integration/frames.js`
- `videoProcessing/tests/integration/harness.js`
- `videoProcessing/tests/integration/prepare-ui.sh`
- `videoProcessing/tests/integration/run.js`
- `videoProcessing/tests/integration/ui-audio-page.tsx`
- `videoProcessing/tests/integration/ui-page.tsx`
- `videoProcessing/tests/manual_concat.py`
- `videoProcessing/tests/test_audio.py`
- `videoProcessing/tests/test_concat.py`
- `videoProcessing/tests/test_frames_contract.py`
- `videoProcessing/tests/test_frames_domain.py`
- `videoProcessing/tests/test_frames_processing.py`
- `videoProcessing/tests/test_resize.py`
- `videoProcessing/tests/test_trim.py`
- `videoProcessing/tests/test_trim_integration.py`
- `videoProcessing/use_cases/__init__.py`
- `videoProcessing/use_cases/audio.py`
- `videoProcessing/use_cases/audio_integration.py`
- `videoProcessing/use_cases/concat.py`
- `videoProcessing/use_cases/concat_integration.py`
- `videoProcessing/use_cases/frames.py`
- `videoProcessing/use_cases/frames_contract.py`
- `videoProcessing/use_cases/frames_domain.py`
- `videoProcessing/use_cases/frames_integration.py`
- `videoProcessing/use_cases/resize.py`
- `videoProcessing/use_cases/resize_integration.py`
- `videoProcessing/use_cases/trim.py`
- `videoProcessing/use_cases/trim_integration.py`
- `videoProcessing/utils/__init__.py`
- `videoProcessing/utils/common.py`
- `videoProcessing/utils/integration.py`
- `videoProcessing/utils/media.py`
- `videoProcessing/utils/tasks.py`

## Alterados (51)

- `.gitignore`
- `apiGateway/routes/projects.js`
- `apiGateway/routes/users.js`
- `docker-compose.yaml`
- `frontend/Dockerfile`
- `frontend/app/dashboard/[pid]/page.tsx`
- `frontend/app/dashboard/account/page.tsx`
- `frontend/app/dashboard/page.tsx`
- `frontend/app/login/page.tsx`
- `frontend/app/register/page.tsx`
- `frontend/components/app-dropzone.tsx`
- `frontend/components/assistant/ai-assistant-dialog.tsx`
- `frontend/components/assistant/ai-suggestion-editor.tsx`
- `frontend/components/authentication/login-form.tsx`
- `frontend/components/authentication/register-form.tsx`
- `frontend/components/dashboard-sidebar/new-project-dialog.tsx`
- `frontend/components/dashboard-sidebar/project-item.tsx`
- `frontend/components/dashboard-sidebar/project-list.tsx`
- `frontend/components/operations-counter.tsx`
- `frontend/components/presets/presets-dialog.tsx`
- `frontend/components/projects/share-dialog.tsx`
- `frontend/components/toolbar/applied-tools-list.tsx`
- `frontend/components/toolbar/border-tool.tsx`
- `frontend/components/toolbar/crop-tool.tsx`
- `frontend/components/toolbar/expand-ai-tool.tsx`
- `frontend/components/toolbar/resize-tool.tsx`
- `frontend/components/toolbar/toolbar-button.tsx`
- `frontend/lib/error-messages.ts`
- `frontend/lib/projects.ts`
- `frontend/lib/session.ts`
- `frontend/providers/project-provider.tsx`
- `frontend/providers/session-provider.tsx`
- `imageStorageService/route/copy.js`
- `imageStorageService/route/delete.js`
- `imageStorageService/route/images.js`
- `imageStorageService/route/upload.js`
- `imageStorageService/server.js`
- `imageStorageService/services/copyFile.js`
- `imageStorageService/services/createBucket.js`
- `imageStorageService/services/deleteFile.js`
- `imageStorageService/services/getPresignedUrl.js`
- `imageStorageService/services/uploadImage.js`
- `nginx/nginx.conf`
- `projects/app.js`
- `projects/models/project.js`
- `projects/routes/projects.js`
- `users/app.js`
- `users/controllers/user.js`
- `users/models/user.js`
- `users/routes/presets.js`
- `users/routes/users.js`

## Removidos (0)

_(nenhum)_

