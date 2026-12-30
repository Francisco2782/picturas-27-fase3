# Próximos passos da Fase 3

Este ficheiro é a checklist operacional para implementar as funcionalidades:

- juntar vídeos — `PL3-G5/UC-VID-006`;
- gerir áudio — `PL3-G5/UC-VID-007`;
- anonimizar rostos — `PL2-G5/UC-VID-004`.

Usar o plano completo em [FASE3_PROJECT_PLAN.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/FASE3_PROJECT_PLAN.md) como referência arquitetural.

## Estado atual

### Validação manual e ensaios complementares · 30/12/2026

O aluno confirmou 13 dos 15 cenários na interface. Os dois últimos foram testados ao nível dos componentes e continuam por verificar na interface.

- [x] TST-MAN-01 · Junção (4/4). Ordem inversa, resoluções diferentes, cancelamento e preservação dos originais e do áudio audível. Ver limitação APAC em TST-MERGE-12.
- [x] TST-MAN-02 · Áudio (3/3). Remover, substituir e extrair, testar áudio mais curto e mais longo, verificar resultados e downloads.
- [x] TST-MAN-03 · Rostos (4/4). Desfoque e pixelização, intensidade e margem, pré-visualização e combinação com outros efeitos.
- [x] TST-MAN-04 · Integração (2/4). Projeto misto e limites do perfil free.
- [ ] Carregar `samples/video/corrupted.mp4` pela interface e verificar o erro e a ausência de nova entrada. A função `probeVideoBuffer` rejeitou a amostra no Docker.
- [ ] Executar dois processamentos sucessivos no mesmo projeto e verificar os estados, os resultados e a quota. Duas junções consecutivas no worker passaram com vídeos sintéticos em ordens opostas.

### Validação local de 30/12/2026 · `ea0b356`

- Worker em contentor temporário com FFmpeg 7.1.6 e código atual montado em leitura. Passaram os 153 testes de `Tools/video/tests` em 174,72 s.
- Node 22 no anfitrião. Passaram 46 testes de `projects/tests/*.test.js` e `tests/*.test.js`, sem exclusões. O cancelamento da junção usou MongoDB em `picturas_merge_test`. Os ensaios de indisponibilidade de armazenamento usaram simulações.
- Frontend na imagem local. Passou `tsc --noEmit --incremental false`. Pelo nginx, página inicial e abertura de sessão Socket.IO responderam 200 e a consulta de projetos sem token respondeu 401. YuNet carregou no worker. As filas de vídeo, projetos e WebSocket tinham um consumidor cada.
- Pendentes a concorrência entre reservas e a recuperação após interrupções reais. As imagens locais de backend exigiram montagem do código atualizado. Falta validar uma reconstrução integral com espaço disponível.


Ver [Implementação desde o fork](FASE3_IMPLEMENTACAO.md) para a comparação com a base oficial `0523102`.
O utilizador confirmou manualmente o funcionamento das três funcionalidades e das ações de áudio na interface.
Esta confirmação cobre o fluxo funcional normal. A validação sistemática de limites e falhas continua em aberto.

- [x] Escolha das três funcionalidades.
- [x] Plano geral criado.
- [ ] Auditoria dos materiais da Fase 1.
  - [x] Localizar origens do G5 e PL2-G5.
  - [x] Rever requisitos e implementação de merge.
  - [x] Rever requisitos e implementação de áudio.
  - [x] Rever requisitos e implementação de anonimização.
  - [ ] Congelar requisitos revistos em IDs Fase 3.
  - [x] Criar [FASE3_REVISED_REQUIREMENTS.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/FASE3_REVISED_REQUIREMENTS.md).
- [ ] Especificação revista.
- [ ] Baseline da implementação e dos testes.
- [ ] Implementação das funcionalidades.
- [ ] Testes e regressão.
- [ ] Produção e documentação.
- [ ] Relatório e entrega.

## 1. Confirmar o ponto de partida

- [x] Confirmar o commit atual da solução (`e1d3378` com alterações locais, base oficial `0523102`):

