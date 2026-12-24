const {sky,hero,monster,X,Y,spot}=require('./Actors')
const {gold,pale,clamp}=require('./Draw')
const {labels,palette}=require('../config/cards')

const glacier=require('./Glacier')
const {bolt,flying,impact,explosion,shatter,burst}=require('./Impact')

function combo(d,g,batch,urgent,quiet){
  const age=g.time-g.lastKill
  if(age>=1500||g.streak<3)return
  const high=g.streak>=8
  const power=quiet?0:clamp(1-age/225)
  const fill=high?'#ff8129':'#ffca35'
  const x=144,y=high?172:160
  d.group(x,y,1+.16*power*power,-.076,clamp((1500-age)/320),()=>{
    if(urgent){d.num(g.streak,-51,0,57,gold);return}
    d.path([-128,25,-91,-24,-109,-30,17,-31,3,-43,131,-31,95,4,110,11,-77,41],high?'#a52228':'#602040','#ffb342',2)
    d.path([-114,35,94,10,70,23,-122,51],fill)
    if(high)d.path([-111,-38,-74,-47,-96,-62,-41,-44,92,-43,38,-33],gold)
    d.num(g.streak,-57,-3,high?82:74,d.grad(-34,65,'#fff','#fffad1',fill),102,8)
    d.text('连斩',44,-6,39,pale,'center',94,6)
    d.star(104,-24,15,gold)
  })
  if(g.time-batch.at<1060&&!urgent){
    d.text('经验 +'+batch.xp,x,y+68,23,pale,'center',248,4)
  }
}

