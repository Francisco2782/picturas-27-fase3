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
- `REQ-F3-AUDIO-010`: produzir MP4/AAC na remoção e substituição.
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

## Decisões arquiteturais pendentes

- `DA-01`: onde a concatenação vive no pipeline atual.
- `DA-02`: como o processo separado de merge aparece no modelo de operações.
- `DA-03`: como o áudio substituto é staged e validado.
- `DA-04` — **decidida**: a anonimização é um efeito de vídeo processado pelo `video_tool` existente, na fila `video_queue`. Evita uma segunda descodificação/worker e reutiliza o encoder que preserva o áudio.
- `DA-05` — **decidida**: o modelo YuNet é incluído em `Tools/video/models/` e na imagem Docker do worker, sem download em runtime ou volume mutável. A versão do modelo acompanha o código.

Consequências ainda por implementar: validação de áudio e duração com FFmpeg no ambiente
Docker, integração ponta a ponta e confirmação dos limites de recursos.

### Rastreabilidade inicial da anonimização

| Requisitos | Componentes | Testes | Resultado |
|---|---|---|---|
| `REQ-F3-ANON-001`–`004`, `016` | `projects/utils/video.js`, toolbar, `face_anonymization.py` | `TST-ANON-01`, `02`, pipeline JS | Unitários passam; build TS pendente |
| `REQ-F3-ANON-005`–`007`, `010` | `face_anonymization.py`, `video_processor.py` | `TST-ANON-03`, `04`, `09`, `10` | Unitários passam |
| `REQ-F3-ANON-008` | `video_processor.py`, preview da toolbar | `TST-ANON-06` | PNG de um frame e cleanup verificados com subprocesso simulado |
| `REQ-F3-ANON-009`, `010`, `014`, `015` | `video_processor.py`, encoder de vídeo | `TST-ANON-07`, `08`, `11`, `12` | Com subprocessos simulados, uma duração inválida ou falha de leitura preserva o destino e limpa o temporário. Só o sucesso atinge 100% na etapa de anonimização. Com FFmpeg, `TST-ANON-13` confirma áudio e duração após trim/speed e `14`–`15` confirmam limpeza em falhas de deteção e codificação. Cancelamento pendente |
| `REQ-F3-ANON-011`–`013` | quota e persistência atuais de `projects` | teste de pipeline; testes end-to-end pendentes | Contagem por vídeo integrada; persistência/quota por confirmar |
| `REQ-F3-ANON-017` | toolbar e README | revisão de documentação | Aviso visível; deteção não é garantia |

### Rastreabilidade da junção

| Requisitos | Componente e teste | Evidência |
|---|---|---|
| REQ-F3-MERGE-001 a 007 | `projects/utils/videoMerge.js` · TST-MERGE-01 | 6 testes em `video-merge.test.js` passaram para seleção, ordem, perfis e limites. |
| REQ-F3-MERGE-009, 011 e 012 | `merge.py` · TST-MERGE-02 | FFmpeg real com fontes de cadências e dimensões diferentes e uma fonte sem áudio. Ordem verificada pela cor dos fotogramas. |
| REQ-F3-MERGE-009 e 013 | `merge.py` · TST-MERGE-03 | MOV com rotação −90° e MP4 vertical. Duas execuções seguidas com as mesmas entradas produzem 240×320 com áudio. |
| REQ-F3-MERGE-008, 014 a 016 | `merge.py` · TST-MERGE-04 | Falhas simuladas de codificação, leitura, áudio e duração preservam o destino, limpam o temporário e evitam 100%. Falha remota e reinício por validar. |
| REQ-F3-MERGE-010 | Filtro FFmpeg | Parcial. Usa a primeira faixa de cada fonte. Não há preservação de múltiplas faixas independentes. |

| Requisitos | Teste de cancelamento | Evidência |
|---|---|---|
| REQ-F3-MERGE-014 e 015 | TST-MERGE-05 · `Tools/video/tests/test_merge.py` | Cancelamento antes do processamento, com processo silencioso, durante FFmpeg real e antes da publicação. Entradas preservadas, sem MP4 parcial. |
| REQ-F3-MERGE-014 e 016 | TST-MERGE-06 · `projects/tests/merge-cancellation.test.js` | Express e MongoDB de teste, mensageria simulada. Outro autor e operações de áudio recusados, pedidos repetidos aceites, sucesso tardio descartado, pasta e processo eliminados. A gravação já iniciada impede cancelar. |
| REQ-F3-MERGE-016 | TST-MERGE-07 · Chrome com API e WebSocket simulados | Verificados DELETE por operação, bloqueio durante a espera, confirmação sem navegação e reativação de Save. Teste integrado com sessão real e RabbitMQ pendente. |

### Recuperação após upload de vídeo

| Requisitos | Teste | Evidência |
|---|---|---|
| REQ-F3-MERGE-015 e REQ-F3-AUDIO-016 | TST-MERGE-08 · `projects/tests/video-result-storage.test.js` | Sete testes com dependências simuladas. A junção e a substituição de áudio só eliminam o novo objeto após confirmação de ausência no MongoDB. Um registo existente preserva o objeto. Falhas de consulta e eliminação permitem nova tentativa após reinício. Falta validar falhas em serviços reais. |
