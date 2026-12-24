// Combat distances are in world units. The five gates are origins, not lanes.
const DISTANCE = 9.4
const PERIOD = 20
const monsters = {}
function monster(id, name, hp, speed, leak, xp, size, trait, counter) {
  monsters[id] = { id, name, hp, speed, leak, xp, size, trait, counter }
}
monster('munch','馋嘴仔',60,.25,10,10,76,'普通 · 前两波的小只生命和经验减半','用火球清整群，用连弩穿纵队')
monster('dumpling','蹦蹦粽',20,.28,3,3,51,'成群 · 扇形队列密集冲入','火球落在人堆里收益最高')
monster('rider','独轮兔',40,.5,8,12,90,'迅捷 · 18.8 秒就能越线','主冰枪加一次追枪正好击杀')
monster('crab','铁锅蟹',120,.22,20,20,119,'铁甲 · 减免 40% 物理伤害','烈焰和灼烧能穿过锅壳')
monster('stack','蒸笼兵',80,.23,15,18,108,'护盾 · 三屉蒸笼抵挡冰火','每箭打落一屉，双发拆得更快')
monster('healer','葫芦郎中',100,.24,15,20,103,'再生 · 移动时每秒回 2 生命','冻结期间不能喝药回血')
monster('lion','吞街狮王',1600,.15,100,100,224,'首领 · 免疫冻结，减速上限 20%','点「连弩集火」锁定狮王，碎冰仍能造成伤害')
// Two small runners have the same combined HP, breach damage and XP as one adult.
const smallMunch={...monsters.munch,hp:30,leak:5,xp:5,size:60}

function randomStream(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(n,1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}
function schedule(wave, random) {
  const events = []
  const entry = gate => (gate - 2) * 1 + (random() - .5) * .3
  const add = (sec, type, gate, height = entry(gate)) => {
    events.push({ ms: Math.round(sec * 1000), type, gate, height })
  }
  const column = (at, gate, types, gap, rush=0) => {
    const y = entry(gate)
    types.forEach((type,i) => {
      if(type!=='dumpling'){
        add(at+gap*i,type,gate,y)
        if(rush)events[events.length-1].x=Math.min(DISTANCE,DISTANCE-rush+i*.62)
        return
      }
      // Keep the swarm inside one splash, with enough space to see each silhouette.
      const offset=[0,-.51,.51,-.31,.31][i%5]
      add(at+gap*i,type,gate,Math.min(1.57,Math.max(-1.57,y))+offset)
      events[events.length-1].x=DISTANCE-rush-(i>2?.73:i?.27:0)
    })
  }
  const pack = (i,gate,n) => {
    const y=entry(gate),rush=[1.62,.4,2.16,1.1][i]
    for(let j=0;j<n;j++){
      const offset=[0,-.61,.61,0][j]
      events.push({type:'munch',small:true,gate,height:y+offset,
        x:DISTANCE-rush-[0,.38,.38,.87][j],ms:i*5000+j*100})
    }
  }
  const repeat = (n, fn) => { for(let i=0;i<n;i++) fn(i) }
  const wings = at => { add(at,'rider',0); add(at,'rider',4) }
  if(wave%10===0) add(0,'lion',2,0)
  switch(wave) {
    case 1: [2,1,3,2].forEach((gate,i)=>pack(i,gate,3)); break
    case 2: [3,1,2,3].forEach((gate,i)=>pack(i,gate,4)); break
    case 3: repeat(6,i=>add(i*2.5,'munch',1+i%3)); wings(15); break
    case 4: [1,3].forEach((g,i)=>column(10*i,g,['crab','munch','munch','munch'],2.5)); break
    case 5: [1,2,3,2].forEach((g,i)=>column(4.8*i,g,['munch','dumpling','dumpling','dumpling'],.1,1+i*.42)); break
    case 6: [2,1,3,2].forEach((g,i)=>column(i*4,g,['stack','rider'],2)); break
    case 7: [1,3,2].forEach((g,i)=>column(i*6,g,['munch','healer','munch'],2)); break
    case 8: [1,3].forEach((g,i)=>{
      column(i*10.5,g,['crab','crab'],1.5)
      column(i*10.5+3,g,Array(5).fill('dumpling'),.09,1.5)
    }); break
    case 9:
      ;[0,1.8,10.8,12.6].forEach((s,i)=>add(s,'stack',1+2*(i%2)))
      ;[3.6,14.4].forEach(s=>add(s,'healer',2))
      ;[5.4,9,16.2].forEach(wings)
      break
    case 10: repeat(8,i=>add(2+2*i,'munch',1+2*(i%2))); break
    default: {
      const pool = ['rider','crab','stack','healer','dumpling']
      const count = 2 + Math.floor(random()*2)
      const growth = 1 + .12*(wave-10)
      const groups = []
      let normal = Math.round(6*growth)
      repeat(count,()=>{
        const type = pool.splice(Math.floor(random()*pool.length),1)[0]
        let n = type==='dumpling' ? Math.round(12*1.3**Math.floor((wave-10)/10)) :
          Math.round((type==='rider'?4:3)*growth)
        while(n>0) {
          const size = type==='rider'?Math.min(2,n):type==='dumpling'?Math.min(n,n<=5?n:3):1
          const group = Array(size).fill(type)
          if(normal && (type==='stack'||type==='crab')) { group.push('munch'); normal-- }
          groups.push(group)
          n-=size
        }
      })
      while(normal>0) {
        const size = Math.min(normal,1+Math.floor(random()*3))
        groups.push(Array(size).fill('munch'))
        normal-=size
      }
      for(let i=groups.length-1;i>0;i--) {
        const j = Math.floor(random()*(i+1))
        ;[groups[i],groups[j]]=[groups[j],groups[i]]
      }
      // Launch packs in short waves so splash and piercing hit real groups.
      const surges=Math.min(6,groups.length)
      groups.forEach((group,i)=>{
        const beat=i*surges/groups.length
        const t=Math.floor(beat)*18/surges+(beat%1)*.85
        const rush=['munch','dumpling'].includes(group[0])?[2.6,.85,1.7,0][i%4]:0
        if(group[0]==='rider' && group.length===2) wings(t)
        else column(t,Math.floor(random()*5),group,group[0]==='dumpling'?.09:rush?.24:.8,rush)
      })
    }
  }
  return events.sort((a,b)=>a.ms-b.ms)
}
const monsterSpec=(type,small)=>small&&type==='munch'?smallMunch:monsters[type]
module.exports={ DISTANCE, PERIOD, monsters, monsterSpec, randomStream, schedule }
