const fs = require('node:fs')
const path = require('node:path').posix
const http = require('node:http')

function media(folder, mime) {
  const files = {}
  for (const name of fs.readdirSync('minigame/' + folder)) {
    if (!/\.(wav|png)$/.test(name)) continue
    files[name.split('.')[0]] =
      'data:' + mime + ';base64,' + fs.readFileSync('minigame/' + folder + '/' + name).toString('base64')
  }
  return files
}

const modules = {
  'web/assets':
    'module.exports=' +
    JSON.stringify({ art: media('art', 'image/png'), sounds: media('audio', 'audio/wav') })
}
function visit(id) {
  if (modules[id]) return
  const src = fs.readFileSync(id + '.js', 'utf8')
  modules[id] = src.replace(/require\(['"]([^'"]+)['"]\)/g, (_, request) => {
    const dep = path.join(path.dirname(id), request)
    visit(dep)
    return 'require(' + JSON.stringify(dep) + ')'
  })
}
visit('web/main')
const entries = Object.keys(modules).map(
  (key) => JSON.stringify(key) + ':function(module,require){\n' + modules[key] + '\n}'
)
const page = `<!doctype html><html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>星芽防线 · 超进化</title>
<style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;display:block;background:#11283d;color:white}</style></head>
<body><canvas aria-label="星芽防线 · 超进化"></canvas><script>
(()=>{
const registry={${entries.join(',\n')}}
const cache={}
function require(id){
  if(!cache[id]) {
    const module={exports:{}}
    cache[id]=module
    registry[id](module,require)
  }
  return cache[id].exports
}
require('web/main')
})()
</script></body></html>`
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/index.html', page)
console.log('dist/index.html', Math.ceil(Buffer.byteLength(page) / 1024) + ' KiB')
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4173)
  http
    .createServer((req, res) => {
      res.setHeader('content-type', 'text/html; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      // Keep a running local preview in sync with subsequent builds.
      fs.readFile('dist/index.html', (err, data) => {
        if (err) {
          res.statusCode = 503
          res.end('请先运行 npm run build')
          return
        }
        res.end(data)
      })
    })
    .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
}
