// Shared session format and animation, with no host or filesystem dependencies.
export const OFF = 'off'
export const RANDOM = 'random'
export const DEFAULT_SESSION = RANDOM
export const TICK_MS = 250
const BAR_WIDTH = 16
const LABEL_WIDTH = 12
const DEFAULT_WORD_SECONDS = 10

// Project session files come from whatever repository is open, so never let
// their text carry terminal control sequences.
function plain(text) {
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ')
}

// Keep at most `max` characters. Count code points, not UTF-16 units, so an emoji
// at the edge is kept whole instead of leaving a broken half.
function cut(text, max) {
  return Array.from(text).slice(0, max).join('')
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

// A breath phase in seconds. Zero or less means the phase is skipped.
function phaseSeconds(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return clampNumber(value, 0.5, 120)
}

// Turn one session file into a session, or a problem text.
function parseSession(name, text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { problem: name + ': not valid JSON' }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { problem: name + ': must be a JSON object' }
  }

  const session = {
    name,
    title: typeof raw.title === 'string' && raw.title.trim() ? cut(plain(raw.title).trim(), 60) : name,
    description: typeof raw.description === 'string' ? cut(plain(raw.description).trim(), 160) : '',
  }

  if (raw.breath !== undefined) {
    if (!raw.breath || typeof raw.breath !== 'object' || Array.isArray(raw.breath)) {
      return { problem: name + ': breath must be an object' }
    }
    // Say what is wrong instead of showing a guide that lacks a phase.
    for (const phase of ['in', 'hold', 'out', 'rest']) {
      const value = raw.breath[phase] ?? 0
      if (typeof value !== 'number') {
        return { problem: name + ': breath "' + phase + '" must be a number of seconds, without quotes' }
      }
    }
    const breath = {
      in: phaseSeconds(raw.breath.in),
      hold: phaseSeconds(raw.breath.hold),
      out: phaseSeconds(raw.breath.out),
      rest: phaseSeconds(raw.breath.rest),
    }
    if (breath.in + breath.hold + breath.out + breath.rest <= 0) {
      return { problem: name + ': breath needs "in", "hold", "out" or "rest" over 0' }
    }
    session.breath = breath
  }

  if (raw.words !== undefined) {
    if (!Array.isArray(raw.words)) return { problem: name + ': words must be a list' }
    const words = []
    for (const item of raw.words) {
      const text = typeof item === 'string' ? item : item && typeof item === 'object' ? item.text : null
      if (typeof text !== 'string') return { problem: name + ': each word needs a text' }
      if (!text.trim()) continue
      const seconds =
        item && typeof item === 'object' && typeof item.seconds === 'number' && item.seconds > 0
          ? clampNumber(item.seconds, 1, 300)
          : DEFAULT_WORD_SECONDS
      words.push({ text: cut(plain(text).trim(), 400), seconds })
    }
    if (words.length) session.words = words.slice(0, 50)
  }

  if (raw.art !== undefined) {
    const source = Array.isArray(raw.art) ? { frames: raw.art } : raw.art
    if (!source || typeof source !== 'object' || !Array.isArray(source.frames)) {
      return { problem: name + ': art needs frames' }
    }
    const invalid = source.frames.findIndex((frame) => typeof frame !== 'string')
    if (invalid !== -1) {
      return { problem: name + ': art frame ' + (invalid + 1) + ' must be one string, with \\n between lines' }
    }
    const frames = source.frames
      .map((frame) =>
        frame
          .replace(/\r/g, '')
          .split('\n')
          .slice(0, 8)
          .map((line) => cut(plain(line), 120)),
      )
      .filter((frame) => frame.some((line) => line.trim()))
      .slice(0, 60)
    if (frames.length) {
      // Keep every frame the same height so the prompt does not jump. Blank lines
      // hold a space because some terminal UIs give empty text no height.
      const height = Math.max(...frames.map((frame) => frame.length))
      session.art = {
        frames: frames.map((frame) => Array.from({ length: height }, (_, row) => frame[row] || ' ')),
        seconds:
          typeof source.seconds === 'number' && source.seconds > 0
            ? clampNumber(source.seconds, 0.2, 60)
            : 1,
      }
    }
  }

  if (!session.breath && !session.words && !session.art) {
    return { problem: name + ': needs breath, words or art' }
  }
  return { session }
}

