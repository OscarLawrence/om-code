import { OFF, activeSession, sessionList } from '../claude/lib/sessions.mjs'
import { configDir, loadLocalSessions } from '../lib/local-sessions.mjs'
import { saveSelection, selection } from '../lib/selection.mjs'

async function choose(agent, name) {
  const { found, issues } = await loadLocalSessions()
  const selected = activeSession(await selection(configDir, agent), found)
  const command = agent === 'agy'
    ? 'om-code session --agent agy'
    : 'node ' + JSON.stringify(process.argv[1])
  const list = () => sessionList(selected, found, issues, command)
  if (!name) return list()
  if (name !== OFF && !found.has(name)) throw new Error(`No session named "${name}".\n\n${list()}`)

  await saveSelection(configDir, agent, name)
  return name === OFF ? 'om-code: meditations are off.' : `om-code: now showing ${found.get(name).title}.`
}

try {
  const args = process.argv.slice(2)
  const agent = args[0] === '--agent' ? args.splice(0, 2)[1] : 'codex'
  if (agent !== 'codex' && agent !== 'agy') throw new Error('Use --agent codex or --agent agy.')
  const message = await choose(agent, args[0]?.trim().toLowerCase())
  console.log(message.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' '))
} catch (error) {
  console.error(error.message.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' '))
  process.exitCode = 1
}
