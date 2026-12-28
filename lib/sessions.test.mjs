import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadLocalSessions } from './local-sessions.mjs'
import { frameAt, loadSessions } from './sessions.mjs'

async function load(raw) {
  const fs = {
    list: async () => [{ name: 'test.json', kind: 'file' }],
    read: async () => JSON.stringify(raw),
  }
  const { found, issues } = await loadSessions(fs, 'sessions', null)
  assert.deepEqual(issues, [])
  return found.get('test')
}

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
