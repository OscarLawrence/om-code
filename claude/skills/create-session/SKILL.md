---
name: create-session
description: Create a custom om-code meditation session. Use when the user asks for a new meditation screen, breathing exercise, or message that om-code should show while the agent works.
---

# Create an om-code session

An om-code session is a JSON file. It tells om-code what to show in the terminal while the user's coding agent works. The screen goes away when the agent stops. A session must not contain a timer or a countdown.

The file lives here:

`~/.config/om-code/sessions/<name>.json`

Use `.om-code/sessions/<name>.json` in the project instead when the user asks for a project session, or `~/.config/om-code/<agent>/sessions/<name>.json` for one agent only (`claude`, `opencode`, `pi`, `codex` or `agy`).

The file name is the session name. Use lowercase letters, digits, `-` and `_` only. Create the folder if it does not exist. The names `off` and `random` are reserved for commands.

## Format

A session is one JSON object. It needs at least one of `breath`, `words` or `art`.

| Field | Type | What it is |
| --- | --- | --- |
| `title` | string | Name shown in the screen header. The file name is used when this is missing. |
| `description` | string | One short line shown by `/om`. |
| `breath` | object | A breathing guide. Fields `in`, `hold`, `out`, `rest` are seconds. Each field is optional. A phase of 0 is skipped. At least one phase must be over 0. |
| `words` | list | Lines shown in turn. Each item is a string, or `{ "text": "...", "seconds": 10 }`. The default is 10 seconds. |
| `art` | object | `{ "frames": ["frame 1", "frame 2"], "seconds": 1.5 }`. Each frame is a string; use `\n` for more than one line. The frames cycle. `art` can also be a bare list of frames. |

Limits: title 60 characters, description 160, each word 400, each art line 120 characters and 8 lines per frame. Text is wrapped to the terminal width. Keep the whole screen small: one to two lines per word, and at most 4 lines of art.

## Write a good session

- Use short, gentle sentences. One idea per line.
- Give the reader something to do: breathe, relax a body part, or let a thought pass.
- Use realistic breath times: `in` 3 to 5 seconds, `hold` 2 to 4 seconds, `out` 5 to 8 seconds.
- Do not tell the reader to wait for a time limit. The agent decides when the session ends.

## Example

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

## Steps

1. Choose a short name from the user's idea, for example `walk`.
2. Write `~/.config/om-code/sessions/<name>.json` with valid JSON. Keep it to the format above.
3. Check that the file is valid JSON.
4. Tell the user the name and that the session appears on the next turn. They choose it with `/om <name>`.

If the user asks to replace a built-in session (`breathe`, `box`, `unclench`, `drift`, `rain`, `campfire`, `stars`, `sprout`), write the file with that name.
