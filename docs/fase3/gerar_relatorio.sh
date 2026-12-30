#!/bin/sh
set -eu
cd "$(dirname "$0")"
cp 01-componentes.svg 02-juncao.svg 03-audio.svg 04-rostos.svg 05-lote.svg relatorio/images/
cd relatorio
typst compile --font-path fonts main.typ ../doc-integracao.pdf
work=$(mktemp -d)
trap 'rm -f "$work/src-doc-integracao.zip"; rmdir "$work"' EXIT
zip -q -X "$work/src-doc-integracao.zip" main.typ conteudo.typ cover.typ template.typ README.md fonts/*.ttf fonts/LICENSE-Carlito.txt images/ee-um.png images/01-componentes.svg images/02-juncao.svg images/03-audio.svg images/04-rostos.svg images/05-lote.svg
mv "$work/src-doc-integracao.zip" ../
