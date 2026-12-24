const atlas=require('../config/atlas')
const {palette}=require('../config/cards')
const TAU=Math.PI*2
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const gold='#ffdb82', pale='#fff3d3', blue='#a5c8dc'
const number=v=>Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')
class Draw {
  constructor(ctx,art){
    this.c=ctx
    this.art=art
    this.buttons=[]
  }
  group(x,y,scale,angle,alpha,fn){
    const c=this.c
    c.save();c.translate(x,y)
    if(scale!==1)c.scale(scale,scale)
    if(angle)c.rotate(angle)
    if(alpha<1)c.globalAlpha*=clamp(alpha)
    fn()
    c.restore()
  }
  grad(y,h,...colors){
    const g=this.c.createLinearGradient(0,y,0,y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  glow(x,y,r,color){
    const c=this.c,g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)')
    this.rect(x-r,y-r,2*r,2*r,g)
  }
  rect(x,y,w,h,fill){this.c.fillStyle=fill;this.c.fillRect(x,y,w,h)}
  path(points,fill,stroke,width=2,closed=true){
    const c=this.c
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    if(closed)c.closePath()
    this.paint(fill,stroke,width)
  }
  paint(fill,stroke,width){
    const c=this.c
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  line(points,color,width=2){this.path(points,null,color,width,false)}
  ellipse(x,y,rx,ry,fill,stroke,width=2){
    const c=this.c
    c.save();c.translate(x,y);c.scale(1,ry/rx);c.beginPath();c.arc(0,0,rx,0,TAU);c.restore()
    this.paint(fill,stroke,width)
  }
  circle(x,y,r,fill,stroke,width=2){
    const c=this.c
    c.beginPath();c.arc(x,y,Math.max(.1,r),0,TAU);this.paint(fill,stroke,width)
  }
  arc(x,y,r,ratio,color,width=4){
    const c=this.c
    c.beginPath();c.arc(x,y,r,-Math.PI/2,TAU*clamp(ratio)-Math.PI/2)
    this.paint(null,color,width)
  }
  star(x,y,r,fill){
    const m=r*.2
    this.path([x,y-r,x+m,y-m,x+r*.8,y,x+m,y+m,x,y+r,x-m,y+m,x-r*.8,y,x-m,y-m],fill)
  }
  polygon(x,y,w,h,b,fill,stroke,lw=2){
    b=Math.min(w/2,h/2,b)
    this.path([x+b,y,x+w-b,y,x+w,y+b,x+w,y+h-b,x+w-b,y+h,x+b,y+h,x,y+h-b,x,y+b],fill,stroke,lw)
  }
  plate(x,y,w,h,b=14,edge='#d8a754'){
    this.polygon(x,y,w,h,b,this.grad(y,h,'#233f57','#112341','#0a1229'),edge,2)
    this.polygon(x+4,y+4,w-8,h-8,Math.max(1,b-2),null,'rgba(255,241,189,.17)',1)
  }
  text(value,x,y,size,color=pale,align='center',max=1334,outline=0,bold=800){
    const c=this.c,s=String(value)
    c.font=bold+' '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
    c.textAlign=align;c.textBaseline='middle'
    if(outline){c.lineWidth=outline;c.strokeStyle='#160f28';c.strokeText(s,x,y,max)}
    c.fillStyle=color;c.fillText(s,x,y,max)
  }
  num(value,x,y,size,color=gold,max=240,outline=4){
    this.c.save()
    this.c.transform(1,0,-.105,1,.105*y,0)
    this.text(value,x,y,size,color,'center',max,outline,900)
    this.c.restore()
  }
  sprite(name,x,y,w,h){
    const [sx,sy,sw,sh]=atlas[name]
    h=h||w*sh/sw
    this.c.drawImage(this.art.sprites,sx,sy,sw,sh,x-w/2,y-h/2,w,h)
  }
  medal(k,x,y,r=44,progress=1){
    const color=palette[k]
    this.circle(x,y,r+5,'#0b1528',gold,2)
    this.circle(x,y,r,'#0d1c32','#815e32',2)
    this.arc(x,y,r,progress,color,4)
    this.circle(x,y,r*.83,k==='fire'?'#57272b':k==='bow'?'#154738':'#153d65',color,1.6)
    this.sprite(k,x,y,r*1.53)
    this.star(x,y-r-4,6,gold)
  }
  hot(id,x,y,w,h,click) {
    this.buttons.push({id,x,y,w,h,click})
    return this.pressed===id||this.hover===id
  }
  button(id,x,y,w,h,label,click,primary=false,size=28,enabled=true){
    const lit=this.hot(id,x,y,w,h,click)
    const yy=y+(this.pressed===id?3:0)
    this.group(0,0,1,0,enabled?1:.56,()=>{
      if(primary){
        this.polygon(x,yy+6,w,h,18,'#94381d','#583022',3)
        this.polygon(x,yy,w,h,18,this.grad(yy,h,lit?'#ffffff':'#fffaad','#ffd053','#f38420'),'#fff1a6',3)
        this.polygon(x+5,yy+5,w-10,h-10,15,null,'#bd6022',2)
        if(w>200)for(const a of [x+22,x+w-22])this.star(a,yy+h/2,10,'#fff9be')
      }else this.plate(x,yy,w,h,15,lit?'#ffdf90':'#7096b6')
      this.text(label,x+w/2,yy+h/2+1,size,primary?'#562712':lit?gold:pale,'center',w-(primary?55:24))
    })
  }
}
module.exports={Draw,clamp,gold,pale,blue,TAU,number}
