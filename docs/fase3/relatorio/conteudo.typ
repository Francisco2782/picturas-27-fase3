#import "template.typ": tabela
= Introdução

Um editor que prepare uma entrevista pode querer juntar excertos, retirar uma conversa captada por engano e ocultar rostos antes da publicação. Estas tarefas envolvem três seleções diferentes de conteúdos. A junção depende da ordem de vários vídeos, a gestão de áudio incide sobre um vídeo e a anonimização aplica-se aos vídeos do projeto. Esta diferença orientou a integração no modelo de processamento em lote do PictuRAS.

== Ponto de partida

A base oficial já permitia aplicar efeitos a um lote, gerar legendas e extrair fotogramas. O serviço `projects` enviava ao worker uma mensagem por vídeo com a sequência de efeitos a executar. Este contrato permitia acrescentar um efeito visual, mas deixava duas questões em aberto. Como representar uma operação que reúne várias fontes num único resultado? E como entregar um ficheiro que deve desaparecer depois de descarregado?

== Âmbito da integração

A revisão incide sobre a seleção dos conteúdos, a duração dos ficheiros temporários e a contabilização do trabalho. Os capítulos seguintes identificam as propostas de origem e os critérios de aceitação, explicam as decisões de arquitetura e apresentam a evidência disponível. A validação distingue os ensaios locais das verificações que exigem os serviços em execução.

= Escolha e origem

#figure(
  tabela(colunas: (1.1fr, 1fr, 2fr),
    [Caso revisto], [Origem], [Integração realizada],
    [UC-F3-01 · Juntar vídeos], [PL3-G5/UC-VID-006], [Adaptação das regras de seleção e normalização à execução de uma tarefa única no worker de vídeo.],
    [UC-F3-02 · Gerir áudio], [PL3-G5/UC-VID-007], [Separação das três ações do MVP segundo o destino do resultado. A remoção integra o pipeline, a substituição cria outro vídeo e a extração dá origem a um download temporário.],
    [UC-F3-03 · Anonimizar rostos], [PL2-G5/UC-VID-004], [Reutilização do modelo YuNet e integração da deteção no processamento ordenado de fotogramas.],
  ), kind: table, caption: [Origem e adaptação das funcionalidades.],
)

== O que mudou face aos protótipos

*Junção.* Para quem monta uma entrevista, a ordem de gravação pode diferir da ordem narrativa. Mantiveram-se os limites por perfil e a normalização com FFmpeg propostos pelo PL3-G5. Na integração, a seleção ordenada segue numa única mensagem para a fila de vídeo existente. O editor pode assim juntar os originais sem alterar a sequência de efeitos guardada no projeto.

*Áudio.* Um editor pode retirar uma conversa de um excerto e conservar o som ambiente dos restantes. O PL3-G5 tratava o áudio num worker próprio. A Fase 3 distribui a validação entre `projects` e o worker de vídeo existente. Só a remoção fica guardada no pipeline. A substituição exige uma entrada externa e a extração entrega um ficheiro temporário, pelo que ambas são pedidos independentes.

*Rostos.* A pessoa filmada pode aparecer em vários excertos. Aplicar a operação ao projeto evita que o editor tenha de selecionar cada vídeo. Do PL2-G5 reutilizou-se o ficheiro do modelo YuNet. A lógica de deteção foi reimplementada para receber o fotograma no ponto escolhido do pipeline. Um corte espacial anterior pode, por exemplo, excluir da deteção uma pessoa que deixou de estar visível.

A auditoria em `FASE3_ORIGIN_AUDIT.md` identifica as fontes de cada equipa. O ficheiro `FASE3_IMPLEMENTACAO.md` descreve as alterações face à base oficial.

= Requisitos revistos

== UC-F3-01 · Juntar vídeos

O editor seleciona originais do mesmo projeto e indica a sequência. A validação considera em conjunto o número de vídeos e a soma das durações. Para o perfil free aceitam-se 2 a 5 vídeos até 300 segundos. Para premium aceitam-se 2 a 15 até 1800 segundos. A junção dispensa reserva de quota diária.

Se o editor pedir B seguido de A, o novo MP4 deve começar por B, mesmo que A tenha sido carregado primeiro. Se B tiver duas faixas sonoras e A apenas uma, a segunda faixa deve conter silêncio durante A. A correspondência é feita pela posição, pelo que o idioma pode variar entre segmentos. Um erro de descodificação deve preservar as fontes e impedir o acesso a um resultado parcial.