```bash
git --no-pager rev-parse HEAD
git --no-pager log -1 --oneline
git --no-pager status --short
```

- [x] Identificar o commit de partida exclusivamente na capa.
- [ ] Não apagar nem desfazer alterações locais preexistentes.
- [ ] Manter [pictuRAS_fase_3_enunciado.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/pictuRAS_fase_3_enunciado.md) como referência dos entregáveis.

## 2. Revisar o material da origem

Como o grupo G5 do PL3 é a origem das duas primeiras funcionalidades, começar por:

- [ ] Ler o PDF `picturas-27-fase1/equipas/PL3-G5/doc-ext-requisitos.pdf`.
- [ ] Rever `picturas-27-fase1/equipas/PL3-G5/alteracoes-face-base.md`.
- [ ] Mapear os casos `UC-VID-006` e `UC-VID-007`.
- [ ] Rever a implementação de merge em `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/`.
- [ ] Rever a implementação de áudio em `picturas-27-fase1/equipas/PL3-G5/solucao-ext-mvp/Tools/video_audio/`.
- [ ] Rever os testes da solução MVP relacionados com merge e áudio.

Depois:

- [ ] Ler o PDF `picturas-27-fase1/equipas/PL2-G5/doc-ext-requisitos.pdf`.
- [ ] Rever `picturas-27-fase1/equipas/PL2-G5/alteracoes-face-base.md`.
- [ ] Mapear `PL2-G5/UC-VID-004`.
- [ ] Rever `picturas-27-fase1/equipas/PL2-G5/solucao-ext-mvp/Tools/blur_faces/`.
- [ ] Rever os testes e regras existentes da anonimização.

Para cada funcionalidade, registar:

- requisito original;
- estado da implementação original;
- código reutilizável;
- código adaptado;
- código reescrito;
- funcionalidades que já existem na base atual;
- lacunas que precisam de requisitos Fase 3.

## 3. Executar o baseline

- [ ] Confirmar Docker disponível:

```bash
docker compose version
docker version
```

- [ ] Iniciar ou verificar a aplicação sem alterações:

```bash
docker compose up -d --build
docker compose ps
```

- [ ] Correr os testes Python existentes:

```bash
cd Tools/video
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q tests
```

- [ ] Correr os testes JavaScript existentes em `projects/tests/`.
- [ ] Guardar os resultados, falhas preexistentes e duração.
- [ ] Não corrigir problemas não relacionados antes de os separar das regressões novas.

## 4. Definir a especificação Fase 3

Criar um documento de requisitos único ou um capítulo por funcionalidade.

### Juntar vídeos

- [ ] Caso de uso `UC-F3-nn`.
- [ ] Requisitos `REQ-F3-MERGE-nnn`.
- [ ] Pelo menos dois vídeos.
- [ ] Limites de número e duração por perfil.
- [ ] Ordem definida pelo utilizador.
- [ ] Compatibilidade de codecs.
- [ ] Original preservado.
- [ ] Resultado novo criado.
- [ ] Cancelamento e cleanup.
- [ ] Falha sem upload ou resultado parcial.

### Gerir áudio

- [ ] Caso de uso `UC-F3-nn`.
- [ ] Requisitos `REQ-F3-AUDIO-nnn`.
- [ ] Remover áudio.
- [ ] Substituir áudio.
- [ ] Extrair áudio.
- [ ] Validação por conteúdo.
- [ ] MP3, M4A/AAC e vídeo com áudio.
- [ ] Intervalo opcional.
- [ ] Resultado sem alterar o original.
- [ ] Extração temporária e download autenticado.
- [ ] Nenhum item criado na biblioteca pela extração.

### Anonimizar rostos

- [ ] Caso de uso `UC-F3-nn`.
- [ ] Requisitos `REQ-F3-ANON-nnn`.
- [ ] Vídeo suportado.
- [ ] Decidir explicitamente se imagens também serão suportadas.
- [ ] Modos válidos.
- [ ] Limites de força e padding.
- [ ] Preview.
- [ ] Progresso.
- [ ] Duração e áudio preservados.
- [ ] Modelo configurado.
- [ ] Falha sem resultado parcial.

