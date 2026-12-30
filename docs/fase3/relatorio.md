# PictuRAS · Integração de ferramentas de vídeo

**Fase 3 · Relatório individual · Versão de trabalho**

Aluno e número a preencher. Versão de entrega a fixar após a validação final.  
Base oficial `052310226c51fa57a17101c7bd1ad795674aac95`.

## 1. Introdução

Um editor que prepare uma entrevista pode querer juntar excertos, retirar uma conversa captada por engano e ocultar rostos antes da publicação. Estas tarefas envolvem três seleções diferentes de conteúdos. A junção depende da ordem de vários vídeos, a gestão de áudio incide sobre um vídeo e a anonimização aplica-se aos vídeos do projeto. Esta diferença orientou a integração no modelo de processamento em lote do PictuRAS.

## 2. Escolha e origem

| Caso revisto | Origem | Integração realizada |
|---|---|---|
| UC-F3-01 · Juntar vídeos | PL3-G5/UC-VID-006 | Adaptação das regras de seleção e normalização à execução de uma tarefa única no worker de vídeo. |
| UC-F3-02 · Gerir áudio | PL3-G5/UC-VID-007 | Separação das três ações do MVP segundo o destino do resultado. A remoção integra o pipeline, a substituição cria outro vídeo e a extração dá origem a um download temporário. |
| UC-F3-03 · Anonimizar rostos | PL2-G5/UC-VID-004 | Reutilização do modelo YuNet e integração da deteção no processamento ordenado de fotogramas. |

As três funcionalidades estão implementadas. A [auditoria das origens](../../FASE3_ORIGIN_AUDIT.md) identifica os materiais consultados e a [comparação com a base](../../FASE3_IMPLEMENTACAO.md) descreve as alterações por componente.

## 3. Requisitos revistos

A junção deve produzir um novo MP4 sem alterar as fontes. Aceita entre dois e cinco vídeos até cinco minutos no perfil free e até quinze vídeos e trinta minutos no premium. Uma fonte sem áudio deve manter a duração do respetivo segmento através de silêncio.

Na substituição, omitir o início equivale a começar no segundo zero. Um fim igual a zero torna o intervalo vazio e deve ser rejeitado antes da reserva de quota. Só o worker conhece a duração real da faixa. Na extração, o ficheiro M4A fica disponível durante uma hora ou até à primeira transferência completa.

A anonimização aceita desfoque ou pixelização, força de 1 a 10 e margem de 0 a 100%. A pré-visualização apresenta um fotograma. Uma imagem do mesmo projeto deve continuar a receber os efeitos visuais comuns sem passar pelo detetor. Os [critérios de aceitação](../../FASE3_REVISED_REQUIREMENTS.md) incluem a preservação do áudio e a tolerância de um segundo na duração do vídeo.

## 4. Arquitetura e integração

![Componentes da solução](01-componentes.svg)

Uma junção de três fontes produz um resultado. Executá-la uma vez por elemento do lote perderia a relação entre as fontes. Por isso, o serviço projects envia a seleção ordenada numa tarefa independente (DA-01). O cancelamento e a publicação são coordenados no MongoDB (DA-02).

![Sequência da junção](02-juncao.svg)

No pipeline, projects determina os efeitos aplicáveis a cada elemento e regista os processos antes do envio (DA-07). A reserva fica associada ao editor que iniciou o trabalho e ao dia da operação (DA-08). Esta associação permite identificar quem deve receber a devolução quando outro editor cancela o lote. As [decisões arquiteturais](decisoes.md) documentam as alternativas e consequências.

## 5. Preparação para produção

Um erro na junção pode destruir uma entrada se o caminho temporário apontar para essa entrada. O worker verifica os caminhos e a identidade dos ficheiros antes de analisar as fontes. Para a publicação remota, uma falha de confirmação exige consultar a chave do resultado antes de remover o objeto (DA-09).

Continuam por validar a concorrência entre reservas reais, a recuperação após reinício e as falhas de persistência com MongoDB e SeaweedFS. A deteção de rostos pode falhar, em particular quando há movimento entre deteções. A revisão do vídeo completo continua necessária antes da partilha.

## 6. Implementação assistida por IA

Nesta etapa, o Codex (GPT-6) seguiu as convenções de `AGENTS.md`. A partir do pedido de validar lotes mistos e quotas sem Docker, isolou a regra de admissão do serviço users, escreveu testes com a contagem real de projects e preparou este rascunho. Um limite desta abordagem é que duas reservas concorrentes podem observar o mesmo saldo. Os testes locais avaliam uma decisão de cada vez.

Falta completar o registo das sessões anteriores e identificar as verificações e alterações realizadas pessoalmente pelo aluno.

## 7. Testes e rastreabilidade

O caso TST-ANON-18 usa uma fotografia e dois vídeos. O brilho aplica-se aos três elementos. A anonimização aplica-se aos dois vídeos e a remoção de áudio apenas ao vídeo A. Assim, A recebe três efeitos e B recebe dois. O brilho da fotografia é uma operação básica de imagem e fica fora da quota de vídeo.

| Perfil e saldo | Resultado observado para cinco operações |
|---|---|
| Free, limite 5, nenhuma usada | Aceite |
| Free, limite 5, uma usada | Recusado |
| Free, limite 6, uma usada | Aceite |
| Premium, com utilização igual ao limite free | Aceite |
| Anónimo | Recusado |

| Requisito | Componente | Teste | Evidência local |
|---|---|---|---|
| REQ-F3-MERGE-013 | Worker de junção | TST-MERGE-11 | Passaram os quatro casos de colisão de caminhos. |
| REQ-F3-AUDIO-007 | projects e worker de áudio | TST-AUDIO-05 | API e worker rejeitaram intervalos vazios. |
| REQ-F3-ANON-011, 012 e 016 | projects e users | TST-ANON-18 | Cinco testes passaram com cada um dos limites 5 e 6. |

A execução local usou Node.js 24.22.1 e pytest. Passaram ainda cinco testes de regressão do pipeline e da extração de fotogramas. A admissão por perfil foi verificada em memória. O teste não observa a escrita de contadores no MongoDB nem o envio de mensagens. A [matriz completa](../../FASE3_REVISED_REQUIREMENTS.md) distingue os resultados por ambiente.

## 8. Conclusão provisória

A unidade de trabalho determina a forma de integrar cada ferramenta e o custo do lote. No exemplo medido, multiplicar três efeitos por três elementos daria nove operações em vez das cinco aplicáveis. A próxima verificação consiste em observar se o saldo persiste corretamente quando dois pedidos disputam as últimas operações disponíveis.

## Anexo · Reprodução local

Na raiz do repositório, com Node.js 22 ou 24, executar em ambiente compatível com POSIX

```sh
FREE_DAILY_OP=5 node --test tests/mixed-quota.test.js
FREE_DAILY_OP=6 node --test tests/mixed-quota.test.js
node --test projects/tests/video-pipeline.test.js projects/tests/frame-extraction.test.js
```

O [README](../../README.md) descreve o arranque da aplicação e as dependências do worker.
