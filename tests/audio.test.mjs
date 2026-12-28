import test from 'node:test'
import assert from 'node:assert/strict'
import { SoundDesk } from '../desktop/audio.mjs'
import { importBatch, readAsset } from '../desktop/media.mjs'
import { blank, openProject } from '../desktop/project.mjs'

function setup() {
  const assets = {
    audio: { one: 'first', two: 'second', fx: 'click' },
    names: {},
    mix: { background: 0.6, effect: 0.5, loop: true },
  }
  const sounds = []
  const desk = new SoundDesk(
    assets,
    () => {},
    () => {},
    (url) => {
      const audio = {
        src: url,
        muted: false,
        paused: false,
        play() {
          this.paused = false
          return Promise.resolve()
        },
        pause() {
          this.paused = true
        },
        removeAttribute() {
          this.src = null
        },
        load() {},
      }
      sounds.push(audio)
      return audio
    },
  )
  return { desk, sounds, assets }
}
test('14.01–09,11 independent loop, effects, pause, levels, stop and late decoders', async () => {
  const { desk, sounds, assets } = setup()
  await desk.play('one')
  await desk.play('fx', true)
  const [bg, fx] = sounds
  assert.ok(bg.loop && !fx.loop)
  desk.volume('background', 0.3)
  desk.volume('effect', 0.8)
  assert.equal(bg.volume, 0.3)
  assert.equal(fx.volume, 0.8)
  assert.throws(() => desk.volume('effect', 1.12))
  desk.repeat(false)
  assert.equal(bg.loop, false)
  await desk.pause()
  assert.ok(bg.paused && !fx.paused)
  await desk.pause()
  assert.equal(bg.paused, false)
  fx.onended()
  assert.equal(desk.effects.size, 0)
  assert.ok(desk.playing)
  const pending = desk.play('two')
  assert.equal(bg.src, null)
  assert.equal(desk.loop.id, 'two')
  await desk.play('fx', true)
  desk.stop()
  await pending
  assert.ok(sounds.every((v) => v.muted && v.paused && v.src === null))
  assert.equal(desk.playing, false)
  assert.deepEqual(assets.mix, { background: 0.3, effect: 0.8, loop: false })
  await assert.rejects(desk.play('missing'), /отсутствует/)
})
test('14.10 Fade is scoped to one background and cannot silence the next', async () => {
  const { desk, sounds } = setup()
  await desk.play('one')
  desk.fade(25)
  await desk.play('two')
  await new Promise((r) => setTimeout(r, 70))
  assert.equal(desk.loop.id, 'two')
  assert.equal(sounds[1].volume, 0.6)
  desk.fade(90)
  await new Promise((r) => setTimeout(r, 45))
  assert.ok(sounds[1].volume < 0.6)
  await new Promise((r) => setTimeout(r, 85))
  assert.equal(desk.loop, null)
})
test('02.04–05 Text stays literal and partial batch failures retain both earlier and later resources', async () => {
  const files = [
    new File(['Текст\r\n<script>'], '1.txt'),
    new File([''], '2.md'),
    new File(['Глава'], '3.md'),
  ]
  const steps = []
  const result = await importBatch(files, readAsset, (n) => steps.push(n))
  assert.deepEqual(steps, [1, 2, 3])
  assert.deepEqual(result.added, [
    { type: 'text', text: 'Текст\n<script>' },
    { type: 'text', text: 'Глава' },
  ])
  assert.match(result.errors[0], /2.md/)
  await assert.rejects(readAsset(new File(['word '.repeat(1000)], '4.txt')), /4000/)
  await assert.rejects(readAsset(new File([new Uint8Array([0x80])], 'bad.txt')))
})
test('01.07–08 02.11 Old local settings migrate. Invalid URLs, names and shared IDs are rejected on a staged copy', async () => {
  const raw = blank()
  for (const key of ['mix', 'audio', 'texts', 'categories']) delete raw.assets[key]
  const { data } = await openProject(raw)
  assert.equal(data.assets.mix.loop, true)
  assert.equal(raw.assets.mix, undefined)
  for (const change of [
    { audio: { a: 'https://example.org/file.mp3' } },
    { mix: { background: 4, effect: 1, loop: true } },
    { texts: { a: '  ' } },
    { categories: { constructor: 'bad' } },
    { videos: { id: 'data:video/webm;base64,QQ==' }, texts: { id: 'name' } },
  ]) {
    const d = blank()
    Object.assign(d.assets, change)
    const before = structuredClone(d)
    await assert.rejects(openProject(d))
    assert.deepEqual(d, before)
  }
})
