# PictuRAS — Plano de Projeto da Fase 3

## 1. Objetivo

Integrar três funcionalidades novas no repositório oficial sem regressões:

1. **Juntar vídeos** — `PL3-G5/UC-VID-006`
2. **Gerir o áudio de vídeos** — `PL3-G5/UC-VID-007`
3. **Anonimizar rostos** — `PL2-G5/UC-VID-004`

O resultado deve seguir a arquitetura atual, em vez de reproduzir a arquitetura antiga das soluções MVP.

## 2. Funcionalidades recomendadas

### 2.1 Juntar vídeos

Equipa de origem: `PL3-G5`, caso `UC-VID-006`.

Porque escolher:

- é uma operação com valor real para utilizadores;
- exige processamento assíncrono, validação, limpeza de temporários e preservação dos originais;
- testa integração com seleção múltipla, limites por perfil, progresso e processamento em lote;
- a equipa fornece validação do número de vídeos e da duração total;
- permite aproveitar o worker FFmpeg já existente no PictuRAS.

Aplicação: vídeo apenas.

Regras iniciais a rever:

- pelo menos dois vídeos;
- limites atuais do perfil registrados/premium;
- duração total permitida;
- ordem explícita definida pelo utilizador;
- compatibilidade de formatos e codecs;
- rejeição sem processamento para seleções inválidas;
- criação de um novo resultado, nunca alteração dos originais;
- cancelamento e falha sem ficheiros remotos ou temporários restantes.

Local provável da integração:

- `projects`;
- API Gateway;
- worker de vídeo;
- frontend;
- armazenamento de media;
- WebSocket;
- RabbitMQ.

### 2.2 Gerir o áudio

Equipa de origem: `PL3-G5`, caso `UC-VID-007`.

Abrange três ações:

- remover áudio;
- substituir áudio;
- extrair áudio.

Porque escolher:

- é uma funcionalidade composta, não uma simples wrapper do FFmpeg;
- permite verificar formatos, streams, duração, cancelamento, metadados e downloads;
- articula corretamente com o pipeline de vídeo;
- a fonte contém especificação separada para remover, substituir e extrair;
- pode utilizar o mesmo componente FFmpeg das novas operações.

Aplicação: vídeo apenas.

Regras iniciais a rever:

- MP3, M4A/AAC e vídeos com primeira faixa de áudio descodificável;
- rejeição de ficheiros corrompidos ou sem áudio;
- áudio curto não deve ser estendido no resultado;
- áudio longo deve terminar com o vídeo;
- intervalo opcional com início implícito em zero. A API exige que o fim indicado seja posterior ao início antes de reservar quota. O worker verifica a duração disponível.
- remoção/substituição criam novo vídeo;
- extração não cria item na biblioteca e usa download autenticado;
- áudio extraído usa M4A/AAC;
- o gateway pede ao nginx para evitar buffering nesta transferência e cancela o pedido a projects se o cliente desligar durante o envio. É possível repetir enquanto projects ainda não tiver concluído o envio e o registo não tiver expirado. A conclusão no servidor não confirma que o cliente gravou o ficheiro;
- validar a saída da extração contra o caminho pedido ao worker. A leitura e a limpeza exigem a pasta de extração do proprietário e projeto registados. O prazo é de uma hora. A limpeza corre ao ligar ao MongoDB e a cada minuto, mantendo o registo para nova tentativa se a remoção falhar;
- respetar limites de tamanho e duração existentes.

### 2.3 Anonimizar rostos

Equipa de origem: `PL2-G5`, caso `UC-VID-004`.

Porque escolher:

- é uma funcionalidade complexa e distinta das anteriores;
- usa deteção com modelo OpenCV/YuNet e processamento frame a frame;
- é polimórfica por decisão de integração: apenas vídeo ou vídeo e imagem, conforme a validação final;
- permite preservar áudio e duração;
- exige preview, progresso, limites de recurso e tratamento de modelos;
- tem mais valor para privacidade do que uma simples extensão de brilho ou recorte.

