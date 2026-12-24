// Visuals only. All trajectories, phases and tints derive from combat events.
// Never consume a gameplay random number or add a hit from here.
const {clamp,TAU,gold}=require('./Draw')
const {X,Y}=require('./Actors')
const atlas=require('../config/atlas')
const ease=x=>1-(1-clamp(x))**3
const tones={bow:'#beff54',fire:'#ff832e',ice:'#55ddff'}

function bolt(d,x,y,tx,ty,color,width,tip=true){
  const length=Math.hypot(tx-x,ty-y)
  if(length<1)return
  d.group(tx,ty,1,Math.atan2(ty-y,tx-x),1,()=>{
    const n=Math.min(length*.7,width*6)
    d.path([-length,0,-n,-width*2,0,0,-n,width*2],color+'33')
    d.path([-length,0,-n,-width*.42,-n*1.24,-width,0,0,-n*1.24,width,-n,width*.42],color)
    d.path([-length*.97,0,-n,-width*.17,-n,-width*.55,0,0,-n,width*.55,-n,width*.17],'#fffde2')
    if(!tip)return
    d.glow(-n*.36,0,width*4.5,color+'b9')
    d.star(0,0,width*1.4,'#fff')
    // The swept fins separate the physical arrowhead from the fading wake.
    for(const side of [-1,1]){
      const a=side*width
      d.path([-n*.38,a*.37,-n*1.58,a*1.65,-n*1.12,a*.8,-n*1.64,a*.37],color)
      d.line([-n*1.6,a*1.6,-length*.87,a*.24],color+'9b',1.7)
    }
  })
}

function fireball(d,b,r,f,meteor,quiet){
  const x=X(b),y=Y(b),h=clamp((x-160)*.22,80,Math.min(y,213))
  const point=u=>[181+(x-181)*u,308+(y-308)*u-4*h*u*(1-u)]
  const [px,py]=point(f)
  const n=meteor?1.48:b.extra?.72:1
  const aim=1.36-.36*ease(f)
  d.ellipse(x,y,90*r*aim,32*r*aim,'#ff70302d','#ffb946b7',2)
  d.ellipse(x,y,90*r*f,32*r*f,null,'#fff094',2.5)
  if(meteor)d.ellipse(x,y,45,16,null,'#fff6a7',3)
  for(let i=17;i>0;i--){
    const z=point(Math.max(0,f-i/26)),a=point(Math.max(0,f-(i-1)/26))
    const width=(1-i/18)**1.4*n
    d.line([...z,...a],'#f5481575',width*46)
    d.line([...z,...a],'#ff9319',width*23)
    d.line([...z,...a],'#fff0a7',width*9)
  }
  const tilt=Math.atan2(y-308+4*h*(2*f-1),x-181)
  d.group(px,py,n,tilt,1,()=>{
    if(!quiet){
      d.glow(0,0,88,'#ff6a1bda')
      for(const side of [-1,1]){
        const y=(21+4*Math.sin(f*33))*side
        d.path([14,0,-4,y,-72,y*1.5,-36,y*.65,-114,y*.85,-41,y*.15],'#ff5319')
        d.path([8,0,-17,y*.65,-77,y*.9,-26,y*.15],'#ffce37')
      }
    }
    d.circle(0,0,23,'#ff7e14','#ff481e',4)
    d.circle(2,0,18,'#ffe151','#fff39c',2)
    d.circle(6,0,12,'#ffffec')
    d.group(0,0,1,quiet?0:f*5,1,()=>d.star(4,0,26,'#fff'))
  })
}

function flying(d,g,p,quiet){
  if(p.start>g.time)return
  const f=clamp((g.time-p.start)/(p.end-p.start))
  if(p.balls){
    for(const b of p.balls)fireball(d,b,p.radius,f,!b.extra&&(p.s.meteor||p.s.lava),quiet)
    return
  }
  if(p.enemy.hp<=0&&(p.k!=='ice'||p.extra))return
  const ice=p.k==='ice',y0=ice?444:401,color=tones[p.k]
  const tx=X(p.enemy),ty=Y(p.enemy),x=246+(tx-246)*f,y=y0+(ty-y0)*f
  const angle=Math.atan2(ty-y0,tx-246)
  const size=(p.extra?.62:1)*(ice?15:p.s.drill?13:10)
  if(!quiet){
    d.group(246,y0,1,angle,1-f,()=>{
      d.glow(0,0,82,color)
      d.path([-11,0,36,-24,23,-7,126,0,23,8,29,26],color)
      d.star(13,0,32,'#fff')
      d.ellipse(30+100*f,0,9,18+38*f,null,color,4)
    })
  }
  bolt(d,246,y0,x,y,color,size)
  if(ice){
    d.group(x-19,y,1,angle+Math.PI*.5,1,()=>d.sprite('crystal',0,0,size*2.2,size*6.1))
    const reach=24+38*(1-f)
    for(const sign of [-1,1])d.path([tx+sign*reach,ty-13,tx+sign*(reach-12),ty,tx+sign*reach,ty+13],color)
  }
}

// The leading edge expands quickly, then loses energy and breaks into embers.
function sparks(d,p,f,budget,n,color,radius){
  const count=Math.min(budget.left,n)
  budget.left-=count
  for(let i=0;i<count;i++){
    const a=2.4*i+p.at*.007+(p.id||0)
    const len=radius*(.52+.46*Math.abs(Math.sin(i*42.3+p.x)))
    const dist=len*(1-(1-f)**2)
    const x=Math.cos(a)*dist,y=Math.sin(a)*dist*.82+len*f*(f-.86)*.65
    d.group(x,y,1,a,1,()=>{
      const w=2.2*(1-f)+.75
      d.path([-len*.32*(1-f),0,0,-w,6,0,0,w],i%3===0?'#fffde4':color)
    })
  }
}

