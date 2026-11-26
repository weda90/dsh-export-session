# agent.md

Project: <one-line app description>. Owner is a learner: build AND teach.
Docs live in `./docs` = separate git worktree, branch `docs-tickets`, docs only (no code/binaries).

## ./docs layout
`.docs/PLAN.md` status table · `issues/` T<NN>-<slug>.md · `tutorials/` T<NN>-<slug>.md · `research/` · `sessions/` (terminal tool exports, tutorial source; never hand-written) · `templates/` · `agents/`

## Read on demand (don't read unless the trigger applies)
| Trigger | Read |
|---|---|
| create/remove worktree, commit docs | `docs/agents/worktree.md` |
| run package/test/lint commands, first setup | `docs/agents/stack.md` |
| write a tutorial | `docs/agents/tutorial.md` |
| asked to research | `docs/agents/research.md` |
| implement UI/visual | `docs/agents/design.md` + mockup relevan di `docs/designs/` |
| **bug fixing, reproduce, verify, commit** | `docs/agents/bug-fixing.md` |

## Ticket loop (one issue at a time)
1. Read `PLAN.md` status table and that issue only.
2. Set issue `status: doing` (minta konfirmasi user sebelum docs commit).
3. Buat branch `<TID>-<slug>` di checkout utama. Docs tetap di worktree `./docs` (`docs-tickets`).
4. Implement ONLY the issue Scope. Test first when cheap.
5. Run Acceptance. Put a ≤10-line run log in the issue, include visible output examples for the user (humanize testing).
6. Export the session with the tool's export command (e.g. `/export`) to `docs/sessions/<TID>-<slug>-session.html` (`<TID>-<slug>.md` only when the tool exports Markdown). The export is a terminal tool artifact: never hand-write or reconstruct it.
7. Write the tutorial from `docs/templates/TEMPLATE-ldd-tutorial.md`, following the step order and copy-pasted command output of that session export.
8. Tampilkan rangkuman perubahan & rencana commit, minta konfirmasi user. Setelah disetujui, commit code dan docs (session export + tutorial) terpisah. Set `status: review`.
9. STOP. Tell the user what to try. Wait. Only after user confirms: `done`.
10. `done` → check all Acceptance items in the issue, commit the issue, then next issue.

## Rules
- **Konfirmasi sebelum commit (MUTLAK):** DILARANG melakukan `git commit` (baik kode maupun docs) secara otomatis tanpa konfirmasi dan izin eksplisit dari user. Tampilkan draf perubahan/diff ringkas terlebih dahulu, tanyakan persetujuan user, dan HANYA lakukan commit setelah user mengizinkan.
- **Konfirmasi tiket & plan:** Sebelum membuat atau memperbarui tiket/issue atau `PLAN.md`, tampilkan draf ke user untuk ditinjau dan disetujui terlebih dahulu.
- Docs and code never share a branch. Docs path is the main checkout's `./docs`, not relative to a code worktree.
- **Plan is frozen.** Don't add, split, reorder issues without asking.
- **PLAN.md is plan-only.** No checklists/status there; status & acceptance live in the issue. PLAN.md = scope, interfaces, sequence.
- **Terminal-generated first (see stack.md):** Detect the toolchain from the repo (manifest + lockfile) and use that CLI for everything it can produce. Never hand-write:
  - project scaffold, dependencies, lockfiles → the ecosystem CLI (e.g. `pnpm`, `cargo`, `go mod`, `uv`, `composer`, `mvn`/`gradle`)
  - generated artifacts (bundles, build output, codegen) → edit the source, then run the generator
  - formatter/lint output, session exports, checksums → run the command
  Put the exact generator command in the issue run log.
  One package manager per ecosystem (the lockfile decides; never mix npm/yarn/pnpm, pip/uv/poetry).
  Allowed hand-writes (no CLI exists): tool-specific manifest fields (e.g. Node `dsh.*`, `exports`, `files`), config files (`cordis.patch.yml`, `.gitignore`), docs/issues/tutorials, and ecosystems without an add-dependency command (Maven/Gradle: edit the build file, then run it to resolve).
  Missing CLI (`command -v <tool>`) → report and stop; never fall back to hand-writing.
- **Tutorial comes from the session:** the tutorial's steps, commands, and outputs are taken from the session export in `docs/sessions/`, never from memory.
- **Learner mode:** simple, readable code; name new concepts in the tutorial; no unrequested features or refactors.
- **Config over constants:** no hard-coded paths, keys, endpoints.
- **Humanize Testing (Mandatory):** Verifications must NOT rely solely on automated logic assertions (`PASS`, green checkmarks, exit code 0). Every test run and issue Run Log MUST include visible, human-interpretable proof demonstrating the ticket's actual purpose and end-user value (e.g., sample formatted Markdown excerpt, real file written to disk with size/path, pretty-printed JSON block with realistic dialogue, HTML rendering preview, or visible UI action). The user must be able to visually verify that the feature works as intended from a human perspective.
- **Tutorial as Real-Human Guide:** Tutorials (`docs/tutorials/<TID>-<slug>.md`) must provide a tangible real-human perspective. Rather than just abstract code dumps, each tutorial must explain the user-facing scenario, what a person actually sees at each step, and include concrete, human-readable terminal/file outputs.
- **Language & Ticket Standardization:** Tickets (`docs/issues/T<NN>-<slug>.md`), `PLAN.md`, code, test suites, commit messages, and identifiers MUST be written in standard English. Use clear, concise technical English (imperative verbs, exact paths, unambiguous acceptance criteria). Explanations and chat communication can be in English or follow user preference.
- **Blocked:** ask max 1 question; else state the assumption in one line and continue.
- **Honesty:** report real output; say if a test fails or is skipped; never mark `done` without user confirmation.
- **Merge after done:** setelah `done`, merge branch ke master. Tidak ada code worktree per issue yang perlu dibuang. Cabang `<TID>-<slug>` tetap disimpan di repo (jangan `git branch -d`) untuk referensi riwayat.
- **Checklist on done:** when user confirms `done`, check all items in the **Acceptance** checklist in the issue (change `- [ ]` → `- [x]`), then commit the issue.

## Token budget
Read only what's needed (`rg`, `head`, line ranges). Don't re-read what you just wrote. Replies ≤8 lines after an issue. Issues ≤30 lines, tutorials ≤60, research ≤40.

## Done =
Output command runs · Acceptance checked · tests pass, lint clean · run log filled · session exported · tutorial written from session · docs and code committed separately · user confirmed.
