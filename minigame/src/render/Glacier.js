const {clamp,TAU}=require('./Draw')
const {GLACIER}=require('../config/cards')
const {X,Y}=require('./Actors')
const ease=t=>1-(1-clamp(t))**3

// The six branching arms and outer ring share the same world-space radius as the hit test.
function frostSeal(d,r,spread,turn,lite){
  const reach=r*spread
  d.c.scale(.9,1)
  d.circle(0,0,r,'#105ad72c','#8ef3ff9a',2)
  d.circle(0,0,reach,'#28cafe39','#92faff',4)
  d.circle(0,0,reach*.94,null,'#47cfff',2)
  d.c.rotate(turn)
  for(let i=0;i<6;i++){
    d.c.rotate(TAU/6)
    d.path([0,0,-9,-reach*.59,0,-reach,9,-reach*.59],'#94fcff88')
    d.line([0,0,0,-reach*.9],'#deffff',2.5)
    for(const sign of [-1,1]){
      for(const n of (lite?[.5]:[.31,.56,.68])){
        const b=reach*(n===.31?.26:.135)
        d.line([0,-n*reach,sign*b,-n*reach-b*.8],'#befbffbd',3)
      }
    }
    d.path([0,-reach-8,7,-reach,0,-reach+16,-7,-reach],'#e2ffff')
    if(!lite)d.line([0,-reach*.78,reach*.36,-reach*.63,reach*.67,-reach*.39],'#57cfff99',2)
  }
}

// Facets are anchored at the foot, so every crystal grows up out of the ice.
function spire(d,x,y,h,w,angle,alpha){
  if(h<3)return
  d.group(x,y,1,angle,alpha,()=>{
    const a=-h*.65,b=-h*.19
    d.path([-w*.65,0,-w,a,0,-h,w,a,w*.71,0],d.grad(-h,h,'#fdffff','#7cffff','#1176ed','#473cdc'),'#c5fcff',2)
    d.path([-w,a,0,-h,-w*.21,a,-w*.37,b],'#ecffff')
    d.path([0,-h,w,a,w*.71,0,w*.22,b,-w*.21,a],'#367bff9e')
    d.path([-w*.21,a,w*.2,b,-w*.47,-h*.06],'#60ecff')
    d.path([w*.22,b,w,a,w*.4,-h*.35,-w*.51,-h*.02],'#ebffff9c')
    d.line([0,-h,-w*.21,a,w*.22,b],'#ffffff',1.8)
    d.star(0,-h,7,'#ffffff')
  })
}

function glacier(d,b,now,quiet,lite,budget){
  const elapsed=now-b.at
  if(elapsed>980||elapsed< -GLACIER.delay)return
  const age=elapsed+GLACIER.delay, r=b.radius*100
  const spread=quiet?1:ease(age/GLACIER.delay)
  const fade=clamp((980-elapsed)/430)
  const kick=clamp(1-elapsed/235)
  const x=X(b),y=Y(b)
  d.group(x,y,1,0,fade,()=>{
    if(!quiet){
      d.glow(0,0,r*1.36,'#0663f7b8')
      d.glow(0,0,r*.8,'#66ffff77')
    }
    d.group(0,0,1,0,quiet?.55:.83,()=>frostSeal(d,r,spread,quiet?0:age*.00054,lite))
    if(elapsed<0){
      if(!quiet){
        const t=age/GLACIER.delay
        d.ellipse(0,0,r*(1-t)*.78+1,r*(1-t)*.32+1,null,'#e9ffff',4)
        d.star(0,0,23+t*52,'#e0ffff')
      }
      return
    }
    const front=quiet?1:ease(elapsed/190)
    // A rear fan and a low forward ridge leave a gap for the victim and damage text.
    const count=lite?7:13
    for(let i=0;i<count;i++){
      const u=i/(count-1)*2-1
      const phase=quiet?1:ease((elapsed-56*Math.abs(u))/135)
      const h=r*(.36+.40*(1-Math.abs(u)))*(i%2?.68:1)
      const life=quiet?1:clamp((740+64*Math.cos(i*3.7)-elapsed)/250)
      spire(d,u*r*.48,r*(.09+u*u*.15),h*phase*life,(10+r*.061)*phase,u*1.05,quiet?.53:.92)
    }
    for(let i=-2;i<=2;i++){
      const u=i*.38
      spire(d,u*r*.5,r*(.42-.28*u*u),r*(.22+.10*Math.abs(i%2))*front*clamp((685-elapsed)/200),17,u*.84,quiet?.42:.86)
    }
    if(quiet)return
    d.ellipse(0,r*.12,r*.77*front+1,r*.21*front+1,'#8afaff48','#c7ffff',3)
    if(kick>0)d.group(0,0,1,0,kick,()=>{
      d.glow(0,0,r*.96,'#bcffff')
      d.path([-r*.98,5,-16,-12,3,-r*.96,14,-7,r*.98,-1,14,16,-1,r*.47,-14,9],'#eeffff')
      d.star(0,0,r*.32,'white')
    })
    const n=Math.min(lite?9:30,budget.left)
    budget.left-=n
    for(let i=0;i<n;i++){
      const a=i*2.4,dist=r*(.44+.51*Math.abs(Math.sin(i*2.17+1)))*ease(elapsed/470)
      const t=elapsed/980
      d.group(.9*dist*Math.cos(a),dist*Math.sin(a)-82*t*(1-t),1,a+t*4,1,()=>{
        if(i%3===0)d.star(0,0,5+6*(1-t),'#ffffff')
        else d.path([0,-11,4,0,0,9,-3,0],i%2?'#87ffff':'#49bfff','#e4ffff',1)
      })
    }
  })
}
module.exports=glacier
