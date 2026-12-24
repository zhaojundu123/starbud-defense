const {gold,blue,pale,number,TAU}=require('./Draw')
const {sky,hero,unit}=require('./Actors')
const {monsters}=require('../config/waves')
const {SECOND_SKILL_LEVEL,schools,cards,cores,labels,palette,threshold}=require('../config/cards')
function title(a,d){
 const t=a.data.quiet?0:a.clock
 sky(d,t,true)
 // The menu shares the animated actors with the battlefield.
 d.glow(314,341,383,'#00d7999a')
 d.group(325,349,1,t*.094,.65,()=>{
   d.circle(0,0,225,null,'#f8ca68',2)
   d.circle(0,0,234,null,'#f8ca688a',1)
   for(let i=0;i<40;i++){
     d.c.rotate(TAU/40)
     if(i%5===0)d.star(225,0,15,gold)
     else d.rect(223,-1,8,2,gold)
   }
 })
 d.ellipse(325,542,236,34,'#147d7799','#85ffe2',3)
 d.ellipse(325,541,210,23,null,'#64ffd6',4)
 hero(d,t,329,540,379,-.22)
 d.group(0,0,1,0,.84,()=>{
   for(let i=0;i<9;i++)d.star(310+237*Math.sin(i*.75+t*.06),346+195*Math.cos(i*.75+t*.06),6+4*Math.sin(i+t*3),'#fffbd7')
 })
 const x=923
 d.group(x,246,1,-.055,1,()=>{
    d.path([-327,32,-182,-6,-261,-69,-20,-28,246,-82,228,-34,339,-56,271,7,329,35,124,45,80,84,-176,95,-148,65,-312,79,-208,45],'#09223e','#40938a',3)
    d.c.transform(1,0,-.115,1,0,0)
    const name='星芽防线'
    d.text(name,0,14,139,'#96411f','center',610,25,1000)
    d.text(name,0,3,139,'#fff5ae','center',610,15,1000)
    d.text(name,0,3,139,d.grad(-63,137,'#ffffef','#ffea89','#ffac3b'),'center',610,6,1000)
    d.star(-129,-51,19,'white');d.star(222,-51,25,'#fffdd0')
 })
 d.group(x,345,1,-.04,1,()=>{
    d.polygon(-157,-38,314,76,36,'#921c31','#ffc950',3)
    d.path([-193,0,-127,-27,123,-30,191,0,127,29,-123,29],'#d0362b',gold,2)
    d.text('超 进 化',0,-1,49,'#ffefa8','center',260,6)
    for(const x of [-147,147])d.star(x,0,12,gold)
 })
 d.glow(924,488,207,'#ffb54047')
 d.button('start',689,437,472,105,'开始守卫',()=>a.start(),true,48)
 d.button('guide',689,575,225,78,'小妖图鉴',()=>a.open('guide'),false,29)
 d.button('ranks',936,575,225,78,'本机排行',()=>a.open('ranks'),false,29)
 d.button('settings',36,35,126,68,'设置',()=>a.open('settings'),false,25)
 const top=a.data.records[0]
 d.text(top?'最佳纪录  第 '+top.wave+' 波  ·  '+number(top.damage)+' 伤害':'月谷夜市   ✦   无尽守卫',924,705,25,gold,'center',550,3)
 ;[['crab',82,144],['dumpling',200,84],['stack',302,146],['rider',458,143],['munch',591,110]].forEach(([id,x,size],i)=>{
    unit(d,id,x,687-size*.28,size,t*1000+i*184)
 })
}
function panel(a,d,name,close=true){
 d.buttons=[]
 d.rect(0,0,1334,750,'rgba(2,6,23,.76)')
 d.plate(121,73,1092,607,32,gold)
 d.text(name,667,138,41,gold,'center',840,4)
 d.line([170,191,1164,191],'#627389')
 for(const x of [190,1144]) d.star(x,191,11,gold)
 if(close)d.button('close',1081,103,97,67,'返回',()=>a.close(),false,23)
}
function opening(a,d) {
 panel(a,d,'选择开局技能')
 d.text('星芽自带连弩，再选一门技能自动出击',667,230,27,blue)
 for(const [k,x,name,desc,tip] of [
   ['fire',186,'烈焰火球','每 3 秒投出火球，造成 36 点范围伤害','成群清怪 · 克制铁锅蟹'],
   ['ice',679,'冰川绽放','每 4 秒主枪打 32，周围敌人各受 30','冰刺群攻 · 大范围减速']
 ]){
   const w=468
   d.plate(x,267,w,283,19,palette[k])
   d.glow(x+80,338,104,palette[k]+'42')
   d.medal(k,x+77,341,50)
   d.text(name,x+154,317,35,palette[k],'left')
   d.text(tip,x+154,363,24,pale,'left',294)
   d.text(desc,x+w/2,419,24,pale,'center',428)
   d.button('open-'+k,x+43,451,382,73,'选择'+labels[k],()=>a.begin(k),k==='fire',29)
 }
 d.star(281,610,13,gold)
 d.text('升到 Lv.'+SECOND_SKILL_LEVEL+' 自动学会另一门技能，照常选词条',667,611,27,gold,'center',700)
 d.star(1053,610,13,gold)
}
function guide(a,d) {
 panel(a,d,'月谷夜市  ·  小妖图鉴')
 const list=Object.values(monsters),e=list[a.selected]
 unit(d,e.id,377,355,270,a.data.quiet?0:a.clock*1000)
 d.text(e.name,600,254,42,gold,'left')
 d.text(e.trait,600,320,28,pale,'left')
 d.text(e.counter,600,374,27,'#9af7d2','left')
 d.text('生命 '+e.hp+'    越线 −'+e.leak+'    经验 +'+e.xp,600,439,23,blue,'left',565)
 list.forEach((m,i)=>{
   const x=152+i*147
   const over=d.hot('guide-'+i,x,514,136,136,()=>{a.selected=i})
   d.plate(x,514,136,136,14,i===a.selected||over?gold:'#516385')
   d.sprite(m.id,x+68,569,92)
   d.text(m.name,x+68,628,21,i===a.selected?gold:pale)
 })
}
function build(a,d){
 const g=a.game,v=g.draft,s=v.stats
 panel(a,d,'本局构筑  ·  Lv.'+v.level)
 const next=v.chosen.length===2?'双核心已觉醒':(v.chosen.length?'Lv14':'Lv8')+' 核心候选  '+(v.leaders().map(k=>labels[k]).join(' / ')||'待解锁')
 d.text('经验 '+v.xp+' / '+threshold(v.level+1)+'      '+next,667,226,26,gold)
 const lines={bow:'基础箭伤 '+s.damage+' · '+(s.cooldowns.bow/1000).toFixed(2)+' 秒',fire:'半径 '+(1+.25*s.radius)+' · '+(s.cooldowns.fire/1000).toFixed(1)+' 秒',ice:'冻结 '+Math.round(s.chance*100)+'% · '+(s.cooldowns.ice/1000).toFixed(1)+' 秒'}
 schools.forEach((k,i)=>{
    const y=267+110*i
    const open=v.open.includes(k),core=v.chosen.find(id=>cores[id].school===k)
    d.medal(k,210,y+43,36)
    d.text(labels[k]+' · '+(core?cores[core].name:open?v.strength(k)+' 次强化':'未学'),270,y+22,26,palette[k],'left')
    d.text(open?lines[k]:'Lv.'+SECOND_SKILL_LEVEL+' 自动学会',270,y+62,21,blue,'left')
    const names=Object.values(cards).filter(c=>c.school===k&&s[c.id]).map(c=>c.name+(s[c.id]>1?' ×'+s[c.id]:''))
    if(!names.length)names.push(open?'尚未强化':'还差 '+(threshold(SECOND_SKILL_LEVEL)-v.xp)+' 经验')
    const split=Math.ceil(names.length/2)
    d.text(names.slice(0,split).join('   '),526,y+18,23,pale,'left',466)
    d.text(names.slice(split).join('   '),526,y+58,22,pale,'left',466)
    if(open)d.button('prefer-'+k,1010,y+4,165,71,v.preference===k?'已偏好':'设为偏好',()=>{v.preference=k},v.preference===k,23)
 })
 d.text('偏好影响下一次抽牌   ·   连弩拆盾，火球引爆，冰川群攻减速',667,627,23,blue)
}
function settings(a,d,paused) {
 panel(a,d,paused?'守卫暂停':'游戏设置')
 ;[['muted','战斗音效',true],['vibration','短震动',false],['quiet','减少动态效果',false],['lite','精简特效',false]].forEach(([key,name,invert],i)=>{
   const on=!!a.data[key]!==invert
   const x=195+488*(i%2),y=238+118*Math.floor(i/2)
   d.button(key,x,y,454,90,name+'    '+(on?'开':'关'),()=>a.toggle(key),false,30)
 })
 if(paused){
    d.button('quit',225,518,386,91,'放弃本局',()=>a.open('quit'))
    d.button('resume',720,518,386,91,'继续守卫',()=>a.close(),true,35)
 }else d.text('横屏游玩  ·  切到后台会自动暂停',667,567,26,blue)
}
function ranks(a,d){
 panel(a,d,'本机排行')
 const rows=a.data.records
 if(!rows.length)d.text('完成一局后，成绩会保存在这里',667,397,32,blue)
 const offset=a.rankPage*5
 rows.slice(offset,offset+5).forEach((r,i)=>{
   const y=236+i*74
   const lit=d.hot('record-'+i,161,y-33,1012,66,()=>a.reviewRun(r))
   d.plate(161,y-33,1012,66,12,lit?gold:'#445e7d')
   d.num(offset+i+1,203,y,28,offset+i<3?gold:blue)
   d.text('第 '+r.wave+' 波',316,y,25)
   d.text(number(r.damage)+' 伤害',498,y,23)
   d.text(r.kills+' 击杀',686,y,23)
   d.text((r.cores||[]).filter(id=>cores[id]).map(id=>cores[id].name).join(' · ')||'无核心',900,y,22,blue)
   d.text('复盘 ›',1107,y,23,gold)
 })
 if(rows.length>5)d.button('rank-page',541,581,252,72,a.rankPage?'查看前五名':'查看第 6～10 名',()=>{a.rankPage=1-a.rankPage},false,23)
}
function review(a,d){
 const page=a.review,r=page.result,log=r.log||[]
 const pages=Math.max(1,Math.ceil(log.length/8))
 panel(a,d,'构筑复盘  ·  第 '+r.wave+' 波')
 d.text('Lv.'+r.level+'     '+r.kills+' 击杀     '+r.best+' 连斩     '+(r.bosses||0)+' 次击破狮王     '+r.leaks+' 次越线',667,227,25)
 const leaks=Object.keys(r.breaches||{}).filter(id=>monsters[id])
 const loss=id=>r.breachDamage?r.breachDamage[id]:r.breaches[id]*monsters[id].leak
 const worst=leaks.sort((a,b)=>loss(b)-loss(a))[0]
 if(worst){
   d.sprite(worst,218,289,72)
   d.text('损失最多  '+monsters[worst].name+' ×'+r.breaches[worst],274,290,25,'#ffb38a','left',342)
   d.text(monsters[worst].counter,645,290,24,blue,'left',503)
 }else d.text('有效伤害 '+number(r.damage)+'    控制 '+(r.control/1000).toFixed(1)+' 秒',667,290,25,blue)
 if(!log.length)d.text('本局未学习技能或强化',667,448,29,blue)
 log.slice(page.index*8,page.index*8+8).forEach(({id,old,level},i)=>{
   const c=cards[id]||cores[id]
   const k=c?c.school:id
   if(!schools.includes(k))return
   const x=170+(i%2)*503,y=354+61*Math.floor(i/2)
   const desc=old&&cards[old]?cards[old].name+' → '+c.name:c?c.name:'学习'+labels[k]
   d.rect(x,y-26,487,52,cores[id]?'#60412199':'#08162c80')
   d.text('Lv.'+level,x+54,y,23,blue)
   d.sprite(k,x+126,y,43)
   d.text(desc,x+165,y,24,cores[id]?gold:palette[k],'left',310)
   if(cores[id])d.star(x+452,y,14,gold)
 })
 d.text('选牌记录   '+(page.index+1)+' / '+pages,667,621,24,blue)
 if(page.index>0)d.button('prev-log',189,584,223,70,'上一页',()=>page.index--)
 if(page.index+1<pages)d.button('next-log',922,584,223,70,'下一页',()=>page.index++)
}
function finish(a,d){
 const g=a.game
 panel(a,d,'防线失守   ·   第 '+g.wave+' 波',false)
 d.text('有效伤害',667,232,26,blue)
 d.num(number(g.damage),667,287,54,gold)
 d.text('击杀 '+g.kills+'     最高连斩 '+g.best+'     越线 '+g.leaks+'     控制 '+(g.control/1000).toFixed(1)+' 秒',667,350,26)
 schools.forEach((k,i)=>{
   const x=349+i*320
   d.medal(k,x-93,421,31)
   d.text(labels[k]+'  '+number(g.output[k]),x+28,422,27,palette[k])
 })
 d.text(g.draft.chosen.map(id=>cores[id].name).join('  ·  ')||'尚未锁定核心',667,496,24,blue)
 d.button('home',183,550,288,86,'回到首页',()=>a.home())
 d.button('review',495,550,293,86,'构筑复盘',()=>a.reviewRun(g.result()))
 d.button('again',812,550,339,86,'再守一局',()=>a.start(),true,34)
}
function menus(a,d){
 switch(a.page){
  case 'start':return opening(a,d)
  case 'build':return build(a,d)
  case 'guide':return guide(a,d)
  case 'pause':case 'settings':return settings(a,d,a.page==='pause')
  case 'ranks':return ranks(a,d)
  case 'review':return review(a,d)
  case 'over':return finish(a,d)
  case 'quit':
    panel(a,d,'确认放弃本局？')
    d.text('返回首页后无法继续本局，成绩不计入排行',667,312,30)
    d.button('stay',221,456,407,93,'取消',()=>a.close())
    d.button('leave',702,456,407,93,'确定放弃',()=>a.home(),true)
 }
}
module.exports={menus,title}
