# Agent Instructions

These rules apply to every AI agent and human contributor working
in this repository.

## 1. Read before modifying

Before making changes, read:

- `README.md`
- `ARCHITECTURE.md`
- `PROJECT_STATUS.md`
- `TASKS.md`
- `DECISIONS.md`

Also inspect the relevant package documentation.

## 2. Architecture rules

- Keep the editor independent from the e-commerce application.
- Keep `canvas-core` framework-independent.
- Never import React, React-Konva, Konva, DOM APIs, browser APIs,
  Next.js, database clients or AI SDKs into `canvas-core`.
- Keep saved design coordinates separate from viewport state.
- Store serializable design data, never runtime canvas objects.
- Treat the canonical `DesignDocument` as the source of truth.
- Apply document changes through validated engine commands.
- Keep AI optional and provider-independent.
- Validate AI-generated operations before applying them.

## 3. TypeScript rules

- Use TypeScript.
- Do not use `any`.
- Avoid unsafe type assertions.
- Prefer explicit types and narrow interfaces.
- Handle errors deliberately.
- Keep public APIs small and documented.

## 4. Implementation rules

- Work on one coherent task at a time.
- Do not generate the entire application in one step.
- Explain important architectural decisions.
- Do not add dependencies without explaining why.
- Do not create packages without a real boundary.
- Do not implement future features prematurely.
- Do not silently change accepted architecture decisions.

## 5. Testing and verification

For meaningful changes:

1. Add or update tests.
2. Run relevant tests.
3. Run type checking.
4. Run linting when configured.
5. Report the exact commands executed.
6. Report actual results, including failures.

Never claim that a test passed without running it.

## 6. Agent coordination

- One agent owns a task at a time.
- Do not let multiple agents edit the same files simultaneously.
- Use separate branches or worktrees for independent tasks.
- Review agent-generated code before merging.
- Keep `TASKS.md` and `PROJECT_STATUS.md` accurate.

## 7. Security

- Never commit API keys or secrets.
- Never expose AI provider credentials in browser code.
- Validate external input at system boundaries.
- Treat AI output as untrusted input.
- Do not trust client-side validation alone.

## 8. Completion report

Every completed task should report:

- What changed.
- Files created or modified.
- Why the implementation was chosen.
- Tests and commands executed.
- Actual verification results.
- Known limitations.
- Next task.