Aplicação inicial recomendada: vídeo.

Possível extensão:

- aplicar a imagens após estabilizar o caso de vídeo;
- não confidenciar apenas o efeito visual: a equipa deve validar falsos negativos, recursos e previsibilidade.

Regras iniciais a rever:

- modos de desfoque e pixelização;
- força e preenchimento;
- detecção periódica face a todos os frames;
- preview de um único frame;
- preservação da pista de áudio;
- duração semelhante à origem;
- resolução e duração dentro dos limites dos perfis;
- modelo incluído por build ou volume persistente;
- falha sem resultado parcial;
- limites de memória e tempo.

## 3. Motivo da escolha

O conjunto cobre três famílias tecnológicas diferentes:

- concatenação assincrona de media;
- processamento de streams de áudio;
- deteção automática seguida de transformação visual.

Também evita escolher:

- conversão/compressão sozinhas, por terem grande proximidade técnica e menor diversidade;
- remoção de silêncios, por dependência adicional de deteção temporal e menos evidência imediata;
- LUT, por haver menor integração visual já preparada no repositório atual;
- sobreposição de texto, por ser uma extensão menos complexa;
- funções que apenas duplicam efeitos já existentes.

## 4. Alternativas que serão consideradas

Se uma das três origens não tiver testes suficientes ou requisitos claros, a substituição será feita por:

- converter formato/resolução/codec — `PL2-G5/UC-VID-005` ou `PL3-G5/UC-VID-004`;
- compressão — `PL5-G6/UC-VID-004`;
- remoção de trecho intermédio — `PL3-G2/UC-VID-003`;
- LUT — `PL1-G7/UC-VID-002` ou `PL3-G7/UC-VID-005`.

Qualquer substituição deve manter exatamente três funcionalidades distintas e novas.

## 5. Auditoria da origem

Antes da implementação:

- confirmar o estado dos casos de uso nos PDFs;
- confirmar o que está implementado e testado nas soluções MVP;
- identificar código diretamente reaproveitável;
- identificar código que deve ser adaptado ou reescrito;
- identificar conflitos com a arquitetura atual;
- confirmar limites e requisitos não funcionais.

O PDF é a fonte de verdade da especificação. A solução MVP é evidência técnica, não autorização para copiar estrutura antiga.

## 6. Especificação revista

Criar para cada funcionalidade:

- `UC-F3-nn`;
- `REQ-F3-{FUNC}-nnn`;
- critérios de aceitação;
- limites por perfil;
- quotas;
- combinações válidas no pipeline;
- tipos de media suportados;
- erros públicos estáveis;
- limites de tamanho, duração e resolução;
- regras de cancelamento;
- regras de cleanup;
- consequências em falha parcial;
- matriz de rastreabilidade.

Não reutilizar IDs mesmo que um requisito seja removido.

## 7. Arquitetura alvo

### 7.1 Componentes

Alterações esperadas:

- `projects`: validação, operação, quota, pipeline, lote e persistência;
- API Gateway: autorização e rotas;
- `frontend`: seleção da operação, parâmetros, progresso e resultados;
- RabbitMQ: contratos e filas duráveis;
- worker de vídeo: concatenação, áudio e visualização;
- armazenamento: ficheiros temporários e resultados finais;
- WebSocket: estados e progresso;
- Docker Compose: recursos, dependências e variáveis.

### 7.2 Separação recomendada

- manter efeitos FFmpeg do vídeo no worker de vídeo;
- manter uma fila própria apenas quando o worker atual não puder isolar a funcionalidade;
- manter validação e autorização no serviço `projects`;
- manter metadados e operações de storage fora da lógica do worker;
- não alterar a arquitetura antiga dos workers de imagem para suportar vídeo.

### 7.3 Decisões arquiteturais documentadas

[Decisões arquiteturais](docs/fase3/decisoes.md) · [PDF para o relatório](docs/fase3/decisoes.pdf)

