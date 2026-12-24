const { test } = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../minigame/src/core/GameEngine')
const { slow } = require('../minigame/src/core/Combat')
const { counts } = require('../minigame/src/config/cards')
const { schedule, randomStream, DISTANCE } = require('../minigame/src/config/waves')
const { experience, run } = require('../scripts/balance')

function arena(skills = [], slots = [], cores = [], emit) {
  const g = new Game(12, emit)
  g.events = []
  g.enemies.length = 0
  Object.assign(g.draft, { open: skills, chosen: cores, stats: counts(slots, cores) })
  return g
}
function near(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-6, value + ' ≠ ' + expected)
}

test('ten opening waves match the XP, group formation and timing tables', () => {
  assert.deepEqual(experience(), [60,140,224,324,400,520,640,750,934,1114])
  const rng = randomStream(3)
  const fifth = schedule(5, rng)
  assert.deepEqual(fifth.slice(0,4).map(e => e.ms), [0,100,200,300])
  assert.ok(fifth.slice(0,4).every(e => e.gate === fifth[0].gate))
  assert.equal(new Set(fifth.slice(1,4).map(e=>e.height)).size,3)
  assert.deepEqual(schedule(9,rng).filter(e => e.type==='rider').map(e => e.gate), [0,4,0,4,0,4])
  const g = new Game(8)
  assert.deepEqual(g.nextCounts, {munch:16})
  const preview = g.nextEvents
  g.advance(20)
  assert.equal(g.events,preview)
  assert.deepEqual(g.nextCounts, {munch:6,rider:2})
})

test('endless waves keep full groups in bounds and scale each successive lion', () => {
  for (let wave = 11; wave <= 85; wave++) {
    const list = schedule(wave, randomStream(wave))
    assert.ok(list.every(e => e.ms >= 0 && e.ms < 20000 && Math.abs(e.height) <= 2.15))
    assert.equal(list.filter(e => e.type === 'munch').length, Math.round(6*(1+.12*(wave-10))))
    const special = new Set(list.map(e => e.type))
    special.delete('munch')
    special.delete('lion')
    assert.ok([2,3].includes(special.size))
    assert.equal(list.filter(e => e.type === 'lion').length, +(wave%10===0))
    if (wave%10===0) assert.equal(list[0].type, 'lion')
  }
  const g = arena()
  g.wave=20
  assert.equal(g.spawn('lion').hp,2400)
})

test('five gates converge, freeze stops both axes and all unimpeded arrivals coincide', () => {
  const g = arena()
  const pack = [-2,0,2].map(y => g.spawn('munch',y))
  const frozen = g.spawn('munch',2)
  frozen.frozen = 1000
  g.advance(1)
  near(frozen.x,DISTANCE)
  near(frozen.y,2)
  g.advance(17.8)
  pack.forEach(e => { near(e.x,4.7); near(e.y,e.height/2) })
  g.advance(18.79)
  assert.equal(g.hp,100)
  g.advance(.01)
  assert.equal(g.hp,70)
  assert.equal(g.leaks,3)
  assert.ok(frozen.hp>0)
})

test('leaks give no kill rewards or chain blasts, and defeat stops all timers', () => {
  const g=arena([],['ignite','death'])
  g.hp=13
  const e=g.spawn('munch',0,.0025)
  e.burn=1
  e.burnEnd=5000
  g.spawn('dumpling',0,.0056)
  g.advance(.01)
  assert.equal(g.hp,3)
  g.advance(.01)
  assert.equal(g.state,'over')
  assert.equal(g.hp,0)
  g.advance(200)
  assert.deepEqual([g.time,g.kills,g.draft.xp,g.combat.blasts.length],[20,0,0,0])
  assert.deepEqual(g.result().breaches,{munch:1,dumpling:1})
})

test('a lethal hit at the line resolves first and overkill never inflates damage', () => {
  const g=arena(['bow'])
  g.spawn('munch',0,.045).hp=1
  g.advance(.18)
  assert.deepEqual([g.damage,g.hp,g.leaks,g.kills,g.draft.xp],[1,100,0,1,10])
})

