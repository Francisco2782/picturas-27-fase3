# Requisitos revistos da Fase 3

## UC-F3-01 — Juntar vídeos

Origem: `PL3-G5/UC-VID-006`.

Como utilizador registado ou premium, quero selecionar dois ou mais vídeos do projeto e indicar a ordem em que são concatenados, obtendo um novo vídeo MP4 sem alterar os originais.

### Requisitos

- `REQ-F3-MERGE-001`: exigir pelo menos dois vídeos.
- `REQ-F3-MERGE-002`: permitir até cinco vídeos ao perfil free.
- `REQ-F3-MERGE-003`: permitir até quinze vídeos ao perfil premium.
- `REQ-F3-MERGE-004`: limitar a duração total a cinco minutos no perfil free.
- `REQ-F3-MERGE-005`: limitar a duração total a trinta minutos no perfil premium.
- `REQ-F3-MERGE-006`: respeitar a ordem indicada pelo utilizador.
- `REQ-F3-MERGE-007`: rejeitar vídeos inexistentes ou pertencentes a outro projeto.
- `REQ-F3-MERGE-008`: rejeitar ficheiros inválidos, corrompidos ou sem stream de vídeo.
- `REQ-F3-MERGE-009`: normalizar resolução e frame rate antes da concatenação.
- `REQ-F3-MERGE-010`: preservar todas as faixas de áudio existentes.
- `REQ-F3-MERGE-011`: criar silêncio quando uma fonte não tiver áudio.
- `REQ-F3-MERGE-012`: criar um novo resultado MP4.
- `REQ-F3-MERGE-013`: nunca substituir ou apagar os vídeos originais.
- `REQ-F3-MERGE-014`: cancelar ou falhar sem resultado parcial acessível.
- `REQ-F3-MERGE-015`: limpar ficheiros temporários locais e remotos órfãos.
- `REQ-F3-MERGE-016`: reportar progresso observável e estado terminal.

### Critérios de aceitação

- uma seleção de um vídeo é rejeitada;
- perfil free não aceita seis vídeos ou mais de 300 segundos;
- perfil premium não aceita dezasseis vídeos ou mais de 1800 segundos;
- a sequência de saída corresponde aos IDs enviados;
- áudio existe no resultado quando existe em todas as fontes aplicáveis;
- fontes sem áudio não invalidam a concatenação;
- o resultado não substitui os ficheiros de origem;
- falha ou cancelamento não deixa output acessível;
- testes passam com fontes com diferentes dimensões e frame rates.

## UC-F3-02 — Gerir o áudio

Origem: `PL3-G5/UC-VID-007`.

Como utilizador registado ou premium, quero remover, substituir ou extrair a faixa de áudio de um vídeo.

### Requisitos

- `REQ-F3-AUDIO-001`: remover a faixa de áudio, mantendo o conteúdo visual.
- `REQ-F3-AUDIO-002`: rejeitar remoção de vídeo sem áudio.
- `REQ-F3-AUDIO-003`: aceitar MP3 na substituição.
- `REQ-F3-AUDIO-004`: aceitar M4A/AAC na substituição.
- `REQ-F3-AUDIO-005`: aceitar vídeo com primeira faixa de áudio como substituição.
- `REQ-F3-AUDIO-006`: rejeitar áudio inválido, corrompido ou sem faixa de áudio.
- `REQ-F3-AUDIO-007`: validar intervalo opcional contra a duração disponível.
- `REQ-F3-AUDIO-008`: cortar áudio que ultrapasse o vídeo.
- `REQ-F3-AUDIO-009`: manter duração de vídeo quando o áudio substituto for mais curto.
- `REQ-F3-AUDIO-010`: produzir MP4 sem faixa sonora na remoção e MP4 com áudio AAC na substituição.
- `REQ-F3-AUDIO-011`: produzir M4A/AAC na extração.
- `REQ-F3-AUDIO-012`: guardar remoção/substituição como novo vídeo.
- `REQ-F3-AUDIO-013`: não guardar extração na biblioteca.
- `REQ-F3-AUDIO-014`: entregar extração por download autenticado e temporário.
- `REQ-F3-AUDIO-015`: preservar o vídeo original.
- `REQ-F3-AUDIO-016`: limpar temporários e resultados parciais.