As decisões DA-01 a DA-10 ligam os fluxos de junção, áudio, anonimização, processamento em lote e recuperação de falhas aos requisitos e testes. Cada registo explicita o contexto, as alternativas, a escolha e as consequências. Os diagramas correspondentes estão no [índice de arquitetura](docs/fase3/README.md).

#### Quotas e recuperação de falhas

A junção aplica os limites do perfil sem reservar operações diárias. A anonimização conta uma operação por vídeo e a remoção de áudio conta uma por vídeo selecionado. O serviço users controla o limite diário do perfil free. O perfil premium não tem limite diário.

O projeto regista o autor e o dia UTC da reserva, as operações avançadas de imagem, as operações de vídeo e o número de novas ferramentas avançadas. Um conflito ao abrir a execução devolve a reserva. Se o arranque falhar antes do primeiro envio, só o pedido que consegue limpar a reserva com a versão esperada solicita o reembolso. O cancelamento também exige uma atualização bem-sucedida e devolve a quota ao autor da reserva. Efeitos de vídeo já concluídos mantêm o custo.

Substituir ou extrair áudio reserva uma operação. Se o worker comunicar erro, só quem elimina o registo Process solicita a devolução. O serviço users só devolve quota do dia corrente. Não se repete automaticamente um pedido de reembolso com resposta incerta, pois a API não dispõe de chave de idempotência. Falhas após envio parcial do lote ainda exigem reconciliação.

### 7.4 Decisões confirmadas para anonimização

**DA-04 — Reutilizar o worker de vídeo.** Contexto: o worker atual já descodifica e reencoda
cada vídeo e é quem preserva o áudio. Alternativa: criar um worker/fila específicos, o que
duplicaria contratos, progresso e cleanup. Decisão: adicionar um efeito video-only no pipeline
de `video_queue`, com deteção em frame reduzido e caixas reutilizadas por dois frames.
Consequência: compatibilidade com o lote/pipeline existente; a operação conta por vídeo.
Requisitos: `REQ-F3-ANON-001`, `005`, `007`, `009`, `011`. Verificação: `TST-ANON-04`,
`05` e `projects/tests/video-pipeline.test.js`.

**DA-05 — Empacotar YuNet com o worker.** Contexto: a deteção tem de funcionar sem depender
de serviços externos em runtime. Alternativa: descarregar/persistir o modelo num volume, que
introduziria falhas de rede e estado mutável. Decisão: versionar o ONNX em
`Tools/video/models/` e incluí-lo pela cópia da pasta no Docker; usar `opencv-python-headless`.
Consequência: build maior, inicialização independente de rede e versão do modelo ligada ao
código. Requisito: `REQ-F3-ANON-005`. Verificação: teste de carregamento YuNet em
`Tools/video/tests/test_face_anonymization.py` (`TST-ANON-09`).

Estas decisões definem a integração do worker. A toolbar já permite configurar blur/pixelização,
força e padding; o preview processa o trecho de vídeo e devolve uma imagem de um frame.
O worker valida a duração do vídeo temporário antes de substituir o destino e indicar 100%
na etapa de anonimização. Se a leitura falhar ou a diferença exceder um segundo após
trim/speed, elimina o temporário e preserva o destino anterior. Áudio e duração verificados com FFmpeg em Docker. Continuam pendentes
limites explícitos de recursos e validação ponta a ponta.

## 8. Integração no pipeline

Regras obrigatórias:

- aplicar efeitos de vídeo ao encadeamento correto;
- não alterar o encadeamento quando o media for incompatível;
- manter `extract_frames` como terminal;
- manter `subtitles` como projeto-wide;
- garantir que o efeito conta uma única operação por media, exceto quando o enunciado definir claramente outro comportamento;
- impedir combinações incompatíveis antes de enviar mensagens;
- gerar resultado novo sem substituir o original;
- limpar ficheiros temporários depois de sucesso, erro ou cancelamento;
- manter o upload do lote consistente em vários media.

