# PictuRAS · Arquitetura e integração da Fase 3

[Relatório individual em PDF](doc-integracao.pdf) · [Texto em Typst](relatorio/conteudo.typ) · [Fontes em ZIP](src-doc-integracao.zip)

Para atualizar o PDF e o ZIP, executar `sh docs/fase3/gerar_relatorio.sh` na raiz do repositório. O ficheiro `relatorio.md` é o rascunho inicial e já não é usado na compilação.

[Consultar as cinco figuras em PDF, uma por página A4](diagramas.pdf) · [Matriz de requisitos e testes](../../FASE3_REVISED_REQUIREMENTS.md) · [Auditoria das origens](../../FASE3_ORIGIN_AUDIT.md)

As figuras descrevem o código local da Fase 3, incluindo as alterações ainda sem commit. A referência para distinguir componentes herdados e alterados é a base oficial `0523102`. Os IDs PL identificam as propostas originais das equipas. Os fluxos abaixo descrevem a integração neste repositório.

## Decisões arquiteturais

[Consultar as dez decisões](decisoes.md) · [PDF de cinco páginas](decisoes.pdf)

| Figura | Decisões relacionadas |
|---|---|
| Componentes | DA-04, DA-05, DA-09 e DA-10 |
| Junção | DA-01, DA-02, DA-08 e DA-09 |
| Áudio | DA-03, DA-06, DA-08 e DA-10 |
| Rostos | DA-04, DA-05 e DA-07 |
| Lote | DA-07 e DA-08 |

Para atualizar o PDF após editar o Markdown, executar `python3 -B docs/fase3/gerar_decisoes.py` na raiz. O [gerador](gerar_decisoes.py) usa pdfLaTeX e organiza duas decisões por página.

## 1. Componentes da edição de vídeo

![Serviços HTTP, filas, worker de vídeo e armazenamento](01-componentes.svg)

A integração reutiliza o worker de vídeo e as filas existentes. O azul identifica componentes alterados e o verde identifica módulos e modelos novos dentro desses componentes. As ligações a tracejado indicam dependências locais. O desenho omite serviços fora destes fluxos, como pagamentos.

| Canal | Conteúdo e responsabilidade |
|---|---|
| HTTP | O editor chama `/api-gateway/projects/{user}/{project}`. As sequências mostram os sufixos das rotas. O gateway valida o JWT e encaminha a identidade do autor. |
| RabbitMQ | `projects` publica em `video_queue`. O worker responde em `project_queue`. O progresso e as notificações passam por `ws_queue` e pelo gateway Socket.IO. As sequências abreviam estes intermediários. |
| Ficheiros | `projects` obtém URLs internas de `img_storage` e descarrega as fontes. O volume `image_data` permite ao worker ler e escrever ficheiros. As mensagens transportam caminhos e parâmetros. |
| Persistência | MongoDB mantém os projetos, processos, metadados dos resultados e extrações. SeaweedFS conserva os objetos. Na figura 3, «Persistência» agrupa esses recursos e o volume temporário. |

[PlantUML](01-componentes.puml) · [Serviços](../../docker-compose.yaml) · [Mensagens](../../projects/utils/project_msg.js) · [Worker](../../Tools/video/video.py) · [Eventos](../../wsGateway/index.js)

## 2. UC-F3-01 · Juntar vídeos

Origem PL3-G5/UC-VID-006. A operação é independente do pipeline. O perfil free admite 2 a 5 fontes e até 5 minutos no total. O premium admite 2 a 15 fontes e até 30 minutos. A ordem da seleção determina a sequência e a posição das faixas determina a correspondência do áudio.

![Junção com cancelamento e publicação condicionada](02-juncao.svg)

O cancelamento pode ocorrer enquanto o trabalho espera na fila ou durante a execução. O marcador local permite interromper FFmpeg. O estado persistido impede a publicação de um sucesso tardio mesmo que o marcador não seja lido. A transição para `finishing` impede novos cancelamentos. Se o upload for confirmado e o registo falhar, o serviço consulta a chave antes de eliminar um possível objeto órfão.

