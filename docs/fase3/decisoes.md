# Decisões arquiteturais da Fase 3

[PDF para o relatório](decisoes.pdf) · [Diagramas](README.md) · [Requisitos e evidência](../../FASE3_REVISED_REQUIREMENTS.md) · [Auditoria das origens](../../FASE3_ORIGIN_AUDIT.md)

As dez decisões descrevem a integração observada no código local face à base oficial `0523102`. Os requisitos de junção e áudio vêm de PL3-G5 e os de anonimização de PL2-G5. A base já incluía o pipeline por projeto, o worker de vídeo, RabbitMQ, MongoDB, SeaweedFS e Socket.IO. As alternativas abaixo permitem avaliar as escolhas técnicas. Onde não há registo histórico, a comparação é retrospetiva.

Os sufixos numéricos nas referências partilham o prefixo do primeiro identificador da série. Os testes indicam a evidência disponível, incluindo simulações. A validação em produção continua em aberto.

## Junção de vídeos · UC-F3-01

### DA-01 — Concatenar uma seleção ordenada fora do lote

**Contexto.** A junção produz um MP4 a partir de várias fontes escolhidas pelo utilizador. O pipeline herdado cria um trabalho por vídeo. Aplicar a junção como efeito comum repetiria o mesmo pedido para várias fontes.

**Alternativas.** Um efeito terminal exigiria coordenar os trabalhos do lote e decidir se as fontes seriam os originais ou os resultados editados. Um serviço próprio permitiria escalar a junção separadamente, com mais uma fila e outro ciclo de gestão de ficheiros.

**Decisão.** A rota de junção valida os IDs e os limites do perfil. O serviço projects prepara as fontes originais pela ordem recebida e envia uma mensagem com `mergeSources` para `video_queue`. O worker normaliza dimensões e cadência, combina as faixas pela posição e preenche as lacunas com silêncio.

**Consequências.** A junção preserva os originais e não altera as ferramentas do projeto. Partilha a capacidade do worker com os restantes trabalhos. A posição das faixas não garante correspondência de idiomas.

**Requisitos.** REQ-F3-MERGE-001 a 013.

**Verificação.** TST-MERGE-01 a 03 e 10 verificam limites, ordem visual, rotação e conteúdo de cada faixa. [Seleção](../../projects/utils/videoMerge.js) · [Worker](../../Tools/video/merge.py) · [Testes FFmpeg](../../Tools/video/tests/test_merge.py)

### DA-02 — Coordenar cancelamento e publicação no MongoDB

**Contexto.** Uma resposta de sucesso pode chegar quando o autor já pediu o cancelamento. O worker pode terminar antes de observar o marcador no volume.

**Alternativas.** Um marcador isolado deixa essa corrida por resolver. Uma coleção de operações independente exigiria sincronizar o seu estado com os registos de processamento existentes.

**Decisão.** A junção reutiliza `Process` com `cache_key=video_merge`. O identificador da mensagem serve de `operationId`. O MongoDB arbitra a passagem a `cancelling` ou `finishing`. A rota específica verifica o autor e tenta escrever o marcador. Ao reclamar a resposta, projects consulta o estado anterior e descarta um sucesso tardio se o cancelamento foi aceite.

**Consequências.** HTTP 202 confirma o pedido. A confirmação terminal chega por evento. Após o início da gravação, o cancelamento devolve 409. O resultado referencia a primeira fonte em `img_id`, pelo que esse campo, sozinho, não permite reconstruir a seleção completa.

**Requisitos.** REQ-F3-MERGE-012 a 016.

**Verificação.** TST-MERGE-05 a 07 cobrem interrupção, sucesso tardio e interface. O teste de arbitragem requer MongoDB de teste. [Transições](../../projects/controllers/process.js) · [Teste de cancelamento](../../projects/tests/merge-cancellation.test.js)

## Gestão de áudio · UC-F3-02

### DA-03 — Separar a remoção da substituição e validar o ficheiro no worker