Para todos os requisitos, indicar:

- critério de aceitação;
- componente responsável;
- teste associado;
- resultado final.

## 5. Desenhar a integração

[Vista comentada e fontes PlantUML](docs/fase3/README.md) · [PDF para o relatório](docs/fase3/diagramas.pdf)

- [x] [Componentes atualizados com as alterações da Fase 3](docs/fase3/01-componentes.svg).
- [x] [Sequência de juntar vídeos](docs/fase3/02-juncao.svg).
- [x] [Sequência de gerir áudio](docs/fase3/03-audio.svg).
- [x] [Sequência de anonimizar rostos](docs/fase3/04-rostos.svg).
- [x] [Pipeline e processamento em lote](docs/fase3/05-lote.svg).
- [x] Rever mensagens RabbitMQ e contratos do worker de vídeo (DA-01, DA-03, DA-04 e DA-10).
- [x] Rever os modelos Process e Result (DA-02 e DA-09).
- [ ] Rever o frontend e as regras da toolbar.
- [x] Rever regras de quota e perfis para junção, áudio e anonimização.
- [x] Verificar lote misto e admissão por perfil em memória com limites de 5 e 6 (TST-ANON-18).
- [x] Testar a reserva do lote, quota insuficiente, falhas antes do envio e cancelamento com outro editor (TST-ANON-17).
- [x] Testar o reembolso por erro do worker de áudio, resposta repetida e mudança de dia UTC (TST-AUDIO-03).
- [ ] Validar com users e MongoDB reais a concorrência entre reservas, a indisponibilidade durante o reembolso e os perfis free e premium.
- [ ] Definir a compensação de lotes parcialmente enviados ou com resultados parciais.
- [x] Distinguir originais, resultados, metadados e ficheiros temporários (DA-03, DA-06 e DA-09).

[Decisões arquiteturais](docs/fase3/decisoes.md) · [PDF para o relatório](docs/fase3/decisoes.pdf)

- [x] Escolha do worker e reutilização de `video_queue` (DA-01, DA-03 a DA-05).
- [x] Estado e cancelamento da junção (DA-02).
- [x] Ciclo de vida dos temporários e recuperação de resultados (DA-03, DA-06 e DA-09).
- [x] Eventos WebSocket e correlação por operação (DA-10).
- [x] Comportamento em lote e limites por perfil (DA-01, DA-07 e DA-08).
- [ ] Métricas e logs de produção.
- [ ] Conciliar a redação de REQ-F3-AUDIO-010 com a remoção sem faixa sonora de REQ-F3-AUDIO-001.

## 6. Implementar juntar vídeos

- [x] Criar testes de validação primeiro.
- [x] Criar e executar teste de pipeline FFmpeg em Docker.
- [x] Validar pelo menos dois vídeos.
- [x] Validar número máximo por perfil.
- [x] Validar duração máxima por perfil.
- [x] Validar vídeos pertencentes ao projeto.
- [x] Validar metadados e storage key.
- [x] Implementar descarregamento pela ordem escolhida.
- [x] Implementar concatenação no worker.
- [x] Converter para formatos compatíveis antes de concatenar.
- [x] Criar progressos estáveis.
- [x] Criar metadados do resultado.
- [x] Guardar como novo resultado.
- [x] Preservar os originais.
- [x] Implementar cancelamento cooperativo do worker.
- [x] Rejeitar erros de descodificação na junção e preservar o resultado anterior (TST-MERGE-09).
- [x] Corrigir a cadência e a rotação com FFmpeg 7.1 no macOS. Passaram os 15 testes de junção. O ffprobe confirmou 30 fotogramas em 2 s a 15 fps e 125 em 5 s a 25 fps (240×320).
- [x] Preservar faixas independentes por posição e preencher lacunas com silêncio (TST-MERGE-10). Passaram os 18 testes de junção com FFmpeg 7.1.
- [x] Proteger as entradas contra colisões com o destino e o temporário da junção (TST-MERGE-11). Passaram 16 testes locais e 6 ficaram por executar por falta de FFmpeg e ffprobe.
- [x] Repetir os 22 testes de junção na imagem Docker do worker com o código de `ea0b356` montado em leitura.
- [x] Remover o MP4 temporário em falha e preservar o destino anterior.
- [x] Preservar cópias de entrada até o serviço de projetos tratar a resposta.
- [x] Corrigir a resolução de junções de MOV rodado e MP4 vertical.
- [x] Compensar uma falha de registo após upload confirmado de MP4, com nova consulta por chave e repetição em caso de indisponibilidade.
- [ ] Validar com falhas reais de MongoDB e SeaweedFS num ambiente descartável.

