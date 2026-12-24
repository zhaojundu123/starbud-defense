const {test}=require('node:test')
const assert=require('node:assert/strict')
const Draft=require('../minigame/src/core/Draft')
const {cards,cores,threshold,counts}=require('../minigame/src/config/cards')
const {randomStream}=require('../minigame/src/config/waves')
const storage=require('../minigame/src/utils/storage')

test('the second spell unlocks at Lv6 on either route, keeping every ordinary choice',()=>{
  for(const [first,other] of [['fire','ice'],['ice','fire']]){
    const d=new Draft(randomStream(1),first)
    assert.deepEqual(d.open,['bow',first])
    assert.equal(d.gain(threshold(6)-1),undefined)
    assert.equal(d.open.length,2)
    const hand=d.hand.ids.slice()
    d.visible=false
    assert.equal(d.gain(1),other)
    assert.equal(d.visible,false)
    assert.deepEqual(d.hand.ids,hand)
    assert.deepEqual(d.open,['bow',first,other])
    assert.deepEqual(d.log,[{level:1,id:first},{level:6,id:other}])
    assert.equal(d.waiting,5)
    d.preference=other
    for(let lv=2;lv<6;lv++){
      assert.equal(d.hand.level,lv)
      assert.ok(d.hand.ids.every(id=>cards[id].school!==other))
      assert.ok(d.take(d.hand.ids[0]))
    }
    assert.equal(d.hand.level,6)
    assert.equal(cards[d.hand.ids[0]].school,other)
    assert.equal(d.gain(100),undefined)
    assert.equal(d.open.length,3)
  }
})

test('each ordinary choice has one free reroll that tries new candidates and preserves the preference',()=>{
  const d=new Draft(randomStream(2),'fire')
  d.gain(30)
  const previous=d.hand.ids.slice()
  d.preference='bow'
  assert.ok(d.reroll())
  const next=d.hand.ids.slice()
  assert.ok(next.every(id=>!previous.includes(id)))
  assert.equal(cards[next[0]].school,'fire')
  assert.equal(d.reroll(),false)
  assert.deepEqual(d.hand.ids,next)
  assert.ok(d.take(next[0]))
  assert.equal(d.hand,null)
  d.gain(70)
  assert.equal(cards[d.hand.ids[0]].school,'bow')
  assert.ok(d.reroll())
})

test('ordinary cards never violate pool prerequisites, per-name caps or level gates',()=>{
  assert.equal(Object.keys(cards).length,28)
  assert.equal(Object.keys(cores).length,6)
  for(let seed=1;seed<=50;seed++){
    const d=new Draft(randomStream(seed),seed%2?'fire':'ice')
    d.gain(threshold(16))
    for(let lv=2;lv<=16;lv++){
      const h=d.hand
      assert.equal(h.level,lv)
      if(h.core){
        if(!h.school)assert.ok(d.selectSchool(h.options[0]))
        assert.equal(h.ids.length,2)
        assert.equal(d.reroll(),false)
        assert.equal(d.skip(),false)
      }else{
        assert.equal(new Set(h.ids).size,3)
        for(const id of h.ids){
          const c=cards[id]
          assert.ok(d.open.includes(c.school)&&c.level<=lv&&c.max>d.stats[id])
          assert.ok(!c.needs||d.stats[c.needs])
        }
      }
      assert.ok(d.take(h.ids[0]))
    }
    assert.equal(d.total,13)
    assert.equal(new Set(d.chosen.map(id=>cores[id].school)).size,2)
  }
})