**Contexto.** Remover áudio só exige o vídeo escolhido. Substituir exige ainda um ficheiro externo e pode incluir um intervalo. Uma extensão aceite não prova que existe áudio utilizável.

**Alternativas.** Persistir o upload como parâmetro do pipeline exigiria conservar esse ficheiro para execuções futuras. Enviar o conteúdo pelo RabbitMQ aumentaria o tamanho das mensagens e duplicaria o transporte dos dados.

**Decisão.** A remoção usa `remove_audio` com `imgId`. A substituição é independente. Projects valida extensão, tamanho e intervalo, guarda o upload e a cópia da fonte numa pasta exclusiva em `image_data` e envia os caminhos. O worker usa ffprobe para confirmar a primeira faixa e a duração disponível. FFmpeg corta o excesso ou acrescenta silêncio até à duração do vídeo.

**Consequências.** A origem permanece intacta. A substituição produz um MP4 com AAC e a remoção produz um MP4 sem faixa sonora. Esta distinção resolve na implementação a ambiguidade de AUDIO-010, cuja redação ainda menciona AAC nas duas ações. O volume precisa de espaço para as entradas e a saída.

**Requisitos.** REQ-F3-AUDIO-001 a 010, 012, 015 e 016.

**Verificação.** TST-AUDIO-04 reúne validação de uploads, intervalos, fontes sem áudio, preservação da duração e remoção. [Validação](../../projects/tests/video-audio-validation.test.js) · [Substituição](../../Tools/video/tests/test_audio_replace.py) · [Remoção](../../Tools/video/tests/test_video_processor.py)

### DA-06 — Entregar o áudio extraído por download temporário

**Contexto.** O utilizador quer obter a primeira faixa em M4A. A biblioteca do projeto deve continuar reservada aos resultados de edição.

**Alternativas.** Guardar um Result tornaria permanente uma extração transitória. Manter apenas uma referência em memória perderia a associação ao autor após um reinício.

**Decisão.** O worker produz M4A/AAC no volume. O registo `AudioExtraction` associa ficheiro, prazo, proprietário, projeto, operação e autor. HEAD consulta a disponibilidade. GET transmite o conteúdo autenticado, sem cache. O gateway propaga a interrupção ao serviço de projetos. O prazo é de uma hora.

**Consequências.** O serviço elimina a pasta e o registo após o envio completo ou a expiração. Uma transferência interrompida pode ser repetida enquanto ambos existirem. O fim do envio pelo servidor não comprova a gravação no dispositivo. A limpeza periódica depende da disponibilidade do MongoDB e do volume.

**Requisitos.** REQ-F3-AUDIO-011 e 013 a 016.

**Verificação.** TST-AUDIO-01 e 02 cobrem expiração simulada e interrupção HTTP local. Falta repetir através do nginx com persistência real. [Limpeza](../../projects/utils/audioExtractions.js) · [Teste HTTP](../../projects/tests/audio-download.test.js)

## Anonimização de rostos · UC-F3-03

### DA-04 — Aplicar a anonimização como efeito ordenado no worker existente

**Contexto.** A posição do efeito altera os fotogramas que o detetor recebe. O resultado deve respeitar as restantes operações, o áudio e a duração após cortes e mudanças de velocidade.

**Alternativas.** Um worker exclusivo isolaria a carga de CPU, mas exigiria transferir um vídeo intermédio e coordenar progresso, falhas e limpeza. Uma operação isolada por vídeo perderia a aplicação automática a todo o projeto.

**Decisão.** O efeito `anonymize_faces` integra a sequência de efeitos por fotograma do worker atual. Aplica-se a todos os vídeos, sem `imgId`. O worker reduz o fotograma para deteção, com lado máximo de 640 píxeis, reescala as caixas e reutiliza-as nos dois fotogramas seguintes. Aplica a margem e o desfoque ou a pixelização na posição definida.

**Consequências.** Os efeitos contíguos podem partilhar a descodificação. A deteção periódica pode falhar com movimento rápido. A pré-visualização de um fotograma não garante cobertura completa. Um desvio superior a um segundo face à duração esperada impede a publicação da etapa.

