const fs = require('node:fs')
const rate = 22050
const sounds = {

  clang: [[1112,807,.096,.44],[1550,1165,.071,.31]],
  pulse: [[164,56,.19,.33]],
  pluck1: [[990,690,.065,.23]],
  pluck2: [[1320,960,.075,.2]],
  pluck3: [[1661,1220,.09,.17]],
  whoosh: [[192,490,.11,.57],[430,132,.24,.68]],
  streak3: [[523,659,.065],[784,784,.15]],
  streak8: [[587,740,.065],[880,880,.08],[1175,1175,.2]],
  streak15: [[196,98,.085,.33],[659,659,.07],[988,988,.11],[1318,1318,.27]],
  upgrade: [
    [392, 392, 0.07],
    [523, 523, 0.08],
    [784, 810, 0.18]
  ],

  chill: [
    [1300, 1750, 0.075],
    [1650, 900, 0.13, 0.07]
  ],
  break: [
    [940, 360, 0.085, 0.42],
    [1380, 930, 0.07, 0.35],
    [480, 300, 0.14, 0.3]
  ],
  freeze: [
    [1560, 800, 0.06, 0.55],
    [1800, 940, 0.07, 0.31],
    [1740, 1760, 0.15]
  ],
  drawer: [
    [587, 660, 0.07],
    [784, 810, 0.135]
  ],
  awaken: [
    [523, 523, 0.08],
    [659, 659, 0.09],
    [784, 784, 0.09],
    [1046, 1046, 0.25]
  ],
  boss: [
    [196, 157, 0.22, 0.12],
    [114, 100, 0.14],
    [196, 157, 0.22, 0.12],
    [114, 100, 0.2]
  ],
  victory: [
    [523, 523, 0.11],
    [659, 659, 0.11],
    [784, 784, 0.15],
    [1046, 1046, 0.31]
  ],
  defeat: [
    [392, 392, 0.18],
    [349, 349, 0.18],
    [294, 294, 0.2],
    [196, 149, 0.46]
  ]
}
// Mix a short transient, a descending body and an independent tail.
// Each layer is [onset, duration, start Hz, end Hz, gain, noise, lowpass].
const layers={
  bolt:[[0,.045,1750,395,.51,.4,.8],[.013,.115,520,148,.57,.23,.6],[.025,.126,1650,550,.17,.83,.38]],
  tap:[[0,.045,860,172,.77,.51,.85],[.005,.128,281,61,.74,.12,.18],[.021,.066,2321,510,.19,.7,.9]],
  blast:[[0,.065,760,190,.98,.85,.93],[.008,.163,317,62,1.12,.18,.28],[.02,.5,118,47,.87,.1,.12],[.029,.45,175,85,1.17,.96,.19],[.11,.48,367,130,.47,.94,.25]],
  chain:[[0,.038,610,110,.92,.68,.92],[.008,.21,249,68,.92,.2,.18],[.03,.29,270,87,.98,.94,.43]],
  kill:[[0,.09,623,168,.54,.43,.6],[.018,.116,610,968,.39,.02,.52],[.065,.14,1320,1318,.23,0,.6]],
  glacier:[[0,.058,2300,621,.92,.87,.84],[.006,.29,324,57,1,.13,.15],[.02,.44,137,46,.58,.04,.12],[.05,.22,1180,880,.46,.5,.84],[.09,.43,2156,2093,.31,.07,.8],[.135,.47,2650,2637,.28,.05,.86],[.19,.52,3220,3136,.22,.04,.8]],
  shatter:[[0,.087,880,221,.65,.87,.85],[0,.22,190,58,.68,.12,.4],[.012,.32,2230,2093,.37,.04,.9],[.04,.25,1620,1568,.31,.03,.8],[.072,.4,3100,2637,.18,.2,.9]]
}
function synth(parts){
  const track=new Float32Array(Math.ceil(rate*Math.max(...parts.map(([start,len])=>start+len))))
  for(const [start,len,from,to,gain,noise,lp] of parts){
    let phase=0, filtered=0
    const offset=Math.floor(start*rate)
    for(let i=0;i<Math.floor(len*rate);i++){
      const t=i/(len*rate)
      phase+=(to+(from-to)*(1-t)**4)*2*Math.PI/rate
      seed=(seed*16807)%2147483647
      filtered+=lp*(seed/2147483647*2-1-filtered)
      const tone=Math.sin(phase)+.16*Math.sin(phase*2.01)
      const amp=gain*Math.min(1,i/34)*(1-t)**2
      track[i+offset]+=amp*((1-noise)*tone+noise*filtered)
    }
  }
  return Array.from(track,x=>Math.round(Math.tanh(x)*27200))
}
let seed = 1123
for (const [name, notes] of Object.entries({...sounds,...layers})) {
  const samples = layers[name]?synth(notes):[]
  for (const [start, end, seconds, noise = 0] of layers[name]?[]:notes) {
    let phase = 0,
      lp = 0
    for (let i = 0; i < seconds * rate; i++) {
      const t = i / (seconds * rate)
      phase += (Math.PI * 2 * (start + (end - start) * t)) / rate
      const tone = Math.sin(phase) * 0.73 + Math.sign(Math.sin(phase * 2)) * 0.13 + Math.sin(phase / 2) * 0.14
      seed = (seed * 16807) % 2147483647
      lp = 0.5 * lp + seed / 2147483647 - 0.5
      const amp = Math.min(1, t * 20) * (1 - t) ** 1.24
      samples.push(Math.round((tone * (1 - noise) + lp * noise) * amp * 14400))
    }
  }
  const b = Buffer.alloc(44 + samples.length * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(b.length - 44, 40)
  samples.forEach((s, i) => b.writeInt16LE(s, 44 + 2 * i))
  fs.writeFileSync('minigame/audio/' + name + '.wav', b)
}
