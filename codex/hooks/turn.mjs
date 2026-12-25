import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const directory = process.env.OM_CODE_RUN_DIR
if (directory) {
  try {
    const chunks = []
    for await (const chunk of process.stdin) chunks.push(chunk)
    const event = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const path = join(directory, 'turn.json')
    const previous = await readFile(path, 'utf8').then(JSON.parse, () => null)

    // Model hooks can also run for subagents. Only follow the main turn.
    if (!event.agent_id && !event.agent_type) {
      const { hook_event_name: name, session_id: session, turn_id: id } = event
      const sameSession = previous?.session === session
      const sameTurn = sameSession && previous?.id === id
      let state
      if (name === 'PreModelRequest' && id) {
        state = { session, id, startedAt: sameTurn ? previous.startedAt : Date.now(), busy: true }
      } else if ((name === 'SessionEnd' && sameSession) || (sameTurn && ['Stop', 'Interrupt'].includes(name))) {
        state = { ...previous, busy: false }
      } else if (sameTurn && (name === 'PermissionRequest' || (
        name === 'PostModelRequest' && ['failed', 'cancelled'].includes(event.status)
      ))) {
        state = { ...previous, busy: false }
      }

      if (state) {
        if (event.cwd) state.cwd = event.cwd
        const temporary = join(directory, randomUUID())
        try {
          await writeFile(temporary, JSON.stringify(state), { flag: 'wx' })
          await rename(temporary, path)
        } finally {
          await rm(temporary, { force: true })
        }
      }
    }
  } catch {
    // A missing launcher or a closed pane must not affect Codex's turn.
  }
}
