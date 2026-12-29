# PictuRAS — alterações desde o fork

A comparação inclui o estado local da Fase 3, incluindo alterações ainda sem commit.
A [auditoria das origens](FASE3_ORIGIN_AUDIT.md) identifica a base oficial
`052310226c51fa57a17101c7bd1ad795674aac95`. O primeiro commit próprio é `6f8b627`.
A pasta `picturas-27-fase1/` contém material de referência das equipas.

Ver [componentes, sequências e lote](docs/fase3/README.md) ou [abrir o PDF](docs/fase3/diagramas.pdf).

[Decisões arquiteturais](docs/fase3/decisoes.md) · [PDF para o relatório](docs/fase3/decisoes.pdf)

## O que já existia

A base já permitia gerir contas, planos e projetos, carregar imagens e vídeos, aplicar
efeitos por lote, cortar vídeos no tempo, alterar a velocidade, gerar legendas automáticas
com Faster-Whisper e extrair fotogramas. Já incluía o editor Next.js, serviços Express,
MongoDB, SeaweedFS, RabbitMQ, Socket.IO, Docker Compose e um worker Python de vídeo com FFmpeg.

## Funcionalidades integradas

| Caso revisto | Origem | Âmbito e resultado |
|---|---|---|
| UC-F3-01 — Juntar vídeos | PL3-G5/UC-VID-006 | Vários vídeos escolhidos pelo utilizador, um novo MP4 |
| UC-F3-02 — Gerir áudio | PL3-G5/UC-VID-007 | Um vídeo selecionado, com remoção, substituição ou extração |
| UC-F3-03 — Anonimizar rostos | PL2-G5/UC-VID-004 | Todos os vídeos do projeto, um resultado por vídeo |

### Juntar vídeos

- A interface permite selecionar e reordenar fontes. A junção é uma operação independente.
- O serviço de projetos valida o perfil, os IDs, a pertença ao projeto, a ausência de duplicados, os metadados e a duração total.
- O perfil gratuito admite 2 a 5 vídeos até 5 minutos no total. O premium admite 2 a 15 até 30 minutos. Continuam a aplicar-se os limites individuais de upload.
- O worker verifica as fontes com ffprobe. O FFmpeg uniformiza a cadência e a resolução, preserva as proporções com margens e concatena na ordem indicada.
- Combina as faixas de áudio pela posição em cada vídeo, converte cada faixa para estéreo a 48 kHz e cria silêncio onde falta áudio. Produz `merged.mp4` em H.264/AAC e preserva os originais.
- O worker usa as dimensões após rotação e verifica a presença de áudio e a duração do vídeo (tolerância de um segundo) no MP4 temporário antes da publicação local. O serviço de projetos limpa as cópias das fontes após a resposta.
- O autor pode cancelar uma junção em fila ou em execução através de **Cancel merge**. O worker interrompe o FFmpeg. O servidor rejeita a publicação de respostas tardias depois de aceitar o cancelamento. Quando a gravação já começou, o pedido é recusado com HTTP 409.
- O editor bloqueia envios repetidos enquanto acompanha a operação. O HTTP 409 indica processamento em curso. A confirmação do armazenamento abre a grelha de resultados.

Código principal em [videoMerge.js](projects/utils/videoMerge.js), [merge.py](Tools/video/merge.py) e [merge-videos-tool.tsx](frontend/components/toolbar/merge-videos-tool.tsx).

### Gerir áudio

- **Remover** integra o pipeline através de `remove_audio` e `imgId`. Rejeita fontes sem áudio. Quando a remoção é a única edição e o formato é compatível, copia o vídeo sem o recodificar. O resultado é um MP4 sem faixa sonora.
- **Substituir** aceita MP3, M4A, AAC ou a primeira faixa de um MP4, MOV ou WebM. Permite indicar início e fim. Corta o excesso ou acrescenta silêncio até à duração do vídeo e guarda um novo MP4 com áudio AAC.
- **Extrair** produz um M4A/AAC da primeira faixa, sem criar um resultado na biblioteca. O download autenticado permite consultar a disponibilidade. O serviço remove o temporário após entrega ou expiração de uma hora.
- Substituição e extração são operações independentes com reserva de uma operação e tratamento de falhas de preparação. A interface de substituição oferece seletor, arrastar e largar, nome do ficheiro, validação, reposição e gravação. O botão lateral apresenta apenas o ícone de envio.
- O serviço valida extensão, tamanho e intervalos. O worker verifica o conteúdo e as faixas com ffprobe. A validação do conteúdo acontece após o envio para a fila.

Código em [videoAudio.js](projects/utils/videoAudio.js), [audioExtractions.js](projects/utils/audioExtractions.js), [audio_replace.py](Tools/video/audio_replace.py), [audio_extract.py](Tools/video/audio_extract.py) e [video_processor.py](Tools/video/video_processor.py).

