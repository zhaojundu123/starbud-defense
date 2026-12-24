const assert = require('node:assert/strict')
const Game = require('../minigame/src/core/GameEngine')
const { schedule, monsterSpec, randomStream, PERIOD } = require('../minigame/src/config/waves')
const { cores } = require('../minigame/src/config/cards')

function experience() {
  let xp = 0
  const rng = randomStream(1)
  return Array.from({ length: 10 }, (_, i) => {
    for (const event of schedule(i+1, rng)) {
      const spec=monsterSpec(event.type,event.small)
      xp += spec.xp
    }
    return xp
  })
}

// Both strategies see the same seed, preference and starting skill.
// Only the priority for ordinary upgrades differs.
const priorities = {
  bow: ['double','power','speed','pierce','bounce','crit','split','armor'],
  fire: ['meteor','ignite','heat','multi','death','fuel','radius','ember'],
  ice: ['freeze','follow','shard','cool','fracture','deep','winter','chill','mist']
}
function run(seed, core, mixed, mark = false) {
  let seconds = null, firstWave = null
  const main = cores[core].school
  const skill = main === 'bow' ? 'fire' : main
  const g = new Game(seed, (type, data) => {
    if (type === 'death' && data.e.type === 'lion') seconds = g.time/1000 - 9*PERIOD
  }, skill)
  const d = g.draft
  const other = main === 'bow' ? skill : 'bow'
  d.preference = main
  while (g.state === 'playing' && seconds == null && g.time < 270000) {
    if (mark && g.wave >= 10 && !g.marked) g.toggleMark(g.enemies.find(e => e.type === 'lion'))
    const hand = d.hand
    if (hand) {
      if (hand.core && !hand.school) d.selectSchool(hand.options.includes(main) ? main : hand.options[0])
      const route = !mixed ? main : hand.level > 8 ? 'bow' : d.strength(main) < 3 ? main : other
      const preferred = priorities[route].find(id => hand.ids.includes(id))
      const id = hand.core ? (hand.ids.includes(core) ? core : hand.ids[0]) : preferred || hand.ids[0]
      if (g.take(id) && hand.level === 8) firstWave = g.wave
    }
    g.advance(.2)
  }
  return { seconds, firstWave, core:d.chosen[0] }
}

function report() {
  const totals = experience()
  assert.deepEqual(totals, [60,140,224,324,400,520,640,750,934,1114])
  console.log('全清累计经验', totals)
  for (const core of Object.keys(cores)) {
    for (const strategy of ['专精', '双系', '双系标记']) {
      const trials = Array.from({length:50}, (_, i) => run(i+1, core, strategy !== '专精', strategy === '双系标记'))
      const onTime = trials.filter(t => t.firstWave >= 8 && t.firstWave <= 10).length
      assert.ok(trials.every(t => t.core === core), '实际选择与目标核心不符')
      const times = trials.map(t => t.seconds).filter(t => t != null).sort((a,b) => a-b)
      const n = times.length
      const median = n ? ((times[(n-1)>>1] + times[n>>1])/2).toFixed(1)+' 秒' : '无击杀'
      console.log(cores[core].name, strategy, '第 8～10 波首核', onTime+'/50，击破狮王', n+'/50，击杀中位耗时', median)
    }
  }
}
if (require.main === module) report()
module.exports = { experience, run }
