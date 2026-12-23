"""Run Phase 6.2 anonymity audits and quantitative Phase 6.1 vs 6.2 comparison."""
import re
from pathlib import Path
import pymupdf

ROOT = Path("E:/CAPER")

print("=== 1. DOUBLE-ANONYMOUS AUDIT (BOTH ANONYMOUS PDFs) ===")
PATTERNS = [
    r"komal", r"narasimha", r"vfstr", r"vignan", r"guntur", r"vadlamudi",
    r"gmail", r"mansingh", r"github\.com", r"placeholder", r"4open\.science",
    r"C:\\\\Users", r"E:\\\\CAPER", r"phase\s*4", r"phase\s*5", r"phase\s*6",
    r"fixed_h1", r"csc\.dll", r"ExitCode", r"/generate", r"/complete",
]
for label, pdf in [
    ("Main Anonymous", ROOT / "research/phase6_2/manuscript/CAPER_Phase6_2_ToG_Anonymous.pdf"),
    ("Supplement Anonymous", ROOT / "research/phase6_2/supplement/CAPER_Phase6_2_Supplement_Anonymous.pdf"),
]:
    doc = pymupdf.open(pdf)
    txt = "\n".join(p.get_text() for p in doc)
    hits = {}
    for pat in PATTERNS:
        m = re.findall(pat, txt, re.IGNORECASE)
        if m:
            hits[pat] = len(m)
    uris = [l["uri"] for p in doc for l in p.get_links() if "uri" in l]
    print(f"\n[{label}] pages={len(doc)} emb={doc.embfile_count()} uris={uris}")
    print(f"  metadata={{author:{doc.metadata['author']!r}, subject:{doc.metadata['subject']!r}, creator:{doc.metadata['creator']!r}, producer:{doc.metadata['producer']!r}}}")
    print(f"  hits={hits}")
    doc.close()

print("\n=== 2. QUANTITATIVE COMPARISON: PHASE 6.1 vs PHASE 6.2 ===")
def wc_plain(s: str) -> int:
    s = re.sub(r"%.*", "", s)
    s = re.sub(r"\\cite\{[^}]*\}", "", s)
    s = re.sub(r"\\(?:ref|eqref)\{[^}]*\}", "1", s)
    s = re.sub(r"\\[a-zA-Z]+\*?", " ", s)
    s = re.sub(r"[{}$_^~&\\]", " ", s)
    return len(re.findall(r"[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*", s))

def metrics_for(tex_path: Path, pdf_path: Path, disc_pat: str, conc_pat: str, body_end_pat: str) -> dict:
    tex = tex_path.read_text(encoding="utf-8")
    m_abs = re.search(r"\\begin\{abstract\}(.*?)\\end\{abstract\}", tex, re.S)
    m_intro = re.search(r"\\section\{Introduction\}(.*?)\\section\{Related Work\}", tex, re.S)
    m_disc = re.search(disc_pat, tex, re.S)
    m_conc = re.search(conc_pat, tex, re.S)
    m_body = re.search(r"\\begin\{abstract\}(.*?)" + body_end_pat, tex, re.S)
    doc = pymupdf.open(pdf_path)
    # Plain rendered abstract word count
    p1 = doc[0].get_text()
    am = re.search(r"Abstract[—-](.*?)Index Terms", p1, re.S)
    abs_rendered_wc = len(am.group(1).split()) if am else -1
    pages = len(doc)
    doc.close()
    return {
        "pages": pages,
        "total_body_wc": wc_plain(m_body.group(1)) if m_body else -1,
        "abstract_tex_wc": wc_plain(m_abs.group(1)) if m_abs else -1,
        "abstract_pdf_wc": abs_rendered_wc,
        "intro_wc": wc_plain(m_intro.group(1)) if m_intro else -1,
        "discussion_wc": wc_plain(m_disc.group(1)) if m_disc else -1,
        "conclusion_wc": wc_plain(m_conc.group(1)) if m_conc else -1,
        "figures": len(re.findall(r"\\begin\{figure\*?\}", tex)),
        "tables": len(re.findall(r"\\input\{tables/", tex)),
        "equations": len(re.findall(r"\\begin\{equation\}", tex)) + len(re.findall(r"\\label\{eq:", tex)),
    }

m61 = metrics_for(
    ROOT / "research/phase6_1/manuscript/manuscript_body_v6_1.tex",
    ROOT / "research/phase6_1/manuscript/CAPER_Phase6_1_ToG_Anonymous.pdf",
    r"\\section\{Discussion.*?\}(.*?)\\section\{Conclusion\}",
    r"\\section\{Conclusion\}(.*?)\\section\*\{Artifact",
    r"\\bibliographystyle",
)
m62 = metrics_for(
    ROOT / "research/phase6_2/manuscript/manuscript_body_v6_2.tex",
    ROOT / "research/phase6_2/manuscript/CAPER_Phase6_2_ToG_Anonymous.pdf",
    r"\\section\{Discussion and Limitations\}(.*?)\\section\{Conclusion\}",
    r"\\section\{Conclusion\}(.*?)\\section\*\{Artifact",
    r"\\bibliographystyle",
)
print("Phase 6.1:", m61)
print("Phase 6.2:", m62)
supp_doc = pymupdf.open(ROOT / "research/phase6_2/supplement/CAPER_Phase6_2_Supplement_Anonymous.pdf")
supp_wc = sum(len(p.get_text().split()) for p in supp_doc)
print(f"Supplement Anonymous: pages={len(supp_doc)}, rendered_words={supp_wc}")
supp_doc.close()
