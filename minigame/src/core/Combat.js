// All timers in this module are absolute combat milliseconds. A projectile keeps
// the immutable stat snapshot from its cast, even when a draft resolves in flight.
const {GLACIER}=require('../config/cards')
const between=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const live=e=>e&&e.hp>0
function slow(e,now) {
  return Math.min(e.type==='lion'?.2:1,Math.max(e.slowEnd>now?e.slow:0,
    e.mistEnd>now?.2:0,e.glacierEnd>now?GLACIER.slow:0))
}
function eta(e,now) {
  return Math.max(0,e.frozen-now)/1000+e.x/(e.spec.speed*(1-slow(e,now)))
}
function danger(a,b) {return a.eta-b.eta||a.x-b.x||a.id-b.id}
const iceRank=e=>e.eta<=3?0:['rider','healer'].includes(e.type)?1:2
const fireRank=e=>e.type==='lion'?0:e.type==='crab'?1:2

class Combat {
  constructor(game) {
    this.g=game
    this.shots=[]
    this.pools=[]
    this.glaciers=[]
    this.blasts=[]
    this.cool={bow:0,fire:0,ice:0}
    this.lastFire={bow:-1000,fire:-1000,ice:-1000}
    this.guaranteed=false
  }
  cast() {
    const g=this.g,t=g.time,s=g.draft.stats
    if(!g.enemies.length) return
    for(const k of g.draft.open) {
      if(this.cool[k]>t+.0001) continue
      const available=g.enemies.filter(e=>live(e)&&(k==='bow'||!e.shield))
      if(!available.length) continue
      available.sort(danger)
      if(k==='ice') available.sort((a,b)=>iceRank(a)-iceRank(b)||danger(a,b))
      // A player mark only redirects new volleys. Urgent intercepts still win.
      const enemy=k==='bow'&&g.marked&&available[0].eta>3 ? g.marked : available[0]
      // Carry fractional overshoot to preserve the long-run attack rate.
      this.cool[k]=(t-this.cool[k]<10?this.cool[k]:t)+s.cooldowns[k]
      this.lastFire[k]=t
      if(k==='fire') this.throwFire(available,s)
      else {
        const flight=k==='bow'?180:200
        const extra=k==='bow'?s.double:s.follow
        for(let i=0;i<=extra;i++){
          const start=t+i*(k==='bow'?120:400)
          this.shots.push({k,s,enemy,start,end:start+flight,extra:i})
        }
      }
      g.emit('cast',{k})
    }
  }
  throwFire(targets,s) {
    const radius=1+.25*s.radius, t=this.g.time
    const balls=[]
    let options=targets
    for(let i=0;i<=s.multi&&options.length;i++) {
      let best, score=-1
      for(const e of options) {
        const priority=!i&&s.meteor?(2-fireRank(e))*(targets.length+1):0
        const hits=options.reduce((n,b)=>n+(between(e,b)<=radius?1:0),0)
        if(priority+hits>score){best=e;score=priority+hits}
      }
      balls.push({x:best.x,y:best.y,extra:i})
      options=options.filter(e=>between(best,e)>radius)
    }
    this.shots.push({k:'fire',s,start:t,end:t+400,balls,radius})
  }
  hit(e,k,raw,tag='',crit=false,s=this.g.draft.stats) {
    if(!live(e)) return
    const g=this.g
    if(e.shield>0) {
      if(k==='bow') {
        e.shield--
        g.emit('shield',{e,left:e.shield})
      }
      return
    }
    const damage=raw*s.multiplier[k]*(k==='bow'&&e.type==='crab'?.6+.08*s.armor:1)
    const dealt=Math.min(damage,e.hp)
    e.hp=Math.max(0,e.hp-damage)
    if(e.hp<1e-7)e.hp=0
    g.damage+=dealt
    g.output[k]+=dealt
    g.emit('hit',{e,k,damage,tag,crit})
    if(e.hp===0){
      if(e.burn>0&&e.burnEnd>=g.time&&s.death) this.blasts.push({x:e.x,y:e.y,s})
      g.kill(e,k,tag)
    }
  }
  arrow(p) {
    const {s,enemy:e,extra}=p, g=this.g
    const crit=s.crit>0&&g.random()<.12*s.crit
    this.hit(e,'bow',s.damage*(extra?.6:1)*(crit?1.75:1),'arrow',crit,s)
    if(extra)return
    const seen=new Set([e])
    const candidates=()=>g.enemies.filter(v=>live(v)&&!seen.has(v))
    const line=(a,b,ratio,tag,i)=>{
      g.emit('line',{a,b,tag,i})
      seen.add(b)
      this.hit(b,'bow',s.damage*ratio,tag,false,s)
    }
    const n=s.pierce+s.drill
    if(n){
      const length=Math.hypot(e.x,e.y)||1
      const row=candidates().filter(b=>b.x>e.x&&Math.abs(b.y*e.x-b.x*e.y)/length<=.4)
        .sort((a,b)=>a.x-b.x)
      row.slice(0,n).forEach((b,i)=>line(i?row[i-1]:e,b,s.drill?.9+i*.2:.7,'pierce',i))
    }
    let last=e
    for(let i=1;i<=s.bounce+s.chain;i++){
      const next=candidates().filter(b=>between(last,b)<=(s.chain?2.4:1.8))
        .sort((a,b)=>between(last,a)-between(last,b))[0]
      if(!next)break
      line(last,next,.6,'bounce',i)
      last=next
      if(i===2&&s.chain&&live(e))line(last,e,.5,'return',i+1)
    }
    if(s.split){
      const nearby=candidates().sort((a,b)=>between(e,a)-between(e,b))
      for(const sign of [1,-1]) {
        const target=nearby.find(b=>!seen.has(b)&&(b.y-e.y)*sign>=0)||nearby.find(b=>!seen.has(b))
        if(target) line(e,target,.35,'split',0)
      }
    }
  }
  fire(p) {
    const g=this.g, {balls,s,radius}=p, hits=[]
    for(const b of balls) {
      g.emit('blast',{b,radius,main:!b.extra,meteor:!b.extra&&(s.lava||s.meteor)})
      if(!b.extra&&s.lava) this.pools.push({x:b.x,y:b.y,radius:1.2+.125*s.radius,next:g.time+800,left:3,s})
    }
    // Mark the whole group before resolving the first death. Overlapping
    // secondary fireballs cannot apply a second hit or another burn stack.
    for(const e of g.enemies) {
      if(!live(e)||e.shield)continue
      const b=balls.find(pt=>between(pt,e)<=radius)
      if(!b)continue
      const old=e.burn
      if(s.burn) {
        if(!old)e.burnTick=g.time+1000
        e.burn=Math.min(s.burn+s.fuel,old+s.burn)
        e.burnStats=s
        e.burnEnd=g.time+4000+s.ember*1000
      }
      const center=!b.extra&&s.meteor&&between(b,e)<=.5
      hits.push({e,base:b.extra?21.6:center?54:36,old,center})
    }
    for(const h of hits) {
      this.hit(h.e,'fire',h.base,h.center?'meteor':'blast',false,s)
      if(h.old&&s.detonate&&live(h.e)) this.hit(h.e,'fire',12*h.old,'detonate',false,s)
    }
  }
  shatter(e,s) {
    if(!live(e))return
    const g=this.g, radius=.8+.4*s.mist
    g.emit('shatter',{e,radius})
    this.hit(e,'ice',32*s.shatterPower,'shatter',false,s)
    for(const b of g.enemies)if(b!==e&&live(b)&&!b.shield&&between(b,e)<=radius){
      b.mistEnd=g.time+1500
      b.eta=eta(b,g.time)
    }
  }
  ice(p) {
    const {s,enemy:e,extra}=p, g=this.g
    if(!extra){
      // One ground burst per volley, even if another school killed the target in flight.
      const b={x:e.x,y:e.y,primary:e.id,s,radius:s.glacierRadius,at:g.time+GLACIER.delay}
      this.glaciers.push(b)
      g.emit('glacier',{b})
    }
    this.hit(e,'ice',extra?8:32,extra?'follow':'spear',false,s)
    if(!live(e)) return
    if(extra){e.slowEnd+=500;return}
    e.slow=.3+.08*s.chill
    e.slowEnd=g.time+2000
    const immune=e.type==='lion'||e.immune>g.time
    const roll=s.frost&&(g.random()<s.chance||(s.polar&&this.guaranteed&&!immune))
    const frozen=roll&&!immune
    if(s.polar&&!immune)this.guaranteed=!frozen
    if(frozen){
      e.frozen=g.time+1200+s.winter*300
      e.immune=e.frozen+1000
      g.emit('freeze',{e})
    }
    // An arrow coming off cooldown on this very tick sees the new priority.
    e.eta=eta(e,g.time)
    if(!s.shatter)return
    if(roll&&e.type==='lion')this.shatter(e,s)
    else if(frozen||s.crystal)e.crystal={s,at:frozen?e.frozen:g.time+1000}
  }
  resolve() {
    const g=this.g
    for(const e of g.enemies){
      if(!live(e))continue
      if(e.burn&&e.burnTick<=g.time&&e.burnTick<=e.burnEnd){
        this.hit(e,'fire',6*e.burn,'burn',false,e.burnStats)
        e.burnTick+=1000
      }
      if(e.burn&&e.burnEnd<=g.time)e.burn=0
      if(e.crystal&&e.crystal.at<=g.time) {
        this.shatter(e,e.crystal.s)
        e.crystal=null
      }
    }
    for(const pool of this.pools)if(pool.next<=g.time) {
      pool.left--
      pool.next+=800
      g.emit('pulse',{b:pool,radius:pool.radius})
      for(const e of g.enemies) if(live(e)&&!e.shield&&between(pool,e)<=pool.radius)
        this.hit(e,'fire',['lion','crab'].includes(e.type)?18:12,'pulse',false,pool.s)
    }
    if(this.pools.length)this.pools=this.pools.filter(p=>p.left)
    while(this.glaciers.length&&this.glaciers[0].at<=g.time){
      const b=this.glaciers.shift()
      g.emit('glacierBurst',{b})
      for(const e of g.enemies){
        if(!live(e)||e.shield||e.id===b.primary||between(e,b)>b.radius)continue
        this.hit(e,'ice',GLACIER.damage,'glacier',false,b.s)
        if(live(e)){
          e.glacierEnd=g.time+GLACIER.duration
          e.eta=eta(e,g.time)
        }
      }
    }
    if(this.shots.length)this.shots=this.shots.filter(p=>{
      if(p.enemy&&!live(p.enemy)&&(p.k!=='ice'||p.extra))return false
      if(p.end>g.time)return true
      if(p.k==='bow')this.arrow(p)
      else if(p.k==='ice')this.ice(p)
      else this.fire(p)
      return false
    })
    for(let i=0;i<10&&this.blasts.length;i++){
      const b=this.blasts.shift()
      g.emit('blast',{b,radius:1.2,delay:Math.min(i+1,3)*60,death:true})
      for(const e of g.enemies)if(live(e)&&!e.shield&&between(b,e)<=1.2)this.hit(e,'fire',30,'death',false,b.s)
    }
  }
}
module.exports={Combat,between,slow,eta}
