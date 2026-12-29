#!/bin/sh
set -eu
cd "$(dirname "$0")"
: "${PLANTUML_JAR:?Set PLANTUML_JAR to the absolute path of plantuml.jar}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
java -Djava.awt.headless=true -jar "$PLANTUML_JAR" -charset UTF-8 -nometadata -tsvg 0*.puml
rsvg-convert -f pdf -o "$tmp/figures.pdf" 0*.svg
cat > "$tmp/diagramas.tex" <<'TEX'
\documentclass[a4paper]{article}
\usepackage[margin=10mm]{geometry}
\usepackage{graphicx}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\pdfinfo{/Title (PictuRAS - Fase 3) /Subject (Arquitetura e fluxos de processamento)}
\begin{document}
\centering
\newcommand{\figurepage}[1]{%
  \vspace*{\fill}%
  \includegraphics[page=#1,width=\linewidth,height=.97\textheight,keepaspectratio]{figures.pdf}%
  \vspace*{\fill}\newpage}
\figurepage{1}
\figurepage{2}
\figurepage{3}
\figurepage{4}
\figurepage{5}
\end{document}
TEX
(cd "$tmp" && pdflatex -halt-on-error -interaction=nonstopmode diagramas.tex)
cp "$tmp/diagramas.pdf" diagramas.pdf
