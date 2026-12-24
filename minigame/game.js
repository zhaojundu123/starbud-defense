const boot = require('./src/boot')
const canvas = wx.createCanvas()
const voices = {}
const noop = () => {}

function size() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
  const { windowWidth: width, windowHeight: height, pixelRatio, safeArea } = info
  return { width, height, pixelRatio, safeArea, menuLeft: menu && menu.left }
}

boot({
  canvas,
  size,
  unlock: noop,
  vibrate() { if(wx.vibrateShort) wx.vibrateShort({ type: "light" }) },
  raf: (fn) => requestAnimationFrame(fn),
  image: () => wx.createImage(),
  src: (name) => 'art/' + name + '.png',
  get: (key) => wx.getStorageSync(key),
  set: (key, value) => wx.setStorageSync(key, value),
  error: (title) => wx.showToast({ title, icon: 'none' }),
  play(name) {
    try {
      if (!voices[name]) {
        const voice = wx.createInnerAudioContext()
        voice.volume = name === 'bolt' ? 0.26 : 0.6
        voice.src = 'audio/' + name + '.wav'
        voices[name] = voice
      }
      const current = voices[name]
      if (!current.paused) current.stop()
      current.play()
    } catch (_) {}
  },
  silence() {
    for (const name of Object.keys(voices)) voices[name].stop()
  },
  bind(app, hide) {
    let finger = null
    const forward = (method, event) => {
      for (const t of event.changedTouches || event.touches) {
        if (t.identifier !== finger) continue
        app[method](t.clientX, t.clientY)
        if (method === 'up') finger = null
        return
      }
    }
    wx.onTouchStart((event) => {
      if (finger !== null || !event.touches.length) return
      finger = event.touches[0].identifier
      forward('down', event)
    })
    wx.onTouchMove((event) => forward('move', event))
    wx.onTouchEnd((event) => forward('up', event))
    wx.onTouchCancel(() => {
      finger = null
      app.cancel()
    })
    if (wx.onWindowResize) wx.onWindowResize(() => app.resize())
    wx.onHide(() => {
      finger = null
      hide(true)
    })
    wx.onShow(() => {
      hide(false)
      app.resize()
    })
  }
})