// Read every .json file in one sessions folder into `into`. A bad file adds a
// problem and leaves the rest working.
async function readSessionsDir(fs, dir, into, issues) {
  let entries
  try {
    entries = await fs.list(dir)
  } catch {
    // No folder yet: nothing to load.
    return
  }
  for (const entry of entries) {
    if (entry.kind !== 'file' || !entry.name.endsWith('.json')) continue
    const name = entry.name.slice(0, -5)
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(name) || name === OFF) {
      issues.push(entry.name + ': use lowercase letters, digits, - and _ in the name')
      continue
    }
    if (name === RANDOM) {
      issues.push(entry.name + ': random is reserved; rename this file to use the session')
      continue
    }
    let text
    try {
      text = await fs.read(dir + '/' + entry.name)
    } catch {
      issues.push(entry.name + ': could not be read')
      continue
    }
    const parsed = parseSession(name, text)
    if (parsed.problem) issues.push(parsed.problem)
    else into.set(name, parsed.session)
  }
}

export function configDirectory(xdg, home) {
  if (xdg) return xdg.replace(/\/+$/, '') + '/om-code'
  if (home) return home.replace(/\/+$/, '') + '/.config/om-code'
  return null
}

// Load sessions from the widest scope to the narrowest, so a later file replaces
// an earlier one with the same name: built-in, the user's, the user's for this
// agent, then the project's.
export async function loadSessions(fs, builtins, configDir, { agent, projectDir } = {}) {
  const found = new Map()
  const issues = []
  await readSessionsDir(fs, builtins, found, issues)
  if (configDir) {
    await readSessionsDir(fs, configDir + '/sessions', found, issues)
    if (agent) await readSessionsDir(fs, configDir + '/' + agent + '/sessions', found, issues)
  }
  if (projectDir) await readSessionsDir(fs, projectDir.replace(/\/+$/, '') + '/.om-code/sessions', found, issues)
  return { found, issues }
}

export function activeSession(saved, sessions) {
  return saved === OFF || saved === RANDOM || sessions.has(saved) ? saved : DEFAULT_SESSION
}

export function randomSessionName(sessions) {
  const names = [...sessions.keys()]
  return names[Math.floor(Math.random() * names.length)]
}

export function resolveSelection(arg, sessions) {
  if (!arg) return {}
  if (arg === OFF || arg === RANDOM || sessions.has(arg)) return { name: arg }
  return { error: `No session named "${arg}".` }
}

export function selectionMessage(name, sessions) {
  if (name === RANDOM) return 'om-code: picking a random session each turn.'
  if (name === OFF) return 'om-code: meditations are off.'
  return 'om-code: now showing ' + sessions.get(name).title + '.'
}

// Which breath phase is running and how full the bar is (0 to 1).
function breathAt(breath, elapsed) {
  const cycle = breath.in + breath.hold + breath.out + breath.rest
  let t = elapsed % cycle
  if (t < breath.in) return { label: 'Breathe in', fill: breath.in > 0 ? t / breath.in : 1 }
  t -= breath.in
  if (t < breath.hold) return { label: 'Hold', fill: 1 }
  t -= breath.hold
  if (t < breath.out) return { label: 'Breathe out', fill: 1 - t / breath.out }
  return { label: 'Rest', fill: 0 }
}

function wordAt(words, elapsed) {
  let total = 0
  for (const word of words) total += word.seconds
  let t = elapsed % total
  for (const word of words) {
    if (t < word.seconds) return word.text
    t -= word.seconds
  }
  return words[words.length - 1].text
}

export function sessionList(active, sessions, problems, command) {
  const lines = ['om-code sessions (active: ' + active + ')']
  const names = [...sessions.keys()].sort()
  for (const name of names) {
    const session = sessions.get(name)
    const mark = name === active ? '● ' : '○ '
    lines.push(mark + name + (session.description ? ' — ' + session.description : ''))
  }
  lines.push((active === RANDOM ? '● ' : '○ ') + 'random — pick a session at random each turn')
  lines.push((active === OFF ? '● ' : '○ ') + 'off — stop showing meditations')
  if (problems.length) {
    lines.push('')
    lines.push('Not loaded:')
    for (const problem of problems) lines.push('  ' + problem)
  }
  lines.push('')
  lines.push('Use ' + command + ' <name> to choose a session.')
  lines.push('Your own sessions: ~/.config/om-code/sessions/<name>.json')
  lines.push('Project sessions: .om-code/sessions/<name>.json')
  return lines.join('\n')
}

export function frameAt(session, elapsed, columns = 80) {
  const frame = { title: session.title, art: [] }
  if (session.breath) {
    const phase = breathAt(session.breath, elapsed)
    const width = Math.max(6, Math.min(BAR_WIDTH, columns - LABEL_WIDTH - 6))
    const filled = clampNumber(Math.round(phase.fill * width), 0, width)
    frame.breath = {
      label: phase.label.padEnd(LABEL_WIDTH),
      filled: '█'.repeat(filled),
      empty: '░'.repeat(width - filled),
    }
  }
  if (session.art) {
    const index = Math.floor(elapsed / session.art.seconds) % session.art.frames.length
    frame.art = session.art.frames[index]
  }
  if (session.words) frame.word = wordAt(session.words, elapsed)
  return frame
}
