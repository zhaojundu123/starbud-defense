const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const project = require('../project.config.json')

test('WeChat entry handles safe area, touch, suspend, resume, sound and storage through wx APIs', (t) => {
  const root = path.resolve(__dirname, '..', project.miniprogramRoot)
  assert.equal(project.compileType, 'game')
  assert.equal(require(path.join(root, 'game.json')).deviceOrientation, 'landscape')
  const events = {},
    images = [],
    played = [],
    records = {},
    texts = []
  const metrics = {
    windowWidth: 844,
    windowHeight: 390,
    pixelRatio: 3,
    safeArea: { left: 47, top: 0, width: 750, height: 369 }
  }
  const nil = () => {}
  const gradient = () => ({addColorStop:nil})
  const ctx = {
    setTransform: nil,
    transform: nil,
    rect: nil,
    clip: nil,
    closePath: nil,
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    translate: nil,
    scale: nil,
    rotate: nil,
    save: nil,
    restore: nil,
    drawImage: nil,
    fillRect: nil,
    fill: nil,
    stroke: nil,
    strokeText: nil,
    beginPath: nil,
    moveTo: nil,
    lineTo: nil,
    arc: nil,
    fillText: (s) => texts.push(s)
  }
  const canvas = {
    getContext: (mode) => {
      assert.equal(mode, '2d')
      return ctx
    }
  }
  let next
  const frame = (time) => {
    texts.length = 0
    next(time)
  }
  global.requestAnimationFrame = (fn) => {
    next = fn
  }
  global.wx = {
    createCanvas: () => canvas,
    createImage: () => {
      const img = {}
      images.push(img)
      return img
    },
    createInnerAudioContext: () => ({
      paused: true,
      stop: nil,
      play() {
        assert.ok(fs.existsSync(path.join(root, this.src)))
        played.push(this.src)
      }
    }),
    getWindowInfo: () => metrics,
    getMenuButtonBoundingClientRect: () => ({ left: 705 }),
    getStorageSync: (key) => records[key],
    setStorageSync: (key, value) => {
      records[key] = value
    }
  }
  t.after(() => {
    delete global.wx
    delete global.requestAnimationFrame
  })
  for (const method of [
    'TouchStart',
    'TouchMove',
    'TouchEnd',
    'TouchCancel',
    'WindowResize',
    'Hide',
    'Show'
  ]) {
    global.wx['on' + method] = (fn) => {
      events[method] = fn
    }
  }
  require(path.join(root, 'game.js'))
  for (const img of images) {
    assert.ok(fs.existsSync(path.join(root, img.src)))
    img.onload()
  }
  frame(100)
  assert.equal(canvas.width, 2400)
  assert.ok(texts.includes('开始守卫'))
  const touch = (x, y) => {
    const scale = 369 / 750
    const event = { identifier: 3, clientX: 422 + (x - 667) * scale, clientY: y * scale }
    events.TouchStart({ touches: [event], changedTouches: [event] })
    events.TouchEnd({ touches: [], changedTouches: [event] })
  }
  touch(924, 487)
  frame(200)
  assert.ok(texts.includes('选择开局技能'))
  touch(402, 481)
  frame(400)
  assert.ok(texts.includes('100 / 100'))
  assert.ok(played.includes('audio/upgrade.wav'))
  assert.ok(played.includes('audio/whoosh.wav'))
  for(let i=1;i<=32;i++)frame(400+250*i)
  assert.ok(texts.includes('选一项强化'))
  const hand=texts.slice(texts.indexOf('选一项强化')+1)
  events.Hide()
  frame(60000)
  assert.equal(texts.length, 0)
  events.Show()
  events.WindowResize()
  frame(60100)
  assert.ok(texts.includes('守卫暂停'))
  touch(915, 562)
  frame(60101)
  assert.deepEqual(texts.slice(texts.indexOf('选一项强化')+1),hand)
  // Pause is shifted left by the WeChat menu capsule even with the drawer open.
  const edge=(705-8-422)/(369/750)+667-10
  touch(edge-50,42)
  frame(60102)
  assert.ok(texts.includes('守卫暂停'))
  touch(915,562)
  touch(235,651)
  touch(edge-153,42)
  frame(60103)
  assert.ok(texts.includes('2×'))
  for(let i=1;i<=700;i++)frame(60103+250*i)
  assert.ok(texts.some(s=>s.startsWith('防线失守')))
  const saved=JSON.parse(records['starbud.2'])
  assert.equal(saved.records.length,1)
  assert.equal(saved.lastLog.length,3)
  assert.deepEqual(saved.lastLog[2],{level:6,id:"ice"})
  assert.ok(played.includes("audio/glacier.wav"))
  assert.equal(saved.lastLog[0].id,'fire')
  assert.equal(saved.lastLog[1].level,2)
  assert.equal(records['starbud.1'],undefined)
})
