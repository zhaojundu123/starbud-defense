const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const os = require('node:os')
const config = require('../project.config.json')

// Stage only the game runtime. Keep workstation settings and any local .env files out.
const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'starbud-'))
const target = path.resolve('dist/Starbud-WeChat.zip')
fs.mkdirSync('dist', { recursive: true })
function stage(rel) {
  const source = path.resolve('minigame', rel)
  const dest = path.join(staging, rel)
  const stat = fs.lstatSync(source)
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true })
    for (const item of fs.readdirSync(source)) {
      if (!item.startsWith('.')) stage(path.join(rel, item))
    }
  } else if (stat.isFile() && /\.(js|png|wav)$|^game\.json$/.test(rel)) {
    fs.copyFileSync(source, dest)
  }
}
try {
  for (const rel of ['src', 'art', 'audio', 'game.js', 'game.json']) stage(rel)
  const standalone = Object.assign({}, config, { miniprogramRoot: './', minigameRoot: './' })
  fs.writeFileSync(path.join(staging, 'project.config.json'), JSON.stringify(standalone, null, 2) + '\n')
  const tempArchive = path.join(staging, 'game.zip')
  execFileSync(
    'zip',
    ['-qrX', tempArchive, 'src', 'art', 'audio', 'game.js', 'game.json', 'project.config.json'],
    { cwd: staging }
  )
  fs.copyFileSync(tempArchive, target)
  console.log(target, Math.ceil(fs.statSync(target).size / 1024) + ' KiB')
} finally {
  fs.rmSync(staging, { recursive: true, force: true })
}
