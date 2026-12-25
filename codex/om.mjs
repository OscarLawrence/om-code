import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { OFF, activeSession, sessionList } from '../claude/lib/sessions.mjs'
import { configDir, loadLocalSessions } from '../lib/local-sessions.mjs'
import { selection } from './selection.mjs'

async function choose(name) {
  const { found, issues } = await loadLocalSessions()
  const selected = activeSession(await selection(configDir), found)
  const command = 'node ' + JSON.stringify(process.argv[1])
  const list = () => sessionList(selected, found, issues, command)
  if (!name) return list()
  if (name !== OFF && !found.has(name)) throw new Error(`No session named "${name}".\n\n${list()}`)

  await mkdir(configDir, { recursive: true })
  const temporary = join(configDir, `.codex-session-${randomUUID()}`)
  try {
    await writeFile(temporary, name + '\n', { flag: 'wx' })
    await rename(temporary, join(configDir, 'codex-session'))
  } finally {
    await rm(temporary, { force: true })
  }
  return name === OFF ? 'om-code: meditations are off.' : `om-code: now showing ${found.get(name).title}.`
}

try {
  const message = await choose(process.argv[2]?.trim().toLowerCase())
  console.log(message.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' '))
} catch (error) {
  console.error(error.message.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' '))
  process.exitCode = 1
}
