# om-code

om-code turns the time you wait for your coding agent into a short meditation.

While the agent works, om-code shows a breathing guide, a slow line of text, or simple ASCII art. When the agent stops, the screen goes away. There is no countdown.

The screen is a **session**. om-code ships eight small sessions, and you can make your own. A session is one JSON file. You can ask your coding agent to write one for you.

## Go launcher

Download the archive for your platform from [GitHub Releases](https://github.com/OscarLawrence/om-code/releases). Extract it and keep the `om-code` executable alongside the bundled plugin folders. If you prefer to build from source, run `go build -o om-code .` in the checkout with Go 1.22 or later.

```bash
./om-code claude
./om-code opencode
./om-code codex resume
./om-code pi
./om-code agy
./om-code session box
```

The launcher passes arguments through to the agent. For Claude Code, OpenCode, and Pi it loads the plugin or extension for that run. For Codex and Antigravity CLI, install the plugin once using the setup below, then run the launcher from tmux.

The launcher uses the checkout next to the executable. You can symlink it onto your `PATH` or set `OM_CODE_ROOT` to the checkout if you move the binary.

## Choose your agent

| Agent | Where the meditation appears |
| --- | --- |
| [Claude Code](#claude-code) | Above the prompt |
| [OpenCode](#opencode) | Above the prompt |
| [Codex](#codex) | In a temporary tmux pane below Codex |
| [Pi](#pi) | Above the prompt |
| [Antigravity CLI](#antigravity-cli) | In a temporary tmux pane below `agy` |

### Claude Code

Requires Claude Code 2.1.287 or later (mods).

Try it without installing:

```bash
claude --plugin-dir .
```

Or install it as a plugin:

```text
/plugin marketplace add ./
/plugin install om-code@om-code
```

### OpenCode

Requires OpenCode V2 with TUI plugins. Add the absolute path to this checkout’s `opencode/` folder to the `plugins` array in `~/.config/opencode/cli.json` (or `$XDG_CONFIG_HOME/opencode/cli.json`):

```json
{
  "plugins": ["/absolute/path/to/om-code/opencode"]
}
```

In the terminal UI, use `/om`, `/om box`, or `/om off`. If OpenCode is already open, use `/reload` to apply the config.

### Codex

Requires a local Codex CLI with plugin hooks (verified on 0.179.0), Node.js, and tmux. From this checkout, install the plugin:

```bash
codex plugin marketplace add "$PWD"
codex plugin add om-code@om-code
```

Launch Codex from a tmux pane. Review and trust the om-code hooks when Codex prompts you, or open `/hooks` to review them later:

```bash
om-code codex    # if you built the Go launcher and put it on your PATH
# Or run the wrapper directly:
bash /absolute/path/to/om-code/codex/with-om.sh
```

The wrapper forwards arguments to Codex, so you can also use `with-om.sh resume` or `with-om.sh -C /path/to/project`. Run the following in a shell (you can use another pane while Codex is running):

```bash
node /absolute/path/to/om-code/codex/om.mjs       # list sessions
node /absolute/path/to/om-code/codex/om.mjs box   # select box breathing
node /absolute/path/to/om-code/codex/om.mjs off   # hide the meditation
```

### Pi

Requires Pi with the `agent_settled` extension event (verified on 1.10.0). Run `om-code pi` or load the extension directly from this checkout:

```bash
pi --extension ./pi/extension.mjs
```

In Pi, use `/om`, `/om box`, or `/om off`.

### Antigravity CLI

Requires Antigravity CLI (`agy`, verified on 1.6.4), Node.js, and tmux. Install the plugin from this checkout:

```bash
agy plugin install ./agy
```

Review and enable the om-code hooks in `/plugin` if prompted. Launch from a tmux pane with `om-code agy` (or `./om-code agy` from this checkout). The launcher runs a standalone local session with `--no-server` so the hooks can reach its meditation pane.

Run these commands from a shell to change the meditation:

```bash
om-code session --agent agy       # list sessions
om-code session --agent agy box   # select box breathing
om-code session --agent agy off   # hide the meditation
```

## Switch sessions

Send a prompt and the terminal shows the active meditation while the agent works:

```text
 om-code · Breathe · /om to switch
 Breathe in  ████████░░░░░░░░
 The agent is working. You do not need to watch every step.
```

Claude Code, OpenCode, and Pi use `/om`. Use `om-code session` for Codex and `om-code session --agent agy` for Antigravity CLI, with the same arguments. Each agent remembers its selection across launches.

| Command | Effect |
| --- | --- |
| `/om` | List sessions and show the active one. |
| `/om box` | Switch to the session named `box`. The choice is kept for later sessions. |
| `/om random` | Pick a built-in or custom session at random on each turn. This is the default. The mode stays on until you select a session or `off`. |
| `/om off` | Stop showing meditations. |

Built-in sessions:

- `breathe` — a ripple that opens and closes with a 4-2-6 breath
- `box` — box breathing, with a dot that traces the square
- `unclench` — a body scan on a small figure
- `drift` — a paper boat crossing slow water
- `rain` — rain falling into a puddle
- `campfire` — a small flickering fire
- `stars` — a night sky with a falling star
- `sprout` — a plant that slowly grows

## Make your own session

A session is a JSON file in `~/.config/om-code/sessions/<name>.json` (or `$XDG_CONFIG_HOME/om-code/sessions/<name>.json`). All supported agents use that folder and the same built-in sessions. The file name is the session name.

Two more folders are optional: `~/.config/om-code/<agent>/sessions/` for one agent (`claude`, `opencode`, `pi`, `codex` or `agy`), and `.om-code/sessions/` in your project. A project file replaces an agent file, which replaces a shared file, which replaces a built-in one of the same name.

Ask your coding agent, for example:

```text
Create an om-code meditation session called "rain": slow rain drops, a 4-6 breath, and three lines about letting thoughts fall away.
```

In Claude Code the `om-code:create-session` skill tells the agent the format. The next turn picks up the new file. Select it with `/om rain`, `om-code session rain` (Codex), or `om-code session --agent agy rain` (Antigravity CLI).

You can also write the file by hand. The format is in [docs/sessions.md](docs/sessions.md).

## Develop

See [CONTRIBUTING.md](CONTRIBUTING.md) for build and test commands.

## Layout

```text
om-code/
├── .agents/plugins/marketplace.json  # Codex marketplace
├── .claude-plugin/                   # Claude Code plugin manifest and marketplace
├── claude/                         # Claude Code mod and create-session skill
│   └── lib/sessions.mjs            # shared session parser and animation
├── sessions/                       # built-in session files for all adapters
├── codex/                          # Codex hooks, tmux launcher, session command
├── opencode/                       # OpenCode V2 TUI plugin
├── pi/                             # Pi extension
├── agy/                            # Antigravity CLI plugin and hooks
├── lib/                            # Local sessions and shared tmux pane
├── main.go                         # Go launcher
└── docs/sessions.md                 # shared session format
```
