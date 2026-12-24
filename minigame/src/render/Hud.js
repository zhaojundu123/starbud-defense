const {SECOND_SKILL_LEVEL,schools,labels,palette,cards,cores,threshold}=require('../config/cards')
const {clamp,gold,pale,blue,number}=require('./Draw')
const {monsters}=require('../config/waves')
const tips={
  stack:'双发连弩拆蒸笼',crab:'用火伤绕过铁锅',dumpling:'火球清理粽群',
  munch:'穿透对付纵队',rider:'冰枪追击独轮兔',healer:'冻结打断回血',lion:'狮王免疫冻结'
}
function advice(g){
  const v=g.draft
  if(g.wave===1)return v.open.includes('ice')?'冰刺席卷小怪群':'火球清理小怪群'
  if(v.strength('ice')>=3&&v.strength('bow')<3)return '补强连弩打狮王'
  if(g.nextCounts.lion)return tips.lion
  if(g.nextCounts.stack)return tips.stack
  if(g.nextCounts.dumpling)return tips.dumpling
  if(g.nextCounts.crab)return tips.crab
  if(g.nextCounts.healer)return tips.healer
  return g.nextCounts.rider?tips.rider:tips.munch
}
function scout(d,g){
  const v=g.draft,leaders=v.leaders()
  d.plate(14,108,200,289,17,'#5b8193')
  d.text('三系强化',114,140,24,gold)
  schools.forEach((k,i)=>{
    const y=194+55*i,open=v.open.includes(k)
    const core=v.chosen.some(id=>cores[id].school===k)
    d.group(0,0,1,0,open?1:.44,()=>{
      d.sprite(k,50,y,48)
      d.text(labels[k],80,y,24,palette[k],'left')
      d.text(open?'×'+v.strength(k):'–',170,y,26)
      if(core)d.star(188,y-14,10,gold)
    })
  })
  d.line([30,337,198,337],'#50718d')
  const next=v.chosen.length?'副核':'首核'
  const hint=v.chosen.length===2?'双核已锁定':!leaders.length?'待解锁新技能':
    v.level<6?'Lv8 选首核':leaders.length>1?next+'并列':next+' · '+labels[leaders[0]]
  d.text(hint,114,366,23,gold)
  const list=Object.keys(g.nextCounts)
  d.plate(1120,108,200,289,17,'#5b8193')
  d.text('第 '+(g.wave+1)+' 波预告',1220,140,24,gold)
  list.forEach((id,i)=>{
    const y=162+171*(i+.5)/list.length
    d.sprite(id,1156,y,Math.min(80,185/list.length))
    d.text(monsters[id].name,1191,y,22,pale,'left',78)
    d.text('×'+g.nextCounts[id],1290,y,21,blue,'center',43)
  })
  d.line([1136,337,1304,337],'#50718d')
  d.text(advice(g),1220,366,22,gold,'center',174)
}
function bar(d,x,y,w,h,f,color){
  d.polygon(x,y,w,h,5,'#0b1023','#a58250',1.6)
  if(f>0)d.polygon(x+2,y+2,Math.max(1,(w-4)*clamp(f)),h-4,4,color)
}
function top(a,d,g){
  const v=g.draft,lv=v.level
  d.rect(0,0,1334,110,d.grad(0,110,'#060a1afa','#060a1acc','#060a1a00'))
  d.plate(12,9,329,70,13)
  bar(d,68,19,253,30,g.hp/100,g.time-a.battle.lastLeak<180?'#ffa15d':'#ef4a56')
  d.num(g.hp+' / 100',200,34,23,pale)
  bar(d,67,55,246,14,(v.xp-threshold(lv))/(threshold(lv+1)-threshold(lv)),'#56e5ee')
  d.path([8,23,55,4,100,23,94,66,55,92,14,66],'#123453',gold,4)
  d.num('Lv.',54,28,18,gold,73,1)
  d.num(lv,54,54,35,pale,60,2)
  d.plate(355,10,151,67,17,'#599aae')
  d.text('距升级',430,27,19,blue)
  d.text((threshold(lv+1)-v.xp)+' 经验',430,55,25,'#99faff','center',127)
  const middle=650
  d.path([504,0,537,32,571,37,601,76,middle,93,702,76,735,37,767,32,799,0],'#111932',gold)
  d.text('第',594,34,29)
  d.num(g.wave,middle,34,45,gold,71)
  d.text('波',707,34,29)
  d.text('下波 '+Math.ceil(g.left/1000)+' 秒',middle,66,20,g.left<=3000?gold:blue)
  for(const x of [535,768])d.star(x,45,11,gold)
  const edge=Math.min(1325,a.menuLeft-10)
  const left=edge-197
  d.button('speed',left,10,89,68,g.speed+'×',()=>{g.speed=3-g.speed},false,29)
  d.button('pause',edge-93,10,87,68,'',()=>a.pause())
  for(const x of [edge-61,edge-46])d.rect(x,30,8,28,pale)
  const span=left-781
  if(span>63){
    const mid=781+span/2
    d.text('有效伤害',mid,24,18,blue,'center',span-10)
    d.num(number(g.damage),mid,54,30,pale,span-16)
  }
  const boss=g.enemies.find(e=>e.type==='lion')
  if(!boss&&g.left<=4000&&!v.visible){
    const next=Object.keys(g.nextCounts)
    const width=120+next.length*100
    d.plate(650-width/2,100,width,55,16,g.nextCounts.lion?'#ff795b':'#61859c')
    d.text('下波',700-width/2,128,23,gold)
    next.forEach((id,i)=>{
      const x=770-width/2+i*100
      d.sprite(id,x,126,49)
      d.text('×'+g.nextCounts[id],x+46,128,22)
    })
  }
  if(boss){
    const p=boss.trail||boss.hp
    const trail=boss.hp+(p-boss.hp)*clamp(1-(g.time-boss.lastHit-100)/250)
    boss.trail=Number.isNaN(trail)?boss.hp:trail
    d.plate(310,100,555,49,19)
    d.sprite('lion',313,119,80)
    d.text('吞街狮王',399,124,21,gold)
    bar(d,451,108,398,32,boss.trail/boss.maxHp,'#feaf5f')
    d.rect(454,111,392*boss.hp/boss.maxHp,26,'#d72b49')
    d.num(number(boss.hp)+' / '+number(boss.maxHp),578,124,23,pale,229)
    d.text('越线 '+Math.ceil(boss.eta)+' 秒',777,124,20,boss.eta<8?'#ff9560':pale,'center',129,4)
    const marked=g.marked===boss
    d.button('mark',877,94,164,61,marked?'取消集火':'连弩集火',()=>{
      if(g.toggleMark(boss))a.toast(g.marked?'连弩集火狮王，仍会拦截 3 秒内越线的敌人':'已恢复自动瞄准')
    },!marked,24)
  }
}
function bottom(a,d,g){
  const v=g.draft
  d.rect(0,585,1334,165,d.grad(585,165,'#06071900','#080d20f6','#04081b'))
  d.line([7,627,94,627,134,616,1190,616,1230,627,1327,627],'#dfb475',2)
  d.button('build',28,635,129,97,'构筑',()=>a.open('build'),false,28)
  const name={bow:'星芽连弩',fire:'烈焰火球',ice:'冰川绽放'}
  schools.forEach((k,i)=>{
    const x=183+i*301, learned=v.open.includes(k),color=palette[k]
    const core=v.chosen.find(id=>cores[id].school===k)
    const remaining=Math.max(0,g.combat.cool[k]-g.time)
    const hover=d.hot('skill-'+k,x,628,286,110,()=>{if(learned)a.open('build');else a.toast('升至 Lv.'+SECOND_SKILL_LEVEL+' 自动学会'+labels[k]+'，还差 '+(threshold(SECOND_SKILL_LEVEL)-v.xp)+' 经验')})
    d.group(0,0,1,0,learned?1:.76,()=>{
      d.plate(x+20,640,266,82,17,hover?gold:color)
      d.medal(k,x+55,681,48,learned?1-remaining/v.stats.cooldowns[k]:v.xp/threshold(SECOND_SKILL_LEVEL))
      d.text(core?cores[core].name:name[k],x+115,665,28,pale,'left',155)
      const text=!learned?'Lv.'+SECOND_SKILL_LEVEL+' 自动学会':labels[k]+' · '+(i===0?'自动':remaining? (remaining/1000).toFixed(1)+' 秒':'就绪')
      d.text(text,x+115,699,22,learned?color:gold,'left',158)
      if(core)d.star(x+267,649,13,gold)
      if(k==='ice'&&g.combat.guaranteed){
        d.sprite('crystal',x+89,651,23)
        d.text('必冻',x+86,704,17,pale,'center',42,3)
      }
    })
  })
  d.button('draw',1105,637,204,90,v.waiting?'选词条':'看词条',()=>{
    if(v.hand){a.battle.revealAt=0;v.visible=true;a.sound('drawer')}
    else a.open('build')
  },true,31)
  if(v.waiting){
    d.circle(1280,636,22,'#cf312e',pale,3)
    d.text(v.waiting,1280,635,24)
  }
}
function describe(v,id) {
  const s=v.stats
  if(cards[id].max===Infinity)return labels[cards[id].school]+'增伤 '+s[id]*10+'% → '+(s[id]+1)*10+'%'
  if(id==='power')return '基础箭伤 '+s.damage+' → '+(s.damage+4)
  if(id==='radius')return '爆炸半径 '+(1+s.radius*.25)+' → '+(1.25+s.radius*.25)
  if(id==='mist')return '冰川半径 '+s.glacierRadius.toFixed(1)+' → '+(s.glacierRadius+.4).toFixed(1)
  if(id==='speed')return '攻速加成 '+15*s.speed+'% → '+(15*s.speed+15)+'%'
  if(id==='pierce'||id==='bounce'){
    const n=s[id]+(id==='pierce'?s.drill:s.chain)
    return (id==='pierce'?'直线穿透 ':'转向弹射 ')+n+' → '+(n+1)+(id==='pierce'?' 人':' 次')
  }
  if(id==='follow')return '同一目标 '+(s.follow+1)+' → '+(s.follow+2)+' 枪 · 追击 8 点'
  if(id==='shard'&&s.crystal)return '单体碎冰倍率 +0.5'
  if(id==='fuel')return '灼烧上限 '+(s.burn+s.fuel)+' → '+(s.burn+s.fuel+1)+' 层'
  if(id==='heat'||id==='cool') {
    const k=cards[id].school,base=s.cooldowns[k]
    return '冷却 '+(base/1000).toFixed(1)+' 秒 → '+((base-(id==='heat'?300:400))/1000).toFixed(1)+' 秒'
  }
  return cards[id].desc
}
// Small diagrams teach the trajectories without simulating combat in the drawer.
function corePreview(d,id,x,y){
  const color=palette[cores[id].school]
  d.group(x,y,1,0,1,()=>{
    d.glow(0,0,83,color+'34')
    if(id==='drill'||id==='chain'){
      const chain=id==='chain'
      const points=chain?[[-64,9],[3,-23],[64,16]]:[[-64,0],[0,0],[64,0]]
      for(const [x,y] of points)d.sprite('munch',x,y,48)
      const arrow=(x,y,u,v,tint,width)=>{
        d.line([x,y,u,v],tint,width)
        d.line([x,y,u,v],'#feffeb',2)
        d.group(u,v,1,Math.atan2(v-y,u-x),1,()=>d.path([5,0,-11,-8,-7,0,-11,8],tint))
      }
      if(chain){
        arrow(-62,9,3,-23,color,5)
        arrow(3,-23,64,16,color,5)
        arrow(64,16,-62,9,gold,6)
      }else{
        arrow(-106,0,101,0,color,7)
        points.forEach(([u,v],i)=>d.star(u,v,10+4*i,gold))
      }
    }else if(id==='lava'){
      d.ellipse(0,18,83,19,'#bb3f17','#ffb537',3)
      d.line([-61,16,-14,21,-28,28,18,10,9,22,61,17],gold,4)
      d.sprite('crab',5,-6,82)
      for(let i=-1;i<=1;i++)d.sprite('fire',i*44,11,32)
    }else if(id==='detonate'){
      for(const u of [-63,63])d.sprite('fire',u,6,38)
      d.sprite('blast',0,-1,130)
      d.star(0,-8,26,'#fffbe0')
    }else if(id==='polar'){
      d.sprite('rider',0,-1,85)
      d.path([-45,-8,-28,-40,24,-37,44,2,28,36,-26,32],'#59d8ff6b','#bcf8ff',3)
      for(const i of [-1,1])d.group(45*i,9,1,i*.43,1,()=>d.sprite('crystal',0,0,37))
    }else{
      d.ellipse(0,12,84,24,'#4acbff33',color,2)
      d.sprite('healer',0,0,75)
      for(let i=0;i<8;i++)d.group(0,0,1,Math.PI*i/4,1,()=>d.sprite('crystal',0,-31,14))
      d.star(0,0,28,'#efffff')
    }
  })
}
function coreCard(d,c,x,w,chosen){
  const k=c.school
  d.medal(k,x+58,584,34)
  d.text(labels[k]+' · 核心',x+112,562,21,palette[k],'left')
  d.text(c.name,x+112,603,35,pale,'left')
  corePreview(d,c.id,x+w-139,584)
  d.line([x+17,633,x+w-17,633],'#4f607b')
  d.text(c.desc,x+w/2,658,24,pale,'center',w-40)
  const hint=chosen?'再次点按，锁定本局方向':'易抽到   '+c.bias.map(n=>cards[n].name).join(' · ')
  d.text(hint,x+w/2,696,22,chosen?gold:blue,'center',w-40)
}
function drawer(a,d,g){
  const v=g.draft,h=v.hand
  if(!h)return
  const core=h.core
  d.group(0,0,1,0,clamp((a.drawer-.65)/.35),()=>scout(d,g))
  d.rect(0,396,1334,354,d.grad(396,110,'#07122500','#071023','#070b1b'))
  d.polygon(0,503,1334,270,0,'#081029',gold)
  d.text(core?'核心二选一':'选择词条',39,463,31,pale,'left')
  const hint=core?(h.school?'点两次确认':'先选路线'):h.level===SECOND_SKILL_LEVEL?'三系已开启':'选一项强化'
  d.text(hint,233,463,23,blue,'left',174)
  d.plate(529,442,276,80,36)
  d.num('Lv. '+h.level,667,482,35,gold)
  if(!core)d.button('reroll',850,423,209,74,h.rolled?'已重抽':h.canReroll?'重抽一次':'无其他词条',()=>a.reroll(),false,25,h.canReroll)
  else if(h.options.length>1&&h.school)d.button('reselect',869,423,186,74,'重选路线',()=>{h.school=null;h.ids=[];a.confirm=null},false,25)
  d.button('minimize',1082,423,214,74,'收起  ﹀',()=>a.minimize(),false,28)
  if(core&&!h.school) {
    d.text('词条数量并列，选择本次进化的路线',667,568,29,gold)
    h.options.forEach((k,i)=>d.button('choose-'+k,667-h.options.length*154+i*308,611,282,95,labels[k]+' · '+v.strength(k)+' 次',()=>v.selectSchool(k),true))
    return
  }
  if(!core&&h.level>=18){
    d.button('skip',416,423,112,74,'跳过',()=>v.skip(),false,23)
  }
  const width=core?603:400
  h.ids.forEach((id,i)=>{
    const c=core?cores[id]:cards[id],k=c.school
    const x=667-h.ids.length*(width+22)/2+i*(width+22)+11
    const chosen=a.confirm===id
    const lit=d.hot('card-'+id,x,533,width,189,()=>a.pick(id))
    d.plate(x,533,width,189,21,chosen||lit?gold:palette[k])
    d.rect(x+7,540,width-14,90,palette[k]+'12')
    if(core)return coreCard(d,c,x,width,chosen)
    d.medal(k,x+61,585,38)
    const rank=c.max===Infinity?'可无限叠加':'第 '+(v.stats[id]+1)+' 层'
    d.text(labels[k]+' · '+(c.form?'形态':'数值')+'    '+rank,x+120,563,21,palette[k],'left',width-150)
    d.text(c.name,x+118,604,35,pale,'left',width-155)
    d.line([x+17,636,x+width-17,636],'#4f607b')
    d.text(describe(v,id),x+width/2,677,25,pale,'center',width-36)
    d.text('+',x+width-36,561,34,palette[k])
  })
}
function hud(a,d,g,expanded){
 top(a,d,g)
 if(expanded)drawer(a,d,g)
 else bottom(a,d,g)
}
module.exports={hud,describe}
