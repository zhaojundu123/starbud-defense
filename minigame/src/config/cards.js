const schools = ['bow','fire','ice']
const labels = {bow:'连弩',fire:'烈焰',ice:'寒冰'}
const palette = {bow:'#93ffc0',fire:'#ffb344',ice:'#80edff'}
const cards = {}
function card(id,school,name,level,max,form,desc,needs) {
  cards[id]={id,school,name,level,max,form,desc,needs}
}
card('speed','bow','快弦',2,4,false,'弩箭攻速 +15%')
card('power','bow','重箭',2,3,false,'基础箭伤 +4')
card('double','bow','双发',2,1,true,'追加一箭，60% 伤害 · 可破盾')
card('pierce','bow','穿透 +1',3,2,true,'沿直线多穿 1 名敌人')
card('bounce','bow','弹射 +1',3,2,true,'向附近敌人多弹 1 次')
card('crit','bow','鹰眼',3,3,false,'暴击率 +12% · 暴击打 1.75 倍')
card('armor','bow','破甲',4,2,false,'忽略 8% 物理减伤')
card('split','bow','分裂',5,1,true,'首击分出 2 枚 35% 伤害碎矢')
card('radius','fire','扩焰',2,3,false,'爆炸半径 +0.25')
card('ignite','fire','引燃',2,1,true,'挂 1 层灼烧，每秒 6 点，持续 4 秒')
card('heat','fire','急燃',2,2,false,'火球冷却缩短 0.3 秒')
card('fuel','fire','添薪',3,2,false,'灼烧上限 +1 层','burn')
card('ember','fire','余烬',3,2,false,'灼烧延长 1 秒','burn')
card('multi','fire','复燃火球',4,2,true,'多打 1 处，副火球伤害 60%')
card('meteor','fire','陨石落点',4,1,true,'优先首领、铁甲，中心多打 18')
card('death','fire','死亡爆炸',5,1,true,'带火敌人死亡时向周围炸出 30','burn')
card('chill','ice','刺骨',2,2,false,'主枪减速幅度 +8%')
card('cool','ice','寒流',2,2,false,'冰枪冷却缩短 0.4 秒')
card('freeze','ice','结霜',2,1,true,'主枪 25% 概率冻结 1.2 秒')
card('follow','ice','追枪 +1',3,2,true,'同目标追击 8 点，减速延长 0.5 秒')
card('deep','ice','深寒',3,2,false,'冻结概率 +15%','frost')
card('winter','ice','长冬',4,2,false,'冻结延长 0.3 秒','frost')
card('shard','ice','碎冰',4,1,true,'解冻时单体碎冰，并减速周围','frost')
card('fracture','ice','冰裂',5,2,false,'单体碎冰倍率 +0.5','shatter')
card('mist','ice','冰川扩张',3,2,false,'冰川绽放与碎冰减速波半径 +0.4')
// Permanent, school-specific power choices keep each branch growing in endless play.
card('bowForce','bow','破空劲',18,Infinity,false,'所有弩箭伤害 +10%')
card('fireForce','fire','炽焰之心',18,Infinity,false,'所有烈焰伤害 +10%')
card('iceForce','ice','极地之力',18,Infinity,false,'所有寒冰伤害 +10%')
const cores={}
function core(id,school,name,desc,bias) {
  cores[id]={id,school,name,desc,bias}
}
core('drill','bow','贯穿叠伤','额外穿透 1 人，后排依次承受 90%、110%、130% 箭伤',['pierce','power','armor'])
core('chain','bow','弹射连锁','多弹 1 次，距离增至 2.4，每跳两次回射首敌，可削盾',['bounce','split','crit'])
core('detonate','fire','灼烧引爆','额外挂 1 层火，每层旧火引爆 12 点伤害，保留层数',['ignite','fuel','ember','death'])
core('lava','fire','陨石阵地','主火球留下熔岩池，灼伤 3 次，对铁甲和首领更强',['meteor','radius','heat'])
core('polar','ice','极寒冻结','冻结概率 +20%，未冻结则下次命中可冻目标必冻',['freeze','deep','winter','follow'])
core('crystal','ice','碎冰爆发','留下单体冰晶，解冻时或未冻满 1 秒后碎裂，减速周围',['shard','fracture','mist','cool'])
const SECOND_SKILL_LEVEL = 6
const GLACIER={delay:220,damage:30,radius:2.4,slow:.3,duration:1800}
const thresholds = [0,0,30,100,180,350,450,570,700,870,1060,1270,1500,1750,2020,2310,2620]
const threshold = level => level<=16? thresholds[level]:2620+330*(level-16)

function counts(learned,chosen) {
  const s={}
  for(const id of Object.keys(cards)) s[id]=0
  for(const id of Object.keys(cores)) s[id]=0
  for(const id of learned.concat(chosen)) s[id]++
  s.multiplier={bow:1+s.bowForce/10,fire:1+s.fireForce/10,ice:1+s.iceForce/10}
  s.burn=s.ignite+s.detonate
  s.frost=s.freeze+s.polar
  s.shatter=s.shard+s.crystal
  s.glacierRadius=GLACIER.radius+.4*s.mist
  s.damage=20+4*s.power
  s.cooldowns = {bow:800/(1+.15*s.speed),fire:3000-300*s.heat,ice:4000-400*s.cool}
  s.chance = Math.min(.75,.25*s.freeze+.2*s.polar+.15*s.deep)
  s.shatterPower = s.shatter ? 1+.5*(s.fracture+s.shard*s.crystal) : 0
  return s
}
module.exports={SECOND_SKILL_LEVEL,GLACIER,schools,labels,palette,cards,cores,threshold,counts}
