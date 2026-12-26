# Auditoria das origens da Fase 1

## Commit inicial

O repositório oficial usado nesta sessão começou no commit:

`052310226c51fa57a17101c7bd1ad795674aac95`

## Funcionalidades selecionadas

| Funcionalidade | Origem | Estado no catálogo |
|---|---|---|
| Juntar vídeos | `PL3-G5/UC-VID-006` | nova face à base atual |
| Gerir áudio | `PL3-G5/UC-VID-007` | nova face à base atual |
| Anonimizar rostos | `PL2-G5/UC-VID-004` | nova face à base atual |

## Juntar vídeos — PL3-G5

### Evidência revisada

- relatório da equipa: `picturas-27-fase1/equipas/PL3-G5/doc-ext-requisitos.pdf`;
- alterações face à base: `picturas-27-fase1/equipas/PL3-G5/alteracoes-face-base.md`;
- implementação local: `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/projects/services/`;
- implementação de processamento: `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/projects/services/videoMergeProcessor.js`.

### Requisitos confirmados na origem

- pelo menos dois vídeos;
- máximo de cinco vídeos para registados;
- máximo de quinze vídeos para premium;
- duração máxima de cinco minutos para registados;
- duração máxima de trinta minutos para premium;
- respeitar a ordem selecionada pelo utilizador;
- preservar áudio;
- normalizar resolução, frame rate e duração das fontes;
- guardar um novo vídeo;
- manter todas as origens inalteradas;
- rejeitar fontes inacessíveis, corrompidas ou inválidas.

### Elementos reutilizáveis

- validação da seleção e dos limites por perfil;
- cálculo da duração total;
- algoritmo base de concatenação FFmpeg;
- criação de silêncio para fontes sem áudio;
- normalização de resolução e frame rate;
- limpeza de ficheiro temporário;
- remoção de objeto remoto quando a persistência falha;
- testes de validação e pipeline.

### Delta necessário no repositório oficial

- integrar no pipeline atual e não criar uma arquitetura paralela antiga;
- adaptar ao modelo, filas e storage presentes no repositório oficial;
- usar o worker atual ou uma integração justificadamente separada;
- usar o contrato de resultados e eventos atual;
- integrar quota, progresso e cancelamento;
- validar compatibilidade com `trim`, `speed`, `subtitles` e `extract_frames`;
- adaptar o frontend à toolbar atual;
- confirmar limites por perfil contra as variáveis atuais.

## Gerir áudio — PL3-G5

### Evidência revisada

- relatório da equipa: `picturas-27-fase1/equipas/PL3-G5/doc-ext-requisitos.pdf`;
- especificação local: `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/specs/007-gerir-audio/spec.md`;
- worker local: `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/Tools/video_audio/video_audio.py`;
- testes locais: `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/Tools/video_audio/test_video_audio.py`.

### Requisitos confirmados na origem

- remover a faixa de áudio;
- substituir a faixa por MP3;
- substituir a faixa por M4A/AAC;
- substituir a faixa por um vídeo com faixa sonora;
- rejeitar formatos inválidos, sem áudio ou corrompidos;
- usar apenas a primeira faixa de áudio de uma entrada vídeo;
- preservar o vídeo original;
- gerar MP4/AAC na remoção e substituição;
- extrair para M4A/AAC;
- não guardar a extração na biblioteca;
- limpar temporários e resultados parciais;
- cancelar operações sem resultado acessível.

### Elementos reutilizáveis

- validação de stream de vídeo e áudio com FFprobe;
- comandos base de remoção e extração;
- uso de filtro de audio para substituição;
- caminhos seguros dentro do volume partilhado;
- erro estável por código;
- testes com conteúdo sintetizado por FFmpeg.

### Delta necessário no repositório oficial

- integrar num contrato de operação assíncrona atual;
- adaptar multipart upload e download autenticado;
- usar o modelo e os estados do `projects`;
- garantir cleanup no storage atual;
- validar quotas sem apagar regras existentes;
- publicar progresso e erros pelo canal atual;
- não considerar download temporário como resultado da biblioteca;
- adaptar os componentes React ao projeto atual.