A rota específica da junção aceita cancelamento com HTTP 202 até à fase de gravação.
A rota genérica de cancelamento do pipeline continua a recusar operações independentes.
O teste de integração de projetos requer `MERGE_TEST_MONGODB` apontado a um servidor
MongoDB de teste. Usa a base separada `picturas_merge_test` e remove os registos criados.

Validação em Docker: 14 testes em `tests/test_merge.py` e 7 em `tests/video-merge.test.js` e `tests/merge-cancellation.test.js`
passaram. Incluem seleção, limites, autorização, ordem, ausência de áudio numa fonte,
rotação, repetição e falhas simuladas de codificação e validação.

Ainda falta testar:
- falhas de upload e persistência com serviços reais (já simuladas no orquestrador);
- reinício do worker.

## 7. Implementar gerir áudio

### Remover

- [x] Aplicar ao vídeo selecionado, sem afetar os restantes.
- [x] Rejeitar remoção quando a fonte não tem áudio.
- [x] Remover a faixa sem recodificar vídeo quando o codec/container permitem stream copy.
- [x] Criar novo vídeo de resultado, preservando o original.
- [x] Preservar vídeo e resolução.
- [x] Adicionar teste para fontes sem áudio e pipeline com efeitos visuais.
- [x] Executar testes com FFmpeg no ambiente de Docker.

### Substituir

- [x] Validar extensão, tamanho e conteúdo com ffprobe no worker.
- [x] Aceitar MP3.
- [x] Aceitar M4A/AAC.
- [x] Aceitar vídeo com faixa sonora.
- [x] Rejeitar vídeo sem áudio.
- [x] Usar apenas a primeira faixa de áudio.
- [x] Rejeitar intervalos vazios e campos inválidos antes de reservar quota na substituição (TST-AUDIO-05).
- [x] Validar intervalo opcional também contra a duração real da faixa.
- [x] Cortar no fim do vídeo.
- [x] Silenciar o restante se o áudio acabar antes.
- [x] Produzir MP4 com AAC.
- [x] Remover ficheiros temporários após sucesso ou falha.
- [x] Integrar upload, quota, resultado novo, eventos WebSocket e controlo na toolbar.

Em Docker, passaram os 143 testes do worker (incluindo os de integração FFmpeg)
e os 25 testes de `projects` com Node. Os testes de anonimização estão incluídos na suite completa. A imagem local do worker
foi reutilizada com o código atual montado em leitura e pytest num contentor temporário.
O rebuild do worker falhou ao ler `/var/lib/dpkg/status` na imagem de base.

### Extrair

- [x] Validar a existência de áudio no worker.
- [x] Extrair a primeira faixa para M4A/AAC.
- [x] Não guardar na biblioteca de resultados.
- [x] Implementar download autenticado por utilizador e projeto.
- [x] Apagar após download ou expiração de uma hora.
- [x] Limpar temporários em falhas e reter apenas a saída enquanto o download está disponível.
- [x] Validar integração com FFmpeg e download end-to-end num ambiente com Docker.
- [x] Testar o limite de uma hora, a proteção das pastas e a repetição da limpeza após falhas simuladas de disco e MongoDB (TST-AUDIO-01).
- [x] Interromper um download HTTP durante a transmissão pelo gateway e repetir até à entrega completa (TST-AUDIO-02). Executar na raiz com Node 22 e dependências dos dois serviços instaladas, usando `node --test projects/tests/audio-download.test.js`.
- [ ] Validar a interrupção através do nginx, o reinício do serviço e a limpeza automática com MongoDB e volume reais.