class Battle {
  constructor(app) {
    this.app=app
    this.fx=[]
    this.lastLeak=-3000
    this.lastShake=-500
    this.revealAt=0
    this.loot={at:-2000}
  }
  add(kind,pt,life,data={},delay=0) {
    const g=this.app.game
    if(kind==='blast'&&!data.main){
      const limit=this.app.low?1:3
      if(this.fx.filter(p=>p.kind==='blast'&&!p.main&&p.at+p.life>g.time).length>=limit)return
    }
    if(this.fx.length>=180)this.fx.splice(0,1)
    this.fx.push({kind,x:pt.x,y:pt.y,life,at:g.time+delay,...data})
  }
  shake(amount,pt){
    const a=this.app
    if(a.data.quiet||a.clock-this.lastShake<.3&&amount<=this.strength)return
    this.lastShake=a.clock;this.strength=amount;this.focus=pt||{x:307,y:355}
  }
  event(type,data) {
    const a=this.app,g=a.game
    if(!g)return
    const t=g.time,e=data.e,pt=e&&spot(e)
    const text=(label,color,size=28,off=0)=>{
      const limit=a.low?6:12
      const numbers=this.fx.filter(p=>p.kind==='word'&&t-p.at<p.life)
      const prev=numbers.find(p=>p.color===color&&p.label===label&&t-p.at<130&&Math.hypot(p.x-pt.x,p.y-pt.y)<120)
      if(prev&&typeof label==='number'){prev.total=(prev.total||1)+1;return}
      if(numbers.length>=limit) this.fx.splice(this.fx.indexOf(numbers[0]),1)
      let y=pt.y-e.spec.size*.43-12+off
      for(const item of numbers)if(Math.abs(item.x-pt.x)<70&&Math.abs(item.y-y)<26)y-=31
      this.add('word',{x:pt.x,y:Math.max(125,y)},size>=40?540:435,{label,color,size})
    }
    switch(type){
      case 'wave':a.sound(data.wave%10===0?'boss':'drawer');break
      case 'level':
        // The reward is ready now. Let the finishing hit land before auto-opening the drawer.
        if(!a.drawer&&g.draft.visible)this.revealAt=t+560
        if(data.unlocked){
          a.toast('学会'+labels[data.unlocked]+'，三系自动出击')
          a.flash={k:data.unlocked,start:t,x:430}
        }
        a.sound(data.unlocked?'awaken':'upgrade')
        break
      case 'cast':a.sound({bow:'bolt',ice:'chill',fire:'whoosh'}[data.k]);break
      case 'shield':
        e.hitTime=t;e.freezePose=t+45;e.pose=e.walked+e.id*167
        this.add('drop',pt,420)
        this.add('hit',pt,160,{color:'#9eedff'})
        if(!data.left){text('破盾','#a0f5ff',42);a.vibrate();this.shake(4,pt)}
        a.sound('break')
        break
      case 'line': {
        const {a:source,b,tag,i}=data
        const delay=(i||0)*30
        this.add('line',spot(source),180,{to:spot(b),color:tag==='return'?'#ffd45d':'#b8ff61',i},delay)
        break
      }
      case 'hit': {
        const {tag,k,damage,crit}=data,big=tag==='meteor'||(e.type==='lion'&&tag==='blast')||tag==='shatter'
        const color=crit||big&&k==='fire'?gold:k==='bow'?pale:palette[k]
        if(e.type==='lion') {
          e.trail=Math.max(e.trail||0,e.hp+damage)
          e.lastHit=t
        }
        e.hitTime=t;e.heavy=big||crit||tag==='blast'||tag==='glacier';e.freezePose=t+(e.heavy?80:42);e.pose=e.walked+e.id*167
        text(crit?Math.round(damage)+'!':Math.round(damage),color,big?66:crit?51:tag==='burn'?24:36)
        if(k==='bow'||k==='ice'){
          this.add('hit',pt,240,{color:e.type==='crab'&&k==='bow'?gold:palette[k],big:big||crit||tag==='pierce'})
          if(tag==='arrow'||tag==='spear'){
            this.add('line',{x:244,y:k==='bow'?401:444},147,{to:pt,color:k==='bow'?'#bbff5c':'#92fdff'})
            if(k==='bow')a.sound(e.type==='crab'?'clang':'tap')
            if(crit)this.shake(3,pt)
          }
        }else if(tag==='detonate')this.add('blast',pt,290,{size:173},50)
        if(big&&e.type==='lion'){a.vibrate();this.shake(7,pt)}
        break
      }
      case 'freeze':a.sound('freeze');text('冻结','#8efaff',28,39);break
      case 'heal':text('+2','#93ffa1',21);break
      case 'pulse': this.add('ring',spot(data.b),300,{r:data.radius*90,color:'#ff8a27'});a.sound('pulse');break
      case 'glacier':this.field=data.b;break
      case 'glacierBurst':
        this.shake(6,spot(data.b))
        a.sound('glacier')
        a.vibrate()
        break
      case 'shatter':
        this.add('ring',pt,400,{r:data.radius*90,color:'#84f3ff'})
        this.add('shatter',pt,420)
        this.shake(4,pt);a.sound('shatter')
        break
      case 'blast': {
        // Every secondary impact keeps its ground footprint even if its flash is omitted.
        if(!data.main&&!data.death)this.add('ring',spot(data.b),260,{r:data.radius*90,color:'#ff9a54'})
        this.add('blast',spot(data.b),data.main?540:340,
          {size:data.main?Math.max(data.meteor?422:343,data.radius*254):193,main:data.main,radius:data.radius},data.delay)
        if(data.main){this.shake(data.meteor?7:4,spot(data.b));a.sound('blast')}
        break
      }
      case 'death':{
        if(t-this.loot.at>260)this.loot={at:t,xp:0,count:0}
        this.loot.count++
        this.loot.xp+=e.spec.xp
        const sprite=e.type==='stack'?'stack0':e.type
        this.add('burst',pt,625,{sprite,k:data.k,id:e.id,size:e.spec.size,lite:a.low})
        if(this.loot.count===1)a.sound('kill')
        if(this.loot.count===3){this.shake(6,pt);a.vibrate()}
        if([3,8,15].includes(data.streak))this.streakCue=Math.max(this.streakCue||0,data.streak)
        if(e.type==='lion'){this.shake(9,pt);a.sound('victory');a.toast('狮王击破   经验 +'+e.spec.xp)}
        break
      }
      case 'leak':this.lastLeak=t;this.loss=data.leak;a.sound('clang');this.shake(3);break
    }
  }
  drawEffect(d,p,g,quiet,budget) {
    const f=clamp((g.time-p.at)/p.life),r=1-f
    if(g.time<p.at)return
    if(!p.sounded) {
      if(p.kind==='blast'&&!p.main)this.app.sound('chain')
      if(p.kind==='line'&&p.i)this.app.sound('pluck'+Math.min(3,p.i))
      p.sounded=true
    }
    const x=p.x,y=p.y
    if(p.kind==='line'){
      d.group(0,0,1,0,r,()=>bolt(d,x,y,p.to.x,p.to.y,p.color,7+2*(p.i||0)))
      return
    }
    d.group(x,y,1,0,clamp(r*1.75),()=>{
      switch(p.kind){
        case 'word':{
          const label=p.total?p.label+' × '+p.total:p.label
          d.num(label,0,quiet?0:-f*45,p.size*(quiet?1:1+.4*clamp(1-f*5)),p.color,175,5)
          break
        }
        case 'hit':impact(d,p,f,budget,quiet);break
        case 'blast':explosion(d,p,f,budget,quiet);break
        case 'drop':
          d.group(40*f,-50-Math.sin(f*Math.PI)*71,.85,f*3,1,()=>d.sprite('tray',0,0,92))
          break
        case 'ring':
          d.ellipse(0,0,Math.max(1,p.r*f),Math.max(1,p.r*f*.47),null,p.color,4)
          break
        case 'shatter':shatter(d,p,f,budget,quiet);break
        case 'burst':burst(d,p,f,budget,quiet);break
      }
    })
  }
  draw(d,g,scale) {
    const quiet=this.app.data.quiet,t=g.time/1000
    if(this.streakCue){
      if(g.state==='playing'){
        this.app.sound('streak'+this.streakCue)
        if(this.streakCue>=8)this.app.vibrate()
      }
      this.streakCue=0
    }
    const age=this.app.clock-this.lastShake
    const force=quiet?0:(this.strength||0)*clamp(1-age/.18)**2
    const zoom=force*.004
    const origin=this.focus||{x:667,y:375}
    const dx=force*Math.cos(115*age)-zoom*origin.x
    const dy=force*Math.sin(148*age)-zoom*origin.y
    this.fx=this.fx.filter(p=>p.at+p.life>g.time)
    d.group(667*(1-scale)+scale*dx,90*(1-scale)+scale*dy,scale*(1+zoom),0,1,()=>{
      sky(d,quiet?0:t)
      if(force>0)d.group(0,0,1,0,Math.min(.38,force*.067),()=>d.rect(0,0,1334,750,'#060420'))
      const limit=this.app.low?48:120
      const budget={left:limit,loot:0}
      if(this.field)glacier(d,this.field,g.time,quiet,this.app.low,budget)
      const near=g.time-this.lastLeak<420
      for(let y=213;y<566;y+=15)d.rect(306,y,near?5:2,8,near?'#ff6256':'#80ffc7a8')
      for(const y of [214,566])d.star(307,y,10,'#9affdb')
      const poolColor='#ff9846'
      for(const p of g.combat.pools){
        const x=X(p),y=Y(p),r=p.radius*90
        d.ellipse(x,y,r,r*.32,'#a13522aa',poolColor,3)
        for(let i=0;i<p.left;i++)d.star(x-27+i*27,y+23,10,gold)
        d.line([x-r*.9,y,x-20,y+10,x-48,y+28,x+5,y-22,x+27,y+19,x+r*.83,y-6],poolColor,3)
      }
      for(const e of g.left<400?g.nextEvents:g.events.slice(g.cursor)){
        const delta=g.left<400?g.left+e.ms:e.ms+g.left-20000
        if(delta>400)break
        const y=Y({y:e.height})
        d.path([1294,y-18,1278,y,1294,y+18,1266,y],gold)
      }
      const shot=g.combat.shots.find(p=>p.k==='bow'&&p.start<=g.time)
      const aim=shot?Math.atan2(Y(shot.enemy)-401,X(shot.enemy)-246):0
      hero(d,quiet?0:t,161,463,223,aim,clamp(1-(g.time-g.combat.lastFire.bow)/140))
      for(const e of g.enemies.slice().sort((a,b)=>a.y-b.y))monster(d,e,t,quiet)
      for(const p of g.combat.shots)flying(d,g,p,quiet)
      for(const words of [false,true])for(const p of this.fx)if((p.kind==='word')===words)this.drawEffect(d,p,g,quiet,budget)
      this.particles=limit-budget.left
      if(g.time-this.lastLeak<700)d.num('−'+this.loss,307,260,47,'#ff6548')
      const urgent=g.enemies.some(e=>e.eta<=3)
      combo(d,g,this.loot,urgent,quiet)
      if(this.loot.count>=3&&g.time-this.loot.at<920&&!urgent){
        const age=g.time-this.loot.at
        const alpha=clamp((920-age)/280)
        const mag=quiet?1:1+.35*clamp(1-age/155)
        d.group(656,240,mag,-.09,alpha,()=>{
          d.path([-161,17,-100,-16,-128,-19,145,-32,109,-8,163,-5,113,16,-129,33],'#aa322dcc')
          d.path([-150,29,147,11,105,22,-134,37],gold)
          d.text('瞬杀 × '+this.loot.count,0,1,43,'#ffefac','center',230,6)
          d.star(-122,1,15,gold);d.star(119,-12,15,gold)
        })
      }
      // Reticles and danger warnings always paint above hit flashes and numbers.
      if(g.marked){
        const x=X(g.marked),y=Y(g.marked)
        d.group(x,y,1,0,1,()=>{
          for(let i=0;i<4;i++){
            d.c.rotate(Math.PI/2)
            d.line([46,76,76,76,76,46],'#6b1e18',9)
            d.line([46,76,76,76,76,46],gold,5)
          }
        })
      }
      if(urgent)for(const e of g.enemies)if(e.eta<=3){
        const x=X(e),y=Y(e)-e.spec.size*(e.type==='crab'?.38:.55)-13
        d.path([x-15,y-20,x+15,y-20,x,y],'#ff4539','#fff7ab',3)
      }
    })
  }
}
module.exports={Battle,bolt}