test('a boss survives the start of wave 11 and leaks once at 62.67 seconds', () => {
  const g=arena()
  g.wave=10
  g.time=180000
  g.nextEvents=[]
  const boss=g.spawn('lion')
  boss.hp=1234
  g.advance(20)
  assert.deepEqual([g.wave,boss.hp,g.hp],[11,1234,100])
  near(boss.x,6.4)
  g.nextEvents=[]
  g.advance(20)
  g.nextEvents=[]
  g.advance(22.67)
  assert.deepEqual([g.wave,g.hp,g.state,g.leaks],[13,0,'over',1])
})

test('fixed steps give identical results across frame rates, pauses and 2× speed', () => {
  function simulate(fps,speed) {
    const g=new Game(16)
    g.speed=speed
    for(let i=0;i<100*fps/speed;i++)g.advance(1/fps)
    g.state='paused'
    g.advance(500)
    assert.equal(g.time,100000)
    return [g.result(),g.hp,g.draft.xp,g.draft.hand,g.enemies]
  }
  assert.deepEqual(simulate(60,1),simulate(30,2))
})

test('trays block the last arrow as well as spells, and double shot breaks three in 0.88s', () => {
  for(const [slots,time] of [[[],1.78],[['speed','double'],.88]]) {
    const g=arena(['fire','ice','bow'],slots)
    const stack=g.spawn('stack')
    g.advance(time-.01)
    assert.equal(stack.shield,1)
    assert.ok(g.combat.shots.every(p=>p.k==='bow'))
    g.advance(.01)
    assert.deepEqual([stack.hp,stack.shield,g.damage],[80,0,0])
    assert.ok(g.combat.shots.some(p=>p.k==='ice'))
    assert.ok(g.combat.shots.some(p=>p.k==='fire'))
  }
})

test('a cast keeps its damage snapshot and a cooldown upgrade preserves progress', () => {
  const g=arena(['bow'])
  const e=g.spawn('munch')
  g.draft.preference='bow'
  g.draft.gain(30)
  g.advance(.1)
  assert.ok(g.take('power'))
  g.advance(.08)
  assert.equal(e.hp,40)
  g.advance(.22)
  g.draft.gain(70)
  g.draft.hand.ids=['speed']
  assert.ok(g.take('speed'))
  near(g.combat.cool.bow,400+400/1.15)
  g.advance(.53)
  assert.equal(e.hp,16)
})

test('armor reduces only physical damage and drill scales each rear hit independently', () => {
  const g=arena(['bow'],['pierce','pierce','armor','armor'],['drill'])
  const crab=g.spawn('crab',0,1)
  const row=[2,3,4].map(x=>g.spawn('munch',0,x))
  const off=g.spawn('munch',2,3)
  g.advance(.18)
  near(crab.hp,104.8)
  assert.deepEqual(row.map(e=>e.hp),[42,38,34])
  assert.equal(off.hp,60)
  g.combat.hit(crab,'fire',36)
  near(crab.hp,68.8)
})

test('chain jumps to distinct targets and returns once to the original shield', () => {
  const g=arena(['bow'],['bounce','bounce','split'],['chain'])
  const stack=g.spawn('stack',0,1)
  const targets=[2,3,4].map(x=>g.spawn('munch',0,x))
  g.advance(.18)
  assert.equal(stack.shield,1)
  assert.deepEqual(targets.map(e=>e.hp),[48,48,48])
})

test('optional lion focus changes only subsequent bow volleys and auto-intercepts urgent enemies', () => {
  const g=arena(['bow','ice','fire'])
  const lion=g.spawn('lion'), rider=g.spawn('rider')
  g.advance(0)
  assert.equal(g.toggleMark(rider),false)
  assert.ok(g.toggleMark(lion))
  assert.equal(g.combat.shots[0].enemy,rider)
  g.advance(.8)
  assert.equal(g.combat.shots.find(p=>p.k==='bow').enemy,lion)
  const threat=g.spawn('healer',0,.8)
  g.advance(.8)
  assert.equal(g.combat.shots.find(p=>p.k==='bow').enemy,threat)
  g.state='paused'
  assert.equal(g.toggleMark(lion),false)
  g.state='playing'
  g.combat.hit(lion,'fire',2000)
  assert.equal(g.marked,null)
  assert.equal(g.toggleMark(lion),false)
})

