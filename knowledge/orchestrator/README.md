# Orchestrator knowledge

## Notes on running an agent team in Claude Code
- Subagents are Markdown files with YAML front matter in `.claude/agents/`:
  `name`, `description` (used for automatic delegation), `tools`, `model`.
  The body is the system prompt — where personality and rules live.
- Skills are folders in `.claude/skills/<name>/SKILL.md` with `name` and
  `description` front matter. Claude loads a skill when its description matches
  the task, so descriptions should say *when* to use it.
- Each subagent starts with a fresh context → briefs must be self-contained:
  goal, files it owns, acceptance criteria, what not to touch.
- Pick the model per role: strongest model for planning/review, mid model for
  coding, light model for checklists.

## Brief template
```
Goal: <one sentence>
You own: <files>
Do not touch: <files>
Must follow skills: <names>
Done when: <observable checks>
Report back: files changed + how you verified
```

## Sources
- Claude Code docs — Subagents: https://docs.claude.com/en/docs/claude-code/sub-agents
- Claude Code docs — Agent Skills: https://docs.claude.com/en/docs/claude-code/skills
- Claude Code docs — Memory / CLAUDE.md: https://docs.claude.com/en/docs/claude-code/memory
