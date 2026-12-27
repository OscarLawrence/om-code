# Vision

om-code turns the time you wait for your coding agent into a short meditation.

Agents work in the background while we sit and watch a spinner. That wait is a small, recurring moment of tension. om-code offers something calm to look at during it: a breathing guide, a slow line of text, or simple ASCII art. When the agent stops, the screen goes away.

## Principles

- **Calm, not productive.** The screen should slow you down. It does not track progress, score you, or ask you to do anything.
- **No clock.** Sessions have no timers or countdowns. The agent decides when the wait ends.
- **Stay out of the way.** It appears only while the agent is working and clears when the turn ends. It never blocks the agent or the prompt.
- **Small and hackable.** A session is one JSON file. Anyone can make one, and an agent can write one for you.
- **Works with many agents.** The same sessions should run in every supported agent, with the agent-specific code kept thin.

## What it is not

- Not a productivity tracker, a dashboard, or a notification system.
- Not a replacement for watching the agent when you need to review its work.
- Not a place for long content. Each screen stays to a few lines.

## Distribution

Today om-code lives in a single GitHub repository and is used by one person. The goal is for people to find and install it without cloning the repo by hand.

- Publish through the plugin and skill marketplaces of each supported agent (Claude Code, Codex, Pi, OpenCode, Antigravity CLI) as they accept listings.
- Keep one source of truth. The repo stays canonical, and marketplace entries point at tagged releases rather than copies.
- Keep installation to one command per agent, with the README showing the exact command.
- Treat distribution as a later step. The core experience and session format come first, and the marketplace listings should not shape them.

## Direction

- Keep the session format simple enough to write by hand.
- Add supported agents when they offer a clean way to show content during a turn.
- Grow the built-in library slowly, favouring quiet, short sessions over feature breadth.
