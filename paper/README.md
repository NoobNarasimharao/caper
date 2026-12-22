# CAPER Manuscript Package — IEEE Transactions on Games (ToG)

This directory builds two identical-content versions of the CAPER journal manuscript from a single shared body (`manuscript_body.tex`) using the official IEEE Transactions journal class (`\documentclass[journal]{IEEEtran}`):

1. `CAPER_IEEE_ToG_Anonymous.pdf` — Double-anonymous submission for ScholarOne peer review (`\anonymoustrue`, anonymized author/affiliation/metadata, Anonymous 4OpenScience link, biographies & acknowledgments omitted).
2. `CAPER_IEEE_ToG_Full.pdf` — Non-anonymous camera-ready/full version (`\anonymousfalse`, author metadata, institutional affiliation, AI disclosure acknowledgment, and IEEE biographies).

## Page Budget & Zero-Fee Constraint
- *IEEE Transactions on Games* enforces a **10-page fee-free limit** for Regular Full Papers (including references and author biographies; excluding online supplementary material).
- Exceeding 10 pages incurs a mandatory **\$200 USD/page** overlength charge. Traditional subscription publication carries **\$0 APC** (the \$110/page fee is voluntary and optional).
- Both PDFs must compile strictly to $\le 10$ pages.

## Build Commands (requires `pdflatex` + `bibtex` + `IEEEtran.cls`)
```powershell
cd paper
pdflatex CAPER_IEEE_ToG_Anonymous.tex
bibtex CAPER_IEEE_ToG_Anonymous
pdflatex CAPER_IEEE_ToG_Anonymous.tex
pdflatex CAPER_IEEE_ToG_Anonymous.tex

pdflatex CAPER_IEEE_ToG_Full.tex
bibtex CAPER_IEEE_ToG_Full
pdflatex CAPER_IEEE_ToG_Full.tex
pdflatex CAPER_IEEE_ToG_Full.tex
```