== UC-F3-02 · Gerir áudio

#figure(
  tabela(colunas: (0.75fr, 1.65fr, 1.6fr),
    [Ação], [Condição de aceitação], [Resultado esperado],
    [Remover], [O vídeo selecionado tem áudio.], [Novo MP4 sem faixa sonora. Os restantes vídeos mantêm o som.],
    [Substituir], [A primeira faixa é descodificável e o intervalo é válido.], [Novo MP4 com AAC. O excesso é cortado e o tempo em falta é preenchido com silêncio.],
    [Extrair], [Existe uma faixa e o pedido de transferência está autorizado.], [M4A com a primeira faixa em AAC, sem entrada na biblioteca de resultados.],
  ), kind: table, caption: [Critérios de aceitação das ações de áudio.],
)

Na substituição, omitir o início equivale a começar no segundo zero. Um fim igual a zero deve ser rejeitado antes da reserva de quota. Na extração, uma transferência interrompida permite nova tentativa até expirar o prazo de uma hora. Uma transferência completa elimina o ficheiro.

== UC-F3-03 · Anonimizar rostos

O editor escolhe desfoque ou pixelização, força de 1 a 10 e margem de 0 a 100%. O efeito aplica-se a cada vídeo e preserva o áudio existente nessa etapa. As imagens mantêm os efeitos comuns. O perfil free consome uma operação por vídeo anonimizado. O premium pode exceder o limite diário do perfil free.

A referência para validar a duração é o vídeo após os cortes e as mudanças de velocidade. Se um excerto de 20 segundos for reproduzido ao dobro da velocidade, esperam-se 10 segundos. Uma saída de 12 segundos deve ser rejeitada por exceder a tolerância de um segundo. A pré-visualização mostra apenas um fotograma e a deteção pode falhar.

= Arquitetura e integração

== Responsabilidades dos componentes

A Fase 3 mantém a separação entre coordenação e processamento. O serviço `projects` valida a seleção, reserva as operações aplicáveis em `users` e regista o trabalho. O worker lê os ficheiros no volume partilhado e executa as operações de vídeo. A fila `video_queue` transporta os parâmetros e os caminhos dos ficheiros. Esta escolha permite reutilizar a infraestrutura existente, mas uma junção demorada ocupa o mesmo worker que serve as pré-visualizações.

#figure(image("images/01-componentes.svg", width: 85%), caption: [Componentes e fronteiras dos serviços do PictuRAS.])

#pagebreak()
== Junção de vídeos · UC-F3-01

*DA-01 · Uma tarefa por seleção.* Um efeito terminal teria de esperar pelos restantes vídeos do lote e decidir se usava originais ou resultados editados. A rota de junção recebe a ordem explícita e envia os originais numa única mensagem, no campo `mergeSources`. O pipeline do projeto permanece disponível para a próxima edição.

*DA-02 · Cancelamento durante a execução.* Um marcador no volume pode chegar depois de o worker terminar. Para resolver essa corrida, `projects` usa o identificador da mensagem como `operationId` e coordena as transições de `Process` no MongoDB. Se o cancelamento for aceite primeiro, o serviço descarta uma resposta tardia de sucesso. Quando a operação já entrou em `finishing`, deixa de aceitar cancelamentos.

#figure(image("images/02-juncao.svg", width: 100%), caption: [Seleção ordenada, cancelamento e publicação da junção.])

#pagebreak()
== Gestão de áudio · UC-F3-02

*DA-03 · Duração das entradas.* Guardar o ficheiro de substituição no pipeline obrigaria a conservá-lo entre execuções. A remoção precisa apenas de `imgId` e pode ser repetida. Para a substituição, `projects` valida a extensão, o tamanho e o intervalo, e prepara uma pasta por operação. O worker usa ffprobe para confirmar que a primeira faixa contém áudio utilizável e que o intervalo cabe na sua duração.

*DA-06 · Transferência temporária.* Guardar a extração como `Result` tornaria permanente um ficheiro destinado a uma única transferência. O registo `AudioExtraction` associa o M4A ao projeto, ao proprietário, ao autor e ao prazo de validade. Um pedido `HEAD` permite consultar a disponibilidade sem consumir o ficheiro. Durante o `GET`, o gateway propaga a interrupção para que o serviço possa distinguir uma tentativa interrompida de uma entrega completa.

