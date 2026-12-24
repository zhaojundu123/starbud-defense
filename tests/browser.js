const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')

async function check() {
  fs.mkdirSync('test-results', {recursive:true})
  const browser = await chromium.launch(process.env.CHROME_PATH ?
    {executablePath:process.env.CHROME_PATH} : {channel:'chrome'})
  const errors=[]
  try {
    const full={width:1334,height:750}
    const page=await browser.newPage({viewport:full,hasTouch:true})
    page.on('pageerror',error=>errors.push(error.message))
    const url=pathToFileURL('dist/index.html').href
    const snap=name=>page.screenshot({path:'test-results/'+name+'.png'})
    const paint=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const click=(x,y)=>page.mouse.click(x,y)
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('starbud.2')))
    // Exercise the standalone file and the real animation loop without any test hooks.
    await page.goto(url)
    await page.waitForFunction(()=>document.querySelector('canvas')?.width===1334)
    await paint()
    await snap('title')
    await click(95,69)
    await click(404,283)
    assert.equal((await read()).muted,true)
    await click(1131,134)
    await page.touchscreen.tap(800,612)
    await click(1104,571)
    await snap('guide')
    await click(1130,134)
    await click(909,481)
    await snap('start')
    await click(928,477)
    await paint()
    await page.setViewportSize({width:844,height:390})
    await paint()
    await snap('wide')
    await page.touchscreen.tap(740,24)
    await paint()
    await snap('pause')
    await page.setViewportSize({width:390,height:844})
    await paint()
    await snap('portrait')
    assert.deepEqual(errors,[])

    // Freeze RAF and select a seed only in this copy. All controls below use pointer input.
    const standalone=fs.readFileSync('dist/index.html','utf8')
    assert.doesNotMatch(standalone,/阳光|保留阳光|bowOnly/)
    const html=standalone
      .replace(/const app\s*=\s*new App\(platform,\s*art\)/,'const app=window.testApp=new App(platform,art)')
      .replace(/raf:\s*\(?fn\)?\s*=>\s*requestAnimationFrame\(fn\)/,'raf:fn=>{}')
      .replace('new Game(Date.now(),','new Game(7,')
    await page.setViewportSize(full)
    await page.route(url,route=>route.fulfill({body:html,contentType:'text/html'}))
    await page.goto(url)
    await page.waitForFunction(()=>window.testApp!==undefined)
    const tick=dt=>page.evaluate(dt=>testApp.frame(dt),dt)
    const state=()=>page.evaluate(()=>{
      const a=testApp,g=a.game,v=g?.draft,h=v?.hand
      return {page:a.page,buttons:a.d.buttons.map(b=>b.id),time:g?.time,wave:g?.wave,speed:g?.speed,
        visible:v?.visible,ids:h?.ids,traits:v?.traits,level:h?.level,open:v?.open,cores:v?.chosen,
        waiting:v?.waiting,mark:g?.marked?.type,confirm:a.confirm,bosses:g?.bossKills}
    })
    const tap=async id=>{
      const b=await page.evaluate(id=>{
        const a=testApp,b=a.d.buttons.find(b=>b.id===id)
        return b && {x:a.ox+(b.x+b.w/2)*a.scale,y:a.oy+(b.y+b.h/2)*a.scale}
      },id)
      if(!b)assert.fail('Missing '+id+' in '+JSON.stringify(await state()))
      await click(b.x,b.y)
    }
    await tick(0)
    await tap('start')
    await tap('open-fire')
    await tick(.24)
    await snap('battle')
    await tick(.29)
    await snap('clear')
    await tick(4.95)
    assert.equal((await state()).level,2)
    assert.ok((await state()).buttons.includes('draw'))
    await tick(2.36)
    assert.equal((await state()).level,2)
    await snap('draft')
    const hand=(await state()).ids
    await tap('minimize')
    await tick(.2)
    await tap('build')
    await tap('prefer-bow')
    await snap('build')
    await tap('prefer-fire')
    await tap('close')
    await tap('draw')
    await tick(.18)
    assert.deepEqual((await state()).ids,hand)
    await tap('pause')
    const paused=(await state()).time
    await tick(10)
    assert.equal((await state()).time,paused)
    await tap('quit')
    await tap('stay')
    await tap('resume')
    await tap('speed')
    assert.equal((await state()).speed,2)
    await tick(.2)
    assert.equal((await state()).time,paused+400)
    await tap('speed')
    await tap('card-'+hand[0])
    const until=async target=>page.evaluate(target=>{
      const a=testApp,g=a.game,v=g.draft
      while(g.state==='playing'&&g.time<target&&!v.hand){
        a.frame(Math.min(.25,(target-g.time)/1000))
      }
    },target)
    for(let lv=3;lv<=8;lv++){
      await until(180000)
      await tick(.75)
      const s=await state()
      assert.equal(s.level,lv)
      if(lv===6){
        assert.deepEqual(s.open,['bow','fire','ice'])
        await snap('unlock')
      }
      if(lv<8)await tap('card-'+s.ids[0])
    }
    assert.deepEqual((await state()).ids,['detonate','lava'])
    await tap('card-lava')
    assert.deepEqual((await state()).cores,[])
    await snap('core')
    await page.keyboard.press('Escape')
    await tick(.2)
    await tap('draw')
    await tap('card-lava')
    assert.equal((await state()).confirm,'lava')
    await tap('card-lava')
    assert.deepEqual((await state()).cores,['lava'])
    await until(180000)
    if((await state()).level===9){
      await tick(.75)
      const s=await state()
      await tap('card-'+s.ids[1])
    }
    await until(180000)
    assert.equal((await state()).wave,10)
    await tap('mark')
    assert.equal((await state()).mark,'lion')
    await tap('mark')
    assert.equal((await state()).mark,undefined)
    await tap('mark')
    await tick(5)
    await tick(.1)
    await snap('boss')
    await tick(15)
    assert.equal((await state()).wave,11)
    await tick(55)
    assert.equal((await state()).bosses,1)

    // Use the same engine to reach a natural end with a deferred hand still open.
    await page.evaluate(()=>{
      for(let i=0;i<200&&testApp.game.state==='playing';i++)testApp.frame(5)
    })
    assert.equal((await state()).page,'over')
    await tick(1)
    await snap('result')
    assert.equal((await read()).records.length,1)
    await tap('review')
    await snap('review')
    await tap('next-log')
    await tap('prev-log')
    await tap('close')
    await tap('home')
    await tap('ranks')
    await tap('record-0')
    assert.equal((await state()).page,'review')
    await tap('close')
    assert.equal((await state()).page,'ranks')
    await tap('close')
    await tap('start')
    await tap('open-ice')
    assert.deepEqual((await state()).open,['bow','ice'])
    assert.deepEqual((await state()).cores,[])
    await tick(.37)
    await snap('ice-seal')
    await tick(.21)
    await snap('glacier')
    assert.equal(await page.evaluate(()=>testApp.game.kills),3)
    await tap('skill-fire')
    assert.deepEqual((await state()).open,['bow','ice'])
    await tick(7)
    const original=(await state()).ids
    await tap('reroll')
    const rerolled=(await state()).ids
    assert.ok(rerolled.some(id=>!original.includes(id)))
    await tap('reroll')
    assert.deepEqual((await state()).ids,rerolled)
    await tap('pause')
    await tap('quit')
    await tap('leave')
    assert.equal((await read()).records.length,1)

    // Reproduce the Lv36 report with 13 existing traits. A click must apply immediately.
    await page.evaluate(()=>{
      const a=testApp
      a.begin('ice')
      const v=a.game.draft
      v.gain(450)
      v.queue=[]
      for(const id of ['power','pierce','crit','pierce','crit','bounce','armor','speed','power','crit','speed','radius','heat']){
        v.hand={level:12,core:false,ids:[id]}
        if(!a.game.take(id))throw Error('trait setup failed')
      }
      v.level=35
      v.gain(9220-v.xp)
      v.hand.ids=['ignite','cool','fireForce']
      a.frame(.2)
    })
    const previous=await state()
    assert.equal(previous.level,36)
    await tap('card-cool')
    const after=await state()
    assert.equal(after.page,null)
    assert.deepEqual(after.traits.bow,previous.traits.bow)
    assert.deepEqual(after.traits.fire,previous.traits.fire)
    assert.deepEqual(after.traits.ice,['cool'])
    assert.deepEqual(after.open,previous.open)
    await tick(.3)
    await tap('build')
    await snap('independent')
    await tap('close')
    // Set up tied routes at a core decision, then exercise both branches of the chooser.
    await page.evaluate(()=>{
      const a=testApp
      a.begin('ice')
      const v=a.game.draft
      v.gain(700)
      v.queue=[8]
      v.next()
      a.frame(.18)
    })
    await tap('choose-bow')
    await snap('bow-core')
    await tap('reselect')
    await tap('choose-ice')
    await snap('ice-core')
    await tap('card-crystal')
    await tap('card-crystal')
    assert.deepEqual((await state()).cores,['crystal'])

    // Simultaneous real hits on a dense group. Visual budgets may drop FX, never rewards.
    let reference
    for(const lite of [false,true])for(const speed of [1,2]){
      const stress=await page.evaluate(({speed,lite})=>{
        const a=testApp
        a.data.lite=lite
        a.begin('fire')
        a.message=null
        const g=a.game,v=g.draft
        g.speed=speed
        g.enemies=[]
        g.events=[]
        v.gain(450)
        v.queue=[]
        for(const id of ['ignite','death','radius','multi','freeze','follow','speed','double']){
          v.hand={level:7,core:false,ids:[id]}
          if(!g.take(id))throw Error('stress fixture failed')
        }
        g.spawn('lion',0,8.6)
        for(let i=0;i<28;i++)g.spawn('dumpling',(i%5-2)*.32,4.8+i*.045)
        for(let i=0;i<11;i++)g.spawn(['rider','stack','crab','healer'][i%4],i%2?1.95:-1.95,6+i*.31)
        const initial=g.enemies.length
        let particles=0,words=0,side=0
        for(let i=0;i<60/speed;i++){
          a.frame(1/60)
          v.visible=false
          particles=Math.max(particles,a.battle.particles)
          words=Math.max(words,a.battle.fx.filter(e=>e.kind==='word').length)
          side=Math.max(side,a.battle.fx.filter(e=>e.kind==='blast'&&!e.main).length)
        }
        return {initial,particles,words,side,result:[g.kills,g.hp,g.damage,g.leaks,v.xp,g.time]}
      },{lite,speed})
      assert.equal(stress.initial,40)
      assert.ok(stress.result[0]>=28)
      assert.ok(stress.particles>0&&stress.particles<=(lite?48:120))
      assert.ok(stress.words>0&&stress.words<=(lite?6:12))
      assert.ok(stress.side>0&&stress.side<=(lite?1:3))
      if(reference)assert.deepEqual(stress.result,reference)
      else reference=stress.result
      if(speed===1)console.log(lite?'精简':'标准','峰值粒子',stress.particles,'飘字',stress.words,'侧爆',stress.side)
    }
    assert.deepEqual(errors,[])
    console.log('Chrome 离线试玩通过。已验证触控、选牌、暂停、首核、集火、跨波击杀、结算与复盘。')
  } finally {
    await browser.close()
  }
}
check().catch(err=>{console.error(err);process.exitCode=1})