## 9. Plano de implementação

### Fase A — Baseline

- gravar o commit inicial atual;
- correr todos os testes existentes antes da alteração;
- documentar falhas preexistentes;
- criar uma lista explícita de regressões.

### Fase B — Especificação

- completar os PDFs das três origens;
- converter casos de uso em requisitos Fase 3;
- definir limites, quotas e erros;
- aprovar regras de combinação no pipeline.

### Fase C — Integração do merge

O worker usa a mesma leitura de dimensões orientadas que os efeitos por fotograma.
Antes de analisar os vídeos, o worker rejeita a junção se o destino ou o temporário `.part.mp4` apontar para uma entrada, incluindo por ligação simbólica ou física.

A junção usa `-xerror` para interromper o FFmpeg em caso de erro de descodificação, mesmo quando a perda de fotogramas fica dentro da tolerância de duração.
A junção combina as faixas de áudio pela posição em cada fonte, sem inferir o idioma. Mantém o número máximo de faixas encontrado, com um mínimo de uma. Preenche as posições ausentes com silêncio e verifica a contagem antes da publicação.
Após a rotação automática, o worker remove a matriz de orientação da saída para evitar uma segunda rotação pelo leitor.
A junção fixa a cadência de saída na maior cadência das fontes. Após a conversão de cada fonte, permite repetir o último fotograma uma vez e corta o segmento à duração indicada pelo ffprobe.
O FFmpeg escreve num MP4 temporário. Antes da substituição atómica, o worker verifica
que o ficheiro é legível, contém áudio e que a duração do vídeo difere no máximo um
segundo da soma das fontes. O serviço de projetos gere a pasta de trabalho e elimina
as entradas após a resposta. Isto permite repetir o processamento enquanto as cópias
existem. A entrega repetida pelo broker após reinício ainda requer um teste de integração.

- adaptar contratos e modelo;
- implementar validação por perfil;
- integrar seleção, progresso e armazenamento;
- cancelar por operação com `DELETE /:user/:project/video/merge/:operationId`. O pedido
  autenticado exige permissão de edição e identifica o autor da junção. O MongoDB
  arbitra o cancelamento e o início da gravação através de atualizações atómicas.
  O estado `cancelling` impede publicar até uma resposta tardia de sucesso. O estado
  `finishing` reserva o tratamento da resposta e impede novos cancelamentos.
  O worker consulta o sinal `.cancel` na pasta da operação antes de processar, durante
  o FFmpeg e antes da publicação local. Envia SIGTERM e, se necessário, SIGKILL
  após dois segundos. O serviço de projetos elimina a pasta e o registo antes de
  comunicar `MERGE_CANCELLED` pela infraestrutura WebSocket existente.
  Se a escrita do sinal falhar, o worker pode continuar a gastar CPU até terminar,
  mas o servidor descarta o resultado por decisão já persistida.
- adicionar testes unitários e integração.

#### Recuperação de resultados de vídeo

O serviço de projetos confirma a chave devolvida pelo armazenamento no formato
`<projectId>/out/<ficheiro>`. Se a criação do resultado falhar, consulta o MongoDB
primário pelo proprietário, projeto e chave exata do objeto. Um registo presente
confirma a gravação apesar do erro. Um registo ausente permite remover o novo MP4.
Se a consulta ou a remoção falhar, o serviço grava um marcador vazio em
`image_data/video-result-recovery`, fora da pasta da operação. Ao arrancar e a
cada minuto, verifica novamente o registo antes de tentar remover o objeto.

A recuperação pressupõe que o upload devolveu uma chave e que o volume aceita
escritas. Um encerramento entre o upload e o tratamento do erro ou uma resposta
de upload perdida ainda podem deixar objetos sem registo.

### Fase D — Integração do áudio

- remover áudio;
- substituir áudio;
- extrair áudio;
- implementar download autenticado temporário;
- adicionar validação por conteúdo, não apenas extensão;
- adicionar testes por ação.

### Fase E — Integração da anonimização

