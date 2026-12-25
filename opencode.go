//go:build linux || darwin

package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const inlineConfig = "OPENCODE_CLI_CONFIG_CONTENT"

func openCodeEnv(plugin string) ([]string, error) {
	inline := map[string]json.RawMessage{}
	if text := os.Getenv(inlineConfig); strings.TrimSpace(text) != "" {
		if err := json.Unmarshal([]byte(text), &inline); err != nil {
			return nil, fmt.Errorf("read %s: %w", inlineConfig, err)
		}
		if inline == nil {
			return nil, fmt.Errorf("%s must be a JSON object", inlineConfig)
		}
	}

	// OpenCode replaces arrays in inline config. Keep every effective plugin
	// entry in its original order, including options and disable directives.
	plugins, exists := inline["plugins"]
	if !exists {
		var err error
		plugins, err = globalOpenCodePlugins()
		if err != nil {
			return nil, err
		}
	}
	var entries []json.RawMessage
	if plugins != nil {
		if err := json.Unmarshal(plugins, &entries); err != nil {
			return nil, fmt.Errorf("read OpenCode's plugins array: %w", err)
		}
	}
	for _, entry := range entries {
		var name string
		if json.Unmarshal(entry, &name) != nil {
			var options struct {
				Package string `json:"package"`
			}
			if json.Unmarshal(entry, &options) == nil {
				name = options.Package
			}
		}
		if name == plugin {
			return os.Environ(), nil
		}
	}

	encodedPlugin, _ := json.Marshal(plugin)
	inline["plugins"], _ = json.Marshal(append(entries, encodedPlugin))
	encoded, err := json.Marshal(inline)
	if err != nil {
		return nil, err
	}

	env := make([]string, 0, len(os.Environ())+1)
	for _, variable := range os.Environ() {
		if !strings.HasPrefix(variable, inlineConfig+"=") {
			env = append(env, variable)
		}
	}
	return append(env, inlineConfig+"="+string(encoded)), nil
}

func globalOpenCodePlugins() (json.RawMessage, error) {
	config := os.Getenv("XDG_CONFIG_HOME")
	if config == "" {
		home, err := os.UserHomeDir()
		if err != nil {
			return nil, err
		}
		config = filepath.Join(home, ".config")
	}

	path := filepath.Join(config, "opencode", "cli.json")
	data, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var settings struct {
		Plugins json.RawMessage `json:"plugins"`
	}
	if err := json.Unmarshal(data, &settings); err != nil {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}
	return settings.Plugins, nil
}
