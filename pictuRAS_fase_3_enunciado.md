PictuRAS (v27.1) | UMinho | Req. Arq. Softw.

# Diretrizes Fase 3 — Integração de Novas Funcionalidades no PictuRAS

Integração *production-ready* e relatório individual

Versão 1

André Ferreira · João M. Fernandes · Miguel Regedor · Paulo Sousa

Requisitos e Arquiteturas de Software  
Mestrado em Engenharia Informática  
Universidade do Minho

21 de dezembro de 2026

## Objetivo

Na Fase 1, cada equipa especificou e implementou, numa lógica de MVP, um conjunto de funcionalidades de vídeo. Só algumas dessas funcionalidades chegaram ao repositório oficial do PictuRAS. O objetivo da **Fase 3** é integrar no PictuRAS **três novas funcionalidades**, escolhidas de entre as desenvolvidas pelas equipas na Fase 1, de forma a obter uma solução ***production-ready***: as funcionalidades devem ficar integradas de forma robusta e madura, e não apenas a funcionar no caso típico.

Tal como definido no enunciado, a Fase 3 inclui **eventuais alterações arquiteturais, produção de código assistida por agentes de IA, integração robusta** das três funcionalidades, **testes abrangentes** e a **preparação da solução para produção** (e.g., documentação e configuração de *deployment*). O trabalho e o relatório devem, por isso, fechar o ciclo *funcionalidade de origem → requisito (revisto) → componente → teste → produção*.

> **Fase facultativa e individual** (5 valores), destinada aos alunos inscritos.  
> **Entrega da Fase 3: 8 de janeiro de 2027.**  
> **Defesas (individuais): 11–15 de janeiro de 2027.**

## Ponto de partida

