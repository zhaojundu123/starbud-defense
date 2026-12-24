const {TAU,clamp,gold}=require('./Draw')
const {slow}=require('../core/Combat')
// Leave space to the right for the entrance trail and outer edge of the blast.
const X=e=>308+e.x*90
const Y=e=>358+e.y*100
const spot=e=>({x:X(e),y:Y(e)})

function sky(d,time,menu=false){
  const c=d.c
  c.drawImage(d.art.valley,0,0,1334,750)
  for(let i=0;i<34;i++){
    const x=(i*121.42+time*(4+i%4))%1334
    const y=40+((i*67.4-time*7)%540+540)%540
    const r=2.1+1.6*Math.sin(i+time*2)
    d.star(x,y,r,i%3?'#ffe194':'#7cfff3')
  }
  if(menu){
    d.rect(0,0,1334,750,d.grad(0,750,'#0a0c2880','#120d2500','#080719d9'))
    for(let row=0;row<2;row++){
      const start=row?1334:0,sign=row?-1:1
      const points=[]
      for(let i=0;i<=20;i++){
        const x=start+i*23*sign,y=27+60*Math.sin(i*.17)-i*2
        points.push(x,y)
        if(i%5===2){
          d.group(x,y,1-.07*(i%4),Math.sin(time+i)*.09,1,()=>{
            d.glow(0,38,91,'#e45d33a1')
            d.rect(-2,2,4,94,'#ff9c41')
            d.ellipse(0,44,26,31,'#e5452b','#7b2a28',3)
            d.ellipse(0,44,16,31,'#ff862a','#f6b85a',2)
            d.ellipse(0,44,7,29,'#ffd06a')
            for(const oy of [10,69])d.rect(-13,oy,26,7,'#ffcf66')
            d.path([0,80,-5,104,5,104],'#ff6336')
          })
        }
      }
      d.line(points,'#854634',3)
    }
  }
}
function hero(d,t,x,y,size,aim=0,kick=0){
  const s=size/226,bob=Math.sin(t*3.5)*3
  d.group(x,y,s,0,1,()=>{
    d.ellipse(0,0,98,15,'#06152caa')
    d.group(-kick*6,bob,1,-.033*kick+.014*Math.sin(3*t),1,()=>{
      d.sprite('hero',-12,-113,226)
      d.group(40, -54,1,aim,1,()=>d.sprite('weapon',21-kick*12,0,118))
    })
  })
}
function unit(d,id,x,y,size,walk=0,opts={}){
  const phase=walk/1000, beat=phase*TAU
  const jump=id==='dumpling'? -Math.abs(Math.sin(beat*1.4))*size*.22 : Math.sin(beat*(id==='lion'?.9:2))*size*.036
  const tilt=id==='rider'?-.025+.032*Math.sin(beat*3):Math.sin(beat*(id==='crab'?3:1.6))*(id==='dumpling'?.17:.05)
  const key=id==='stack'&&opts.shield<3?id+opts.shield:id
  d.ellipse(x,y+size*(id==='crab'?.28:.42),size*.38,size*.078,'#06082076')
  d.group(x+(opts.recoil||0),y+jump,1,tilt,1,()=>{
    const press=opts.press||0
    const w=size*(1-press*.18),h=size*(1+press*.09)
    d.sprite(key,0,press*size*.03,w,h)
    if(opts.flash)d.group(0,0,1,0,opts.flash,()=>d.sprite(key+'Flash',0,press*size*.03,w,h))
    if(id==='rider')d.group(size*.013,size*.231,1,-beat*1.9,.94,()=>{
      for(let i=0;i<4;i++){
        d.c.rotate(Math.PI*.5)
        d.star(size*.161,0,size*.031,'#ffedab')
      }
    })
    if(id==='healer'&&Math.sin(beat)>0)d.star(size*.23,-size*.135,6,'#eeffad')
  })
}
function monster(d,e,t,quiet){
  const now=t*1000,x=X(e),y=Y(e),size=e.spec.size
  const freeze=e.frozen>now
  const elapsed=now-e.hitTime
  const hit=quiet||!(elapsed>=0)?0:clamp(1-elapsed/185)
  const recoil=hit*hit*(e.type==='lion'?6:e.heavy?19:12)
  const enter=quiet?0:clamp(1-(now-e.born)/155)
  // A rush reaches the simulation position before the first possible arrow hit.
  const rush=enter*enter*(1230-x)
  if(enter)d.group(x+rush,y,1,0,enter,()=>{
    const stretch=Math.max(98,1280-x-rush)
    for(let i=-1;i<=1;i++)d.path([9,i*15-4,stretch-30*Math.abs(i),i*16,9,i*15+4],'#ffe5a17a')
    d.ellipse(0,0,13,size*.5,null,'#ffdd8490',2)
  })
  if(slow(e,now))d.ellipse(x,y+size*.34,size*.53,size*.14,'#27c8fe50','#9ffbff')
  if(e.burn){
    for(let i=0;i<e.burn;i++)d.sprite('fire',x+(i-(e.burn-1)/2)*16,y-size*.46+Math.sin(t*10+i)*4,26)
  }
  if(freeze)d.glow(x,y,92,'#26b5ffdf')
  unit(d,e.type,x,y,size,quiet?0:(e.freezePose!=null&&now<e.freezePose?e.pose:e.walked+e.id*167),
    {shield:e.shield,recoil:recoil+rush,press:hit,flash:hit?clamp(1-elapsed/73)*.85:0})
  if(freeze){
    const w=size*.49
    d.path([x-w,y,x-w*.62,y-w,x+w*.56,y-w*.85,x+w,y,x+w*.6,y+w*.65,x-w*.65,y+w*.7],
       '#7ae1ff5c','#bdffff',2)
    for(let i=-1;i<=1;i+=2)d.group(x+i*size*.38,y+size*.16,1,.52*i,.89,()=>d.sprite('crystal',0,0,size*.43))
    d.line([x-w*.5,y-w*.8,x-4,y-6,x-13,y+5,x+8,y+w*.68],'#efffff',2)
  }
  if(e.crystal)d.sprite('crystal',x,y-size*.24,22)
  if(e.type!=='lion'){
    let h=y-size*(e.type==='crab'?.38:.55)-5
    if(e.hp<e.maxHp||e.shield){
      d.rect(x-27,h-2,54,8,'#100b1c')
      d.rect(x-25,h,50*(e.shield?e.shield/3:e.hp/e.maxHp),4,e.shield?'#62e6ff':'#ff5c5d')
    }
  }
}
module.exports={sky,hero,unit,monster,X,Y,spot}
