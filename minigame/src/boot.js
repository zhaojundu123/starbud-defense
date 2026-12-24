const App = require('./App')
const images = ['valley', 'sprites']

function boot(platform) {
  const art = {}
  let loaded = 0
  for (const name of images) {
    const image = platform.image()
    art[name] = image
    image.onerror = () => platform.error('无法加载画面 ' + name)
    image.onload = () => {
      loaded++
      if (loaded === images.length) {
        const app = new App(platform, art)
        let prev = 0,
          hidden = false
        platform.bind(app, (flag) => {
          hidden = flag
          prev = 0
          if (flag) {
            app.pause()
            platform.silence()
          }
        })
        const frame = (now) => {
          if (!hidden) {
            now = now || Date.now()
            const dt = prev ? Math.min(0.25, Math.max(0, (now - prev) / 1000)) : 0
            prev = now
            app.frame(dt)
          }
          platform.raf(frame)
        }
        platform.raf(frame)
      }
    }
    image.src = platform.src(name)
  }
}
module.exports = boot
