const Game=require('./core/GameEngine')
const {Draw,clamp,gold}=require('./render/Draw')
const {Battle}=require('./render/Battle')
const {title,menus}=require('./render/Menus')
const {hud}=require('./render/Hud')
const {cards,cores,labels}=require('./config/cards')
const storage=require('./utils/storage')

class App {
  constructor(platform,art) {
    this.p=platform
    this.d=new Draw(platform.canvas.getContext('2d'),art)
    this.clock=0
    this.voices={}
    this.lastBuzz=-1
    this.data=storage.read(platform)
    this.selected=0
    this.drawer=0
    this.resize()
    this.home()
  }
  get low(){return this.data.lite}
  resize(){
    const {width:w,height:h,pixelRatio=1,safeArea,menuLeft}=this.p.size()
    const area=safeArea||{left:0,top:0,width:w,height:h}
    const aw=area.width||w,ah=area.height||h
    this.dpr=Math.min(pixelRatio,3,2400/Math.max(w,h))
    const c=this.p.canvas
    c.width=Math.round(w*this.dpr)
    c.height=Math.round(h*this.dpr)
    this.portrait=h>w
    this.scale=Math.min(aw/1334,ah/750)
    this.ox=(area.left||0)+(aw-1334*this.scale)/2
    this.oy=(area.top||0)+(ah-750*this.scale)/2
    this.menuLeft=menuLeft?Math.max(997,(menuLeft-8-this.ox)/this.scale):1334
    this.cancel()
  }
  home(){
    this.game=null
    this.battle=null
    this.page=null
    this.message=null
    this.confirm=null
    this.flash=null
    this.review=null
    this.rankPage=0
    this.drawer=0
  }
  start(){
    this.home()
    this.open('start')
  }
  begin(skill){
    this.home()
    this.battle=new Battle(this)
    this.game=new Game(Date.now(),(type,data)=>this.battle.event(type,data),skill)
    this.sound('upgrade')
    this.toast('自动出击  ·  击杀小妖，升级选词条')
  }
  toggle(key){
    this.data[key]=!this.data[key]
    storage.save(this.p,this.data)
    if(this.data.muted)this.p.silence()
    if(key==='vibration')this.vibrate()
  }
  vibrate(){
    if(!this.data.vibration||this.clock-this.lastBuzz<.6)return
    this.lastBuzz=this.clock
    if(this.p.vibrate)this.p.vibrate()
  }
  sound(id){
    if(this.data.muted||this.clock-(this.voices[id]??-1)<.055)return
    const active=Object.values(this.voices).filter(t=>this.clock-t<.17).length
    if(active>=(this.low?4:8)&&!['victory','defeat','upgrade','awaken'].includes(id))return
    this.voices[id]=this.clock
    this.p.play(id)
  }
  toast(label){this.message={label,until:this.clock+1.65}}
  pause(){
    this.cancel()
    this.confirm=null
    if(this.game&&this.game.state==='playing'&&this.page!=='quit'){
      this.page='pause'
      this.game.state='paused'
      this.p.silence()
    }
  }
  open(page){this.page=page}
  close(){
    if(this.page==='review'){this.page=this.review.back;this.review=null;return}
    if(this.page==='over'){this.home();return}
    if(this.page==='quit'){this.page='pause';return}
    if(this.page==='pause')this.game.state='playing'
    this.page=null
  }
  escape(){
    if(this.page)this.close()
    else if(this.game&&this.game.draft.visible)this.minimize()
    else this.pause()
  }
  minimize(){
    this.game.draft.visible=false
    this.confirm=null
  }
  reviewRun(result){
    this.review={result,back:this.page,index:0}
    this.open('review')
  }
  reroll(){
    if(this.game.draft.reroll())this.sound('drawer')
  }
  pick(id) {
    const v=this.game.draft,h=v.hand
    if(!h||!h.ids.includes(id))return
    if(h.core&&this.confirm!==id){this.confirm=id;return}
    const origin=this.d.buttons.find(b=>b.id==='card-'+id)
    if(!this.game.take(id))return
    this.confirm=null
    this.close()
    this.sound(h.core?'awaken':'upgrade')
    const picked=cards[id]||cores[id]
    this.toast(labels[picked.school]+'  ·  '+picked.name+(h.core?' 已觉醒':'  ×'+v.stats[id]))
    this.flash={k:picked.school,start:this.game.time,x:origin?origin.x+61:667}
  }
  hit(x,y){
    const lx=(x-this.ox)/this.scale, ly=(y-this.oy)/this.scale
    let choice,dist=Infinity
    for(const b of this.d.buttons) {
      const dx=Math.abs(lx-b.x-b.w/2),dy=Math.abs(ly-b.y-b.h/2)
      if(dx>Math.max(b.w/2,22/this.scale)||dy>Math.max(b.h/2,22/this.scale))continue
      const score=Math.max(0,dx-b.w/2)+Math.max(0,dy-b.h/2)
      if(score<dist){choice=b;dist=score}
    }
    return choice
  }
  down(x,y){
    this.p.unlock()
    const b=this.hit(x,y)
    this.d.pressed=b&&b.id
  }
  move(x,y,mouse){
    const b=this.hit(x,y)
    if(mouse)this.d.hover=b&&b.id
    return !!b
  }
  up(x,y){
    const b=this.hit(x,y),pressed=this.d.pressed
    this.cancel()
    if(b&&b.id===pressed){
      b.click()
      this.frame(0)
    }
  }
  cancel(){this.d.pressed=null;this.d.hover=null}
  frame(dt){
    const g=this.game, d=this.d,c=d.c,s=this.scale*this.dpr
    this.clock+=dt
    if(g&&g.state==='playing'){
      g.advance(dt)
      if(g.state==='over'){
        storage.record(this.data,g.result())
        storage.save(this.p,this.data)
        this.page='over'
        this.sound('defeat')
        this.message=null
      }
    }
    d.buttons=[]
    c.setTransform(1,0,0,1,0,0)
    d.rect(0,0,this.p.canvas.width,this.p.canvas.height,'#060d20')
    c.setTransform(s,0,0,s,this.ox*this.dpr,this.oy*this.dpr)
    c.lineJoin='round';c.lineCap='round'
    c.save()
    c.beginPath();c.rect(0,0,1334,750);c.clip()
    if(!g) title(this,d)
    else{
      const v=g.draft
      const target=v.visible&&v.hand&&g.time>=this.battle.revealAt?1:0
      if(g.state==='playing')this.drawer+=clamp(target-this.drawer,-dt/.16,dt/.16)
      if(this.drawer>0){
        c.save();c.globalAlpha=.4;c.drawImage(d.art.valley,0,0,1334,750);c.restore()
      }
      this.battle.draw(d,g,1-.342*this.drawer)
      hud(this,d,g,target)
      if(this.flash&&!target){
        const f=(g.time-this.flash.start)/450
        if(f>=1)this.flash=null
        else if(!this.data.quiet){
          const x={bow:238,fire:539,ice:840}[this.flash.k]
          const u=Math.min(1,f*1.7)
          if(u<1)d.medal(this.flash.k,this.flash.x+(x-this.flash.x)*u,585+96*u-117*Math.sin(Math.PI*u),34+12*u)
          else d.group(0,0,1,0,(1-f)*2.4,()=>d.circle(x,681,55+68*(f-.58),null,gold,5))
        }
      }
    }
    if(this.page)menus(this,d)
    if(this.message&&this.clock<this.message.until&&!this.page){
      const y=g&&g.draft.visible?367:552
      d.plate(402,y,530,57,26)
      d.text(this.message.label,667,y+28,24,gold,'center',496)
    }
    c.restore()
    if(this.portrait)d.text('横屏体验更佳',667,-78,36,gold)
  }
}
module.exports=App