test('mark leaves ice interception and densest fireball targeting independent', () => {
  const g=arena(['bow','ice','fire'])
  const lion=g.spawn('lion'),rider=g.spawn('rider',2)
  g.spawn('munch',-2)
  g.spawn('munch',-2)
  g.toggleMark(lion)
  g.advance(0)
  assert.equal(g.combat.shots[0].enemy,lion)
  assert.equal(g.combat.shots[1].enemy,rider)
  assert.equal(g.combat.shots[2].balls[0].y,-2)
})

test('a ground fireball persists after the initial target leaks and overlapping fire hits once', () => {
  const g=arena(['fire'],['ignite','multi','radius'])
  g.spawn('munch',0,.01)
  g.advance(.05)
  const e=g.spawn('munch',0,1.2)
  g.combat.shots[0].balls.push({x:1.2,y:0,extra:1})
  g.advance(.35)
  assert.deepEqual([g.leaks,e.hp,e.burn],[1,24,1])
  g.draft.open=[]
  g.advance(4)
  assert.equal(e.hp,0)
  assert.equal(g.kills,1)
})

test('detonation uses old stacks, caps at four and preserves the next burn tick', () => {
  const g=arena(['fire'],['ignite','fuel','fuel'],['detonate'])
  const e=g.spawn('lion')
  g.advance(.4)
  assert.deepEqual([e.hp,e.burn],[1564,2])
  g.advance(3)
  assert.deepEqual([e.hp,e.burn],[1468,4])
  g.advance(1)
  assert.equal(e.hp,1444)
})

test('the meteor leaves exactly one pool with three pulses even with multiple balls', () => {
  const g=arena(['fire'],['multi','meteor'],['lava'])
  const boss=g.spawn('lion')
  g.spawn('munch',2)
  g.advance(.4)
  assert.equal(g.combat.pools.length,1)
  assert.equal(boss.hp,1546)
  g.advance(2.4)
  assert.equal(g.combat.pools.length,0)
  assert.equal(boss.hp,1492)
})

test('first-hit fire kills all count, and chain blasts drain ten per step', () => {
  const g=arena(['fire'],['ignite','death'])
  for(let i=0;i<23;i++)g.spawn('dumpling')
  g.advance(.4)
  assert.deepEqual([g.kills,g.damage,g.combat.blasts.length,g.best],[23,460,13,23])
  g.advance(.01)
  assert.equal(g.combat.blasts.length,3)
  g.advance(.01)
  assert.equal(g.combat.blasts.length,0)
  assert.equal(g.draft.xp,69)
})

test('all pursuit spears lock one rider and never retarget after its death', () => {
  const g=arena(['ice'],['follow','follow','freeze'])
  const other=g.spawn('munch'),rider=g.spawn('rider')
  let rolls=0
  g.random=()=>{rolls++;return .95}
  g.advance(.6)
  assert.equal(rider.hp,0)
  g.advance(.4)
  assert.deepEqual([rolls,other.hp,g.damage],[1,30,70])
})

test('freeze pauses healing, thaw shatters only the primary after one glacier hit', () => {
  const g=arena(['ice'],['freeze','shard','mist','mist'])
  g.random=()=>0
  const e=g.spawn('healer')
  const other=g.spawn('munch',1.4)
  g.advance(.2)
  const where=e.x
  g.advance(1.2)
  near(e.x,where)
  assert.deepEqual([e.hp,other.hp,g.damage,slow(other,g.time)],[36,30,94,.3])
  g.advance(.6)
  assert.equal(e.hp,38)
  assert.ok(e.x<where)
})

test('ice updates ETA before another weapon retargets on the same tick', () => {
  const g=arena(['ice','bow'])
  g.combat.cool.bow=200
  const front=g.spawn('munch',0,2)
  const rear=g.spawn('munch',0,2.25)
  g.advance(.2)
  assert.ok(front.eta>rear.eta)
  assert.equal(g.combat.shots[0].enemy,rear)
})

test('polar pity skips immune bosses, a successful boss roll shatters without rooting', () => {
  const g=arena(['ice'],['shard'],['polar'])
  g.random=()=>.99
  g.spawn('munch')
  g.advance(.2)
  assert.ok(g.combat.guaranteed)
  const lion=g.spawn('lion')
  g.random=()=>0
  g.combat.ice({s:g.draft.stats,enemy:lion})
  assert.deepEqual([lion.hp,lion.frozen,slow(lion,g.time),g.combat.guaranteed],[1536,0,.2,true])
  const healer=g.spawn('healer')
  g.random=()=>.99
  g.combat.ice({s:g.draft.stats,enemy:healer})
  assert.ok(healer.frozen>g.time)
  assert.equal(g.combat.guaranteed,false)
})

