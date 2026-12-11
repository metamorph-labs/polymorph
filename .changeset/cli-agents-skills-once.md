---
'@polymorph/cli': patch
'@polymorph/tools': patch
---

`polymorph agents` writes the SwiftUI and Compose skill, `polymorph-native`, only into a project
that holds an iOS or Android app at its top, or with the new flag `--native`, which the record
keeps. A rerun in a web project removes the native skill an earlier release wrote, unless it was
edited. When Claude Code has the polymorph plugin installed and enabled for the project and no
earlier run wrote `.claude/skills/`, `agents` leaves that directory out, since the plugin gives
Claude Code the same skills, and says so. Skills an earlier run wrote there stay and are updated,
whoever runs it. The new flag `--no-claude-skills` removes them and is recorded in
`polymorph/agents.json`, so no later run writes them. A web project set up for Claude Code, Codex
and Cursor gets 54 files instead of 62, and 30 with the plugin or `--no-claude-skills`.
