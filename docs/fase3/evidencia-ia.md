# Evidência de utilização de IA na Fase 3

Este registo cobre as sessões de validação e redação associadas aos commits `ea0b356` e `92356d4`. Os excertos conservam a grafia dos pedidos. Os commits identificam alterações no repositório, sem distinguir a autoria de cada linha.

## Configuração e âmbito

Foi usado o Codex com GPT-6, as [instruções do projeto](../../AGENTS.md) e o [contexto de continuação](../../FASE3_CONTINUATION_PROMPT.md). A validação recorreu a Node.js, pytest, Docker Compose, FFmpeg e ffprobe. A compilação do relatório usou Typst. Nesta etapa não foi usada uma skill específica de programação ou de redação.

## Pedidos, intervenções e verificação

> vamos avançar com algo sem ter de ligar o odcker

O agente reviu a validação de intervalos de áudio e acrescentou testes em JavaScript e Python. Um fim igual a zero com início omitido chegava ao worker. A API passou a rejeitá-lo antes da reserva. O teste TST-AUDIO-05 verifica os limites. No mesmo ciclo, TST-ANON-18 associou a contagem real de efeitos à admissão por perfil em memória. Ver `ea0b356`.

> da me uma frase de commit e depois ativa o docker, quero testar tudo o que éenecessario agora para podermos continnuar

O agente comparou a versão dos serviços com o código local e montou os ficheiros atualizados em leitura. Os resultados de 153 testes Python e 46 testes Node estão registados na [checklist](../../FASE3_NEXT_STEPS.md). A execução não demonstrou uma reconstrução integral das imagens.

> FFmpeg merge failed na junção de video

O aluno encontrou a falha na interface. O agente reproduziu-a com cópias temporárias e identificou uma faixa APAC sem descodificador. A solução em `Tools/video/merge.py` conserva a mistura AAC disponível. A alternativa de ignorar todas as faixas secundárias perderia outras pistas válidas. As duas ordens foram verificadas e passaram 26 testes de junção, incluindo os quatro novos casos de TST-MERGE-12. Ver `92356d4`.

> o audio não esta a seer carregado no video

O agente mediu o sinal dos originais e das pré-visualizações sem efeitos. O registo da aplicação indicava uma pré-visualização com remoção de áudio ativa. Esses dados não permitem atribuir uma causa única ao comportamento do navegador. O aluno confirmou posteriormente a preservação do som na junção e as três ações de áudio.

## Limites da evidência

O aluno comunicou os resultados de 13 cenários manuais. Faltam os dois ensaios de interface descritos em TST-MAN-04. A evidência disponível não identifica edições manuais de código por linha nem a configuração de todas as sessões anteriores.

## Configuração privada · revisão v0.8

Na sequência do pedido de avançar com a preparação para produção, o Codex externalizou a configuração de JWT, cifragem, S3 e RabbitMQ. O agente criou o gerador local e quatro testes de configuração. O primeiro ensaio detetou um argumento incompatível em `Path.open`. O gerador passou a usar `open` com criação exclusiva e permissões 0600. A validação com Compose foi feita sem iniciar o motor. A migração de dados e a rotação de chaves permanecem por validar.