## UC-F3-03 — Anonimizar rostos

Origem: `PL2-G5/UC-VID-004`.

Como utilizador registado ou premium, quero desfocar ou pixelizar rostos num vídeo e visualizar uma pré-visualização antes de produzir o resultado.

### Requisitos

- `REQ-F3-ANON-001`: aplicar apenas a vídeos nesta fase inicial.
- `REQ-F3-ANON-002`: permitir modo `blur` ou `pixelate`.
- `REQ-F3-ANON-003`: validar força entre 1 e 10.
- `REQ-F3-ANON-004`: validar padding entre 0 e 100%.
- `REQ-F3-ANON-005`: detetar rostos no vídeo com YuNet.
- `REQ-F3-ANON-006`: ampliar cada caixa pela margem configurada.
- `REQ-F3-ANON-007`: reutilizar caixas periodicamente para equilibrar recursos.
- `REQ-F3-ANON-008`: gerar preview de um único frame.
- `REQ-F3-ANON-009`: manter a faixa de áudio original.
- `REQ-F3-ANON-010`: manter a duração do vídeo dentro de ±1 segundo da duração esperada após trim/speed.
- `REQ-F3-ANON-011`: consumir uma operação por vídeo processado para o perfil free.
- `REQ-F3-ANON-012`: não consumir quota diária para premium.
- `REQ-F3-ANON-013`: guardar o resultado como novo vídeo.
- `REQ-F3-ANON-014`: não persistir resultados parciais.
- `REQ-F3-ANON-015`: limpar temporários em sucesso, erro e cancelamento.
- `REQ-F3-ANON-016`: não declarar suporte a imagens até existir implementação própria.
- `REQ-F3-ANON-017`: informar que a deteção pode falhar e que o resultado não garante a anonimização de todos os rostos.

## Decisões arquiteturais e rastreabilidade

[Decisões arquiteturais](docs/fase3/decisoes.md) · [PDF para o relatório](docs/fase3/decisoes.pdf)

| Âmbito | Decisões | Evidência principal |
|---|---|---|
| Junção | DA-01 e DA-02 | TST-MERGE-01 a 03, 05 a 07 e 10 |
| Áudio | DA-03 e DA-06 | TST-AUDIO-01, 02 e 04 |
| Anonimização | DA-04 e DA-05 | TST-ANON-04 a 09 e 11 a 15 |
| Lote e quotas | DA-07 e DA-08 | Testes de lote, TST-ANON-17 e TST-AUDIO-03 |
| Resultados e eventos | DA-09 e DA-10 | TST-MERGE-07 e 08, TST-AUDIO-02 |

**Revisão de REQ-F3-AUDIO-010.** A referência original a AAC na remoção contrariava REQ-F3-AUDIO-001. A redação revista segue a decisão DA-03 e os testes de remoção e substituição.

### Rastreabilidade inicial da anonimização

