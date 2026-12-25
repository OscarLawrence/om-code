# Working on om-code

- See [CONTRIBUTING.md](CONTRIBUTING.md) for build, test, and manual verification commands.
- `main.go` and `opencode.go` implement the Go launcher. The agent integrations live in `claude/`, `opencode/`, `pi/`, `codex/`, and `agy/`. Codex and Antigravity share the session CLI in `codex/om.mjs` and the tmux support in `lib/`.
- Keep session parsing, selection rules, and animation in `claude/lib/sessions.mjs` so the adapters agree. Keep this module free of filesystem and agent APIs. Built-in sessions live in `sessions/`. The repository root is the Claude Code plugin root, so the plugin ships them; the format is documented in [docs/sessions.md](docs/sessions.md).
- Keep saved selections per agent. Show the meditation only while the agent is working, and clear it when the turn ends.
