import { expect, mock, test } from 'claude-code/testing'

const HOME = '/home/test'
const USER_DIR = HOME + '/.config/om-code/sessions'
const AGENT_DIR = HOME + '/.config/om-code/claude/sessions'
const PROJECT_DIR = '/work/.om-code/sessions'

// Small session files that stand in for the built-in ones
const BUILTIN: Record<string, string> = {
  'breathe.json': JSON.stringify({
    title: 'Breathe',
    description: 'Slow 4-2-6 breath',
    breath: { in: 4, hold: 2, out: 6 },
    words: [
      { text: 'First word', seconds: 10 },
      { text: 'Second word', seconds: 10 },
    ],
  }),
  'box.json': JSON.stringify({
    title: 'Box Breathing',
    breath: { in: 4, hold: 4, out: 4, rest: 4 },
    words: ['Box word'],
  }),
}

// What Claude Code passes to the band's ui.render hook, apart from isWorking
const BAND = (isWorking: boolean) =>
  ({
    plugin: 'om-code',
    component: 'AbovePrompt',
    surface: 'terminal',
    viewport: { columns: 100, rows: 30 },
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isFocused: false,
      isWorking,
      maxRows: 8,
      bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 7 },
      view: {},
    },
  }) as const

type World = { builtin: Record<string, string>; user: Record<string, string>; agent?: Record<string, string>; project?: Record<string, string>; saved?: [string, unknown][] }

