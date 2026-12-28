const phases = ['NS_GREEN','NS_YELLOW','ALL_RED_EW','EW_GREEN','EW_YELLOW','ALL_RED_NS'];
class Controller {
  constructor() {
    this.config = {minGreen:8,maxGreen:30,yellow:3,allRed:2,secondsPerCar:2,sensorTimeout:5};
    this.mode='simulation'; this.queues={N:8,S:5,E:3,W:2}; this.phase='ALL_RED_NS'; this.remaining=2;
    this.elapsed=0; this.cycle=0; this.passed=0; this.lastSensor=0; this.fault=null;
    // Control manual: null = automat adaptiv; 'allRed' = roșu total; 'flash' = avarie (galben intermitent); 'NS'/'EW' = verde forțat pe o axă.
    this.manual=null;
    // Sosiri (vehicule/s) sub capacitatea intersecției: un sens verde descarcă 0,5 veh/s, cu ~25% timp pierdut în galben/roșu total.
    this.rates={N:0.22,S:0.18,E:0.12,W:0.10}; this.history=[]; this.lastTick=Date.now();
  }
  // Semafoare de pietoni (aceeași regulă ca pe Arduino): numele → axa de mașini pe care o traversează.
  // Verde în faza verde a celeilalte axe și, intermitent (pedestriansBlink), pe toată durata galbenului ei;
  // stinse în avarie; roșu în rest și la orice defect. Drumul traversat are roșu în tot acest timp.
  static pedestrianCrossings={W:'EW',E:'EW',N:'NS',S:'NS'}; // pe Arduino: Vest+Est pe pinii 12/13, Nord+Sud pe A0/A1
  pedestrians(){return Object.fromEntries(Object.entries(Controller.pedestrianCrossings).map(([name,crosses])=>{const walk=crosses==='EW'?'NS':'EW';return [name,this.fault?'red':this.phase==='FLASH'?'off':this.phase===walk+'_GREEN'||this.phase===walk+'_YELLOW'?'green':'red'];}));}
  pedestriansBlink(){return !this.fault&&this.phase.endsWith('_YELLOW');}
  duration(axis) { const q=axis==='NS'?Math.max(this.queues.N,this.queues.S):Math.max(this.queues.E,this.queues.W); return Math.min(this.config.maxGreen,Math.max(this.config.minGreen,Math.ceil(q*this.config.secondsPerCar))); }
  lights() { const flashOn=this.elapsed%2===0; return Object.fromEntries(['N','S','E','W'].map(d=>[d,this.fault?'red':this.phase==='FLASH'?(flashOn?'yellow':'off'):this.phase.startsWith('NS_')&&'NS'.includes(d)||this.phase.startsWith('EW_')&&'EW'.includes(d)?(this.phase.endsWith('GREEN')?'green':'yellow'):'red'])); }
  tick(now=Date.now()) {
    const gap=now-this.lastTick; this.lastTick=now;
    if(this.mode==='hardware' && (!this.lastSensor || now-this.lastSensor>this.config.sensorTimeout*1000)) this.fault='Senzori fără date recente';
    if(gap>3500 && this.mode==='hardware') this.fault='Întârziere controler';
    if(this.fault){ this.phase='ALL_RED_NS';this.remaining=this.config.allRed;return this.snapshot(); }
    if(this.mode==='simulation') for(const d of ['N','S','E','W']){
      if(Math.random()<this.rates[d])this.queues[d]=Math.min(99,this.queues[d]+1);
      if(this.lights()[d]==='green' && this.elapsed%2===0 && this.queues[d]>0){this.queues[d]--;this.passed++;}
    }
    this.elapsed++;
    if(this.earlySwitch()){this.phase=this.phase.slice(0,2)+'_YELLOW';this.remaining=this.config.yellow;}
    else if(!this.held()){this.remaining--;if(this.remaining<=0)this.advance();}
    if(this.elapsed%5===0){this.history.push({t:this.elapsed,...this.queues});if(this.history.length>60)this.history.shift();}
    return this.snapshot();
  }
  // Faza curentă este chiar ținta comenzii manuale: se menține, temporizatorul nu mai curge.
  // Mod hardware (câte un senzor pe direcție: mașină sau nu), doar în automat:
  // - mașină doar pe axa cu roșu → verdele curent se închide imediat (prin galben și roșu total);
  // - după roșu total, verdele merge la axa care are mașini, dacă cealaltă nu are;
  // - altfel (mașini pe ambele axe sau pe niciuna) ciclul merge după timpii stabiliți.
  demand(axis){return [...axis].some(d=>this.queues[d]>0);}
  actuated(){return this.mode==='hardware'&&!this.manual&&!this.fault;}
  earlySwitch(){
    if(!this.actuated()||!this.phase.endsWith('_GREEN'))return false;
    const green=this.phase.slice(0,2),red=green==='NS'?'EW':'NS';
    return this.demand(red)&&!this.demand(green);
  }
  held(){const m=this.manual,p=this.phase;return m==='allRed'&&p.startsWith('ALL_RED')||m==='flash'&&p==='FLASH'||(m==='NS'||m==='EW')&&p===m+'_GREEN';}
  advance() {
    const p = this.phase, m = this.manual;
    let next;
    if (p === 'FLASH') next = 'ALL_RED_NS'; // ieșirea din avarie trece întotdeauna prin roșu total
    else if (p.startsWith('ALL_RED') && m) next = m === 'flash' ? 'FLASH' : m === 'allRed' ? p : m + '_GREEN'; // ținta manuală se aplică doar după roșu total
    else next = phases[(phases.indexOf(p) + 1) % phases.length];
    if (this.actuated() && next.endsWith('_GREEN')) {
      const other = next === 'NS_GREEN' ? 'EW' : 'NS';
      if (this.demand(other) && !this.demand(next.slice(0, 2))) next = other + '_GREEN';
    }
    this.phase = next;
    this.remaining = next.endsWith('GREEN') ? this.duration(next.slice(0, 2)) : next.endsWith('YELLOW') ? this.config.yellow : this.config.allRed;
    if (next === 'NS_GREEN') this.cycle++;
  }
  setManual(target){
    const targets={auto:null,allRed:'allRed',flash:'flash',NS:'NS',EW:'EW'};
    if(typeof target!=='string'||!Object.hasOwn(targets,target))throw Error('Comandă manuală invalidă: auto, allRed, flash, NS sau EW');
    const m=targets[target],p=this.phase;this.manual=m;
    // Un verde care nu mai este dorit se închide imediat, dar numai prin galben (urmat de roșu total).
    // +1: comanda sosește între două tacte, iar tactul următor scade deja o secundă; astfel galbenul durează integral.
    if(p.endsWith('_GREEN')&&m&&m!==p.slice(0,2)){this.phase=p.slice(0,2)+'_YELLOW';this.remaining=this.config.yellow+1;}
    else if(p==='FLASH'&&m!=='flash'){this.phase='ALL_RED_NS';this.remaining=this.config.allRed+1;}
  }
  snapshot(){return {time:new Date().toISOString(),mode:this.mode,manual:this.manual||'auto',held:this.held(),phase:this.phase,remaining:this.held()?0:this.remaining,queues:{...this.queues},lengths:Object.fromEntries(Object.entries(this.queues).map(([k,v])=>[k,v*6])),lights:this.lights(),pedestrians:this.pedestrians(),pedestriansBlink:this.pedestriansBlink(),config:{...this.config},greenNS:this.duration('NS'),greenEW:this.duration('EW'),cycle:this.cycle,passed:this.passed,fault:this.fault,history:this.history};}
  command(body){
    if(!body || typeof body!=='object')throw Error('JSON invalid');
    if(body.action==='queues'){
      if(this.mode!=='simulation')throw Error('Disponibil doar în simulare');
      this.validateQueues(body.queues);this.queues={...body.queues};
    }else if(body.action==='mode'){
      if(!['simulation','hardware'].includes(body.mode))throw Error('Mod invalid');
      this.mode=body.mode;this.lastSensor=0;this.fault=this.mode==='hardware'?'Aștept date senzori':null;this.phase='ALL_RED_NS';this.remaining=this.config.allRed;
    }else if(body.action==='manual'){
      this.setManual(body.target);
    }else if(body.action==='config'){
      const c={...this.config,...body.config};
      const bounds={minGreen:[5,60],maxGreen:[5,90],yellow:[3,6],allRed:[2,10],secondsPerCar:[1,5],sensorTimeout:[3,10]};
      for(const k of Object.keys(c)){if(!bounds[k]||!Number.isInteger(c[k])||c[k]<bounds[k][0]||c[k]>bounds[k][1])throw Error('Parametru invalid: '+k);}
      if(c.maxGreen<c.minGreen)throw Error('maxGreen trebuie ≥ minGreen'); this.config=c;
    }else throw Error('Acțiune necunoscută');
    return this.snapshot();
  }
  validateQueues(q){if(!q||Object.keys(q).length!==4||!['N','S','E','W'].every(d=>Number.isInteger(q[d])&&q[d]>=0&&q[d]<=99))throw Error('Cozi invalide: N/S/E/W întregi 0–99');}
  sensors(body){if(this.mode!=='hardware')throw Error('Activează modul hardware');this.validateQueues(body.queues);this.queues={...body.queues};this.lastSensor=Date.now();this.fault=null;return this.snapshot();}
}
module.exports={Controller};
