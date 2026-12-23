# 06 — Double-Anonymous Compliance Audit

Automated inspection performed with PyMuPDF (`pymupdf 1.28.2`), `pdfinfo`, and `pdftotext` on `research/phase6_1/manuscript/CAPER_Phase6_1_ToG_Anonymous.pdf`.

| Check | Result |
|---|---|
| Pages | `8` |
| `author` metadata | `""` (empty) |
| `subject` metadata | `""` (empty) |
| `creator` metadata | `""` (empty) |
| `producer` metadata | `""` (empty) |
| Embedded files / attachments | `0` |
| External URIs / hyperlink targets | `[]` (none) |
| Regex leak scan (`komal`, `narasimha`, `vfstr`, `vignan`, `guntur`, `vadlamudi`, `gmail`, `mansingh`, `github.com`, `placeholder`, `4open.science`, `C:\Users`, `E:\CAPER`, `phase 4/5/6`) | `{}` (**0 hits**) |
| Author biography present | **No** (omitted via `\ifanonymous`) |
| Fake/placeholder URLs removed | **Yes** (`CAPER-TOG-ANONYMOUS-PLACEHOLDER` replaced with neutral supplementary/archival note in `Artifact Availability`) |

**Status:** **PASS** for PDF text, metadata, embedded files, and links.  
**Reminder:** Before uploading any external code archive or anonymous repository, scrub git commit history, usernames, and local paths inside the archive itself.
