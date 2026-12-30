import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadLocalSessions } from './local-sessions.mjs'
import { frameAt, loadSessions } from './sessions.mjs'

function loadRaw(raw) {
  const fs = {
    list: async () => [{ name: 'test.json', kind: 'file' }],
    read: async () => JSON.stringify(raw),
  }
  return loadSessions(fs, 'sessions', null)
}

async function load(raw) {
  const { found, issues } = await loadRaw(raw)
  assert.deepEqual(issues, [])
  return found.get('test')
}

async function problem(raw) {
  const { found, issues } = await loadRaw(raw)
  assert.equal(found.size, 0)
  assert.equal(issues.length, 1)
  return issues[0]
}

test('an art frame that is not a string is reported, not dropped', async () => {
  const expected = 'test: art frame 2 must be one string, with \\n between lines'
  assert.equal(await problem({ art: { frames: ['a', ['b', 'c']] } }), expected)
  // The rest of the session being valid must not hide the problem.
  assert.equal(await problem({ words: ['Rest.'], art: ['a', 1] }), expected)
})

test('a breath phase that is not a number is reported, not skipped', async () => {
  assert.equal(
    await problem({ breath: { in: 4, out: '6' } }),
    'test: breath "out" must be a number of seconds, without quotes',
  )
  // Misspelled phases leave nothing to show, so the message names the real ones.
  assert.equal(
    await problem({ breath: { inhale: 4, exhale: 6 } }),
    'test: breath needs "in", "hold", "out" or "rest" over 0',
  )
})

test('missing and zero breath phases are still skipped', async () => {
  const { breath } = await load({ breath: { in: 4, hold: 0, out: 6 } })
  assert.deepEqual(breath, { in: 4, hold: 0, out: 6, rest: 0 })
})

test('art frames of different heights are padded to the tallest one', async () => {
  const session = await load({ art: { frames: ['a', 'a\nb\nc', 'a\n\nc'], seconds: 1 } })
  assert.deepEqual(frameAt(session, 0).art, ['a', ' ', ' '])
  assert.deepEqual(frameAt(session, 1).art, ['a', 'b', 'c'])
  assert.deepEqual(frameAt(session, 2).art, ['a', ' ', 'c'])
})

test('padding respects the line and frame limits', async () => {
  const short = Array(60).fill('a')
  const tall = Array(20).fill('b').join('\n')
  assert.equal((await load({ art: ['a', tall] })).art.frames[0].length, 8)

  // A frame past the limit is dropped, so it must not add height either.
  const { frames } = (await load({ art: [...short, tall] })).art
  assert.equal(frames.length, 60)
  assert.equal(frames[0].length, 1)
})

test('text limits keep an emoji at the edge whole', async () => {
  const emoji = '😀'
  const session = await load({
    title: 'a'.repeat(59) + emoji + 'x',
    description: 'b'.repeat(159) + emoji + 'x',
    words: [{ text: 'c'.repeat(399) + emoji + 'x', seconds: 1 }],
    art: ['d'.repeat(119) + emoji + 'x'],
  })
  assert.equal(session.title, 'a'.repeat(59) + emoji)
  assert.equal(session.description, 'b'.repeat(159) + emoji)
  assert.equal(session.words[0].text, 'c'.repeat(399) + emoji)
  assert.equal(frameAt(session, 0).word, 'c'.repeat(399) + emoji)
  assert.equal(frameAt(session, 0).art[0], 'd'.repeat(119) + emoji)
  for (const text of [session.title, session.description, session.words[0].text]) {
    assert.ok(text.isWellFormed(), 'text must not end in half of a character')
  }
})

test('built-in sessions load and keep their art within four lines', async () => {
  const { found, issues } = await loadLocalSessions({ agent: 'test', directory: null })
  assert.deepEqual(issues, [])
  assert.ok(found.size > 0)
  for (const [name, session] of found) {
    for (const frame of session.art?.frames ?? []) {
      assert.ok(frame.length <= 4, name + ' has art taller than four lines')
    }
  }
})