[PlantUML](02-juncao.puml) · [Seleção](../../projects/utils/videoMerge.js) · [Estados](../../projects/controllers/process.js) · [Concatenação](../../Tools/video/merge.py) · [Recuperação](../../projects/utils/videoResultStorage.js)

## 3. UC-F3-02 · Gerir áudio

Origem PL3-G5/UC-VID-007. A remoção ocupa uma posição no pipeline e só afeta o vídeo indicado por `imgId`. A substituição e a extração usam pedidos independentes. Cada ação conta como uma operação para o vídeo escolhido.

![Alternativas de remoção, substituição e extração com download autenticado](03-audio.svg)

A substituição conserva a duração do vídeo e corta ou completa o áudio com silêncio. A extração usa a primeira faixa e cria um M4A temporário. O cliente pode consultar a disponibilidade por HEAD. O GET transmite o ficheiro se o autor, o projeto, a operação e o prazo forem válidos. O fim do envio pelo servidor pode anteceder a gravação no dispositivo. Uma nova tentativa depende de o registo e o ficheiro ainda existirem.

[PlantUML](03-audio.puml) · [Gateway](../../apiGateway/routes/projects.js) · [Substituição](../../Tools/video/audio_replace.py) · [Extração](../../Tools/video/audio_extract.py) · [Expiração](../../projects/utils/audioExtractions.js)

## 4. UC-F3-03 · Anonimizar rostos

Origem PL2-G5/UC-VID-004. O vídeo selecionado serve para pré-visualizar o efeito. Aplicar inclui todos os vídeos do projeto. As imagens ignoram esta etapa. A figura detalha a execução sem extração terminal de fotogramas.

![Pré-visualização, deteção periódica, aplicação do efeito e validação da duração](04-rostos.svg)

O modelo pode falhar deteções, sobretudo com movimento entre fotogramas. A pré-visualização de um fotograma não comprova a cobertura do vídeo completo. É necessário rever a saída antes de a partilhar. Quando `extract_frames` encerra o pipeline, a pré-visualização passa a ser uma folha de contactos e a execução completa produz imagens.

[PlantUML](04-rostos.puml) · [YuNet](../../Tools/video/face_anonymization.py) · [Efeitos](../../Tools/video/effects.py) · [Etapas e pré-visualização](../../Tools/video/video_processor.py)

## 5. Pipeline e lote

![Atividade do lote com seleção por fonte, registo prévio e confirmação por token](05-lote.svg)

O ramo após a publicação representa cada trabalho elegível. O registo prévio evita que um worker rápido conclua o lote enquanto ainda se preparam os restantes pedidos. As legendas e a anonimização aplicam-se a todos os vídeos. A extração de fotogramas é única e terminal. A confirmação condicionada ao token ativo impede que uma resposta de uma execução anterior substitua a atual.

O desenho resume o percurso normal e as recusas antes do envio. Uma falha após publicação parcial do lote ainda exige reconciliação. Os testes com serviços simulados e as validações pendentes estão na [checklist](../../FASE3_NEXT_STEPS.md).

[PlantUML](05-lote.puml) · [Seleção de efeitos](../../projects/utils/video.js) · [Preparação do lote](../../projects/utils/processBatch.js) · [Orquestração](../../projects/routes/projects.js) · [Confirmação](../../projects/controllers/project.js)

## Regenerar as figuras

Editar os ficheiros `.puml` e o [estilo comum](estilo.iuml). O [script](gerar.sh) usa Java, PlantUML, Graphviz, rsvg-convert e pdfLaTeX. A partir da raiz do repositório, indicar o caminho absoluto do JAR local. A versão usada foi 1.2025.4.

```sh
PLANTUML_JAR=/caminho/para/plantuml.jar sh docs/fase3/gerar.sh
```
