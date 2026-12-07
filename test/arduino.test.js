const {test}=require('node:test'),assert=require('node:assert/strict');
const {Controller}=require('../controller');
const {parseSensors,lightsCommand,handleLine}=require('../arduino');
test('Arduino: linia de senzori se validează strict',()=>{
  assert.deepEqual(parseSensors('Q,2,1,0,2\r\n'),{N:0,S:2,E:1,W:2}); // n,s = Vest,Est; e,w = Nord,Sud
  for(const bad of ['Q,3,0,0,0','Q,1,1,1','X,1,1,1,1','Q,1,1,1,1,1','',null])assert.equal(parseSensors(bad),null,String(bad));
});
test('Arduino: comanda LED urmărește controlerul, inclusiv avaria și defectul',()=>{
  const c=new Controller();c.command({action:'manual',target:'NS'});for(let i=0;i<10;i++)c.tick();
  assert.equal(lightsCommand(c.snapshot()),'L,G,R');
  c.command({action:'manual',target:'flash'});for(let i=0;i<10;i++)c.tick();
  assert.equal(lightsCommand(c.snapshot()),'L,F,F');
  c.command({action:'mode',mode:'hardware'});c.tick();
  assert.equal(lightsCommand(c.snapshot()),'L,R,R'); // fără date de la senzori: roșu total
});
test('Arduino: senzorii contează doar în modul hardware; senzor ocupat = o mașină',()=>{
  const c=new Controller();const before={...c.queues};
  assert.match(handleLine(c,'Q,1,1,1,1'),/^L,[RYG],[RYG]$/);
  assert.deepEqual(c.queues,before); // în simulare LED-urile doar urmăresc simularea
  c.command({action:'mode',mode:'hardware'});
  handleLine(c,'Q,1,0,0,1');
  assert.deepEqual(c.queues,{N:0,S:1,E:0,W:1});assert.equal(c.fault,null);
  assert.equal(c.duration('NS'),8);assert.equal(c.duration('EW'),8); // timp stabilit = verde minim
  handleLine(c,'Q,1,1,0,0',8);assert.deepEqual(c.queues,{N:0,S:0,E:8,W:8}); // VEHICLES_PER_ZONE rămâne configurabil
  assert.equal(handleLine(c,'zgomot'),null);
});
test('Arduino: comenzile trimise nu sunt niciodată conflictuale',()=>{
  const c=new Controller(),targets=['auto','allRed','flash','NS','EW'];
  for(let i=0;i<20000;i++){
    if(Math.random()<0.05)c.command({action:'manual',target:targets[Math.floor(Math.random()*5)]});
    const [,ns,ew]=lightsCommand(c.tick()).split(',');
    assert(ns==='F'&&ew==='F'||ns==='R'||ew==='R',ns+ew);
  }
});
