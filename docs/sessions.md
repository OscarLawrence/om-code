# om-code sessions

A session is one JSON file that tells om-code what to show in the terminal while a coding agent works. The screen goes away when the agent stops. A session must not contain a timer or a countdown.

## Where sessions live

| Folder | Who writes it |
| --- | --- |
| `sessions/` in the om-code checkout | The built-in sessions used by all supported agents. |
| `~/.config/om-code/sessions/` | Your sessions, for every agent. |
| `~/.config/om-code/<agent>/sessions/` | Your sessions for one agent: `claude`, `opencode`, `pi`, `codex` or `agy`. |
| `.om-code/sessions/` in the directory the agent works in | A project's sessions. |

With `XDG_CONFIG_HOME` set, `$XDG_CONFIG_HOME` replaces `~/.config`. When two folders hold the same name, the one lower in this table wins.

The file name is the session name. Use lowercase letters, digits, `-` and `_` only. The names `off` and `random` are reserved for commands. Agent plugins reload the folder at the start of each turn, so a new file shows up without a restart.

## Format

A session is one JSON object. It needs at least one of `breath`, `words` or `art`.

| Field | Type | What it is |
| --- | --- | --- |
| `title` | string | Name in the screen header. The file name is used when this is missing. |
| `description` | string | One short line shown when the user lists sessions. |
| `breath` | object | A breathing guide. Fields `in`, `hold`, `out`, `rest` are seconds. Each field is optional; 0 skips that phase. At least one phase must be over 0. |
| `words` | list | Lines shown in turn. Each item is a string, or `{ "text": "...", "seconds": 10 }`. Default: 10 seconds. |
| `art` | object | `{ "frames": ["frame 1", "frame 2"], "seconds": 1.5 }`. Each frame is a string; use `\n` for more than one line. The frames cycle. Shorter frames get blank lines at the bottom so the screen keeps one height. A bare list of frames is also accepted. |

Limits: title 60 characters, description 160, each word 400, each art line 120 characters, 8 lines per frame, 60 frames, 50 words. Keep the whole screen small: one to two lines per word, and at most 4 lines of art. Long lines may wrap or get clipped depending on the terminal surface.

If a session does not show up, list the sessions with `/om` or `om-code session`. Files with a mistake appear under "Not loaded" with the reason, for example a breath phase in quotes or an art frame that is not a string.

## Example

`~/.config/om-code/sessions/walk.json`:

```json
{
  "title": "Walk",
  "description": "A short walk in your mind.",
  "breath": { "in": 4, "out": 6 },
  "words": [
    { "text": "Picture a path you know well.", "seconds": 10 },
    { "text": "Walk it slowly. Feel the ground under each step.", "seconds": 10 }
  ]
}
```

## What makes a good session

- Short, gentle sentences. One idea per line.
- Give the reader something to do: breathe, relax a body part, or let a thought pass.
- Use realistic breath times: `in` 3 to 5 seconds, `hold` 2 to 4 seconds, `out` 5 to 8 seconds.
- Do not tell the reader to wait for a time limit. The agent decides when the session ends.

## Make one with a coding agent

Give your coding agent a prompt like this:

```text
Create an om-code meditation session called "rain". Read docs/sessions.md (or the om-code create-session skill) for the format. Write ~/.config/om-code/sessions/rain.json with a 4-6 breath, slow rain drops as ASCII art, and three lines about letting thoughts fall away. Check that the file is valid JSON.
```

In Claude Code, the `om-code:create-session` skill also describes the format. Select the new session with `/om rain` in Claude Code, OpenCode, or Pi; `om-code session rain` in Codex; or `om-code session --agent agy rain` in Antigravity CLI.

## Notes for adapter authors

- Draw the session only while the agent is working. Remove it when the turn ends, including when the user stops the turn.
- The breathing bar fills on `in`, stays full on `hold`, empties on `out`, and stays empty on `rest`. A phase with 0 seconds is skipped.
- Words rotate by the sum of their `seconds`. Art frames rotate by `art.seconds`.
- Track the time since the current turn started, not since the session started. Reset the animation clock on each new turn.
- Persist the session name, `random`, or `off` across launches. Each adapter has its own saved selection. In `random` mode, pick once per turn from the loaded sessions and keep the pick for that turn. Consecutive turns can pick the same session.