| Requisitos | Componentes | Testes | Resultado |
|---|---|---|---|
| `REQ-F3-ANON-001`–`004`, `016` | `projects/utils/video.js`, toolbar, `face_anonymization.py` | `TST-ANON-01`, `02`, pipeline JS | Unitários passam; build TS pendente |
| `REQ-F3-ANON-005`–`007`, `010` | `face_anonymization.py`, `video_processor.py` | `TST-ANON-03`, `04`, `09`, `10` | Unitários passam |
| `REQ-F3-ANON-008` | `video_processor.py`, preview da toolbar | `TST-ANON-06` | PNG de um frame e cleanup verificados com subprocesso simulado |
| `REQ-F3-ANON-009`, `010`, `014`, `015` | `video_processor.py`, encoder de vídeo | `TST-ANON-07`, `08`, `11`, `12` | Com subprocessos simulados, uma duração inválida ou falha de leitura preserva o destino e limpa o temporário. Só o sucesso atinge 100% na etapa de anonimização. Com FFmpeg, `TST-ANON-13` confirma áudio e duração após trim/speed e `14`–`15` confirmam limpeza em falhas de deteção e codificação. Cancelamento pendente |
| `REQ-F3-ANON-011`–`013` | `projects/routes/projects.js` | TST-ANON-17 · `projects/tests/pipeline-quota.test.js` | HTTP local com dependências simuladas. Dois vídeos com anonimização e uma remoção de áudio reservam três operações. Verificados limite, conflito de versão, falhas de leitura e registo, cancelamento por outro editor, repetição e cancelamento tardio. Perfis e persistência reais pendentes. |
| `REQ-F3-ANON-011`, `012`, `016` | `projects/utils/video.js`, `users/utils/quota.js` | TST-ANON-18 · `tests/mixed-quota.test.js` | Cinco testes passaram com cada limite (5 e 6). Uma imagem e dois vídeos exigem 3 + 2 operações. Verificada a admissão free, premium e anónima em memória, sem persistência. |
| `REQ-F3-ANON-017` | toolbar e README | revisão de documentação | Aviso visível; deteção não é garantia |

### Rastreabilidade da junção

| Requisitos | Componente e teste | Evidência |
|---|---|---|
| REQ-F3-MERGE-001 a 007 | `projects/utils/videoMerge.js` · TST-MERGE-01 | 6 testes em `video-merge.test.js` passaram para seleção, ordem, perfis e limites. |
| REQ-F3-MERGE-009, 011 e 012 | `merge.py` · TST-MERGE-02 | FFmpeg real com fontes de cadências e dimensões diferentes e uma fonte sem áudio. Ordem verificada pela cor dos fotogramas. Com FFmpeg 7.1, a junção de 10 e 15 fps produziu 30 fotogramas em 2 s a 15 fps. |
| REQ-F3-MERGE-009 e 013 | `merge.py` · TST-MERGE-03 | MOV com rotação −90° e MP4 vertical. Duas execuções seguidas com as mesmas entradas produzem 240×320 com áudio a 25 fps durante 5 s, sem rotação residual no FFmpeg 7.1. |
| REQ-F3-MERGE-008, 014 a 016 | `merge.py` · TST-MERGE-04 | Falhas simuladas de codificação, leitura, áudio e duração preservam o destino, limpam o temporário e evitam 100%. Falha remota e reinício por validar. |
| REQ-F3-MERGE-008, 013 a 016 | TST-MERGE-09 · `Tools/video/tests/test_merge.py` | FFmpeg 7.1 aceita a junção válida. Após corromper o último pacote H.264 de uma fonte com índice legível, o worker rejeita a junção, preserva a fonte e o resultado anterior, remove o temporário e não comunica 100%. |
| REQ-F3-MERGE-010 | TST-MERGE-12 · `Tools/video/tests/test_merge.py` | Cumprimento parcial para MOV com AAC e APAC. FFmpeg 7.1.6 não reconhece a faixa espacial APAC. A junção usa a mistura AAC e omite essa faixa adicional. Sem alternativa AAC, rejeita a operação. Quatro casos de seleção passaram. Ensaio no worker com MOV e MP4 nas duas ordens produziu H.264/AAC de 27,697 s a 1080×1920. |
| REQ-F3-MERGE-013 | TST-MERGE-11 · `Tools/video/tests/test_merge.py` | Passaram os quatro casos de colisão com uma entrada antes da análise dos vídeos. Cobrem destino, temporário, ligação simbólica e ligação física. |
| REQ-F3-MERGE-010 e 011 | TST-MERGE-10 · `Tools/video/tests/test_merge.py` | FFmpeg 7.1 com fontes de 1, 2, 0 e 2 faixas. Verificados tons e silêncio em cada segmento das duas faixas AAC. Fontes todas mudas mantêm uma faixa silenciosa. Perda simulada da segunda faixa impede a publicação. |