## 8. Implementar anonimizar rostos

- [x] Fixar o âmbito inicial em vídeos; imagens continuam sem suporte.
- [x] Validar modo, força finita entre 1 e 10 e padding finito entre 0 e 100%.
- [x] Empacotar o modelo YuNet ONNX na imagem do worker.
- [x] Detetar em frames até 640 px no lado maior e reescalar as caixas.
- [x] Implementar desfoque e pixelização com intensidade configurável.
- [x] Reutilizar as caixas por dois frames e detetar de novo a cada três.
- [x] Integrar como efeito video-only no pipeline existente; imagens ignoram a operação.
- [x] Reutilizar o encoder existente, que mantém a faixa de áudio original.
- [x] Implementar preview de um único frame processado; respeita o pipeline da pré-visualização.
- [x] Expor modo, força e padding na toolbar, com validação dos intervalos.
- [x] Apresentar aviso de que a deteção pode falhar; quota é contabilizada por vídeo no pipeline.
- [x] Rejeitar e remover o resultado se a duração do stream de vídeo exceder a tolerância de ±1 s.
- [x] Validar o temporário antes de substituir o destino e indicar 100% na etapa de anonimização.
- [x] Verificar duração e preservação de áudio com testes FFmpeg.
- [x] Testar falhas do detector/encoder e cleanup com FFmpeg.
- [x] Executar o fluxo completo por Docker, API, RabbitMQ, storage e WebSocket (desfoque e pixelização confirmados pelo utilizador).

**Implementação do núcleo:** `TST-ANON-01` cobre validação de parâmetros; `TST-ANON-02`
cobre padding, modos e força; `TST-ANON-03` verifica redução e reescala das caixas;
`TST-ANON-04` verifica deteção periódica e reutilização; `TST-ANON-05` verifica a ordem do
efeito no pipeline; `TST-ANON-06` verifica que o preview gera uma imagem PNG de um frame e
limpa o vídeo temporário; `TST-ANON-07` verifica a tolerância de duração; `TST-ANON-08`
verifica que uma saída fora da tolerância é removida; `TST-ANON-09` verifica o carregamento do
modelo YuNet; `TST-ANON-10` verifica que uma faixa de áudio mais longa não altera a duração
esperada do vídeo. `TST-ANON-11` verifica falha de leitura e `TST-ANON-12` publicação após validação.
Nos três cenários (08, 11, 12), o teste verifica o progresso e a limpeza do temporário.
No Docker, os 29 testes de anonimização passaram com FFmpeg e ffprobe disponíveis.
`TST-ANON-13` confirma 1,5 s de vídeo e áudio não silencioso após corte e velocidade 2×.
`TST-ANON-14` injeta uma falha de deteção durante o processamento e `TST-ANON-15` força
um codec inválido no encoder real. Ambos verificam limpeza e ausência de progresso a 100%.

Limitações e salvaguardas ainda pendentes:

- não anunciar suporte a imagens;
- avisar o utilizador de que o detector pode não encontrar todos os rostos;
- validar limites de CPU/memória e avaliar visualmente a deteção em rostos reais.

`TST-ANON-16` compara a imagem processada com a descodificação automática do FFmpeg
em MOV com rotações de −90°, 90° e 180°. Passaram os 34 testes direcionados em Docker.
Um excerto real de MOV com rotação −90° gerou preview vertical de 1080×1920.

Preview verificado no worker em Docker com vídeo sintético e FFmpeg (PNG 320×240, um frame).

## 9. Integração frontend