#figure(image("images/03-audio.svg", width: 100%), caption: [Percursos da remoção, substituição e extração de áudio.])

#pagebreak()
== Anonimização de rostos · UC-F3-03

*DA-04 · Posição no pipeline.* Um serviço separado exigiria transferir um vídeo intermédio. No worker atual, os efeitos contíguos partilham a descodificação. O detetor recebe uma cópia com lado máximo de 640 píxeis. O worker reescala as caixas e reutiliza-as nos dois fotogramas seguintes. Esta economia de processamento pode deixar um rosto em movimento fora da caixa.

*DA-05 · Modelo local.* A imagem Docker inclui o modelo YuNet do PL2-G5. O OpenCV carrega o ficheiro local sem depender de uma transferência no arranque. Atualizar o modelo exige reconstruir a imagem e repetir os testes de deteção.

#figure(image("images/04-rostos.svg", width: 84%), caption: [Deteção e aplicação do efeito na sequência de fotogramas.])

#pagebreak()
== Execução de lotes mistos

*DA-07 · Registo antes do envio.* Se o primeiro vídeo terminasse antes do registo do segundo, a ausência de processos pendentes poderia indicar uma conclusão prematura. O serviço regista todo o lote antes do primeiro envio. Só confirma a execução quando já não há processos pendentes e o identificador da execução continua ativo. Assim, uma resposta antiga não confirma uma edição posterior.

#figure(image("images/05-lote.svg", height: 17.6cm), caption: [Seleção de efeitos e confirmação do lote.])

#pagebreak()
== Quotas, persistência e comunicação com o editor

*DA-08 · Atribuição da reserva.* Num projeto partilhado, o proprietário, quem inicia o processamento e quem o cancela podem ser três pessoas diferentes. Devolver a quota ao utilizador que cancela creditaria a conta errada. Por isso, `projects` guarda o autor da reserva e o dia UTC. Um cancelamento só dá origem a uma devolução depois de confirmada a atualização da versão do projeto. Uma reserva de um dia anterior não aumenta o saldo do dia seguinte.

#figure(
  tabela(colunas: (1.2fr, 2fr),
    [Operação], [Regra aplicada],
    [Junção], [Limites de quantidade e duração por perfil, sem reserva diária.],
    [Pipeline de vídeo], [Uma operação por efeito aplicável a cada vídeo. A remoção conta apenas no vídeo selecionado.],
    [Substituição ou extração], [Uma operação por pedido. Em caso de erro do worker, só o consumidor que elimina o processo solicita a devolução.],
  ), kind: table, caption: [Critérios de contabilização no serviço de projetos.],
)

*DA-09 · Falha após o envio para armazenamento.* A gravação do objeto em `out` e a criação do registo `Result` ocorrem em sistemas distintos. Se o MongoDB gravar o registo e a resposta se perder, apagar imediatamente o objeto deixaria um resultado sem ficheiro. O serviço consulta o proprietário, o projeto e a chave do objeto antes de decidir.

Quando encontra o registo, conserva o objeto. Quando confirma a ausência, solicita a eliminação. Se a consulta ou a eliminação falhar, tenta guardar um marcador fora da pasta da operação para repetir a limpeza. Uma indisponibilidade simultânea do armazenamento e do volume local pode impedir essa recuperação.

*DA-10 · Conclusão observável.* A barra de progresso pode atingir 100% enquanto o resultado ainda está a ser guardado. O worker envia o progresso para `ws_queue` e a resposta para `project_queue`. Nas operações independentes, a interface associa os eventos pelo `operationId` e aguarda a confirmação de `projects` antes de disponibilizar o resultado ou a transferência. Uma falha de registo pode, portanto, produzir um evento de erro mesmo depois de concluída a codificação.

= Preparação para produção

== Configuração e instalação

O ficheiro `docker-compose.yaml` define os limites de entrada por vídeo. Estes valores condicionam o carregamento de cada fonte. A junção aplica ainda os limites agregados do capítulo 3. Por exemplo, um vídeo de 90 segundos excede o limite de carregamento free, mesmo que a seleção completa tenha menos de cinco minutos.

