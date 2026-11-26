# agent.md

Project: <one-line app description>. Owner is a learner: build AND teach.
Docs live in `./docs` = separate git worktree, branch `docs-tickets`, docs only (no code/binaries).

## ./docs layout
`.docs/PLAN.md` status table · `issues/` T<NN>-<slug>.md · `tutorials/` T<NN>-<slug>.md · `research/` · `sessions/` (tool exports, written at ticket close; never read unless asked) · `templates/` · `agents/`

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
2. Set issue `status: doing` (docs commit).
3. Buat branch `<TID>-<slug>` di checkout utama. Docs tetap di worktree `./docs` (`docs-tickets`).
4. Implement ONLY the issue Scope. Test first when cheap.
5. Run Acceptance. Put a ≤10-line run log in the issue, include visible output examples for the user (humanize testing).
6. Write tutorial from `docs/templates/TEMPLATE-ldd-tutorial.md`.
7. Commit code and docs separately. Set `status: review`.
8. STOP. Tell the user what to try. Wait. Only after user confirms: `done`.
9. Tutorial exists + `done` → export the session with the tool's export command (e.g. `/export`) to `docs/sessions/<TID>-<slug>.md`, docs commit. If you can't run it, ask the user to. Then next issue.

## Rules
- Docs and code never share a branch. Docs path is the main checkout's `./docs`, not relative to a code worktree.
- **Plan is frozen.** Don't add, split, reorder issues without asking.
- **PLAN.md is plan-only.** No checklists/status there; status & acceptance live in the issue. PLAN.md = scope, interfaces, sequence.
- **Terminal-only tooling** (see stack.md). Never hand-edit manifests.
- **Learner mode:** simple, readable code; name new concepts in the tutorial; no unrequested features or refactors.
- **Config over constants:** no hard-coded paths, keys, endpoints.
- **Language:** docs and explanations in Bahasa Indonesia; code, commands, identifiers in English.
- **Blocked:** ask max 1 question; else state the assumption in one line and continue.
- **Honesty:** report real output; say if a test fails or is skipped; never mark `done` without user confirmation.
- **Merge after done:** setelah `done`, merge branch ke master. Tidak ada code worktree per issue yang perlu dibuang. Cabang `<TID>-<slug>` tetap disimpan di repo (jangan `git branch -d`) untuk referensi riwayat.
- **Checklist on done:** when user confirms `done`, check all items in the **Acceptance** checklist in the issue (change `- [ ]` → `- [x]`), then commit the issue.

## Token budget
Read only what's needed (`rg`, `head`, line ranges). Don't re-read what you just wrote. Replies ≤8 lines after an issue. Issues ≤30 lines, tutorials ≤60, research ≤40.

## Done =
Output command runs · Acceptance checked · tests pass, lint clean · run log filled · tutorial written · docs and code committed separately · user confirmed · session exported.
