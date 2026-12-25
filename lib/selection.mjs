import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export function selection(directory, agent) {
  return readFile(join(directory, `${agent}-session`), 'utf8').then((text) => text.trim(), () => undefined)
}

export async function saveSelection(directory, agent, name) {
  await mkdir(directory, { recursive: true })
  const temporary = join(directory, `.${agent}-session-${randomUUID()}`)
  try {
    await writeFile(temporary, name + '\n', { flag: 'wx' })
    await rename(temporary, join(directory, `${agent}-session`))
  } finally {
    await rm(temporary, { force: true })
  }
}