function impact(d,p,f,budget,quiet){
  const r=1-f, color=p.color
  if(!quiet){
    if(p.big)d.glow(0,0,117*r,color+'c0')
    d.group(0,0,.53+ease(f*3)*.47,p.at*.001,1,()=>{
      const l=(p.big?106:68)*r
      for(let j=0;j<5;j++){
        d.c.rotate(TAU/5)
        const n=l*(j%2?.68:1)
        d.path([0,0,7,-9,n,-2,9,6],color)
        d.path([0,0,4,-5,n*.74,-2,6,4],'#fff')
      }
    })
    sparks(d,p,f,budget,p.big?12:6,color,p.big?135:83)
  }
  d.star(0,0,r*(p.big?48:27),'#ffffef')
  d.ellipse(0,0,4+ease(f)*24,5+ease(f)*46,null,color,4*r)
}

function explosion(d,p,f,budget,quiet){
  const r=1-f, n=p.size/350
  const expand=ease(f*3.3),w=p.size*(quiet?.79:.33+expand*.77)
  const ground=(p.radius||1)*90
  if(!quiet){
    d.glow(0,-22,n*262*(.5+expand*.5),'#ff431bc7')
    if(p.main&&f<.33){
      const t=1-f/.33
      d.group(0,0,1,0,t,()=>{
        d.path([-35,5,-8,-200*n,16,-123*n,31,2],'#ffeb90')
        d.path([-164*n,0,0,-9,165*n,-5,0,10],'#fffbd7')
      })
    }
  }
  d.ellipse(0,11,ground*expand+1,ground*.37*expand+1,'#ff511438','#ff7025',8*r)
  d.ellipse(0,11,ground*expand+1,ground*.37*expand+1,null,'#fff8ae',3*r)
  if(!quiet){
    d.group(0,-n*34*f,1,0,clamp(1.4-f*1.45),()=>{
      d.sprite('blast',0,-w*.066,w,w*.68*(1-f*.33))
    })
    // Angled flame tongues keep the silhouette moving after the central impact.
    for(let i=-2;i<=2;i++){
      const height=(112+40*Math.cos(i*2.9))*n*expand*r
      const x=i*26*n*expand
      const tip=x*1.8+12*Math.sin(13*f+i)
      d.path([x-19*n,14,tip,-height,x+16*n,-8,x+27*n,-height*.61,x+13*n,16],'#ff7319ba')
      d.path([x-11*n,10,tip,-height*.69,x+12*n,9],'#ffe04d')
    }
    sparks(d,p,f,budget,p.main?25:9,'#ffbc3d',n*221)
  }else d.sprite('blast',0,-8,w,w*.56)
  if(f<.55){
    const u=1-f/.55
    d.ellipse(0,-6,3+92*n*u,3+60*n*u,'#fff6a2')
    d.star(0,-6,92*n*u,'#ffffef')
  }
}

function shatter(d,p,f,budget,quiet){
  const n=Math.min(budget.left,quiet?3:12)
  budget.left-=n
  if(!quiet)d.glow(0,0,123,'#12beffbb')
  for(let i=0;i<n;i++){
    const dist=(i%2?102:76)*ease(f)
    d.group(0,0,1,i*TAU/n+f*.26,1,()=>{
      const width=4+(1-f)*13
      d.sprite('crystal',0,-dist,width,width*2.9)
    })
  }
  d.star(0,0,68*(1-f),'#ecffff')
}

function burst(d,p,f,budget,quiet){
  const r=1-f,size=p.size,color=tones[p.k]||gold
  if(!quiet){
    const [sx,sy,sw,sh]=atlas[p.sprite]
    const count=Math.min(budget.left,p.lite?2:4)
    budget.left-=count
    // Each clipped piece starts in its original quadrant, then tumbles under gravity.
    for(let i=0;i<count;i++){
      const side=i%2,lower=i>>1,sign=side?1:-1
      const vy=lower?85:172
      const x=sign*(size*.25+(43+Math.sin(p.id*2+i)*21)*f)
      const y=(lower?1:-1)*size*.25-vy*f+183*f*f
      const scale=r**.65
      d.group(x,y,scale,sign*f*(2+lower),clamp(1.32-f*1.64),()=>{
        d.c.drawImage(d.art.sprites,sx+side*sw/2,sy+lower*sh/2,sw/2,sh/2,-size/4,-size/4,size/2,size/2)
      })
    }
    sparks(d,p,f,budget,p.lite?3:7,color,size*1.46)
  }
  if(!quiet&&f<.22){
    d.group(0,0,1,-.65,1-f/.22,()=>{
      d.sprite(p.sprite+'Flash',0,0,size)
      d.path([-size,1,0,-8,size,0,0,6],color)
      d.path([-size,0,0,-4,size,0,0,3],'white')
    })
  }
  if(!quiet&&budget.left>0&&budget.loot<3){
    const delay=budget.loot++*.065
    budget.left--
    const u=clamp((f-.12-delay)/.74)**2
    const x=(185-p.x)*u,y=(61-p.y)*u-Math.sin(u*Math.PI)*(94+p.id%3*36)
    d.path([x,y,x+54*u,y-7,x+22*u,y+3],'#5feaff99')
    d.star(x,y,12,'#a5ffff')
  }
}

module.exports={bolt,flying,impact,explosion,shatter,burst}
