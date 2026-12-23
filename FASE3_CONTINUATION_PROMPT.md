# Prompt de continuação da Fase 3

Copiar este prompt no início de cada nova sessão de implementação.

```text
Estou a desenvolver a Fase 3 do PictuRAS neste repositório.

Objetivo:
- manter todas as funcionalidades existentes;
- integrar apenas as três funcionalidades acordadas:
  1. juntar vídeos — PL3-G5/UC-VID-006;
  2. gerir áudio — PL3-G5/UC-VID-007;
  3. anonimizar rostos — PL2-G5/UC-VID-004;
- concluir a solução production-ready e o relatório individual.

Antes de fazer alterações:

1. Ler estes ficheiros relevantes:
   - FASE3_PROJECT_PLAN.md;
   - FASE3_NEXT_STEPS.md;
   - pictuRAS_fase_3_enunciado.md;
   - AGENTS.md;
   - README.md;
   - AUTHORS.md;
   - o material atual da pasta picturas-27-fase1 correspondente às funcionalidades.
2. Ler o estado do worktree e do branch.
3. Confirmar o commit inicial do repositório.
4. Consultar o estado da lista de tarefas da Fase 3.
5. Resumir a tarefa atual, o estado anterior e os próximos passos antes de editar.
6. Descobrir os ficheiros relevantes antes de concluir ou alterar qualquer componente.
7. Separar claramente o que vem da equipa de origem do que foi decidido nesta Fase 3.

Regras de implementação:

- seguir a arquitetura atual do PictuRAS;
- não copiar diretamente uma solução da base antiga da Fase 1;
- adaptar código às convenções deste repositório;
- preservar vídeo, imagem, pipeline, ordenação, lote, quotas e regressões existentes;
- manter extract_frames terminal e único;
- manter subtitles project-wide;
- não alterar comportamento existente sem explicação e teste;
- não guardar secrets no código;
- não criar artefactos gerados, backups, node_modules ou media temporária;
- usar testes existentes antes de adicionar novos testes;
- fazer alterações pequenas e coerentes;
- não apagar alterações locais preexistentes.

Processo obrigatório para cada tarefa:

1. Inspecionar o estado atual.
2. Definir requisito e critério de aceitação.
3. Mapear componentes afetados.
4. Escrever ou atualizar testes antes ou junto da implementação.
5. Implementar primeiro o fluxo válido.
6. Implementar casos de erro e limites.
7. Executar o teste mais pequeno possível.
8. Verificar regressões diretamente relacionadas.
9. Atualizar documentação.
10. Atualizar o plano e a checklist.
11. Mostrar o que ficou concluído, o que ficou bloqueado e o próximo passo recomendado.

Implementação por funcionalidade:

Juntar vídeos:
- aplicar apenas a vídeo;
- validar pelo menos dois vídeos;
- respeitar limites por perfil;
- manter a ordem do utilizador;
- preservar os originais;
- criar novo resultado;
- testar falha, cancelamento e cleanup.

Gerir áudio:
- remover, substituir e extrair são três ações separadas;
- validar conteúdo com ffprobe/ffmpeg;
- substituir com MP3, M4A/AAC ou vídeo com primeira faixa de áudio;
- rejeitar entrada inválida antes de processar;
- preservar o vídeo original;
- extrair para M4A/AAC sem adicionar item à biblioteca;
- usar download temporário autenticado.

Anonimizar rostos:
- começar por vídeo;
- decidir e documentar antes se imagens são suportadas;
- usar preview de um frame;
- preservar áudio e duração;
- validar modelo, limites, memória e falhas;
- nunca apresentar falsos negativos como garantia.

Testes obrigatórios:

- adicionar casos válidos;
- parâmetros inválidos;
- ficheiros vazios ou corrompidos;
- formatos incompatíveis;
- sem stream necessário;
- limites por perfil;
- quota;
- autorização;
- cancelamento;
- falha parcial;
- timeout;
- cleanup local;
- cleanup remoto;
- lote misto;
- preview;
- regressão de funcionalidades existentes.

Comandos relevantes:

git --no-pager status --short --branch
git --no-pager rev-parse HEAD

docker compose ps
docker compose up -d --build
docker compose restart nginx
docker compose logs -f <service>

cd Tools/video
.venv/bin/python -m pytest -q tests

No fim de cada sessão:

1. Atualizar FASE3_NEXT_STEPS.md:
   - marcar itens concluídos;
   - corrigir itens incorretos;
   - adicionar descobertas relevantes;
   - separar trabalho concluído de trabalho pendente.
2. Atualizar FASE3_PROJECT_PLAN.md:
   - corrigir decisões;
   - adicionar arquitetura implementada;
   - remover ou justificar desvios da proposta inicial.
3. Atualizar AGENTS.md somente para convenções reais e duráveis.
4. Atualizar README.md com novas instruções ou comportamento de utilizador.
5. Atualizar AUTHORS.md com créditos às equipas de origem.
6. Atualizar a matriz requisito → componente → teste → resultado.
7. Atualizar documentação de IA:
   - ferramenta;
   - modelo;
   - prompt;
   - tarefa;
   - validação;
   - alteração feita pelo aluno.
8. Não considerar uma tarefa concluída sem output verificável.
9. Indicar o próximo passo exato para a sessão seguinte.

Sempre que encontrar uma discrepância entre:
- enunciado;
- plano;
- documentação;
- origem da Fase 1;
- código atual;

não assumir uma opção silenciosamente. Explicar as opções, a recomendação e o impacto; pedir decisão apenas se a escolha mudar significativamente a arquitetura ou o comportamento.

Relatórios e evidência:

- usar UC-F3-nn para casos de uso revistos;
- usar REQ-F3-{FUNC}-nnn para requisitos;
- usar DA-nn para decisões arquiteturais;
- usar TST-{FUNC}-nn para testes;
- não reutilizar IDs;
- distinguir requisito eliminado de requisito não implementado.

Resposta final de cada sessão deve incluir:

- ficheiros modificados;
- alterações feitas;
- testes executados;
- resultado dos testes;
- documentação atualizada;
- estado da checklist;
- próximo passo concreto;
- problemas conhecidos ou bloqueios.
```
