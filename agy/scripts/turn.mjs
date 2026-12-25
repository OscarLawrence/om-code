import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

async function updateTurn(directory, event) {
  const { conversationId, rootConversationId, hookEventName } = event
  if (!conversationId || (rootConversationId && conversationId !== rootConversationId)) return

  const path = join(directory, 'turn.json')
  const previous = await readFile(path, 'utf8').then(JSON.parse, () => null)
  const sameSession = previous?.session === conversationId

  let state
  if (hookEventName === 'PreInvocation') {
    // Antigravity invokes the model several times in one turn, between tool calls.
    if (sameSession && previous.busy) return
    state = { session: conversationId, id: randomUUID(), startedAt: Date.now(), busy: true }
  } else if (hookEventName === 'Stop' && sameSession && previous.busy) {
    state = { ...previous, busy: false }
  }
  if (!state) return
  if (event.workspacePaths?.[0]) state.cwd = event.workspacePaths[0]

  const temporary = join(directory, randomUUID())
  try {
    await writeFile(temporary, JSON.stringify(state), { flag: 'wx' })
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

try {
  const directory = process.env.OM_CODE_TMUX_AGENT === 'agy' ? process.env.OM_CODE_RUN_DIR : undefined
  const chunks = []
  for await (const chunk of process.stdin) {
    if (directory) chunks.push(chunk)
  }
  if (directory) {
    await updateTurn(directory, JSON.parse(Buffer.concat(chunks).toString('utf8')))
  }
} catch {
  // The pane is optional; hook failures must never interfere with a turn.
}
console.log('{}')