**Requisitos.** REQ-F3-ANON-001 a 011 e 013 a 017.

**Verificação.** TST-ANON-04 a 08 e 11 a 15 cobrem ordem, reutilização, pré-visualização, áudio, duração e falhas. [Efeitos](../../Tools/video/effects.py) · [Testes](../../Tools/video/tests/test_face_anonymization.py)

### DA-05 — Distribuir o modelo YuNet com o código do worker

**Contexto.** A solução de PL2-G5 fornece o modelo ONNX. A integração precisa de uma versão identificável e de conseguir iniciar a deteção sem contactar um fornecedor externo.

**Alternativas.** Descarregar o modelo na primeira execução reduziria a imagem inicial, mas introduziria dependências de rede e de cache. Um volume atualizável permitiria mudar o modelo sem reconstruir o serviço, com risco de versões diferentes entre ambientes.

**Decisão.** A Fase 3 reutiliza o modelo de PL2-G5 e integra o detetor no worker da base oficial. A imagem inclui `face_detection_yunet_2023mar.onnx` pela cópia da pasta de vídeo. OpenCV carrega o ficheiro local.

**Consequências.** O modelo acompanha a versão do código. A imagem cresce e mudar o modelo exige reconstrução. O teste de carregamento comprova a disponibilidade local. A precisão com iluminação, ângulos e movimentos variados continua a exigir avaliação própria.

**Requisitos.** REQ-F3-ANON-005 e 017.

**Verificação.** TST-ANON-09 executa `test_yunet_model_loads`. [Imagem Docker](../../Tools/video/Dockerfile) · [Detetor](../../Tools/video/face_anonymization.py) · [Teste do modelo](../../Tools/video/tests/test_face_anonymization.py)

## Lote e quotas · Integração transversal

### DA-07 — Preservar o registo prévio do lote e a confirmação por execução

**Contexto.** A base oficial já registava todos os trabalhos antes da publicação. Um vídeo curto pode terminar enquanto outro ainda está a ser preparado. A Fase 3 tem de manter esta proteção com os novos efeitos.

**Alternativas.** Publicar cada trabalho assim que a fonte fica disponível diminui a espera inicial, mas a primeira resposta pode encontrar zero processos pendentes. Serializar todo o lote evita a corrida à custa de bloquear os restantes trabalhos.

**Decisão.** Projects filtra os efeitos por fonte e mantém a ordem. As imagens ignoram efeitos exclusivos de vídeo. A remoção dirige-se ao vídeo escolhido. Legendas e anonimização abrangem os vídeos do projeto. A extração de fotogramas permanece única e terminal. Só após registar todos os processos são enviados os trabalhos. A confirmação exige zero processos restantes e o token ainda ativo.

**Consequências.** A seleção de efeitos preserva os projetos mistos. O arranque espera pela preparação das fontes. Uma falha de registo permite remover os processos recém-criados antes do envio. Uma falha após publicação parcial ainda exige reconciliação.

**Requisitos.** REQ-F3-AUDIO-001 e 012. REQ-F3-ANON-001, 013, 014 e 016.

**Verificação.** Os testes simulam uma resposta imediata e uma falha de registo. [Lote](../../projects/tests/process-batch.test.js) · [Seleção por vídeo](../../projects/tests/video-pipeline.test.js) · [Confirmação](../../projects/controllers/project.js)

### DA-08 — Associar a reserva de quota ao autor e ao dia da operação

**Contexto.** Num projeto partilhado, o proprietário, o autor do processamento e o editor que cancela podem ser pessoas diferentes. O serviço users controla a quota diária do perfil free. O perfil premium não tem limite diário.

**Alternativas.** Debitar apenas após o sucesso permite iniciar trabalhos acima da quota. Devolver quota ao autor do cancelamento pode creditar a conta errada. Uma transação distribuída exigiria alterar ambos os serviços.