| Requisitos | Teste de cancelamento | Evidência |
|---|---|---|
| REQ-F3-MERGE-014 e 015 | TST-MERGE-05 · `Tools/video/tests/test_merge.py` | Cancelamento antes do processamento, com processo silencioso, durante FFmpeg real e antes da publicação. Entradas preservadas, sem MP4 parcial. |
| REQ-F3-MERGE-014 e 016 | TST-MERGE-06 · `projects/tests/merge-cancellation.test.js` | Express e MongoDB de teste, mensageria simulada. Outro autor e operações de áudio recusados, pedidos repetidos aceites, sucesso tardio descartado, pasta e processo eliminados. A gravação já iniciada impede cancelar. |
| REQ-F3-MERGE-016 | TST-MERGE-07 · Chrome com API e WebSocket simulados | Verificados DELETE por operação, bloqueio durante a espera, confirmação sem navegação e reativação de Save. Teste integrado com sessão real e RabbitMQ pendente. |

### Áudio e recuperação de resultados de vídeo

| Requisitos | Teste | Evidência |
|---|---|---|
| REQ-F3-AUDIO-011 e 013 | TST-AUDIO-06 · `Tools/video/tests/test_audio_replace.py` e `projects/routes/projects.js` | `test_extract_audio_outputs_aac_m4a` confirmou a saída AAC com ffprobe. Na revisão do código, a extração regista `AudioExtraction` e termina sem publicar um resultado permanente. Falta uma asserção direta na coleção de resultados. |
| REQ-F3-AUDIO-007 | TST-AUDIO-05 · `video-audio-validation.test.js` e `test_audio_replace.py` | API e worker rejeitam fim zero com início omitido e limites iguais. A API rejeita também campos compostos, espaços isolados e valores não finitos. Passaram 6 testes JS e 12 de intervalo em Python. |
| REQ-F3-AUDIO-001 a 010, 012 e 015 | TST-AUDIO-04 · validação JS, `test_audio_replace.py` e `test_video_processor.py` | Verificados formatos, intervalos inválidos, falta de áudio, duração com silêncio adicional e remoção sem recodificar o vídeo quando isolada. A persistência de Result requer validação separada. |
| Gestão de quota de áudio | TST-AUDIO-03 · `projects/tests/audio-quota.test.js` | Respostas de erro simuladas na extração e substituição devolvem uma operação ao autor. Respostas repetidas, reservas de um dia anterior e junções não geram créditos adicionais. |
| REQ-F3-AUDIO-014 e 016 | TST-AUDIO-02 · `projects/tests/audio-download.test.js` | HTTP local com JWT, gateway, projects e ficheiro de 32 MiB. Sem token devolve 401. Interrupção após o primeiro bloco preserva o ficheiro. Nova transferência completa elimina o temporário e um pedido posterior devolve 404. Persistência simulada, sem nginx. |
| REQ-F3-AUDIO-014 e 016 | TST-AUDIO-01 · `projects/tests/audio-extractions.test.js` | Quatro testes passaram com relógio, modelo e disco simulados. Cobrem o limite de uma hora, downloads ativos, caminhos inválidos e nova tentativa após falha do disco ou do MongoDB. O agendamento real e o reinício continuam por validar. |
| REQ-F3-MERGE-015 e REQ-F3-AUDIO-016 | TST-MERGE-08 · `projects/tests/video-result-storage.test.js` | Sete testes com dependências simuladas. A junção e a substituição de áudio só eliminam o novo objeto após confirmação de ausência no MongoDB. Um registo existente preserva o objeto. Falhas de consulta e eliminação permitem nova tentativa após reinício. Falta validar falhas em serviços reais. |
