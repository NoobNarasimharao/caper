"""Generate SHA-256 release manifest for CAPER Phase 6 artifacts."""

from __future__ import annotations

import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
P6 = ROOT / "research" / "phase6"

TARGET_PATHS = [
    P6 / "manuscript" / "CAPER_Phase6_ToG_Anonymous.pdf",
    P6 / "manuscript" / "CAPER_Phase6_ToG_Full.pdf",
    P6 / "manuscript" / "CAPER_Phase6_ToG_Anonymous.tex",
    P6 / "manuscript" / "CAPER_Phase6_ToG_Full.tex",
    P6 / "manuscript" / "manuscript_body_v6.tex",
    P6 / "manuscript" / "author_config.tex",
    P6 / "manuscript" / "references.bib",
    P6 / "mathematics" / "math_boundary_verification.json",
    P6 / "reproducibility" / "requirements-phase6-lock.txt",
    P6 / "reproducibility" / "phase5_repro_check.json",
    P6 / "statistics" / "phase5_independent_reanalysis.json",
    P6 / "experiments" / "falsification_30seed_results.json",
    P6 / "robustness" / "sensitivity_10seed_results.json",
    P6 / "manifests" / "08_ENVIRONMENT_MANIFEST.json",
    P6 / "literature" / "18_CITATION_VERIFICATION.csv",
    P6 / "reports" / "33_RESEARCH_CLAIM_VERDICTS.csv",
    P6 / "reports" / "34_PHASE6_FINAL_VERDICT.md",
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    try:
        head = subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True
        ).strip()
        branch = subprocess.check_output(
            ["git", "branch", "--show-current"], cwd=ROOT, text=True
        ).strip()
    except Exception:
        head = "unknown"
        branch = "unknown"

    artifacts = []
    for p in TARGET_PATHS:
        if p.exists():
            artifacts.append(
                {
                    "path": p.relative_to(ROOT).as_posix(),
                    "size_bytes": p.stat().st_size,
                    "sha256": sha256_file(p),
                }
            )
        else:
            artifacts.append(
                {
                    "path": p.relative_to(ROOT).as_posix(),
                    "missing": True,
                }
            )

    manifest = {
        "schema_version": "1.0",
        "project": "CAPER",
        "phase": "Phase 6",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "baseline_tag": "v0.5.0",
        "baseline_commit": "5eedef7460f4d03d0984b081dc88918613b425f0",
        "branch": branch,
        "head_before_final_commit": head,
        "final_verdict": "D - Additional empirical or human validation required",
        "human_participants_collected": 0,
        "artifacts": artifacts,
    }

    out = P6 / "submission" / "RELEASE_MANIFEST.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {out} with {len(artifacts)} entries.")


if __name__ == "__main__":
    main()
