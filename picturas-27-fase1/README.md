# PictuRAS — entregas da Fase 1 (RAS 2026/2027)

Material de apoio à **Fase 3**: as entregas da Fase 1 das 22 equipas, para escolher as três funcionalidades a integrar e para aproveitar a especificação e o código de origem.

Este material destina-se apenas aos alunos de RAS 2026/2027 e à realização da Fase 3. Não o redistribuam nem o publiquem.

## Estrutura

```
_partilhado/yolov5su.pt           modelo YOLO, igual em todas as soluções (ver abaixo)
catalogo.csv                      funcionalidades candidatas → equipa e caso de uso de origem
equipas/
  PLx-Gy/
    doc-ext-requisitos.pdf        relatório da Fase 1 (tal como entregue)
    solucao-ext-mvp/              solução MVP (código), sem o histórico git
    alteracoes-face-base.md       ficheiros novos/alterados/removidos face ao repositório oficial
```

- `catalogo.csv` reproduz o Anexo A do enunciado da Fase 3. É indicativo: outras funcionalidades descritas nos relatórios também podem ser escolhidas, desde que cumpram as regras de escolha.
- O estado de implementação de cada caso de uso deve ser confirmado no relatório da equipa (Cap. 3.1 e Cap. 7.3) e na respetiva solução.
- `alteracoes-face-base.md` é gerado automaticamente, comparando a solução com o *commit* do [repositório oficial](https://github.com/picturas-um/picturas-27) mais próximo dela. Serve para saber onde procurar; não distingue alterações relevantes de alterações acessórias.

## O que foi alterado face ao entregue

- O histórico git das equipas (`.git`) e artefactos gerados (e.g., `node_modules`, caches) foram removidos.
- Referências a contas pessoais (e.g., utilizadores do GitHub nos URLs dos repositórios das equipas) foram substituídas por `utilizador-removido` no código e na documentação da solução. Não procurem os repositórios originais: a base da Fase 3 é o repositório oficial.
- A documentação produzida para a avaliação que algumas equipas incluíram na solução foi removida: fonte e cópias dos relatórios, cópias dos enunciados e *templates*, exercícios das aulas, casos de uso e requisitos escritos como entregável, apresentações, distribuição de tarefas, `grupo.csv` e registos de *prompts*/evidências de IA. A especificação de cada equipa está no `doc-ext-requisitos.pdf`.
- O modelo `Tools/models/yolov5su.pt` (17 MB), igual em todas as soluções e no repositório oficial, foi substituído por um *symlink* para `_partilhado/yolov5su.pt`.
- Nada mais foi alterado: o código é o entregue, e pode não arrancar sem ajustes.

### Lançar uma solução com Docker

O Docker não segue *symlinks* para fora do contexto de *build*. Antes de `docker compose up --build`, troquem o *symlink* pelo ficheiro (macOS/Linux):

```sh
cd equipas/PLx-Gy/solucao-ext-mvp/Tools/models
cp -L yolov5su.pt yolov5su.tmp && mv yolov5su.tmp yolov5su.pt
```

No Windows, o descompressor do Explorador não cria *symlinks*: copiem `_partilhado/yolov5su.pt` para `Tools/models/` da solução que querem lançar (ou extraiam o ZIP com 7-Zip, ou no WSL).

## Equipas

| Equipa | Base (commit) | Novos | Alterados | Removidos |
|---|---|---:|---:|---:|
| [PL1-G1](equipas/PL1-G1/) | `781a63e` | 219 | 31 | 0 |
| [PL1-G2](equipas/PL1-G2/) | `781a63e` | 28 | 46 | 0 |
| [PL1-G4](equipas/PL1-G4/) | `781a63e` | 18 | 21 | 0 |
| [PL1-G5](equipas/PL1-G5/) | `781a63e` | 138 | 29 | 0 |
| [PL1-G7](equipas/PL1-G7/) | `781a63e` | 25 | 16 | 0 |
| [PL2-G1](equipas/PL2-G1/) | `781a63e` | 42 | 24 | 0 |
| [PL2-G2](equipas/PL2-G2/) | `781a63e` | 178 | 43 | 4 |
| [PL2-G4](equipas/PL2-G4/) | `781a63e` | 420 | 12 | 0 |
| [PL2-G5](equipas/PL2-G5/) | `781a63e` | 73 | 34 | 0 |
| [PL2-G6](equipas/PL2-G6/) | `781a63e` | 80 | 38 | 0 |
| [PL2-G7](equipas/PL2-G7/) | `781a63e` | 48 | 23 | 0 |
| [PL3-G1](equipas/PL3-G1/) | `781a63e` | 49 | 26 | 0 |
| [PL3-G2](equipas/PL3-G2/) | `781a63e` | 76 | 46 | 14 |
| [PL3-G5](equipas/PL3-G5/) | `781a63e` | 225 | 39 | 0 |
| [PL3-G6](equipas/PL3-G6/) | `f3cad52` | 41 | 22 | 0 |
| [PL3-G7](equipas/PL3-G7/) | `781a63e` | 57 | 27 | 0 |
| [PL5-G1](equipas/PL5-G1/) | `f3cad52` | 4 | 11 | 0 |
| [PL5-G2](equipas/PL5-G2/) | `781a63e` | 64 | 51 | 0 |
| [PL5-G4](equipas/PL5-G4/) | `781a63e` | 72 | 35 | 0 |
| [PL5-G5](equipas/PL5-G5/) | `781a63e` | 69 | 27 | 0 |
| [PL5-G6](equipas/PL5-G6/) | `781a63e` | 80 | 31 | 0 |
| [PL5-G7](equipas/PL5-G7/) | `781a63e` | 52 | 10 | 0 |

Notas:

- Mantiveram-se o código, os `README`, a configuração dos agentes de IA (e.g., `.claude/`, `.specify/`, `specs/`, `CLAUDE.md`, `AGENTS.md`) e as notas de implementação e de testes.

## Lembrete (enunciado da Fase 3)

Integrar, não copiar: o código das equipas foi feito sobre a base do início do ano, e o repositório oficial entretanto evoluiu. Identifiquem no relatório a equipa e o caso de uso de origem (`PLx-Gy/UC-VID-nnn`) e creditem a equipa de origem (e.g., no `AUTHORS.md`).