- [x] Confirmar no armazenamento a junção de dois vídeos de 8 s (H.264 e AAC, 16 s).
- [x] Distinguir a importação da extração de áudio e abrir a grelha de resultados após confirmação do servidor na junção e na substituição.
- [x] Reduzir as legendas e verificar o tamanho num vídeo vertical com FFmpeg.
- [x] Chrome isolado com API simulada: seleção e reabertura com M4A, Reset, rejeição de WAV e ficheiro vazio, arrastar e largar, Save e verificação dos bytes e videoId no FormData.
- [ ] Confirmar no navegador o envio de M4A ao servidor real e a navegação automática para os resultados nas duas operações.

Validação em Docker: 32 testes de legendas, junção e áudio e 3 testes de validação
de áudio em projects passaram. O worker substituiu a faixa de um MOV vertical por
um M4A de 6,59 s e manteve os 8 s de vídeo com áudio AAC.

- [x] Build de produção com verificação TypeScript em Docker. Página inicial e handshake Socket.IO via nginx responderam HTTP 200. Fluxos manuais descritos em TST-MAN-01 a 04.

- [x] Adicionar a anonimização à toolbar de projetos com vídeos.
- [x] Esconder a operação de imagens e desativar preview sem vídeo selecionado.
- [x] Validar modo, força e padding no formulário.
- [ ] Mostrar estados queued/processing/completed/error/cancelled.
- [ ] Mostrar progresso.
- [x] Permitir cancelamento da junção pelo autor, com confirmação no editor.
- [ ] Distinguir resultado novo do original.
- [ ] Mostrar mensagens de erro seguras.
- [ ] Manter resposta no mobile.
- [ ] Atualizar biblioteca após persistência.

## 10. Testes

Para cada funcionalidade criar testes com identificador próprio:

- `TST-MERGE-nn`;
- `TST-AUDIO-nn`;
- `TST-ANON-nn`.

Cobrir:

- [ ] caso válido;
- [ ] limites mínimos;
- [ ] limites máximos;
- [ ] parâmetros inválidos;
- [ ] ficheiro vazio;
- [ ] ficheiro corrompido;
- [ ] codec não suportado;
- [ ] sem stream necessário;
- [ ] utilizador não autorizado;
- [ ] projeto errado;
- [ ] quota insuficiente;
- [ ] cancelamento;
- [ ] timeout;
- [ ] falha parcial;
- [ ] cleanup local;
- [ ] cleanup remoto;
- [ ] lote;
- [ ] preview;
- [ ] regressão.

Correr pelo menos:

```bash
docker compose ps
cd Tools/video
.venv/bin/python -m pytest -q tests
```

Depois atualizar a matriz requisito → componente → teste → resultado.

## 11. Produção

- [x] Externalizar as sete variáveis de autenticação, cifragem, armazenamento e RabbitMQ. Passaram os quatro testes de `python3 tests/test_configuration.py` sem o motor Docker.
- [ ] Reconstruir as imagens, testar uma instalação limpa com volumes isolados e confirmar a leitura dos dados anteriores no ambiente local. Não regenerar chaves de volumes existentes.
- [x] Substituir os seis pares TLS do projeto ativo por emissão local para quatro servidores. Passaram quatro testes TLS em memória e o ensaio HTTPS local com o cliente Node de projects.
- [ ] Validar os certificados entre contentores após reconstrução, incluindo login e leitura de projetos. Rodar credenciais expostas e migrar dados cifrados antes de retirar chaves antigas. As cópias da Fase 1 e o histórico contêm material antigo.
- [ ] Rever variáveis do Docker Compose.
- [ ] Rever recursos dos workers.
- [ ] Configurar health checks.
- [ ] Rever persistência dos modelos.
- [ ] Rever concorrência.
- [ ] Definir timeout.
- [ ] Definir retry.
- [ ] Definir idempotência.
- [ ] Revisar logs.
- [ ] Remover dados e caminhos internos das respostas.
- [ ] Rever cleanup.
- [ ] Rever restauração após reinício.
- [ ] Atualizar a documentação de manutenção.

## 12. Documentação

Atualizar:

