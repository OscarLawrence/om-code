import { execFileSync } from 'node:child_process'
import { access, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { OFF, RANDOM, TICK_MS, activeSession, frameAt, randomSessionName } from '../claude/lib/sessions.mjs'
import { configDir, loadLocalSessions } from './local-sessions.mjs'
import { selection } from './selection.mjs'

const script = fileURLToPath(import.meta.url)

function tmux(...args) {
  try {
    return execFileSync('tmux', args, { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }).trim()
  } catch {
    // The target may have closed, or the terminal may be too small to split.
    return ''
  }
}

function readTurn(directory) {
  return readFile(join(directory, 'turn.json'), 'utf8').then(JSON.parse).catch(() => null)
}

async function watch(directory, target, owner, agent) {
  let pane = ''
  let showingTurn = null
  let randomTurn = null
  let randomName
  try {
    for (;;) {
      try {
        process.kill(owner, 0)
        await access(directory)
      } catch {
        break
      }

      const turn = await readTurn(directory)
      const selected = await selection(configDir, agent)
      const visibleTurn = turn?.busy && selected !== OFF ? `${turn.session}/${turn.id}` : null
      if (visibleTurn !== showingTurn) {
        if (pane) tmux('kill-pane', '-t', pane)
        pane = ''
        if (visibleTurn) {
          // The hooks report where the agent works; else use the launch directory.
          const projectDir = turn.cwd ?? process.cwd()
          // A permission prompt or changing the selection can reopen the same turn's pane.
          if (visibleTurn !== randomTurn) {
            const { found } = await loadLocalSessions({ agent, projectDir })
            randomName = randomSessionName(found)
            randomTurn = visibleTurn
          }
          pane = tmux(
            'split-window', '-d', '-v', '-l', '12', '-t', target, '-P', '-F', '#{pane_id}',
            '--', process.execPath, script, 'paint', directory, configDir, agent, turn.session, turn.id, projectDir, randomName ?? '',
          )
        }
        showingTurn = visibleTurn
      }
      await delay(TICK_MS)
    }
  } finally {
    if (pane) tmux('kill-pane', '-t', pane)
    await rm(directory, { recursive: true, force: true })
  }
}

async function paint(directory, settingsDir, agent, sessionID, turnID, projectDir, randomName) {
  const { found } = await loadLocalSessions({ agent, projectDir, directory: settingsDir })
  let previous = ''
  for (;;) {
    const turn = await readTurn(directory)
    if (turn?.session !== sessionID || turn.id !== turnID) return
    const active = activeSession(await selection(settingsDir, agent), found)
    const session = found.get(active === RANDOM ? randomName : active)
    if (!turn.busy || !session) {
      if (previous) process.stdout.write('\x1b[H\x1b[J')
      previous = ''
      await delay(TICK_MS)
      continue
    }

    const elapsed = Math.max(0, (Date.now() - turn.startedAt) / 1000)
    const frame = frameAt(session, elapsed, process.stdout.columns)
    const lines = [`om-code · ${frame.title}`]
    if (frame.breath) {
      const { label, filled, empty } = frame.breath
      lines.push(label + ' ' + filled + empty)
    }
    lines.push(...frame.art)
    if (frame.word) lines.push(frame.word)

    // Clear each line as it is redrawn. User-authored sessions are plain text.
    const text = lines.slice(0, process.stdout.rows || 12)
      .map((line) => line.replace(/\p{Cc}/gu, ' ') + '\x1b[K').join('\r\n')
    if (text !== previous) {
      process.stdout.write('\x1b[?25l\x1b[?7l\x1b[H' + text + '\x1b[J')
      previous = text
    }
    await delay(TICK_MS)
  }
}

const [mode, ...args] = process.argv.slice(2)
if (mode === 'watch' && process.env.OM_CODE_RUN_DIR) {
  const [target, owner, agent] = args
  await watch(process.env.OM_CODE_RUN_DIR, target, Number(owner), agent)
} else if (mode === 'paint') {
  await paint(...args)
}
