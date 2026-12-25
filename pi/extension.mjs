import { RANDOM, TICK_MS, activeSession, frameAt, randomSessionName, resolveSelection, selectionMessage, sessionList } from '../claude/lib/sessions.mjs'
import { configDir, loadLocalSessions } from '../lib/local-sessions.mjs'
import { saveSelection, selection } from '../lib/selection.mjs'

const widget = 'om-code'

export default function omCode(pi) {
  let timer
  let session
  let randomName

  pi.registerCommand('om', {
    description: 'List or select an om-code meditation',
    async handler(args, ctx) {
      if (!ctx.hasUI) return
      const { found, issues } = await loadLocalSessions({ agent: 'pi', projectDir: ctx.cwd })
      const { name, error } = resolveSelection(args.trim().toLowerCase(), found)
      if (!name) {
        const active = activeSession(await selection(configDir, 'pi'), found)
        const list = sessionList(active, found, issues, '/om')
        ctx.ui.notify(error ? error + '\n\n' + list : list, error ? 'warning' : 'info')
        return
      }

      await saveSelection(configDir, 'pi', name)
      session = found.get(name === RANDOM ? randomName : name)
      ctx.ui.notify(selectionMessage(name, found), 'info')
    },
  })

  pi.on('agent_start', async (_event, ctx) => {
    if (!ctx.hasUI || timer) return
    const start = performance.now()
    const [{ found }, saved] = await Promise.all([loadLocalSessions({ agent: 'pi', projectDir: ctx.cwd }), selection(configDir, 'pi')])
    randomName = randomSessionName(found)
    const active = activeSession(saved, found)
    session = found.get(active === RANDOM ? randomName : active)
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
    randomName = undefined
    ctx.ui.setWidget(widget, undefined)
  }

  pi.on('agent_settled', clear)
  pi.on('session_shutdown', clear)
}
