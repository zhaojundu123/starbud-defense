const Draft=require('./Draft')
const {Combat,eta,slow}=require('./Combat')
const {monsterSpec,randomStream,schedule,PERIOD,DISTANCE}=require('../config/waves')
const STEP=10

class Game {
  constructor(seed=Date.now(),emit=()=>{},first='fire') {
    this.seed=seed
    this.emit=emit
    this.random=randomStream(seed)
    this.waveRandom=randomStream(seed^0xf312c)
    this.draft=new Draft(randomStream(seed^0x93271),first)
    this.combat=new Combat(this)
    this.time=0
    this.carry=0
    this.wave=0
    this.hp=100
    this.enemies=[]
    this.serial=0
    this.speed=1
    this.state='playing'
    this.damage=0
    this.control=0
    this.output={bow:0,fire:0,ice:0}
    this.kills=0
    this.leaks=0
    this.breaches={}
    this.breachDamage={}
    this.lastKill=-2000
    this.streak=0
    this.best=0
    this.bossKills=0
    this.marked=null
    this.nextEvents=schedule(1,this.waveRandom)
    this.startWave()
    this.spawnDue()
  }
  get left(){return this.wave*PERIOD*1000-this.time}
  startWave(){
    this.wave++
    this.events=this.nextEvents
    this.nextEvents=schedule(this.wave+1,this.waveRandom)
    // Preview the actual scheduled groups without consuming more randomness.
    this.nextCounts={}
    for(const {type} of this.nextEvents)this.nextCounts[type]=(this.nextCounts[type]||0)+1
    this.cursor=0
    this.emit('wave',{wave:this.wave})
  }
  spawn(type,height=0,x=DISTANCE,small=false){
    const spec=monsterSpec(type,small)
    const hp=type==='lion'?Math.round(spec.hp*1.5**Math.max(0,Math.floor(this.wave/10)-1)):spec.hp
    const e={id:++this.serial,type,spec,born:this.time,height,x,y:height*x/DISTANCE,
      hp,maxHp:hp,shield:type==='stack'?3:0,burn:0,slowEnd:0,mistEnd:0,frozen:0,immune:0,
      walked:0,regenAt:this.time+1000,slow:0}
    e.eta=eta(e,this.time)
    this.enemies.push(e)
    return e
  }
  spawnDue(){
    const time=PERIOD*1000-this.left
    while(this.cursor<this.events.length&&this.events[this.cursor].ms<=time){
      const event=this.events[this.cursor++]
      this.spawn(event.type,event.height,event.x,event.small)
    }
  }
  toggleMark(boss){
    if(this.state!=='playing'||!boss||boss.type!=='lion'||!this.enemies.includes(boss)||boss.hp<=0)return false
    this.marked=this.marked===boss?null:boss
    return true
  }
  kill(e,k,tag){
    const d=this.draft, before=d.level
    this.kills++
    this.streak=this.time-this.lastKill>1500 ? 1 : this.streak+1
    this.lastKill=this.time
    this.best=Math.max(this.best,this.streak)
    if(e.type==='lion') this.bossKills++
    if(this.marked===e)this.marked=null
    const unlocked=d.gain(e.spec.xp)
    this.emit('death',{e,k,tag,streak:this.streak})
    if(d.level!==before)this.emit('level',{level:d.level,unlocked})
  }
  take(id) {
    const prev=this.draft.stats.cooldowns
    if(this.state!=='playing'||!this.draft.take(id)) return false
    for(const k of this.draft.open) {
      if(prev[k]===this.draft.stats.cooldowns[k])continue
      const remaining=Math.max(0,this.combat.cool[k]-this.time)
      this.combat.cool[k]=this.time+remaining*this.draft.stats.cooldowns[k]/prev[k]
    }
    return true
  }
  step(){
    const now=this.time
    this.time+=STEP
    for(const e of this.enemies){
      const rate=e.frozen>now?0:1-slow(e,now)
      if(rate<1)this.control+=STEP
      e.walked+=STEP*rate
      e.x-=e.spec.speed*rate*STEP/1000
      e.y=e.height*e.x/DISTANCE
      if(e.type==='healer'&&this.time>=e.regenAt) {
        if(rate&&e.hp<e.maxHp){
          e.hp=Math.min(e.maxHp,e.hp+2)
          this.emit('heal',{e})
        }
        e.regenAt+=1000
      }
      e.eta=eta(e,this.time)
    }
    this.combat.resolve()
    let leak=0
    // Hits arriving exactly on the line always resolve before crossing.
    for(let i=this.enemies.length-1;i>=0;i--){
      const e=this.enemies[i]
      if(e.hp>0&&e.x>1e-8)continue
      if(e.hp>0){
        if(this.marked===e)this.marked=null
        leak+=e.spec.leak
        this.breaches[e.type]=(this.breaches[e.type]||0)+1
        this.breachDamage[e.type]=(this.breachDamage[e.type]||0)+e.spec.leak
        this.leaks++
        e.hp=0
      }
      this.enemies.splice(i,1)
    }
    if(leak){
      this.hp=Math.max(0,this.hp-leak)
      this.emit('leak',{leak})
      if(!this.hp){this.state='over';return}
    }
    if(this.left===0)this.startWave()
    this.spawnDue()
    this.combat.cast()
  }
  advance(dt){
    if(this.state!=='playing')return
    this.combat.cast()
    this.carry+=dt*1000*this.speed
    while(this.carry+1e-8>=STEP&&this.state==='playing'){
      this.carry-=STEP
      this.step()
    }
  }
  result(){
    return {wave:this.wave,damage:Math.round(this.damage),kills:this.kills,leaks:this.leaks,
      output:this.output,control:this.control,best:this.best,bosses:this.bossKills,breaches:this.breaches,breachDamage:this.breachDamage,
      level:this.draft.level,log:this.draft.log,cores:this.draft.chosen,seed:this.seed}
  }
}
module.exports=Game