#figure(
  tabela(colunas: (1.55fr, 1fr, 1fr),
    [Parâmetro], [Free], [Premium],
    [Duração por vídeo], [60 segundos], [600 segundos],
    [Tamanho por vídeo], [100 MB], [1024 MB],
    [Operações diárias], [5], [Sem limite],
  ), kind: table, caption: [Valores configurados nos serviços projects e users.],
)

O serviço `projects` lê as variáveis com os prefixos `VIDEO_FREE_` e `VIDEO_PREMIUM_`. O serviço `users` aplica `FREE_DAILY_OP`. Na instalação local, a partir da raiz do repositório, executa-se `docker compose up -d --build`. Ao atualizar o frontend, reinicia-se o nginx para renovar a resolução do serviço. Uma alteração ao modelo YuNet exige reconstruir `video_tool`. O volume `image_data` deve permanecer acessível ao worker e ao serviço de projetos.

== Falhas e recuperação

Antes de iniciar o FFmpeg, o worker verifica se o destino ou o temporário da junção coincide com uma entrada, incluindo por ligação física ou simbólica. A verificação protege os originais mesmo quando dois caminhos diferentes identificam o mesmo ficheiro.

O prazo de uma hora limita o acesso ao áudio extraído. A remoção física pode ocorrer mais tarde. Quando estabelece ligação ao MongoDB, `projects` procura extrações expiradas e retoma as limpezas de vídeo pendentes. Repete ambas as tarefas a cada minuto. Se o disco estiver indisponível, a eliminação pode exigir várias tentativas. Os registos com os prefixos `[audio-extraction]` e `[video-result]` permitem localizar estas falhas nos logs de `projects`.

== Condições para exploração em produção

A configuração local ainda contém credenciais no repositório e aceita certificados internos sem verificar a sua validade. Antes de uma instalação pública, é necessário substituir essas credenciais, fornecê-las por configuração segura e renovar os certificados com validação da cadeia de confiança.

Um único worker partilha a capacidade entre junções, pré-visualizações e deteção de rostos. Falta medir a espera em fila e o espaço ocupado por operações simultâneas. Para validar a recuperação, é necessário interromper o worker durante uma junção e confirmar, após o reinício, que os originais permanecem intactos e que a repetição da mensagem produz no máximo um resultado. Continua também por testar a disputa das últimas operações diárias por dois pedidos concorrentes.

= Implementação assistida por IA

Nesta etapa, o Codex (GPT-6) seguiu as convenções de `AGENTS.md`. A partir do pedido de validar lotes mistos e quotas sem Docker, isolou a regra de admissão do serviço users, escreveu testes com a contagem real de projects e preparou este rascunho. Um limite desta abordagem é que duas reservas concorrentes podem observar o mesmo saldo. Os testes locais avaliam uma decisão de cada vez.

O aluno verificou os fluxos na interface e comunicou a falha de junção de um MOV com um MP4. A presença de uma faixa AAC no resultado, por si só, não demonstrava a preservação de todas as faixas. O diagnóstico com ffprobe revelou uma segunda faixa APAC que o FFmpeg 7.1.6 não conseguia descodificar. O agente adaptou a seleção de faixas e repetiu a junção nas duas ordens. O aluno confirmou a reprodução do som. A faixa espacial permanece apenas no original.

Falta completar o registo das sessões anteriores e identificar as alterações realizadas pessoalmente pelo aluno.

= Testes e rastreabilidade

O caso TST-ANON-18 usa uma fotografia e dois vídeos. O brilho aplica-se aos três elementos. A anonimização aplica-se aos dois vídeos e a remoção de áudio apenas ao vídeo A. Assim, A recebe três efeitos e B recebe dois. O brilho da fotografia é uma operação básica de imagem e fica fora da quota de vídeo.

#figure(
  tabela(colunas: (1.25fr, 1fr),
    [Perfil e saldo], [Resultado observado para cinco operações],
    [Free, limite 5, nenhuma usada], [Aceite],
    [Free, limite 5, uma usada], [Recusado],
    [Free, limite 6, uma usada], [Aceite],
    [Premium, com utilização igual ao limite free], [Aceite],
    [Anónimo], [Recusado],
  ), kind: table, caption: [Admissão do lote misto por perfil.],
)

