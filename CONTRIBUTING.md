# Contributing

## Build and test

From the checkout, use Go 1.22 or later:

```sh
go build -o om-code .
go test ./...
```

For changes to the shared session module, use Node.js 20 or later:

```sh
node --test lib/sessions.test.mjs
```

For Claude Code changes, run the plugin checks with a version of Claude Code that supports mods:

```sh
claude plugin validate .claude-plugin/plugin.json
claude plugin test .
```

Use the [README](README.md#choose-your-agent) to try changes in the affected agents. For session commands, try listing sessions, choosing a named session, running several turns in `random` mode, and turning meditations `off`.

## Submit a change

Keep pull requests focused and describe what changed and how you checked it. If you change session behavior or the JSON format, update the [README](README.md) or [session format guide](docs/sessions.md) as appropriate.
