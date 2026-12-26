# Próximos passos da Fase 3

Este ficheiro é a checklist operacional para implementar as funcionalidades:

- juntar vídeos — `PL3-G5/UC-VID-006`;
- gerir áudio — `PL3-G5/UC-VID-007`;
- anonimizar rostos — `PL2-G5/UC-VID-004`.

Usar o plano completo em [FASE3_PROJECT_PLAN.md](/Users/maria/Documentos/Francisco/RAS/picturas-27-fase3/FASE3_PROJECT_PLAN.md) como referência arquitetural.

## Estado atual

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

- [ ] Confirmar o commit atual da solução:

```bash
git --no-pager rev-parse HEAD
git --no-pager log -1 --oneline
git --no-pager status --short
```

- [ ] Guardar esse commit no relatório como ponto de partida.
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

Antes de alterar código:

- [ ] Fazer um diagrama de componentes atualizado.
- [ ] Fazer um diagrama de sequência de juntar vídeos.
- [ ] Fazer um diagrama de sequência de gerir áudio.
- [ ] Fazer um diagrama de sequência de anonimizar rostos.
- [ ] Rever a forma atual das mensagens RabbitMQ.
- [ ] Rever os contratos usados pelo worker de vídeo.
- [ ] Rever o modelo de `Process` e `Result`.
- [ ] Rever o frontend e as regras da toolbar.
- [ ] Rever regras de quota e perfis.
- [ ] Identificar que dados vão para o storage.

Decidir e documentar:

- [ ] Worker próprio ou stages no worker de vídeo.
- [ ] Filas novas ou uso de `video_queue`.
- [ ] Estado e cancelamento.
- [ ] Reutilização de ficheiros temporários.
- [ ] Eventos WebSocket.
- [ ] Comportamento em lote.
- [ ] Limites por perfil.
- [ ] Métricas e logs.

Cada decisão arquitetural deve ser criada como `DA-nn`.

## 6. Implementar juntar vídeos

- [x] Criar testes de validação primeiro.
- [x] Criar teste de pipeline FFmpeg (falta executar num ambiente com `ffmpeg`).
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
- [ ] Implementar cancelamento cooperativo do worker.
- [x] Remover temporários e remoto em falha.

O endpoint recusa temporariamente o cancelamento de um merge ativo com HTTP 409; não
considerar o cancelamento implementado até o worker suportar interrupção e cleanup.

Não considerar concluído sem testar:

- seleção mínima;
- seleção excessiva;
- duração limite;
- duração excessiva;
- ordem;
- falha FFmpeg;
- falha de upload;
- falha de persistência;
- cancelamento;
- lote misto;
- reinício do worker.

## 7. Implementar gerir áudio

### Remover

- [x] Aplicar ao vídeo selecionado, sem afetar os restantes.
- [x] Rejeitar remoção quando a fonte não tem áudio.
- [x] Remover a faixa sem recodificar vídeo quando o codec/container permitem stream copy.
- [x] Criar novo vídeo de resultado, preservando o original.
- [x] Preservar vídeo e resolução.
- [x] Adicionar teste para fontes sem áudio e pipeline com efeitos visuais.
- [ ] Executar testes com FFmpeg no ambiente de Docker.

### Substituir

- [x] Validar extensão, tamanho e conteúdo com ffprobe no worker.
- [x] Aceitar MP3.
- [x] Aceitar M4A/AAC.
- [x] Aceitar vídeo com faixa sonora.
- [x] Rejeitar vídeo sem áudio.
- [x] Usar apenas a primeira faixa de áudio.
- [x] Validar intervalo opcional também contra a duração real da faixa.
- [x] Cortar no fim do vídeo.
- [x] Silenciar o restante se o áudio acabar antes.
- [x] Produzir MP4 com AAC.
- [x] Remover ficheiros temporários após sucesso ou falha.
- [x] Integrar upload, quota, resultado novo, eventos WebSocket e controlo na toolbar.

Os testes unitários das operações de áudio passaram (13); os três testes de integração FFmpeg
foram ignorados por falta de `ffmpeg`/`ffprobe`. O teste JavaScript usa `node:test`, indisponível
no Node 16.14 deste ambiente; os helpers foram verificados por smoke test. A suite completa do
worker também fica bloqueada pela ausência de FFmpeg/ffprobe. O frontend não pôde ser validado
por lint/build porque `frontend/node_modules` não está instalado. Repetir os testes num ambiente
com Node suportado, dependências frontend e FFmpeg antes de declarar a validação de integração
concluída.