## Anonimizar rostos — PL2-G5

### Evidência revisada

- relatório da equipa: `picturas-27-fase1/equipas/PL2-G5/doc-ext-requisitos.pdf`;
- alterações face à base: `picturas-27-fase1/equipas/PL2-G5/alteracoes-face-base.md`;
- modelo: `picturas-27-fase1/equipas/PL2-G5/solucao-ext-mvp/Tools/blur_faces/models/face_detection_yunet_2023mar.onnx`;
- regras: `picturas-27-fase1/equipas/PL2-G5/solucao-ext-mvp/Tools/blur_faces/blur_faces_rules.py`;
- worker: `picturas-27-fase1/equipas/PL2-G5/solucao-ext-mvp/Tools/blur_faces/blur_faces.py`;
- testes: `picturas-27-fase1/equipas/PL2-G5/solucao-ext-mvp/Tools/blur_faces/test_blur_faces_rules.py`.

### Requisitos confirmados na origem

- desfocar ou pixelizar rostos;
- modo e intensidade configuráveis;
- padding configurável;
- detetar caras em frames;
- apresentar preview de um frame;
- preservar o original;
- preservar ou manter a faixa de áudio;
- manter a duração dentro da tolerância;
- consumir uma operação por vídeo processado;
- premium sem limite diário;
- falha sem resultado parcial.

### Elementos reutilizáveis

- modelo YuNet;
- detecção em frame reduzido;
- reescalação das caixas;
- desfoque com kernel proporcional;
- pixelização por blocos;
- preview de frame central;
- reutilização de caixas entre frames;
- regras de validação;
- preservação de áudio pelo FFmpeg.

### Delta necessário no repositório oficial

- integrar no worker de vídeo atual ou num worker próprio devidamente registado;
- evitar executar deteção face a face separadamente no pipeline;
- resolver exclusividade ou combinação com outros efeitos;
- manter preview compatível com o frontend atual;
- definir limites de resolução e recursos;
- configurar o modelo sem caminhos pessoais ou secrets;
- tratar arquivos sem caras como resultado válido, não como detecção garantida;
- testar a manutenção de duração e áudio;
- não declarar suporte a imagens até existir decisão explícita.

### Implementação Fase 3 em curso

- A decisão `DA-04` reutiliza o worker e a fila de vídeo existentes; `anonymize_faces` é
  video-only e não passa pelos workers de imagem.
- `DA-05` empacota o modelo YuNet ONNX na imagem Docker. O asset vem da pasta da solução
  PL2-G5; a lógica do worker foi implementada para o pipeline atual, sem copiar o worker,
  o contrato RabbitMQ ou o frontend antigo.
- O núcleo valida parâmetros, reduz frames para deteção, reescala as caixas, aplica blur
  ou pixelização e reutiliza deteções entre frames. A toolbar expõe os parâmetros e o preview
  devolve um frame processado.
- A saída é removida quando a duração do stream de vídeo difere mais de ±1 segundo da duração
  esperada após trim/speed.
- A UI, preview e validação dos parâmetros estão integrados; testes FFmpeg, preservação de
  duração/áudio, falhas de encode e fluxo end-to-end continuam por validar no Docker.

## Requisitos revistos em alto nível

Usar IDs da Fase 3:

- `UC-F3-nn` para cada caso de uso;
- `REQ-F3-MERGE-nnn`;
- `REQ-F3-AUDIO-nnn`;
- `REQ-F3-ANON-nnn`;
- `DA-nn`;
- `TST-MERGE-nn`;
- `TST-AUDIO-nn`;
- `TST-ANON-nn`.

Os limites da origem serão validados contra o repositório atual antes de serem considerados finais.

## Limitações da auditoria atual

- não foi possível executar o baseline antes da instalação do FFmpeg;
- o Node do ambiente é 16 e não suporta `node --test`;
- o modelo da equipa e os contratos antigos não devem ser copiados diretamente;
- a origem fornece código, mas a integração atual ainda precisa de adaptação.
