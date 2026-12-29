"""Render the architecture decisions from Markdown, two per A4 page."""
from pathlib import Path
import re
import subprocess
import tempfile

root = Path(__file__).resolve().parent
source = (root / "decisoes.md").read_text(encoding="utf-8")
pages = source.split("\n## ")[1:]
tex = [r"""
\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage{lmodern,xcolor}
\usepackage[margin=18mm,top=17mm,bottom=19mm]{geometry}
\usepackage[unicode,hidelinks]{hyperref}
\hypersetup{pdftitle={PictuRAS | Decisões arquiteturais da Fase 3}}
\renewcommand{\familydefault}{\sfdefault}
\definecolor{navy}{HTML}{143B5A}
\definecolor{teal}{HTML}{096858}
\setlength{\parindent}{0pt}
\setlength{\parskip}{6pt}
\pagestyle{empty}
\begin{document}
\raggedright\color{navy}
"""]


def inline(text):
    text = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"([_&#%$])", r"\\\1", text)
    text = re.sub(r"\x60([^\x60]+)\x60", r"\\texttt{\1}", text)
    return re.sub(r"\*\*(.+?)\*\*", r"\\textcolor{teal}{\\textbf{\1}}", text)


for number, page in enumerate(pages, 1):
    topic, *entries = page.strip().split("\n### ")
    if len(entries) != 2:
        raise ValueError(f"Expected two decisions for {topic}")
    tex.append(r"\small\textbf{PictuRAS \quad / \quad FASE 3}\hfill ARQUITETURA E INTEGRAÇÃO\par")
    tex.append(r"\vspace{6pt}{\LARGE\bfseries " + inline(topic.strip()) + r"\par}")
    for entry in entries:
        heading, body = entry.strip().split("\n", 1)
        code, title = heading.split(" — ")
        tex.append(r"\vspace{8pt}\hrule\vspace{7pt}")
        tex.append(r"\pdfbookmark[1]{" + code + " " + title + "}{" + code + "}")
        tex.append(r"{\large\bfseries\textcolor{teal}{" + code + r"}\quad " + inline(title) + r"\par}")
        tex.append(r"\normalsize " + inline(body.strip()) + r"\par")
    tex.append(r"\vfill\hrule\smallskip\footnotesize Base 0523102 \quad / \quad Comparação retrospetiva das alternativas")
    tex.append(r"\hfill " + f"{number} / {len(pages)}" + r"\newpage")
tex.append(r"\end{document}")
with tempfile.TemporaryDirectory() as work:
    folder = Path(work)
    (folder / "decisoes.tex").write_text("\n".join(tex), encoding="utf-8")
    for _ in range(2):
        subprocess.run(["pdflatex", "-halt-on-error", "-interaction=nonstopmode",
                        "decisoes.tex"], cwd=folder, check=True)
    log = (folder / "decisoes.log").read_text(errors="replace")
    if "Overfull" in log or f"({len(pages)} pages," not in log:
        raise ValueError("Check page count and text overflow in the LaTeX output")
    (root / "decisoes.pdf").write_bytes((folder / "decisoes.pdf").read_bytes())