- adaptar o modelo e o worker ao pipeline atual;
- integrar a ferramenta e o preview de um frame na toolbar;
- implementar processamento progressivo;
- validar preservação de áudio e duração;
- adicionar testes com frames sintéticos;
- adicionar testes de falha e resource limits.

### Fase F — Regressão e produção

- executar a suite completa;
- rever Docker Compose;
- adicionar limites de recursos;
- rever variáveis de ambiente;
- garantir health checks;
- remover secrets e valores inseguros;
- atualizar documentação;
- documentar limitações reais.

## 10. Estratégia de testes

Cada funcionalidade deve incluir:

- teste unitário de validação;
- teste unitário de parâmetros;
- teste de integração do pipeline;
- teste de armazenamento;
- teste de RabbitMQ;
- teste de quota;
- teste de autorização;
- teste de cancelamento;
- teste de falha;
- teste de cleanup;
- teste de limite por perfil;
- teste de lote;
- teste de media inválida;
- teste de media sem stream necessário;
- teste de preview;
- teste de regressão da funcionalidade existente.

Testes mínimos de sistema:

- API → Projects → RabbitMQ → worker → storage → WebSocket;
- reinício do RabbitMQ;
- worker indisponível;
- arquivo corrompido;
- ficheiro demasiado grande;
- duração excessiva;
- falha no upload;
- falha no processamento;
- cancelamento após início;
- retry;
- lote misto e no mesmo projeto.

## 11. Produção

Obrigatório rever:

- variáveis de ambiente;
- modelos persistentes;
- health checks;
- limites de CPU e memória;
- tempo máximo;
- concorrência;
- retry e idempotência;
- logs estruturados;
- limpeza de temporários;
- credenciais do Compose;
- reinício automático dos serviços;
- comportamento de ficheiros grandes;
- download autenticado;
- resultado parcial;
- segurança da aplicação.

O relatório deve declarar explicitamente o que falta para uma instalação real de produção.

## 12. Uso de IA

Documentar:

- ferramentas e modelos usados;
- skills ativadas;
- instruções de projeto;
- prompts relevantes;
- tarefas delegadas;
- validação manual;
- commits criados;
- limitações e decisões rejeitadas;
- revisão crítica do código gerado.

Evidência mínima:

- prompts relevantes;
- configuração dos agentes;
- lista de commits;
- resultados dos testes;
- explicação do que o aluno mudou após revisar output gerado.

## 13. Relatório

O relatório deve conter:

1. capa e commit inicial;
2. introdução;
3. funcionalidades escolhidas;
4. requisitos revistos;
5. arquitetura e decisões;
6. preparação para produção;
7. uso de agentes de IA;
8. testes e rastreabilidade;
9. conclusão;
10. instruções de execução.

Matriz obrigatória:

`REQUISITO -> COMPONENTE(S) -> TESTE(S) -> RESULTADO`

Os [diagramas de arquitetura e integração](docs/fase3/README.md) incluem a vista de componentes, três sequências e o pipeline de lote. O [PDF com cinco figuras A4](docs/fase3/diagramas.pdf) está disponível para o relatório.

## 14. Entrega

Entregáveis:

- `doc-integracao.pdf`;
- `src-doc-integracao.zip`;
- `solucao-integracao.zip`;
- evidência de IA;
- instruções de execução.

Antes da entrega:

- executar solução com Docker Compose;
- remover `node_modules`, `.venv`, backups e media gerada;
- verificar que `.git` permanece no ZIP;
- verificar que não existem artefactos gerados;
- executar todos os testes;
- confirmar as três funcionalidades na interface;
- atualizar `README.md`, `AGENTS.md` e `AUTHORS.md`;
- verificar a matriz requisito-teste.

## 15. Ordem recomendada

1. juntar vídeos;
2. gerir áudio;
3. anonimizar rostos;
4. testes de integração cruzados;
5. regressão;
6. produção;
7. relatório;
8. entregáveis finais.