- [ ] [README.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/README.md);
- [ ] [AGENTS.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/AGENTS.md);
- [ ] [AUTHORS.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/AUTHORS.md);
- [ ] o plano principal;
- [ ] este ficheiro;
- [ ] o relatório;
- [ ] ficheiros de execução e teste;
- [ ] matriz de rastreabilidade.

Creditar:

- `PL3-G5/UC-VID-006`;
- `PL3-G5/UC-VID-007`;
- `PL2-G5/UC-VID-004`.

## 13. Evidência de IA

[Pedidos, configuração, intervenções e limites da evidência](docs/fase3/evidencia-ia.md) para as sessões de validação. Falta completar o histórico anterior.

- [x] Guardar prompts relevantes.
- [ ] Guardar configuração dos agents ou skills usados.
- [x] Guardar as tarefas delegadas.
- [ ] Identificar código gerado e validado manualmente.
- [x] Guardar commits que comprovem a evolução.
- [x] Documentar decisões rejeitadas.
- [ ] Explicar o que o aluno reviu e alterou.

## 14. Relatório

- [x] Capa e identificação da versão de trabalho.
- [x] Commit inicial na capa.
- [x] Funcionalidades escolhidas e origem.
- [x] Delta face à base.
- [x] Requisitos revistos.
- [x] Preparar [arquitetura e decisões](docs/fase3/README.md).
- [x] Integrar as cinco figuras e as decisões DA-01 a DA-10 no capítulo 4 da versão 0.3 e validar o ZIP em pasta limpa.
- [x] Implementação assistida por IA.
- [x] Documentar a preparação para produção e os limites da instalação no capítulo 5 (v0.4).
- [x] Testes e rastreabilidade.
- [x] Conclusão.
- [x] Limitações conhecidas.
- [x] Anexo de execução.
- [x] Fonte editável.

### Auditoria do relatório v0.7 face ao enunciado de 21/12/2026

| Critério | Evidência | Estado |
|---|---|---|
| Capa, origem e versão | Nome, número e base oficial `0523102` confirmada como antepassado de `567047b`. Capítulos 1 e 2 e créditos em `AUTHORS.md`. | Commit de partida na capa. Falta fixar a versão de entrega. |
| Especificação | Capítulos 2 e 3, impacto no domínio, limites e critérios observáveis. | REQ-F3-MERGE-010 parcial para APAC. |
| Integração | Capítulo 4, cinco diagramas, DA-01 a DA-10 e respetivos requisitos principais. | Documentada. |
| Produção | Capítulo 5, README e AGENTS. | Credenciais, TLS interno, concorrência, falhas reais e reconstrução integral continuam em aberto. |
| IA | Capítulo 6 e `docs/fase3/evidencia-ia.md`. | Evidência das sessões registadas. Confirmar o histórico anterior com o aluno. |
| Validação | Capítulo 7 e matriz alargada em `FASE3_REVISED_REQUIREMENTS.md`. | Dois cenários de interface pendentes. Não somar os 26 testes de junção à bateria anterior. |
| Conclusão e reprodução | Capítulo 8 e anexo A. | Comandos revistos sem executar novamente a instalação. |
| Ficheiros | PDF e ZIP de fontes em `docs/fase3/`. | Falta preparar e inspecionar `solucao-integracao.zip` com histórico Git. |

## 15. Entrega

- [ ] Excluir `.env`, `.local-tls/` e configurações privadas do ZIP da solução. Inspecionar também o histórico Git.
- [ ] Remover `node_modules`.
- [ ] Remover `.venv`.
- [ ] Remover backups.
- [ ] Remover ficheiros media gerados.
- [ ] Remover caches.
- [ ] Executar Docker Compose.
- [ ] Confirmar `.git`.
- [x] Gerar PDF de trabalho e verificar a compilação do ZIP extraído.
- [x] Adaptar o modelo Typst da Fase 1 para o relatório individual.
- [ ] Completar identificação, versão entregue, intervenção do aluno e resultados finais.
- [ ] Criar ZIP da solução.
- [ ] Verificar instruções de execução.