#figure(
  tabela(colunas: (1fr, 1fr, 1fr, 1.6fr),
    [Requisito], [Componente], [Teste], [Evidência local],
    [REQ-F3-MERGE-013], [Worker de junção], [TST-MERGE-11], [Passaram os quatro casos de colisão de caminhos.],
    [REQ-F3-AUDIO-007], [projects e worker de áudio], [TST-AUDIO-05], [API e worker rejeitaram intervalos vazios.],
    [REQ-F3-ANON-011, 012 e 016], [projects e users], [TST-ANON-18], [Cinco testes passaram com cada um dos limites 5 e 6.],
  ), kind: table, caption: [Rastreabilidade dos testes locais.],
)

A execução local usou Node.js 24.22.1 e pytest. Passaram ainda cinco testes de regressão do pipeline e da extração de fotogramas. A admissão por perfil foi verificada em memória. O teste não observa a escrita de contadores no MongoDB nem o envio de mensagens. A matriz em `FASE3_REVISED_REQUIREMENTS.md` distingue os resultados por ambiente.

Com Node.js 22, passaram ainda 12 testes de recuperação. Quatro verificaram a expiração e limpeza do áudio (TST-AUDIO-01), um verificou a devolução de quota perante respostas repetidas (TST-AUDIO-03) e sete cobriram a persistência de resultados (TST-MERGE-08). As falhas de MongoDB e de armazenamento foram simuladas.

#pagebreak()
== Validação na interface

O aluno confirmou 13 dos 15 cenários propostos. Os dois restantes ficaram por executar na interface. A contagem agrupa ações relacionadas, como remover, substituir e extrair áudio, num único cenário.

#figure(
  tabela(colunas: (1fr, 2.7fr, 0.8fr),
    [Teste], [Verificações confirmadas pelo aluno], [Cobertura],
    [TST-MAN-01], [Inversão da ordem, resoluções diferentes, cancelamento e preservação dos originais e do som audível.], [4 de 4],
    [TST-MAN-02], [Remoção, substituição e extração de áudio, faixas mais curtas e mais longas, resultados e transferências.], [3 de 3],
    [TST-MAN-03], [Desfoque e pixelização, ajuste da intensidade e da margem, pré-visualização e combinação com outros efeitos.], [4 de 4],
    [TST-MAN-04], [Projeto com imagens e vídeos e limites do perfil free.], [2 de 4],
  ), kind: table, caption: [Cenários manuais por funcionalidade e integração.],
)

== Falhas e repetição de operações

*Ficheiro corrompido.* No contentor de `projects`, a função `probeVideoBuffer` rejeitou a amostra `samples/video/corrupted.mp4`. Falta verificar a mensagem apresentada pelo navegador e confirmar que a lista de vídeos permanece inalterada.

*Processamentos consecutivos.* No mesmo processo Python, o worker juntou dois vídeos sintéticos de um segundo, primeiro vermelho e depois azul. A segunda execução inverteu a ordem. A leitura de um fotograma a 0,5 e a 1,5 segundos de cada resultado confirmou as duas sequências. Ambas atingiram 100% e a pasta continha apenas as duas entradas e as duas saídas. Falta repetir o ensaio na interface para avaliar os estados do projeto e a contabilização da quota.

*Limitação de áudio.* O requisito REQ-F3-MERGE-010 ficou parcialmente satisfeito no caso APAC. A junção preservou a mistura AAC e omitiu a faixa espacial incompatível. Após a correção, passaram os 26 testes de junção, incluindo os quatro casos de seleção de faixas de TST-MERGE-12.

= Conclusão provisória

A unidade de trabalho determina a forma de integrar cada ferramenta e o custo do lote. No exemplo medido, multiplicar três efeitos por três elementos daria nove operações em vez das cinco aplicáveis. A próxima verificação consiste em observar se o saldo persiste corretamente quando dois pedidos disputam as últimas operações disponíveis.

= Anexo · Reprodução local

Na raiz do repositório, com Node.js 22 ou 24, executar em ambiente compatível com POSIX

```sh
FREE_DAILY_OP=5 node --test tests/mixed-quota.test.js
FREE_DAILY_OP=6 node --test tests/mixed-quota.test.js
node --test projects/tests/video-pipeline.test.js projects/tests/frame-extraction.test.js
```

O ficheiro `README.md` do projeto descreve o arranque da aplicação e as dependências do worker.
