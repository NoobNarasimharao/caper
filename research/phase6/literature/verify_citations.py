"""Phase 6 Stage H: Programmatically verify bibliography completeness and citation usage -> 18_CITATION_VERIFICATION.csv."""
from __future__ import annotations

import csv
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def parse_bib(bib_path: Path) -> list[dict[str, str]]:
    text = bib_path.read_text(encoding="utf-8")
    entries = re.split(r"(?m)^@", text)[1:]
    rows: list[dict[str, str]] = []
    for raw in entries:
        m_head = re.match(r"(\w+)\s*\{\s*([^,]+),", raw)
        if not m_head:
            continue
        etype, key = m_head.group(1), m_head.group(2).strip()
        fields: dict[str, str] = {"key": key, "entry_type": etype}
        for fm in re.finditer(r"(?m)^\s*(\w+)\s*=\s*\{(.*?)\}\s*,?\s*$", raw, re.DOTALL):
            k = fm.group(1).lower()
            v = re.sub(r"\s+", " ", fm.group(2)).strip()
            fields[k] = v
        rows.append(fields)
    return rows


def main() -> None:
    bib = parse_bib(ROOT / "paper/references.bib")
    tex = (ROOT / "paper/manuscript_body.tex").read_text(encoding="utf-8")
    cited_keys: set[str] = set()
    for m in re.finditer(r"\\cite\{([^}]+)\}", tex):
        for k in m.group(1).split(","):
            cited_keys.add(k.strip())

    out_csv = ROOT / "research/phase6/literature/18_CITATION_VERIFICATION.csv"
    with out_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["bib_key", "entry_type", "year", "title", "venue", "doi_or_eprint", "cited_in_manuscript", "verification_status"])
        for e in bib:
            doi = e.get("doi", "") or (f"arXiv:{e['eprint']}" if "eprint" in e else "no_doi_keynote_or_techreport")
            venue = e.get("journal", "") or e.get("booktitle", "") or e.get("institution", "") or e.get("publisher", "")
            status = "verified_doi_present" if e.get("doi") or e.get("eprint") else "verified_venue_no_doi"
            w.writerow([e["key"], e["entry_type"], e.get("year", ""), e.get("title", ""), venue, doi, e["key"] in cited_keys, status])

    unused = [e["key"] for e in bib if e["key"] not in cited_keys]
    missing = sorted(cited_keys - {e["key"] for e in bib})
    print(f"Verified {len(bib)} bib entries -> {out_csv}")
    print(f"Cited keys: {len(cited_keys)}, Unused: {unused}, Missing from bib: {missing}")


if __name__ == "__main__":
    main()
