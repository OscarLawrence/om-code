import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export async function selection(directory) {
  return readFile(join(directory, 'codex-session'), 'utf8').then((text) => text.trim(), () => undefined)
}