// Stub the mods API calls the mod makes, with files in memory
async function setUp($: any, on: any, world: World) {
  const clock = mock.clock(on)
  const saved = new Map<string, unknown>(world.saved ?? [])
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', () => ({ value: undefined }))
  on('env.get', ($: any, e: any) => ({ value: e.name === 'HOME' ? HOME : undefined }))
  on('session.cwd', () => ({ value: '/work' }))
  const folder = (path: string) =>
    path === USER_DIR ? world.user
      : path === AGENT_DIR ? world.agent ?? {}
      : path === PROJECT_DIR ? world.project ?? {}
      : world.builtin
  on('fs.list', ($: any, e: any) => {
    const dir = folder(e.path)
    return {
      value: Object.keys(dir).map((name) => ({ name, kind: 'file', size: dir[name].length, mtimeMs: 0 })),
    }
  })
  on('fs.read', ($: any, e: any) => {
    const name = e.path.split('/').pop()
    const dir = folder(e.path.slice(0, e.path.lastIndexOf('/')))
    if (!(name in dir)) return { deny: 'no such file' }
    return { value: dir[name] }
  })
  on('store.get', ($: any, e: any) => ({ value: saved.get(e.key) }))
  on('store.set', ($: any, e: any) => {
    saved.set(e.key, e.value)
    return { value: undefined }
  })
  on('turn.start', ($: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  return { clock, saved }
}

test('shows the meditation screen while Claude works, and moves with time', async ($, on) => {
  const { clock } = await setUp($, on, { builtin: BUILTIN, user: {}, saved: [['om.session', 'breathe']] })
  await $.turn.start({ text: 'fix the tests', turnId: 't1' })

  const ui = await $.ui.mount(BAND(true) as any)
  expect(await ui.find({ type: 'Text', text: /om-code · Breathe/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Breathe in/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /First word/ })).toBeDefined()
  await ui.unmount()

  // After ten seconds the second word shows
  await clock.advance(10000)
  const later = await $.ui.mount(BAND(true) as any)
  expect(await later.find({ type: 'Text', text: /Second word/ })).toBeDefined()
  expect(await later.find({ type: 'Text', text: /First word/ })).toBeUndefined()
  await later.unmount()
})

test('draws nothing when Claude is idle', async ($, on) => {
  await setUp($, on, { builtin: BUILTIN, user: {} })

  // Before any turn
  const idle = await $.ui.mount(BAND(false) as any)
  expect(await idle.find({ type: 'Text', text: /Breathe/ })).toBeUndefined()
  await idle.unmount()

  // After a turn completes, even if the band still says isWorking
  await $.turn.start({ text: 'hi', turnId: 't2' })
  await $.turn.complete({ turnId: 't2', reason: 'answer', answer: 'ok', durationMs: 1000, isAborted: false })
  const after = await $.ui.mount(BAND(false) as any)
  expect(await after.find({ type: 'Text', text: /Breathe/ })).toBeUndefined()
  await after.unmount()
})

test('/om lists sessions, /om <name> switches the session and saves it', async ($, on) => {
  const { saved } = await setUp($, on, { builtin: BUILTIN, user: {} })

  const list = await $.command.run({ command: 'om', args: '' })
  expect(list.text).toContain('breathe')
  expect(list.text).toContain('box')
  expect(list.text).toContain('random — pick a session at random each turn')
  expect(list.text).toContain('off')

  const picked = await $.command.run({ command: 'om', args: 'box' })
  expect(picked.text).toContain('Box Breathing')
  expect(saved.get('om.session')).toBe('box')

  await $.turn.start({ text: 'x', turnId: 't3' })
  const ui = await $.ui.mount(BAND(true) as any)
  expect(await ui.find({ type: 'Text', text: /om-code · Box Breathing/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Box word/ })).toBeDefined()
  await ui.unmount()
})

test('/om random saves the mode and picks from the sessions loaded for each turn', async ($, on) => {
  const user: Record<string, string> = {
    'walk.json': JSON.stringify({ title: 'Walk', words: ['Take a walk in your mind'] }),
    'bad.json': '{ not json',
  }
  const { saved } = await setUp($, on, { builtin: {}, user, saved: [['om.session', 'off']] })

  const enabled = await $.command.run({ command: 'om', args: 'random' })
  expect(enabled.text).toContain('random session each turn')
  expect(saved.get('om.session')).toBe('random')
  const list = await $.command.run({ command: 'om', args: '' })
  expect(list.text).toContain('● random')

  await $.turn.start({ text: 'first', turnId: 'random-1' })
  const first = await $.ui.mount(BAND(true) as any)
  expect(await first.find({ type: 'Text', text: /om-code · Walk/ })).toBeDefined()
  await first.unmount()
  await $.turn.complete({ turnId: 'random-1', reason: 'answer', answer: 'ok', durationMs: 1000, isAborted: false })

  delete user['walk.json']
  user['rain.json'] = JSON.stringify({ title: 'Rain', words: ['Listen to the drops'] })
  await $.turn.start({ text: 'second', turnId: 'random-2' })
  const second = await $.ui.mount(BAND(true) as any)
  expect(await second.find({ type: 'Text', text: /om-code · Rain/ })).toBeDefined()
  expect(saved.get('om.session')).toBe('random')
  await second.unmount()
})

test('/om off hides the screen', async ($, on) => {
  const { saved } = await setUp($, on, { builtin: BUILTIN, user: {} })
  await $.turn.start({ text: 'x', turnId: 't4' })

  const answer = await $.command.run({ command: 'om', args: 'off' })
  expect(answer.text).toContain('off')
  expect(saved.get('om.session')).toBe('off')

  const ui = await $.ui.mount(BAND(true) as any)
  expect(await ui.find({ type: 'Text', text: /om-code/ })).toBeUndefined()
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})

test('loads user sessions, reports broken files, and keeps working', async ($, on) => {
  const user = {
    'walk.json': JSON.stringify({ title: 'Walk', breath: { in: 3, out: 5 }, words: ['Take a walk in your mind'] }),
    'bad.json': '{ not json',
  }
  await setUp($, on, { builtin: BUILTIN, user, saved: [['om.session', 'breathe']] })
  await $.turn.start({ text: 'x', turnId: 't5' })

  const list = await $.command.run({ command: 'om', args: '' })
  expect(list.text).toContain('walk')
  expect(list.text).toContain('bad')

  // A broken file does not break the active session
  const before = await $.ui.mount(BAND(true) as any)
  expect(await before.find({ type: 'Text', text: /om-code · Breathe/ })).toBeDefined()
  await before.unmount()

  await $.command.run({ command: 'om', args: 'walk' })
  const after = await $.ui.mount(BAND(true) as any)
  expect(await after.find({ type: 'Text', text: /om-code · Walk/ })).toBeDefined()
  expect(await after.find({ type: 'Text', text: /Take a walk in your mind/ })).toBeDefined()
  await after.unmount()
})

test('the saved session is used again on the next session', async ($, on) => {
  await setUp($, on, { builtin: BUILTIN, user: {}, saved: [['om.session', 'box']] })
  await $.turn.start({ text: 'x', turnId: 't6' })
  const ui = await $.ui.mount(BAND(true) as any)
  expect(await ui.find({ type: 'Text', text: /om-code · Box Breathing/ })).toBeDefined()
  await ui.unmount()
})

test('random is the default when nothing is saved', async ($, on) => {
  await setUp($, on, { builtin: BUILTIN, user: {} })
  const list = await $.command.run({ command: 'om', args: '' })
  expect(list.text).toContain('● random')

  await $.turn.start({ text: 'x', turnId: 't7' })
  const ui = await $.ui.mount(BAND(true) as any)
  expect(await ui.find({ type: 'Text', text: /om-code · (Breathe|Box Breathing)/ })).toBeDefined()
  await ui.unmount()
})

test('project sessions replace agent sessions, which replace shared ones', async ($, on) => {
  const file = (title: string) => JSON.stringify({ title, words: ['x'] })
  await setUp($, on, {
    builtin: BUILTIN,
    user: { 'walk.json': file('Shared Walk'), 'sit.json': file('Shared Sit') },
    agent: { 'walk.json': file('Agent Walk'), 'sit.json': file('Agent Sit') },
    project: { 'walk.json': file('Project\u001b Walk') },
  })
  const walk = await $.command.run({ command: 'om', args: 'walk' })
  expect(walk.text).toContain('Project  Walk')
  const sit = await $.command.run({ command: 'om', args: 'sit' })
  expect(sit.text).toContain('Agent Sit')
})
