#import "cover.typ": cover
#import "template.typ": *
#show: project
#mostrar-orientacoes.update(false)
#set document(title: "PictuRAS — Fase 3", author: "Francisco Barros")
#cover(
  title: "Fase 3 — Integração de ferramentas de vídeo",
  subtitle: "PictuRAS · Relatório individual",
  group: [Commit de partida \ 052310226c51fa57a17101c7bd1ad795674aac95 \
    Versão de trabalho · v0.10],
  authors: ((name: "Francisco Barros", number: "pg65409"),),
  "Dezembro, 2026",
)
#set page(numbering: "i", number-align: center)
#counter(page).update(1)
#heading(numbering: none, outlined: false)[Histórico de versões]
#tabela(
  colunas: (1.5cm, 2.3cm, 1fr, 3.5cm),
  [Versão], [Data], [Alterações], [Autores],
  [v0.1], [2026-12-30], [Primeira versão individual da Fase 3 com os diagramas de integração e os resultados dos testes locais.], [Francisco Barros],
  [v0.2], [2026-12-30], [Revisão das origens e dos critérios de aceitação dos três casos de uso.], [Francisco Barros],
  [v0.3], [2026-12-30], [Integração das dez decisões arquiteturais e dos cinco diagramas.], [Francisco Barros],
  [v0.4], [2026-12-30], [Configuração, recuperação de falhas e limites da instalação local.], [Francisco Barros],
  [v0.5], [2026-12-30], [Validação manual, ensaios de componentes e limitação APAC.], [Francisco Barros],
  [v0.6], [2026-12-30], [Revisão da evidência de IA e da matriz de testes.], [Francisco Barros],
  [v0.7], [2026-12-30], [Conclusão, instruções de reprodução e revisão dos critérios de aceitação.], [Francisco Barros],
  [v0.8], [2026-12-30], [Configuração privada e validação sem arranque dos serviços.], [Francisco Barros],
  [v0.9], [2026-12-30], [Certificados locais e validação das ligações HTTPS.], [Francisco Barros],
  [v0.10], [2026-12-30], [Critérios de aceitação, validação individual e matriz dos 49 requisitos.], [Francisco Barros],
)
#outline(title: [Índice], indent: auto, depth: 3)
#pagebreak()
#outline(title: [Lista de Figuras], target: figure.where(kind: image))
#outline(title: [Lista de Tabelas], target: figure.where(kind: table))
#set page(numbering: "1", number-align: center)
#counter(page).update(1)
#include "conteudo.typ"