**Decisão.** A junção usa limites de quantidade e duração por perfil. O pipeline reserva o custo dos efeitos aplicáveis. A substituição e a extração reservam uma operação cada. Projects regista o autor e o dia UTC. Um cancelamento exige atualização de versão bem-sucedida antes do reembolso. No erro do worker de áudio, só o consumidor que elimina o processo solicita a devolução.

**Consequências.** A resposta duplicada não deve gerar outro crédito. Uma reserva de ontem não aumenta a quota de hoje. Se users perder a resposta a um reembolso, repetir sem uma chave de idempotência pode duplicar o crédito. Esta recuperação continua pendente.

**Requisitos.** REQ-F3-MERGE-002 a 005. REQ-F3-ANON-011 e 012. A regra de quota de áudio é transversal.

**Verificação.** TST-MERGE-01, TST-ANON-17 e TST-AUDIO-03. Os testes de reembolso simulam users. [Pipeline](../../projects/tests/pipeline-quota.test.js) · [Áudio](../../projects/tests/audio-quota.test.js)

## Resultados e notificações · Integração transversal

### DA-09 — Confirmar a chave do resultado antes de compensar um upload

**Contexto.** SeaweedFS guarda os bytes e MongoDB guarda os metadados. Uma falha ao receber a confirmação de escrita pode ocorrer depois de o registo já ter sido criado.

**Alternativas.** Eliminar o objeto imediatamente pode invalidar um resultado legítimo. Conservar todos os uploads incertos acumula ficheiros órfãos. Procurar só pelo nome ou pela fonte confunde resultados de execuções distintas.

**Decisão.** Após um upload de vídeo confirmado em `out`, projects tenta criar o Result. Se a escrita falhar, consulta proprietário, projeto e chave do objeto. Conserva o objeto se encontrar o registo e pede a eliminação apenas quando confirma a ausência. Se não conseguir concluir a consulta ou a remoção, tenta guardar um marcador fora da pasta da operação para nova tentativa.

**Consequências.** Os originais em `src` ficam fora da compensação. O mecanismo depende do volume e da possibilidade de escrever o marcador. Não cobre todas as falhas entre upload e registo, em particular quando não chega uma chave confirmada.

**Requisitos.** REQ-F3-MERGE-012 a 015. REQ-F3-AUDIO-012, 015 e 016. REQ-F3-ANON-013 e 014.

**Verificação.** TST-MERGE-08 cobre falhas simuladas e nova tentativa. A falha real dos dois serviços continua pendente. [Recuperação](../../projects/utils/videoResultStorage.js) · [Testes](../../projects/tests/video-result-storage.test.js)

### DA-10 — Distinguir o progresso do worker da conclusão da operação

**Contexto.** FFmpeg pode chegar a 100% antes de o resultado estar acessível. Uma atualização genérica do projeto não identifica qual das operações independentes terminou.

**Alternativas.** Consultar continuamente a biblioteca aumenta os pedidos e não serve para a extração, que não gera Result. Usar a percentagem como confirmação final pode abrir um resultado ainda indisponível.

**Decisão.** O worker publica progresso em `ws_queue` e responde a projects em `project_queue`. Nas operações independentes, o gateway Socket.IO associa `video-progress`, `video-operation-complete` e `video-operation-error` ao `operationId`. Projects sinaliza sucesso após registar o resultado ou o download. O lote mantém os eventos próprios de processamento.

**Consequências.** A interface pode distinguir trabalho em curso, cancelamento e resultado disponível. Uma desconexão pode ocultar o evento final. A extração permite consultar disponibilidade por HEAD. A recuperação geral de eventos perdidos e as métricas operacionais continuam em aberto.

**Requisitos.** REQ-F3-MERGE-014 e 016. REQ-F3-AUDIO-013 e 014.

**Verificação.** TST-MERGE-07 cobre a interface com eventos simulados. TST-AUDIO-02 verifica o transporte HTTP. Falta validar o percurso completo com o broker e a sessão reais. [Mensagens](../../projects/utils/project_msg.js) · [Socket.IO](../../wsGateway/index.js)
