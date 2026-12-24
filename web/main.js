const boot = require('../minigame/src/boot')
const { art, sounds } = require('./assets')
const canvas = document.querySelector('canvas')
const voices = {}
boot({
  canvas,
  size: () => ({ width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio }),
  raf: (fn) => requestAnimationFrame(fn),
  image: () => new Image(),
  src: (name) => art[name],
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  error: (title) => {
    document.body.textContent = title
  },
  unlock() {},
  vibrate() { if (navigator.vibrate) navigator.vibrate(15) },
  play(name) {
    try {
      const audio = voices[name] || (voices[name] = new Audio(sounds[name]))
      audio.volume = name === 'bolt' ? 0.18 : 0.55
      audio.currentTime = 0
      audio.play().catch(() => {})
    } catch (_) {}
  },
  silence() {
    Object.values(voices).forEach((a) => a.pause())
  },
  bind(app, hide) {
    addEventListener('resize', () => app.resize())
    document.addEventListener('visibilitychange', () => hide(document.hidden))
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      app.down(e.clientX, e.clientY)
    }
    canvas.onpointermove = (e) => {
      if (!e.isPrimary) return
      canvas.style.cursor = app.move(e.clientX, e.clientY, e.pointerType === 'mouse') ? 'pointer' : 'default'
    }
    canvas.onpointerup = (e) => {
      if (e.isPrimary) app.up(e.clientX, e.clientY)
    }
    canvas.onpointercancel = () => app.cancel()
    canvas.onpointerleave = () => {
      app.d.hover = null
    }
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return
      app.escape()
    })
  }
})
