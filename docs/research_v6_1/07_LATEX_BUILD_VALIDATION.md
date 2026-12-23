# 07 — LaTeX Build Validation

**Toolchain:** MiKTeX `pdfTeX 1.40.29`, `bibtex`, `pdftoppm`, `pdfinfo`, `pymupdf 1.28.2`.  
**Build sequence (per manuscript):** `pdflatex` → `bibtex` → `pdflatex` → `pdflatex` inside `research/phase6_1/manuscript/`.

| Metric | `CAPER_Phase6_1_ToG_Anonymous.pdf` | `CAPER_Phase6_1_ToG_Full.pdf` |
|---|---|---|
| Page count | **8** | **8** |
| File size (bytes) | `582,871` | `585,129` |
| LaTeX errors | **0** | **0** |
| Undefined references / citations | **0** | **0** |
| Overfull `\hbox` warnings | **0** | **0** |
| `hyperref` Unicode warnings | **0** | **0** |
| Float-too-large warnings | **0** | **0** |
| All 27 references resolved | **Yes** (`[1]..[27]`) | **Yes** (`[1]..[27]`) |
| Single shared body source | `manuscript_body_v6_1.tex` | `manuscript_body_v6_1.tex` |
| All rendered pages inspected | **Yes** (`anon-1..8.png`) | **Yes** (`full-1..8.png`) |

## Reproducible Build Command (PowerShell)
```powershell
Set-Location E:\CAPER\research\phase6_1\manuscript
foreach ($doc in @("CAPER_Phase6_1_ToG_Anonymous", "CAPER_Phase6_1_ToG_Full")) {
    pdflatex -interaction=nonstopmode "$doc.tex"
    bibtex "$doc"
    pdflatex -interaction=nonstopmode "$doc.tex"
    pdflatex -interaction=nonstopmode "$doc.tex"
}
```
