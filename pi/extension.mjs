import { OFF, TICK_MS, activeSession, frameAt, sessionList } from '../claude/lib/sessions.mjs'
import { configDir, loadLocalSessions } from '../lib/local-sessions.mjs'
import { saveSelection, selection } from '../lib/selection.mjs'

const widget = 'om-code'

export default function omCode(pi) {
  let timer
  let session

  pi.registerCommand('om', {
    description: 'List or select an om-code meditation',
    async handler(args, ctx) {
      if (!ctx.hasUI) return
      const { found, issues } = await loadLocalSessions()
      const name = args.trim().toLowerCase()
      if (!name || (name !== OFF && !found.has(name))) {
        const active = activeSession(await selection(configDir, 'pi'), found)
        const list = sessionList(active, found, issues, '/om')
        ctx.ui.notify(name ? `No session named "${name}".\n\n${list}` : list, name ? 'warning' : 'info')
        return
      }

      await saveSelection(configDir, 'pi', name)
      session = found.get(name)
      ctx.ui.notify(name === OFF ? 'om-code: meditations are off.' : `om-code: now showing ${session.title}.`, 'info')
    },
  })

  pi.on('agent_start', async (_event, ctx) => {
    if (!ctx.hasUI || timer) return
    const start = performance.now()
    const [{ found }, saved] = await Promise.all([loadLocalSessions(), selection(configDir, 'pi')])
    session = found.get(activeSession(saved, found))
    let previous = ''

    function render() {
      let lines
      if (session) {
        const frame = frameAt(session, (performance.now() - start) / 1000, process.stdout.columns)
        lines = [`om-code · ${frame.title} · /om to switch`]
        if (frame.breath) lines.push(frame.breath.label + ' ' + frame.breath.filled + frame.breath.empty)
        lines.push(...frame.art)
        if (frame.word) lines.push(frame.word)
        lines = lines.map((line) => line.replace(/\p{Cc}/gu, ' '))
      }
      const text = lines?.join('\n') ?? ''
      if (text !== previous) {
        ctx.ui.setWidget(widget, lines)
        previous = text
      }
    }

    render()
    timer = setInterval(render, TICK_MS)
  })

  function clear(_event, ctx) {
    if (!timer) return
    clearInterval(timer)
    timer = undefined
    ctx.ui.setWidget(widget, undefined)
  }

  pi.on('agent_settled', clear)
  pi.on('session_shutdown', clear)
}
