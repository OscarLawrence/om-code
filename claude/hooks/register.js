// Draw a meditation band above the prompt while Claude works.
import { DEFAULT_SESSION, OFF, TICK_MS, activeSession, configDirectory, frameAt, loadSessions, sessionList } from '../lib/sessions.mjs'

const STORE_KEY = 'om.session'

async function reload($) {
  const xdg = await $.env.get('XDG_CONFIG_HOME')
  const home = xdg ? undefined : await $.env.get('HOME')
  return loadSessions({
    list: (dir) => $.fs.list(dir),
    read: (path) => $.fs.read(path),
  }, $.plugin.root + '/sessions', configDirectory(xdg, home))
}

export function register(on) {
  let working = false
  let startedAt = null
  let active = DEFAULT_SESSION
  let sessions = new Map()
  let problems = []

  on('session.start', async ($, e, next) => {
    const loaded = await reload($)
    sessions = loaded.found
    problems = loaded.issues
    active = activeSession(await $.store.get(STORE_KEY), sessions)

    $.clock.every(TICK_MS, () => {
      if (working) $.ui.invalidate('ui.render')
    })

    try {
      await $.command.register({
        name: 'om',
        description: 'Choose the om-code meditation screen shown while Claude works',
        argumentHint: '[name]',
        immediate: true,
      })
    } catch {
      // Another command holds /om. The screen still follows the saved session.
    }
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      startedAt = await $.clock.now()
      working = true
      const loaded = await reload($)
      sessions = loaded.found
      problems = loaded.issues
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      working = false
      startedAt = null
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('command.run', { command: 'om' }, async ($, e) => {
    const loaded = await reload($)
    sessions = loaded.found
    problems = loaded.issues
    const arg = (e.args || '').trim().toLowerCase()
    const list = () => sessionList(active, sessions, problems, '/om')
    if (!arg) return { text: list(), isTextDisplayOnly: true }
    if (arg !== OFF && !sessions.has(arg)) {
      return { text: 'om-code: no session named "' + arg + '".\n\n' + list(), isTextDisplayOnly: true }
    }
    active = arg
    await $.store.set(STORE_KEY, arg)
    $.ui.invalidate('ui.render')
    const text = arg === OFF
      ? 'om-code: meditations are off. Use /om <name> to turn one on.'
      : 'om-code: now showing ' + sessions.get(arg).title + '.'
    return { text, isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    working = e.props.isWorking
    if (!working || e.props.hasSurvey || e.props.isCollapsed) return next(e)
    const session = sessions.get(active)
    if (!session) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const now = await $.clock.now()
    if (startedAt === null || now < startedAt) startedAt = now
    const frame = frameAt(session, (now - startedAt) / 1000, e.props.bodyColumns || 80)
    const rows = [
      Text({ dimColor: true, wrap: 'truncate-end', children: ['om-code · ' + frame.title + ' · /om to switch'] }),
    ]

    if (frame.breath) {
      const { label, filled, empty } = frame.breath
      const bar = [Text({ children: [label] })]
      if (filled) bar.push(Text({ color: 'claude', children: [filled] }))
      if (empty) bar.push(Text({ dimColor: true, children: [empty] }))
      rows.push(Box({ flexDirection: 'row', columnGap: 1, children: bar }))
    }
    for (const line of frame.art) rows.push(Text({ children: [line] }))
    if (frame.word) {
      rows.push(Text({ italic: true, wrap: 'wrap', maxLines: 2, children: [frame.word] }))
    }

    return Box({ flexDirection: 'column', paddingLeft: 1, children: rows })
  })
}