### Extrair

- [x] Validar a existência de áudio no worker.
- [x] Extrair a primeira faixa para M4A/AAC.
- [x] Não guardar na biblioteca de resultados.
- [x] Implementar download autenticado por utilizador e projeto.
- [x] Apagar após download ou expiração de uma hora.
- [x] Limpar temporários em falhas e reter apenas a saída enquanto o download está disponível.
- [ ] Validar integração com FFmpeg e download end-to-end num ambiente com Docker.
- [ ] Testar falhas de transporte, reinício do serviço e expiração automática.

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
- [ ] Verificar duração e preservação de áudio com testes FFmpeg.
- [ ] Testar falhas do detector/encoder e cleanup com FFmpeg.
- [ ] Executar o fluxo completo por Docker, API, RabbitMQ, storage e WebSocket.

**Implementação do núcleo:** `TST-ANON-01` cobre validação de parâmetros; `TST-ANON-02`
cobre padding, modos e força; `TST-ANON-03` verifica redução e reescala das caixas;
`TST-ANON-04` verifica deteção periódica e reutilização; `TST-ANON-05` verifica a ordem do
efeito no pipeline; `TST-ANON-06` verifica que o preview gera uma imagem PNG de um frame e
limpa o vídeo temporário; `TST-ANON-07` verifica a tolerância de duração; `TST-ANON-08`
verifica que uma saída fora da tolerância é removida; `TST-ANON-09` verifica o carregamento do
modelo YuNet; `TST-ANON-10` verifica que uma faixa de áudio mais longa não altera a duração
esperada do vídeo. Os testes direcionados passaram: 24 de anonimização e 13 de áudio; 3 testes
FFmpeg foram ignorados por falta das ferramentas no ambiente. A suite do worker ainda depende
de FFmpeg/ffprobe; o build/typecheck do frontend e o fluxo end-to-end continuam pendentes.
O Docker Compose está instalado, mas o daemon não está ativo neste ambiente; o frontend também
não tem `node_modules` nem compilador TypeScript disponíveis.

Limitações e salvaguardas ainda pendentes:

- não anunciar suporte a imagens;
- avisar o utilizador de que o detector pode não encontrar todos os rostos;
- validar limites de CPU/memória e executar o preview real com FFmpeg/Docker.

## 9. Integração frontend

- [x] Adicionar a anonimização à toolbar de projetos com vídeos.
- [x] Esconder a operação de imagens e desativar preview sem vídeo selecionado.
- [x] Validar modo, força e padding no formulário.
- [ ] Mostrar estados queued/processing/completed/error/cancelled.
- [ ] Mostrar progresso.
- [ ] Permitir cancelamento.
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

- [ ] Mover secrets para configuração segura.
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

- [ ] Guardar prompts relevantes.
- [ ] Guardar configuração dos agents ou skills usados.
- [ ] Guardar as tarefas delegadas.
- [ ] Identificar código gerado e validado manualmente.
- [ ] Guardar commits que comprovem a evolução.
- [ ] Documentar decisões rejeitadas.
- [ ] Explicar o que o aluno reviu e alterou.

## 14. Relatório

- [ ] Capa e identificação.
- [ ] Commit inicial.
- [ ] Funcionalidades escolhidas e origem.
- [ ] Delta face à base.
- [ ] Requisitos revistos.
- [ ] Arquitetura e decisões.
- [ ] Implementação assistida por IA.
- [ ] Preparação para produção.
- [ ] Testes e rastreabilidade.
- [ ] Conclusão.
- [ ] Limitações conhecidas.
- [ ] Anexo de execução.
- [ ] Fonte editável.

## 15. Entrega

- [ ] Remover `node_modules`.
- [ ] Remover `.venv`.
- [ ] Remover backups.
- [ ] Remover ficheiros media gerados.
- [ ] Remover caches.
- [ ] Executar Docker Compose.
- [ ] Confirmar `.git`.
- [ ] Criar relatório PDF.
- [ ] Criar relatório editável.
- [ ] Criar ZIP da solução.
- [ ] Verificar instruções de execução.