test('a tied first core is user-selected and the next ordinary slot keeps its bias on reroll',()=>{
  const d=new Draft(randomStream(42))
  d.open.push('ice')
  d.traits.bow=['power','power','double']
  d.traits.fire=['radius','heat','meteor']
  d.stats=counts([...d.traits.bow,...d.traits.fire],[])
  d.level=7
  d.gain(threshold(9))
  assert.deepEqual(d.hand.options,['bow','fire'])
  assert.equal(d.selectSchool('ice'),false)
  assert.ok(d.selectSchool('fire'))
  assert.deepEqual(d.hand.ids,['detonate','lava'])
  assert.ok(d.take('detonate'))
  assert.equal(d.stats.burn,1)
  assert.ok(cores.detonate.bias.includes(d.hand.ids[0]))
  assert.ok(d.reroll())
  assert.ok(cores.detonate.bias.includes(d.hand.ids[0]))
  assert.equal(cards[d.hand.ids[1]].school,'bow')
})

test('Lv14 is always available and skipping at Lv18 preserves all earlier traits',()=>{
  const d=new Draft(randomStream(7))
  d.gain(threshold(18))
  for(let i=2;i<=16;i++){
    assert.equal(d.hand.level,i)
    if(d.hand.core&&!d.hand.school)d.selectSchool(d.hand.options[0])
    assert.equal(d.skip(),false)
    assert.ok(d.take(d.hand.ids[0]))
  }
  assert.equal(d.chosen.length,2)
  assert.equal(d.hand.level,18)
  const before=JSON.stringify(d.traits)
  assert.ok(d.skip())
  assert.equal(d.waiting,0)
  assert.equal(JSON.stringify(d.traits),before)
})

test('all 13 previous traits survive choosing cold at Lv36, without affecting other schools',()=>{
  const d=new Draft(randomStream(18))
  d.open.push('ice')
  d.traits.bow=['power','pierce','crit','pierce','crit','bounce','armor','speed','power','crit','speed']
  d.traits.fire=['radius','ember']
  d.chosen=['detonate','chain']
  d.stats=counts([...d.traits.bow,...d.traits.fire],d.chosen)
  const {bow,fire}=d.traits
  const before=bow.concat(fire)
  d.level=35
  d.gain(threshold(36))
  d.hand.ids=['cool']
  assert.ok(d.take('cool'))
  assert.equal(d.total,14)
  assert.deepEqual(bow.concat(fire),before)
  assert.equal(d.stats.damage,28)
  assert.equal(d.stats.cooldowns.ice,3600)
  assert.deepEqual(d.traits.ice,['cool'])
  assert.deepEqual(d.log.at(-1),{level:36,id:'cool'})
})

test('Lv200 with either opener offers permanent upgrades and no empty replacement hand',()=>{
  for(const first of ['fire','ice']){
    const d=new Draft(randomStream(32),first)
    d.gain(threshold(200))
    while(d.hand){
      const h=d.hand
      if(h.core&&!h.school)d.selectSchool(h.options[0])
      assert.ok(h.ids.length)
      const id=h.ids.find(x=>cards[x]&&cards[x].max!==Infinity)||h.ids[0]
      assert.ok(d.take(id))
    }
    assert.equal(d.total,105)
    assert.ok(d.strength('bow')>13)
    assert.ok(d.stats[first+'Force']>0)
    assert.equal(d.waiting,0)
    for(const k of d.open)assert.ok(d.traits[k].every(id=>cards[id].school===k))
  }
})

test('ranking preserves ten runs and latest log, with independent storage and failure fallback',()=>{
  const state={'starbud.1':'old'}
  const p={get:key=>state[key],set:(key,value)=>{state[key]=value}}
  const data=storage.read(p)
  for(let i=0;i<12;i++)storage.record(data,{wave:i%3,damage:i,log:[i]})
  storage.record(data,{wave:0,damage:0,log:['last']})
  assert.equal(data.records.length,10)
  assert.equal(data.records[0].damage,11)
  assert.deepEqual(data.lastLog,['last'])
  assert.ok(storage.save(p,data))
  assert.equal(state['starbud.1'],'old')
  assert.deepEqual(storage.read(p),data)
  state['starbud.2']='invalid'
  assert.deepEqual(storage.read(p).records,[])
  assert.equal(storage.save({},data),false)
})
