# IEEE Transactions on Games (ToG) Submission Readiness Criteria

**Target Venue:** *IEEE Transactions on Games* (ToG), IEEE Computational Intelligence Society  
**Article Category:** Regular Full Paper (Simulation-Based Algorithmic & Empirical Study)  
**Publication Model:** Traditional Subscription (Hybrid Journal — **\$0 mandatory Open Access APC**)  
**Budget Constraint:** Maximum ₹1,000 INR ($\approx$ \$12 USD) $\implies$ **strictly 0 mandatory publication or overlength charges**.

---

## 1. Verified Journal Policy Checklist

| Requirement | Verified ToG Rule | CAPER Readiness Target | Status |
|---|---|---|---|
| **Template** | Official IEEE Journal LaTeX (`\documentclass[journal]{IEEEtran}`) | Shared `manuscript_body.tex` + `CAPER_IEEE_ToG_Anonymous.tex` / `CAPER_IEEE_ToG_Full.tex` | Template Ready |
| **Page Limit (Fee-Free)** | **10 pages** max for Full Papers (including references & author biographies; excluding supplementary files) | Target **9.0–9.5 pp** for `Anonymous.pdf` so `Full.pdf` (with bios + acknowledgments) stays **$\le 10.0$ pp** | Pending Final Authoring |
| **Overlength Fees** | **\$200 USD/page** mandatory beyond 10 pages | Enforce hard $\le 10$-page gate in compilation check; excess derivations/tables go to `paper/supplementary/` | Gate Defined |
| **Voluntary Page Fees** | \$110 USD/page (explicitly voluntary, not required for publication) | Decline voluntary charges (\$0) to stay within ₹1,000 budget | Compliant |
| **Double-Anonymous Review** | Author names, emails, institutions, grants, acknowledgments, and identifying URLs removed from review PDF | Separate `CAPER_IEEE_ToG_Anonymous.pdf` with `\anonymizedtrue`, `pdfauthor={Anonymous}`, and **Anonymous 4OpenScience** placeholder/URL | Dual Build Ready |
| **Third-Person Self-Citations** | Refer to prior drafts/versions in third person without blanking citations | Audited manually in `manuscript_body.tex` | Required Check |
| **AI Assistance Disclosure** | IEEE PSPB Operations Manual requires disclosing AI-assisted text/code/figure tooling in Acknowledgments (and submission form) | Included cleanly inside `CAPER_IEEE_ToG_Full.tex` Acknowledgments & ToG Author Portal metadata (omitted from blinded PDF unless venue form carries it) | Template Ready |
| **Human Subjects Claim** | No unverified human validation claims | Explicitly framed as a **simulation-based validation**; IRB-ready crossover protocol & power analysis reported strictly as future planned evaluation | Enforced |
| **Reproducibility Artifact** | Online supplementary bundle (not counted against 10-page limit) | `paper/supplementary/` + anonymized code/seed manifests via Anonymous 4OpenScience | Pending Execution |

---

## 2. Outstanding Inputs Required From Lead Author (Before Compiling Final `CAPER_IEEE_ToG_Full.pdf`)

Do **not** invent missing metadata; collect the following from the user prior to finalizing `CAPER_IEEE_ToG_Full.tex`:
1. Lead Author full name, email address, department, university/institution, and city/country.
2. Lead Author ORCID iD (optional) and IEEE membership grade (if any, e.g., Student Member / None).
3. Confirmation of Dr. P. M. Benson Mansingh's email address, department, university/institution, IEEE membership grade, and exact authorship order.
4. Any additional co-authors (if applicable).
5. Grant/funding acknowledgment text (or confirmation of unfunded research) and short author biography paragraphs/photos (or confirmation to omit photos to preserve 10-page margin).
6. Anonymous 4OpenScience URL (if already hosted) or confirmation to keep the placeholder link until artifact upload.