test('crystal works with no freeze source and shatters only once after one second', () => {
  const g=arena(['ice'],['fracture'],['crystal'])
  const e=g.spawn('lion')
  g.advance(1.19)
  assert.equal(e.hp,1568)
  g.advance(.01)
  assert.equal(e.hp,1520)
  g.advance(1)
  assert.equal(e.hp,1520)
})

test('real play can earn each target core without adding XP or forcing cards', () => {
  for(const core of ['drill','chain','lava','detonate','polar','crystal']){
    const trial=run(1,core,true,true)
    assert.equal(trial.core,core)
    assert.ok(trial.firstWave>=8&&trial.firstWave<=10)
  }
})

test('a real opening fireball clears three runners and pays only their actual rewards',()=>{
  const g=new Game(31)
  g.advance(.39)
  assert.equal(g.enemies.length,3)
  g.advance(.01)
  assert.deepEqual([g.kills,g.streak,g.draft.xp,g.damage],[3,3,15,90])
  assert.equal(g.enemies.length,0)
})

test('endless damage increases only the school that was upgraded, including delayed hits',()=>{
  for(const [upgrade,school] of [['bowForce','bow'],['fireForce','fire'],['iceForce','ice']]){
    const g=arena([],[upgrade,upgrade])
    const boss=g.spawn('lion')
    for(const k of ['bow','ice','fire']){
      g.combat.hit(boss,k,100)
      near(g.output[k],k===school?120:100)
    }
  }
  const g=arena(['fire'],['fireForce','ignite'],['lava'])
  const boss=g.spawn('lion')
  g.advance(.4)
  g.draft.stats=counts(['fireForce','fireForce','ignite'],['lava'])
  g.advance(1)
  near(boss.hp,1600-(36+6+18)*1.1)
})

test('Glacier lands once after the spear, excludes its primary and shields, and slows the surrounding pack',()=>{
  const g=arena(['ice'],['follow','follow'])
  const primary=g.spawn('healer',0,6)
  const adjacent=g.spawn('munch',1,6)
  const outside=g.spawn('munch',0,9)
  const shield=g.spawn('stack',0,6.5)
  g.advance(.41)
  assert.deepEqual([primary.hp,adjacent.hp],[68,60])
  g.advance(.01)
  assert.deepEqual([primary.hp,adjacent.hp,shield.hp,shield.shield,outside.hp],[68,30,80,3,60])
  assert.equal(slow(adjacent,g.time),.3)
  g.advance(1.8)
  assert.equal(slow(adjacent,g.time),0)
  assert.deepEqual([adjacent.hp,primary.hp,g.damage],[30,56,78]  /* two healing ticks */)
  assert.equal(g.combat.glaciers.length,0)
})

test('Glacier survives a kill in flight, respects pause and uses the radius and damage at launch',()=>{
  const g=arena(['ice'],['mist','mist','iceForce'])
  const primary=g.spawn('rider',0,5)
  const inside=g.spawn('munch',0,8)
  const far=g.spawn('munch',0,8.6)
  g.advance(.1)
  g.combat.hit(primary,'bow',40)
  g.draft.stats=counts([],[])
  g.advance(.2)
  g.state='paused'
  g.advance(5)
  assert.equal(inside.hp,60)
  g.state='playing'
  g.advance(.12)
  assert.equal(inside.hp,27)
  assert.equal(far.hp,60)
  assert.equal(g.output.ice,33)
})

test('an automatic Lv6 unlock is immediately ready and cannot repeat or spend a draft',()=>{
  const events=[]
  const g=new Game(9,(event,data)=>{if(event==='level'&&data.unlocked)events.push(data.unlocked)},'fire')
  g.draft.gain(445)
  g.advance(.18)
  const first=g.enemies[0]
  g.combat.hit(first,'bow',first.hp)
  g.advance(.01)
  assert.deepEqual(events,['ice'])
  assert.equal(g.draft.waiting,5)
  assert.ok(g.combat.shots.some(p=>p.k==='ice'))
  g.advance(60)
  assert.deepEqual(events,['ice'])
})
