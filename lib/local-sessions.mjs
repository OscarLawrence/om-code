import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { configDirectory, loadSessions } from '../claude/lib/sessions.mjs'

export const configDir = configDirectory(process.env.XDG_CONFIG_HOME, homedir())
const builtins = fileURLToPath(new URL('../claude/sessions', import.meta.url))
const fs = {
  async list(dir) {
    const entries = await readdir(dir, { withFileTypes: true })
    return entries.filter((entry) => entry.isFile()).map(({ name }) => ({ name, kind: 'file' }))
  },
  read: (path) => readFile(path, 'utf8'),
}

export function loadLocalSessions(directory = configDir) {
  return loadSessions(fs, builtins, directory)
}
