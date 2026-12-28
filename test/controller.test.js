const {test}=require('node:test'),assert=require('node:assert/strict');
const {Controller}=require('../controller');
test('Nu există verde/galben conflictual în 10000 de secunde',()=>{const c=new Controller();for(let i=0;i<10000;i++){const s=c.tick();assert(!(s.lights.N!=='red'&&s.lights.E!=='red'));assert(s.remaining>0);assert(Object.values(s.queues).every(q=>q>=0&&q<=99));}});
test('Adaptare, limite și validarea configurației',()=>{const c=new Controller();c.command({action:'queues',queues:{N:20,S:15,E:1,W:0}});assert.equal(c.duration('NS'),30);assert.equal(c.duration('EW'),8);assert.throws(()=>c.command({action:'config',config:{minGreen:40,maxGreen:20}}));assert.equal(c.config.minGreen,8);assert.throws(()=>c.command({action:'queues',queues:{N:-1,S:0,E:0,W:0}}));});
test('Senzor expirat → roșu total; recuperare cu interval de degajare',()=>{const c=new Controller();c.command({action:'mode',mode:'hardware'});assert(c.tick().fault);c.sensors({queues:{N:10,S:5,E:2,W:1}});c.tick();assert.equal(c.phase,'ALL_RED_NS');c.tick();assert.equal(c.phase,'NS_GREEN');c.lastSensor=Date.now()-6000;assert(c.tick().fault);assert(Object.values(c.lights()).every(x=>x==='red'));c.sensors({queues:{N:10,S:5,E:2,W:1}});c.tick();assert.equal(c.phase,'ALL_RED_NS');});
test('Simularea rămâne stabilă: cozile nu se saturează în 2 ore',()=>{for(let run=0;run<5;run++){const c=new Controller();let t=Date.now(),sum=0;for(let i=0;i<7200;i++){c.tick(t+=1000);sum+=c.queues.N;}assert(sum/7200<20,'coadă medie Nord '+(sum/7200).toFixed(1));assert(c.queues.N<60);}});
test('Manual: roșu total, avarie și verde forțat se mențin',()=>{
  const c=new Controller();
  c.command({action:'manual',target:'allRed'});
  for(let i=0;i<10;i++)c.tick();
  for(let i=0;i<100;i++){const s=c.tick();assert(s.phase.startsWith('ALL_RED'));assert(Object.values(s.lights).every(x=>x==='red'));assert.equal(s.manual,'allRed');assert(s.held);}
  c.command({action:'manual',target:'flash'});
  for(let i=0;i<10;i++)c.tick();
  const seen=new Set();
  for(let i=0;i<20;i++){const s=c.tick();assert.equal(s.phase,'FLASH');const l=Object.values(s.lights);assert(l.every(x=>x===l[0]));seen.add(l[0]);}
  assert.deepEqual([...seen].sort(),['off','yellow']); // galben intermitent
  c.command({action:'manual',target:'EW'});
  for(let i=0;i<10;i++)c.tick();
  for(let i=0;i<100;i++){const s=c.tick();assert.equal(s.phase,'EW_GREEN');assert.equal(s.lights.E,'green');assert.equal(s.lights.N,'red');assert.equal(s.remaining,0);}
  c.command({action:'manual',target:'auto'});
  const phasesSeen=new Set();for(let i=0;i<120;i++)phasesSeen.add(c.tick().phase);
  assert(phasesSeen.has('NS_GREEN')&&phasesSeen.has('EW_GREEN'),'revenire la ciclul automat');
  assert.throws(()=>c.command({action:'manual',target:'toString'}));
  assert.throws(()=>c.command({action:'manual',target:'GREEN'}));
});
test('Manual: schimbarea verdelui trece prin galben complet și roșu total',()=>{
  const c=new Controller();c.command({action:'manual',target:'NS'});
  for(let i=0;i<20;i++)c.tick();assert.equal(c.phase,'NS_GREEN');
  c.command({action:'manual',target:'EW'});
  const seq=[];for(let i=0;i<8;i++)seq.push(c.tick().phase);
  assert.deepEqual(seq,['NS_YELLOW','NS_YELLOW','NS_YELLOW','ALL_RED_EW','ALL_RED_EW','EW_GREEN','EW_GREEN','EW_GREEN']);
});
test('Manual: 20000 de pași cu comenzi aleatoare fără conflict sau tranziție nesigură',()=>{
  const c=new Controller(),targets=['auto','allRed','flash','NS','EW'];
  const allowed={NS_GREEN:['NS_YELLOW'],EW_GREEN:['EW_YELLOW'],NS_YELLOW:['ALL_RED_EW'],EW_YELLOW:['ALL_RED_NS'],ALL_RED_NS:['NS_GREEN','EW_GREEN','FLASH'],ALL_RED_EW:['NS_GREEN','EW_GREEN','FLASH'],FLASH:['ALL_RED_NS']};
  let prev=c.snapshot(),yellowRun=0;
  for(let i=0;i<20000;i++){
    if(Math.random()<0.08)c.command({action:'manual',target:targets[Math.floor(Math.random()*targets.length)]});
    const s=c.tick();
    if(s.phase!==prev.phase){
      assert(allowed[prev.phase].includes(s.phase),prev.phase+' → '+s.phase);
      if(prev.phase.endsWith('YELLOW'))assert.equal(yellowRun,c.config.yellow,'galben scurtat');
      yellowRun=0;
    }
    if(s.phase.endsWith('YELLOW'))yellowRun++;
    if(s.phase==='FLASH')assert(Object.values(s.lights).every(x=>x==='yellow'||x==='off'));
    else assert(!(s.lights.N!=='red'&&s.lights.E!=='red'),'conflict la pasul '+i);
    prev=s;
  }
});
test('Ordinea și durata galbenului și roșului total',()=>{const c=new Controller();c.rates={N:0,S:0,E:0,W:0};const segments=[];for(let i=0;i<180;i++){const s=c.snapshot();if(segments.at(-1)?.phase===s.phase)segments.at(-1).n++;else segments.push({phase:s.phase,n:1});c.tick();}for(const s of segments.slice(1,-1)){if(s.phase.endsWith('YELLOW'))assert.equal(s.n,3);else if(s.phase.startsWith('ALL_RED'))assert.equal(s.n,2);else assert(s.n>=8&&s.n<=30);}});
// Mod hardware: câte un senzor pe direcție (mașină sau nu).
function hw(q){const c=new Controller();c.command({action:'mode',mode:'hardware'});c.sensors({queues:q});return c;}
function runUntil(c,phase,max=60){for(let i=0;i<max;i++){if(c.tick().phase===phase)return;c.lastSensor=Date.now();}throw Error('nu s-a ajuns la '+phase);}
test('Hardware: mașină doar pe roșu → verdele se închide imediat, prin galben și roșu total',()=>{
  const c=hw({N:1,S:0,E:0,W:0});runUntil(c,'NS_GREEN');
  c.sensors({queues:{N:0,S:0,E:1,W:0}}); // Nord a trecut, a venit o mașină pe Est
  const seq=[];for(let i=0;i<7;i++)seq.push(c.tick().phase);
  assert.deepEqual(seq,['NS_YELLOW','NS_YELLOW','NS_YELLOW','ALL_RED_EW','ALL_RED_EW','EW_GREEN','EW_GREEN']);
});
test('Hardware: mașini pe ambele axe → verdele durează timpul stabilit',()=>{
  const c=hw({N:1,S:0,E:1,W:0});runUntil(c,'NS_GREEN');
  let n=1;while(c.tick().phase==='NS_GREEN'){n++;assert(n<60);}
  assert.equal(n,c.config.minGreen);assert.equal(c.phase,'NS_YELLOW');
});
test('Hardware: după roșu total verdele merge la axa cu mașini',()=>{
  const c=hw({N:0,S:0,E:0,W:1}); // ciclul ar începe cu N–S, dar mașina e pe Vest
  runUntil(c,'EW_GREEN',5);assert.equal(c.lights().W,'green');
});
test('Hardware: nicio mașină → ciclul merge după timpii stabiliți',()=>{
  const c=hw({N:0,S:0,E:0,W:0});const seen=new Set();
  for(let i=0;i<60;i++){c.lastSensor=Date.now();seen.add(c.tick().phase);}
  assert(seen.has('NS_GREEN')&&seen.has('EW_GREEN'));
});
test('Hardware: control manual are prioritate față de senzori',()=>{
  const c=hw({N:0,S:0,E:1,W:0});c.command({action:'manual',target:'NS'});
  for(let i=0;i<30;i++){c.lastSensor=Date.now();c.tick();}
  assert.equal(c.phase,'NS_GREEN');
});
test('Hardware: senzori aleatori, 20000 de pași fără conflict și cu galben complet',()=>{
  const c=hw({N:0,S:0,E:0,W:0});
  const allowed={NS_GREEN:['NS_YELLOW'],EW_GREEN:['EW_YELLOW'],NS_YELLOW:['ALL_RED_EW'],EW_YELLOW:['ALL_RED_NS'],ALL_RED_NS:['NS_GREEN','EW_GREEN'],ALL_RED_EW:['NS_GREEN','EW_GREEN']};
  let prev=c.snapshot(),yellowRun=0;
  for(let i=0;i<20000;i++){
    if(Math.random()<0.2)c.sensors({queues:Object.fromEntries(['N','S','E','W'].map(d=>[d,Math.random()<0.3?1:0]))});
    c.lastSensor=Date.now();const s=c.tick();
    if(s.phase!==prev.phase){assert(allowed[prev.phase].includes(s.phase),prev.phase+' → '+s.phase);if(prev.phase.endsWith('YELLOW'))assert.equal(yellowRun,c.config.yellow,'galben scurtat');yellowRun=0;}
    if(s.phase.endsWith('YELLOW'))yellowRun++;
    assert(!(s.lights.N!=='red'&&s.lights.E!=='red'),'conflict la pasul '+i);
    prev=s;
  }
});
test('Pietoni Vest și Est: verde doar cât Est–Vest are roșu și Nord–Sud are verde sau galben',()=>{
  const c=new Controller();const seen=new Set();
  for(let i=0;i<3000;i++){
    if(i%400===0)c.command({action:'manual',target:['auto','flash','NS','EW','allRed','auto'][Math.floor(Math.random()*6)]});
    const s=c.tick(),p=s.pedestrians.W;seen.add(p);assert.equal(s.pedestrians.E,p); // Est = Vest (aceiași pini)
    if(p==='green'){assert.equal(s.lights.E,'red');assert.equal(s.lights.W,'red');assert.equal(s.lights.N,s.pedestriansBlink?'yellow':'green');}
    if(s.phase==='FLASH')assert.equal(p,'off');
    else assert.equal(p,s.phase.startsWith('NS_')?'green':'red');
  }
  assert(seen.has('green')&&seen.has('red'));
  c.command({action:'mode',mode:'hardware'});c.tick();assert.equal(c.snapshot().pedestrians.W,'red'); // defect senzori → roșu
});
test('Pietoni Nord și Sud: verde doar cât Nord–Sud are roșu și Est–Vest are verde sau galben; niciodată odată cu Vest/Est',()=>{
  const c=new Controller();const seen=new Set();
  for(let i=0;i<3000;i++){
    if(i%400===0)c.command({action:'manual',target:['auto','flash','NS','EW','allRed','auto'][Math.floor(Math.random()*6)]});
    const s=c.tick(),p=s.pedestrians;seen.add(p.N);
    assert.equal(p.S,p.N); // aceiași pini (A0, A1)
    if(p.N==='green'){assert.equal(s.lights.N,'red');assert.equal(s.lights.S,'red');assert.equal(s.lights.E,s.pedestriansBlink?'yellow':'green');}
    if(s.phase==='FLASH')assert.equal(p.N,'off');
    else assert.equal(p.N,s.phase.startsWith('EW_')?'green':'red');
    assert(!(p.N==='green'&&p.W==='green'),'pietoni pe ambele axe');
  }
  assert(seen.has('green')&&seen.has('red'));
});
test('Pietonii clipesc pe verde exact cât durează galbenul mașinilor, apoi au roșu',()=>{
  for(const yellow of [3,5]){
    const c=new Controller();c.command({action:'config',config:{yellow}});let blink=0,runs=0,prev=c.snapshot();
    for(let i=0;i<600;i++){
      const s=c.tick(),greens=Object.values(s.pedestrians).filter(x=>x==='green').length;
      assert.equal(s.pedestriansBlink,Object.values(s.lights).includes('yellow'));
      if(s.pedestriansBlink){if(!blink)assert(prev.phase.endsWith('_GREEN'));blink++;assert.equal(greens,2);}
      else if(blink){assert.equal(blink,yellow);assert.equal(greens,0);assert(s.phase.startsWith('ALL_RED'));blink=0;runs++;}
      prev=s;
    }
    assert(runs>5);
  }
  const c=new Controller();while(c.phase!=='NS_GREEN')c.tick();
  assert.equal(c.command({action:'manual',target:'allRed'}).pedestriansBlink,true); // comanda manuală trece și ea prin intermitent
  c.command({action:'mode',mode:'hardware'});assert.equal(c.tick().pedestriansBlink,false);
  assert(Object.values(c.snapshot().pedestrians).every(x=>x==='red')); // la defect: roșu imediat, fără intermitent
});