A base da Fase 3 é o **repositório oficial** da aplicação (https://github.com/picturas-um/picturas-27), o mesmo que serviu de base à Fase 2: o código do PL1-G4 com as correções da equipa docente e as funcionalidades de legendagem automática e de extração de fotogramas. O `README.md` e o `AGENTS.md` descrevem o suporte a vídeo existente. O *commit* do repositório oficial a partir do qual o aluno parte deve ser identificado no relatório.

Para a escolha e a integração das funcionalidades, a equipa docente disponibiliza no Blackboard, no item ***Fase 3 - Entregas da Fase 1 (relatórios e soluções)***, as **entregas da Fase 1** de todas as equipas: o documento de extensão de requisitos e a solução MVP. O Anexo A deste documento apresenta um catálogo indicativo dessas funcionalidades, também incluído nesse item (`catalogo.csv`).

O código da Fase 1 de cada equipa foi desenvolvido sobre a base do ano anterior e não sobre o repositório oficial atual, que entretanto evoluiu: as ferramentas são polimórficas (aplicam-se, sempre que possível, a imagem e a vídeo), o processamento de vídeo corre num *worker* próprio, o pipeline tem regras de ordenação (e.g., a extração de fotogramas é sempre o último passo) e o armazenamento foi alterado. Integrar uma funcionalidade implica, por isso, **adaptá-la à arquitetura atual**, e não copiar o código da equipa de origem.

## Princípios

- **Integração, não cópia.** O código e a especificação da equipa de origem podem (e devem) ser aproveitados, mas a funcionalidade final tem de respeitar a arquitetura, as convenções e as regras do repositório oficial. O que foi reaproveitado, adaptado ou reescrito é identificado no relatório, e a equipa de origem é creditada (e.g., no `AUTHORS.md`, como acontece com a legendagem automática).
- ***Production-ready*, não MVP.** Ao contrário da Fase 1, o caso típico não chega. Espera-se validação das entradas, tratamento de erros e de falhas parciais, respeito pelos limites e quotas de cada perfil, comportamento previsível com ficheiros grandes ou inválidos, configuração sem segredos no código e documentação atualizada.
- **Coerência com o sistema existente.** Cada funcionalidade deve funcionar no encadeamento de ferramentas e no processamento em lote dos *media* do projeto, com regras claras sobre os tipos de *media* a que se aplica e sobre as combinações possíveis com as ferramentas existentes. A funcionalidade existente (imagem e vídeo) não pode regredir.
- **Qualidade em vez de quantidade.** São valorizadas a complexidade das funcionalidades escolhidas, a robustez e a maturidade da integração e a solidez dos testes, mais do que a extensão do código ou do relatório.
- **IA documentada e validada.** Ferramentas, *skills*, tarefas apoiadas e validação feita pelo aluno são documentadas, tanto no relatório como no código. Sendo um trabalho individual, o aluno é responsável por todo o conteúdo entregue e deve conseguir explicar e justificar, na defesa, qualquer parte do código e das decisões tomadas.

## Escolha das funcionalidades

- Cada aluno escolhe **três funcionalidades distintas**, presentes em pelo menos um relatório da Fase 1 e **novas face ao repositório oficial** (o Anexo A indica as que já existem na base).
- As funcionalidades **não estão limitadas a vídeo**. Embora tenham sido especificadas na Fase 1 para vídeo, muitas fazem sentido também para imagem (e.g., anonimização de rostos, sobreposição de texto, tratamento de cor com LUTs). Cabe ao aluno decidir, e justificar, se cada funcionalidade se aplica a imagem, a vídeo ou a ambos, à semelhança das ferramentas polimórficas da base.
- Cada funcionalidade deve ter **complexidade adequada**. Operações triviais (e.g., gerar uma miniatura a partir de um único fotograma, consultar os metadados de um vídeo) ou de suporte (e.g., carregar, reproduzir ou descarregar um vídeo) não são suficientes.
- A mesma funcionalidade pode ter sido especificada por várias equipas. O aluno escolhe a equipa (ou as equipas) de origem e justifica a escolha. Se a implementação de origem estiver incompleta ou não existir, a funcionalidade é implementada a partir da especificação.
- A escolha é justificada no relatório pelo interesse das funcionalidades para os *stakeholders* do PictuRAS e pela forma como se articulam com as ferramentas existentes.

## O que se espera para cada funcionalidade

1. **Revisão da especificação.** Ponto de partida: os casos de uso e requisitos da equipa de origem. São revistos e adaptados ao sistema atual (ferramentas polimórficas, pipeline, lote, perfis e quotas), completando o que falta para produção, incluindo requisitos não funcionais verificáveis (e.g., limites, tempos de resposta, comportamento em caso de falha). O relatório apresenta apenas o resultado e o *delta* face à origem.
2. **Decisões arquiteturais e integração.** Onde a funcionalidade vive (serviço existente ou novo microserviço), como se encaixa no pipeline e no processamento em lote, que alterações exige noutros componentes (*frontend*, *gateways*, projetos, armazenamento), alternativas consideradas e consequências.
3. **Implementação assistida por agentes de IA**, com validação pelo aluno e evidência (*commits*).
4. **Testes.** Testes automáticos da funcionalidade (unitários e de integração e, quando fizer sentido, *end-to-end*), incluindo casos de erro e limites, e testes de regressão da funcionalidade existente.
5. **Preparação para produção.** Configuração (variáveis de ambiente, recursos, *health checks*), *deployment* (`docker-compose.yaml` ou equivalente), registo de eventos e erros, e documentação para utilizadores e para quem mantém o sistema (`README.md`, `AGENTS.md`).

## Estrutura do relatório

O relatório é **curto** e centrado no *delta* face ao repositório oficial e às especificações de origem. Não se repete o que já está documentado nos relatórios da Fase 1 ou no repositório: referencia-se. A organização seguinte é uma recomendação e pode ser adaptada (e.g., um capítulo por funcionalidade).

**Capa.** Nome e número do aluno; *commit* de partida e versão entregue.

1. **Introdução.** Funcionalidades integradas e resumo do que foi feito; organização do documento.
2. **Funcionalidades escolhidas.** Tabela com cada funcionalidade, a equipa (ou equipas) e o caso de uso de origem (e.g., `PL3-G1/UC-VID-004`), o que foi reaproveitado, adaptado ou reescrito e o estado final; justificação da escolha.
3. **Requisitos.** Casos de uso revistos (apenas as diferenças face à origem); requisitos funcionais e não funcionais, com critério de aceitação; impacto no diagrama de casos de uso, no modelo de domínio e nos requisitos existentes, quando aplicável.
4. **Arquitetura e integração.** Vista de componentes atualizada (novos e alterados destacados); decisões arquiteturais (DA-nn) com contexto, alternativas e consequências; diagrama de sequência de pelo menos uma das funcionalidades; regras de integração no pipeline e no lote.
5. **Preparação para produção.** Robustez (validação, erros, limites, quotas), configuração, *deployment*, registo de eventos e documentação; o que ainda faltaria para uma instalação em produção real.
6. **Implementação assistida por agentes de IA.** Ferramentas, modelos e configuração (*skills*, instruções de projeto, …); tarefas apoiadas, validação feita e evidência; análise crítica.
7. **Testes e rastreabilidade.** Estratégia e ambiente; testes novos e de regressão com resultados; matriz *requisito → componente(s) → teste(s) → resultado*; limitações e defeitos conhecidos.
8. **Conclusão.** Contributos, o que ficou por fazer e porquê, lições aprendidas.

**Anexos.** Instruções de execução da solução e dos testes.

## Convenções de identificação

| Identificador | Utilização |
| --- | --- |
| `PLx-Gy/UC-VID-nnn`, `PLx-Gy/REQ-VID-*` | Caso de uso ou requisito de origem (Fase 1), qualificado pela equipa. |
| `UC-F3-nn` | Caso de uso revisto, um por funcionalidade integrada. |
| `REQ-F3-{FUNC}-nnn` | Requisito; `{FUNC}` identifica a funcionalidade (e.g., `REQ-F3-MERGE-001`). Um ID nunca se reutiliza, mesmo que o requisito seja eliminado. |
| `DA-nn`, `TST-{FUNC}-nn` | Decisão arquitetural; teste. |
| `UC-VID-nnn`, `REQ-VID-*`, `UCnn`, `RFnn`, `RNFnn` | Elementos dos documentos de requisitos da base, referidos quando afetados. |

## Entregáveis

| Entregável | Descrição | Ficheiro |
| --- | --- | --- |
| **Relatório da Fase 3** | Relatório individual descrito neste documento | `doc-integracao.pdf` |
| **Fonte do relatório** | Relatório em formato editável (e.g., LaTeX, Typst) | `src-doc-integracao.zip` |
| **Solução integrada** | Repositório com as três funcionalidades integradas, incluindo o histórico *git* (pasta `.git`) e sem artefactos gerados (e.g., `node_modules`) | `solucao-integracao.zip` |
| **Evidências de uso de IA** | Configuração dos agentes (*skills*, instruções) e *prompts* relevantes | No doc. e na solução, e.g.: `.claude/skills/<skill-name>/SKILL.md` |
| **Instruções de execução** | Como lançar a solução e correr os testes | Anexo do relatório e/ou README |

## Lista de verificação antes de entregar

- [ ] Três funcionalidades distintas, novas face ao repositório oficial e com complexidade adequada; equipa e caso de uso de origem identificados.
- [ ] *Commit* de partida do repositório oficial identificado.
- [ ] Especificação revista (casos de uso e requisitos), com requisitos verificáveis e critérios de aceitação.
- [ ] Cada funcionalidade funciona no pipeline e no processamento em lote, com regras claras sobre os tipos de *media* e as combinações com as ferramentas existentes.
- [ ] Decisões arquiteturais (DA) ligadas a requisitos, com alternativas e consequências.
- [ ] Casos de erro, limites e quotas tratados e testados; nenhum segredo no código.
- [ ] Testes automáticos das novas funcionalidades e testes de regressão, com resultados registados.
- [ ] `README.md`, `AGENTS.md` e configuração de *deployment* atualizados; equipa de origem creditada.
- [ ] Utilização de agentes de IA documentada, com validação e evidência.

## Anexo A — Catálogo indicativo das funcionalidades da Fase 1

O catálogo resulta dos títulos dos casos de uso dos relatórios da Fase 1 e serve apenas para orientar a escolha. Não avalia a qualidade das especificações nem das implementações: o estado de implementação de cada caso de uso deve ser confirmado no relatório da equipa (Cap. 3.1 e Cap. 7.3) e na respetiva solução. Outras funcionalidades presentes nesses relatórios podem ser escolhidas, desde que cumpram as regras de escolha.

### Funcionalidades candidatas

| Funcionalidade | Equipa/caso de uso de origem (Fase 1) |
| --- | --- |
| Converter formato, *codec*, qualidade ou resolução | PL1-G1/UC-VID-003; PL2-G2/UC-VID-001; PL2-G4/UC-VID-009, UC-VID-011; PL2-G7/UC-VID-002; PL3-G1/UC-VID-003; PL3-G5/UC-VID-004; PL5-G1/UC-VID-001; PL5-G2/UC-VID-001 |
| Comprimir/otimizar vídeo | PL2-G5/UC-VID-005; PL2-G6/UC-VID-002; PL5-G6/UC-VID-004 |
| Juntar/concatenar vídeos | PL2-G4/UC-VID-012; PL3-G1/UC-VID-004; PL3-G2/UC-VID-004; PL3-G5/UC-VID-006; PL5-G2/UC-VID-005; PL5-G4/UC-VID-003 |
| Transição entre dois *clips* | PL1-G7/UC-VID-003 |
| Remover um trecho intermédio | PL3-G1/UC-VID-001; PL3-G2/UC-VID-003 |
| Remover silêncios e pausas | PL2-G6/UC-VID-001 |
| Gerir o áudio (remover, substituir, extrair) | PL2-G4/UC-VID-002; PL3-G5/UC-VID-007; PL5-G2/UC-VID-003 |
| Anonimizar rostos (e matrículas) | PL2-G5/UC-VID-004; PL2-G6/UC-VID-003 |
| Detetar pessoas e objetos | PL1-G1/UC-VID-005 |
| Aplicar marca de água | PL2-G4/UC-VID-004 |
| Reenquadrar / enquadramento dinâmico (*pan & crop*) | PL3-G1/UC-VID-005; PL3-G7/UC-VID-002 |
| Sobrepor texto ao vídeo | PL3-G7/UC-VID-004 |
| Aplicar uma ferramenta a um intervalo do vídeo | PL3-G6/UC-VID-001 |
| Tratamento de cor avançado (e.g., LUTs) | PL1-G7/UC-VID-002; PL3-G7/UC-VID-005 |

### Já existentes no repositório oficial (não contam como novas)

Carregamento, biblioteca, reprodução e exportação de vídeos; recorte temporal (*trim*); alteração da velocidade; ajustes e efeitos aplicados a todos os fotogramas (brilho, contraste, saturação, binarização, borda, redimensionar, rodar, recortar); legendagem automática; extração de fotogramas; encadeamento de operações (pipeline). Para imagem, existem ainda as ferramentas descritas no `README.md` (e.g., marca de água, deteção de objetos e de pessoas, remoção de fundo, reconhecimento de texto). Uma funcionalidade que apenas estenda ligeiramente uma destas não é suficiente.
