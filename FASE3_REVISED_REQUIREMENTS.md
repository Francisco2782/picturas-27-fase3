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
- `REQ-F3-ANON-010`: manter a duração dentro da tolerância definida.
- `REQ-F3-ANON-011`: consumir uma operação por vídeo processado para o perfil free.
- `REQ-F3-ANON-012`: não consumir quota diária para premium.
- `REQ-F3-ANON-013`: guardar o resultado como novo vídeo.
- `REQ-F3-ANON-014`: não persistir resultados parciais.
- `REQ-F3-ANON-015`: limpar temporários em sucesso, erro e cancelamento.
- `REQ-F3-ANON-016`: não declarar suporte a imagens até existir implementação própria.

## Decisões arquiteturais pendentes

- `DA-01`: onde a concatenação vive no pipeline atual.
- `DA-02`: como o processo separado de merge aparece no modelo de operações.
- `DA-03`: como o áudio substituto é staged e validado.
- `DA-04`: se o anonimização usa o worker atual ou um worker próprio.
- `DA-05`: como os modelos são instalados e persistidos.
