const assert=require('node:assert/strict');
const {OPCUAClient,AttributeIds}=require('node-opcua');
const base='http://127.0.0.1:'+(process.env.PORT||1880),opcPort=process.env.OPCUA_PORT||4840;
async function post(path,data){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,body:await r.json()};}
(async()=>{assert.equal((await fetch(base)).status,200);assert.equal((await fetch(base+'/red/')).status,200);assert.equal((await post('/api/control',{action:'mode',mode:'simulation'})).status,200);assert.equal((await post('/api/control',{action:'config',config:{yellow:0}})).status,400);
 await post('/api/control',{action:'mode',mode:'hardware'});let r=await post('/api/sensors',{queues:{N:17,S:9,E:3,W:2}});assert.equal(r.status,200);assert.equal(r.body.queues.N,17);
 const client=OPCUAClient.create({endpointMustExist:false,connectionStrategy:{maxRetry:1,initialDelay:100}});let session;
 try{await client.connect('opc.tcp://127.0.0.1:'+opcPort+'/UA/Traffic');session=await client.createSession();await new Promise(r=>setTimeout(r,1500));for(const name of Object.keys(require('../opcua-variables.json'))){const v=await session.read({nodeId:'ns=1;s='+name,attributeId:AttributeIds.Value});assert.equal(v.statusCode.name,'Good',name);if(name==='QueueN')assert.equal(v.value.value,17);console.log(name+': '+v.value.value);}
 await new Promise(r=>setTimeout(r,5500));const s=await (await fetch(base+'/api/state')).json();assert(s.fault);assert(Object.values(s.lights).every(x=>x==='red'));console.log('PASS: HTTP, comenzi fără cheie, senzori, OPC UA (23 de variabile), pierdere senzori');
 }finally{if(session)await session.close();await client.disconnect();await post('/api/control',{action:'mode',mode:'simulation'});}
})().catch(e=>{console.error(e);process.exitCode=1;});
