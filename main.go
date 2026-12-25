//go:build linux || darwin

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

const usage = `Usage: om-code <command> [arguments]

  claude [args...]    Launch Claude Code with the om-code plugin
  opencode [args...]  Launch OpenCode V2 with the om-code TUI plugin
  codex [args...]     Launch Codex with the om-code tmux pane
  pi [args...]        Launch Pi with the om-code extension
  agy [args...]       Launch Antigravity CLI with the om-code tmux pane
  session [--agent codex|agy] [name]
                      List or select meditations (defaults to Codex)

Agent arguments are passed through as written.
Build the binary in the checkout, or set OM_CODE_ROOT to its path.
`

func main() {
	args := os.Args[1:]
	if len(args) == 0 || args[0] == "--help" || args[0] == "-h" || args[0] == "help" {
		fmt.Print(usage)
		return
	}

	switch args[0] {
	case "claude", "opencode", "codex", "pi", "agy":
	case "session":
		sessionArgs := args[1:]
		if len(sessionArgs) > 0 && sessionArgs[0] == "--agent" && len(sessionArgs) >= 2 &&
			(sessionArgs[1] == "codex" || sessionArgs[1] == "agy") {
			sessionArgs = sessionArgs[2:]
		}
		if len(sessionArgs) > 1 || (len(sessionArgs) == 1 && sessionArgs[0] == "--agent") {
			fmt.Fprintln(os.Stderr, "Usage: om-code session [--agent codex|agy] [name]")
			os.Exit(2)
		}
	default:
		fmt.Fprintf(os.Stderr, "om-code: unknown command %q\n\n%s", args[0], usage)
		os.Exit(2)
	}

	if err := launch(args[0], args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "om-code:", err)
		os.Exit(1)
	}
}

func checkoutRoot() (string, error) {
	if root := os.Getenv("OM_CODE_ROOT"); root != "" {
		return filepath.Abs(root)
	}
	binary, err := os.Executable()
	if err != nil {
		return "", err
	}
	binary, err = filepath.EvalSymlinks(binary)
	if err != nil {
		return "", err
	}
	return filepath.Dir(binary), nil
}

func launch(command string, args []string) error {
	root, err := checkoutRoot()
	if err != nil {
		return err
	}

	var entry string
	program := command
	env := os.Environ()
	switch command {
	case "claude":
		plugin := filepath.Join(root, "claude")
		entry = filepath.Join(plugin, ".claude-plugin", "plugin.json")
		args = append([]string{"--plugin-dir", plugin}, args...)
	case "opencode":
		entry = filepath.Join(root, "opencode", "tui.tsx")
	case "pi":
		entry = filepath.Join(root, "pi", "extension.mjs")
		args = append([]string{"--extension", entry}, args...)
	case "codex":
		entry = filepath.Join(root, "codex", "with-om.sh")
		program = "bash"
		args = append([]string{entry}, args...)
	case "agy":
		entry = filepath.Join(root, "lib", "with-om.sh")
		program = "bash"
		args = append([]string{entry, "agy", "--no-server"}, args...)
	case "session":
		entry = filepath.Join(root, "codex", "om.mjs")
		program = "node"
		args = append([]string{entry}, args...)
	}

	if _, err := os.Stat(entry); err != nil {
		return fmt.Errorf("%w; build om-code in the checkout or set OM_CODE_ROOT", err)
	}
	if command == "opencode" {
		env, err = openCodeEnv(filepath.Dir(entry))
		if err != nil {
			return err
		}
	}

	path, err := exec.LookPath(program)
	if err != nil {
		return err
	}
	// Replace the launcher so the agent keeps the terminal and receives signals directly.
	return syscall.Exec(path, append([]string{program}, args...), env)
}
