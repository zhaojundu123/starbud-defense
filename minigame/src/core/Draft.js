const {SECOND_SKILL_LEVEL,schools, cards, cores, threshold, counts}=require('../config/cards')

// The current hand stays pinned even if the player banks several more levels.
class Draft {
  constructor(random,first='fire') {
    if(first!=='fire'&&first!=='ice')throw new Error('请选择烈焰或寒冰')
    this.random=random
    this.level=1
    this.xp=0
    this.open=['bow',first]
    this.second=first==='fire'?'ice':'fire'
    this.preference=first
    this.traits={bow:[],fire:[],ice:[]}
    this.chosen=[]
    this.log=[{level:1,id:first}]
    this.queue=[]
    this.stats=counts([],[])
    this.hand=null
    this.guarantee=null
    this.visible=false
  }
  get waiting() { return this.queue.length + (this.hand?1:0) }
  gain(xp) {
    let unlocked
    this.xp+=xp
    while(this.xp>=threshold(this.level+1)){
      this.level++
      if(this.level===SECOND_SKILL_LEVEL){
        unlocked=this.second
        this.open.push(unlocked)
        this.log.push({level:this.level,id:unlocked})
      }
      if(this.level<=16||this.level%2===0) this.queue.push(this.level)
    }
    if(!this.hand&&this.queue.length) this.next()
    return unlocked
  }
  strength(school){return this.traits[school].length}
  get total(){return schools.reduce((n,k)=>n+this.strength(k),0)}
  leaders() {
    const options=this.open.filter(k=>!this.chosen.some(id=>cores[id].school===k))
    const top=Math.max(...options.map(k=>this.strength(k)))
    return options.filter(k=>this.strength(k)===top)
  }
  next() {
    this.visible=false
    this.hand=null
    if(!this.queue.length)return
    const level=this.queue.shift()
    this.visible=true
    const h=this.hand={level,ids:[],core:level===8||level===14,rolled:false,preference:this.preference}
    if(h.core){
      h.options=this.leaders()
      if(h.options.length===1) this.selectSchool(h.options[0])
    }else {
      h.guarantee=this.guarantee
      this.guarantee=null
      this.roll(h)
    }
  }
  selectSchool(school) {
    const h=this.hand
    if(!h||!h.core||!h.options.includes(school)) return false
    h.school=school
    h.ids=Object.keys(cores).filter(id=>cores[id].school===school)
    return true
  }
  roll(h,previous=[]) {
    // Even a banked Lv2–5 hand can only draw from the opening schools.
    const pool=Object.values(cards).filter(c=>this.open.includes(c.school)&&c.level<=h.level&&
      (c.school!==this.second||h.level>=SECOND_SKILL_LEVEL)&&
      this.stats[c.id]<c.max&&(!c.needs||this.stats[c.needs])&&!h.ids.includes(c.id))
    const weight=c=>(c.form?6:10)*(this.chosen.some(id=>cores[id].bias.includes(c.id))?3:1)
    while(h.ids.length<3&&pool.length) {
      let list=pool
      if(!h.ids.length){
        list=h.guarantee ? pool.filter(c=>cores[h.guarantee].bias.includes(c.id)):[]
        if(!list.length) list=pool.filter(c=>c.school===h.preference)
      }else if(h.ids.length===1) list=pool.filter(c=>c.school!==cards[h.ids[0]].school)
      if(!list.length) list=pool
      const fresh=list.filter(c=>!previous.includes(c.id))
      if(fresh.length)list=fresh
      let r=this.random()*list.reduce((sum,c)=>sum+weight(c),0)
      const picked=list.find(c=>(r-=weight(c))<0)||list[0]
      h.ids.push(picked.id)
      pool.splice(pool.indexOf(picked),1)
    }
    h.canReroll=!h.rolled&&pool.length>0
  }
  reroll(){
    const h=this.hand
    if(!h||!h.canReroll)return false
    const previous=h.ids
    h.rolled=true
    h.ids=[]
    this.roll(h,previous)
    return true
  }
  skip() {
    if(!this.hand||this.hand.core||this.hand.level<18) return false
    this.next()
    return true
  }
  take(id) {
    const h=this.hand
    if(!h||!h.ids.includes(id))return false
    if(h.core){
      this.chosen.push(id)
      this.guarantee=id
    }else{
      const card=cards[id]
      if(!card||!this.open.includes(card.school)||this.stats[id]>=card.max)return false
      this.traits[card.school].push(id)
    }
    this.stats=counts(schools.flatMap(k=>this.traits[k]),this.chosen)
    this.log.push({level:h.level,id})
    this.next()
    return true
  }
}
module.exports=Draft