### Anonimizar rostos

- Efeito ordenado `anonymize_faces`, exclusivo de vídeo. A seleção de um vídeo determina a pré-visualização. Aplicar processa todos os vídeos do projeto.
- OpenCV e modelo YuNet ONNX local. Deteção a cada três fotogramas, com reutilização das caixas nos dois seguintes. O lado maior da imagem de deteção fica limitado a 640 píxeis.
- Desfoque ou pixelização, intensidade de 1 a 10 e margem de 0 a 100%. A pré-visualização devolve um fotograma PNG.
- Mantém o áudio salvo edição explícita. Valida a duração do vídeo após corte e velocidade, com tolerância de um segundo, antes de publicar o resultado. Falhas de validação preservam o destino anterior.
- A deteção pode falhar. É necessário rever o vídeo antes de o partilhar.

Código em [face_anonymization.py](Tools/video/face_anonymization.py), [effects.py](Tools/video/effects.py) e [anonymize-faces-tool.tsx](frontend/components/toolbar/anonymize-faces-tool.tsx).

## Integração e correções adicionais

- Reutilização do worker `video_tool`, da fila `video_queue`, do volume partilhado e do armazenamento existente. Nenhum microsserviço ou fila adicional.
- Novas rotas de junção, substituição, extração, consulta e download em [apiGateway](apiGateway/routes/projects.js) e [projects](projects/routes/projects.js). Registos MongoDB para downloads temporários.
- [videoResultStorage.js](projects/utils/videoResultStorage.js) verifica a chave de cada MP4 após falha de registo e repete limpezas pendentes no arranque e a cada minuto. Sete testes com falhas simuladas cobrem a recuperação, incluindo junção e substituição de áudio.
- Eventos de progresso, conclusão e erro identificados por operação em [wsGateway](wsGateway/index.js). [use-video-result.ts](frontend/components/toolbar/use-video-result.ts) atualiza os resultados de junção e substituição quando o servidor confirma a gravação.
- Correção de tipos TypeScript e da contagem de trabalhos de vídeo com efeitos dirigidos a um item.
- Correção da leitura de fotogramas RGB em vídeos com rotação de ±90°, evitando riscas nos MOV verticais. Redução do tamanho das legendas de 20 para 11 em vídeo vertical e 16 nos restantes, em unidades de estilo do renderizador.
- Documentação de utilização, auditoria, requisitos, decisões, rastreabilidade, checklist e instruções de continuação nos ficheiros README, AGENTS, AUTHORS e FASE3_*.

## Histórico e validação

| Commit | Alteração principal |
|---|---|
| `6f8b627` | Enunciado, materiais da Fase 1, plano e checklist |
| `d880976` | Integração inicial da junção |
| `d117dec` | Correções da junção e remoção de áudio |
| `bbf20b9` | Substituição de áudio |
| `96999a3` | Extração e download temporário |
| `e1d3378` | Anonimização e pré-visualização |

As correções posteriores de interface, rotação, validação da duração, legendas e testes estão no diretório de trabalho. Para rever o conjunto, usar `git diff 0523102 -- . ':!picturas-27-fase1'` e `git status --short` para incluir na revisão os ficheiros novos ainda não rastreados.

- O utilizador confirmou manualmente o funcionamento das funcionalidades na interface.
- Após as correções de junção, a suite completa de `Tools/video/tests` passou em Docker com FFmpeg e ffprobe (143 testes, 168,62 s). Passaram também os 25 testes de `projects/tests` com MongoDB de teste. Os 14 testes Python e 7 testes JavaScript específicos de junção estão incluídos nestes totais.
- O teste de junção de dois vídeos verticais de 8 segundos produziu vídeo e áudio de 16 segundos. Com a correção de orientação, a resolução passou de 640×640 para 360×640. O teste de substituição por uma faixa de 6,59 segundos manteve o vídeo de 8 segundos.
- O Chrome com API simulada verificou seleção, reabertura, ficheiros inválidos, arrastar e largar e o conteúdo do formulário enviado. O modelo e o código atual do worker foram montados na imagem Docker local já existente após falha do rebuild da imagem de base.

## Limites e trabalho pendente

- O cancelamento da junção depende do identificador da operação mantido pelo editor. A recuperação do botão após recarregar a página e o cancelamento das operações independentes de áudio continuam fora deste fluxo.
- O requisito MERGE-010 pede todas as faixas. A implementação usa a primeira de cada fonte. O requisito AUDIO-010 precisa de distinguir o MP4 silencioso da remoção do MP4/AAC da substituição.
- Falta consolidar a validação de quotas, concorrência, falhas de armazenamento, limites de recursos e reinícios, confirmar um build limpo e repetir a suite completa no estado final.
- A confirmação funcional manual não substitui a matriz completa de evidências, a revisão dos requisitos nem o relatório individual.
