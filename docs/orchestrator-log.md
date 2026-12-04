# Orchestrator log

Running record of who did what while building the Coin Counter. Each entry
names the agent (from `.claude/agents/`) that owned the milestone, the brief it
worked from, and how the result was checked.

> **How the team was run:** the whole build happened in one Claude Code
> session started with `@orchestrator`. The orchestrator planned each
> milestone, wrote a brief, and handed it to the owning specialist. Specialists
> worked under their own agent definition and skills (`.claude/agents/*.md`,
> `.claude/skills/*/SKILL.md`). The QA passes were run as separate subagents
> so their review was independent of the code author.

---

### M1 — Agent team and skills  (2026-12-04)
- **Owner:** orchestrator
- **Brief:** create the team from `CLAUDE.md`: orchestrator, opencv-expert,
  wasm-expert, indexeddb-expert, plus ui-designer, netlify-deploy, qa-tester.
  Each gets a personality, a model, tools, owned files and rules. Write the
  skills they share.
- **Result:** `.claude/agents/` (7 agents) and `.claude/skills/` (mat-cleanup,
  worker-messaging, indexeddb-crud, coin-classification, netlify-deploy).
- **Models:** orchestrator → opus (planning/review); opencv, wasm, indexeddb,
  ui → sonnet (coding); netlify-deploy, qa-tester → haiku (checklists).
- **Decision:** docs.opencv.org is not reachable from the build sandbox, and a
  CDN outage would break the grade, so OpenCV.js 4.10.0 is **self-hosted** at
  `js/vendor/opencv.js` (taken from the `@techstark/opencv-js@4.10.0-release.1`
  npm package, which ships the official Emscripten build).
