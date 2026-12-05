// Generează telefon/flows.json: aplicația Node-RED pentru telefon (client OPC UA + Dashboard 2.0).
// Rulează din rădăcina proiectului: npm run build:telefon
const fs=require('fs'),path=require('path');
const vars=Object.keys(require('../opcua-variables.json'));
const flow=[{id:'telefon',type:'tab',label:'Telefon · client OPC UA',info:'Citește cele 23 de variabile ale serverului OPC UA (intersecția) o dată pe secundă și le afișează în Dashboard 2.0 la /dashboard. Adresa serverului vine din variabila de mediu OPCUA_URL.'}];
function add(id,type,name,x,y,extra,wires){flow.push({id,type,z:'telefon',name,x,y,...extra,...(wires?{wires}:{})});}
function config(id,type,extra){flow.push({id,type,...extra});}
function fn(id,name,x,y,func,outputs,wires){add(id,'function',name,x,y,{func,outputs,timeout:0,noerr:0,initialize:'',finalize:'',libs:[]},wires);}

// --- Conexiune OPC UA ---
config('opcua_endpoint_1','OpcUa-Endpoint',{name:'Server intersecție',endpoint:'${OPCUA_URL}',secpol:'None',secmode:'None',none:true,login:false,usercert:false,usercertificate:'',userprivatekey:''});
add('clock','inject','Ceas · 1 secundă',130,100,{props:[{p:'payload'}],repeat:'1',crontab:'',once:true,onceDelay:'2',topic:'',payload:'',payloadType:'date'},[['request','show']]);
fn('request','Cerere citire multiplă',360,100,`msg.topic='readmultiple';msg.payload=${JSON.stringify(vars.map(v=>'ns=1;s='+v))};return msg;`,1,[['client']]);
add('client','OpcUa-Client','Client OPC UA',600,100,{endpoint:'opcua_endpoint_1',action:'readmultiple',deadbandtype:'a',deadbandvalue:1,time:10,timeUnit:'s',certificate:'n',localfile:'',localkeyfile:'',securitymode:'None',securitypolicy:'None',useTransport:false,maxChunkCount:1,maxMessageSize:8192,receiveBufferSize:8192,sendBufferSize:8192,setstatusandtime:false,keepsessionalive:true,applicationName:'',applicationUri:''},[['store'],[],[]]);
fn('store','Memorare valori',830,100,
`// msg.topic = "ns=1;s=QueueN" → numele variabilei
const name=String(msg.topic).split(';s=')[1];
if(!name)return null;
const values=flow.get('opc')||{};
values[name]=msg.payload;
flow.set('opc',values);
flow.set('lastRead',Date.now());
return null;`,0,[]);

// --- Distribuire către interfață ---
fn('show','Distribuire către interfață',380,260,
`const v=flow.get('opc')||{};
const age=Date.now()-(flow.get('lastRead')||0);
const dirs=['N','S','E','W'],names={N:'Nord',S:'Sud',E:'Est',W:'Vest'};
const phases={NS_GREEN:'Verde Nord–Sud',NS_YELLOW:'Galben Nord–Sud',EW_GREEN:'Verde Est–Vest',EW_YELLOW:'Galben Est–Vest',ALL_RED_NS:'Roșu total',ALL_RED_EW:'Roșu total',FLASH:'Avarie · galben intermitent'};
const manualNames={allRed:'roșu total',flash:'avarie',NS:'verde N–S forțat',EW:'verde E–V forțat'};
if(age>3000){
  // Fără citiri recente: arătăm deconectarea, nu valori vechi.
  node.status({fill:'red',shape:'ring',text:'fără date OPC UA'});
  return [{payload:{status:'DECONECTAT · verifică serverul '+env.get('OPCUA_URL'),alarm:true,phase:'',remaining:'—',lights:{}}}];
}
const fault=v.Fault||'';
if(typeof v.QueueN!=='number'||typeof v.LengthN!=='number'){
  // Conectat, dar serverul încă nu a inițializat variabilele (primele secunde după pornire).
  node.status({fill:'yellow',shape:'ring',text:'aștept inițializarea variabilelor'});
  return [{payload:{status:'Conectat · se inițializează variabilele OPC UA…',alarm:false,phase:'',remaining:'—',lights:{}}}];
}
const manual=manualNames[v.Manual]||'';
const status=fault?'PROTECȚIE · '+fault:manual?'CONTROL MANUAL · '+manual:(v.Mode==='hardware'?'Senzori Arduino':'Simulare')+' · OPC UA conectat';
node.status({fill:fault?'red':manual?'yellow':'green',shape:'dot',text:status});
const lights={N:v.LightN,S:v.LightS,E:v.LightE,W:v.LightW};
return [
  // Remaining=0 înseamnă fază menținută manual. Avaria clipește în browser: citirea la 1 s ar putea rata alternanța galben/stins.
  {payload:{status,alarm:!!fault,manual:!fault&&!!manual,flash:!fault&&v.Phase==='FLASH',phase:fault?'Roșu total':phases[v.Phase]||v.Phase,remaining:fault?'!':v.Remaining===0?'M':v.Remaining,lights}},
  ...dirs.map(d=>({payload:v['Queue'+d]})),
  dirs.map(d=>({topic:names[d],payload:v['Length'+d]})),
  {payload:v.GreenNS+' s'},
  {payload:v.GreenEW+' s'},
  {payload:v.MinGreen+'–'+v.MaxGreen+' s'},
  {payload:'galben '+v.Yellow+' s · roșu total '+v.AllRed+' s'}
];`,10,[['lights'],['gN'],['gS'],['gE'],['gW'],['chart'],['tNS'],['tEW'],['tLim'],['tTr']]);

// --- Dashboard 2.0 ---
config('ui_base_1','ui-base',{name:'Intersecție IoT',path:'/dashboard',appIcon:'',includeClientData:true,acceptsClientConfig:['ui-notification','ui-control'],showPathInSidebar:false,headerContent:'page',navigationStyle:'none',titleBarStyle:'default',showReconnectNotification:true,notificationDisplayTime:1,showDisconnectNotification:true,allowInstall:false});
config('ui_theme_1','ui-theme',{name:'Temă intersecție',colors:{surface:'#111f2e',primary:'#27745e',bgPage:'#0b1420',groupBg:'#ffffff',groupOutline:'#d9d9e0'},sizes:{density:'default',pagePadding:'12px',groupGap:'12px',groupBorderRadius:'12px',widgetGap:'12px'}});
config('ui_page_1','ui-page',{name:'Intersecție',ui:'ui_base_1',path:'/intersectie',icon:'traffic-light',layout:'grid',theme:'ui_theme_1',breakpoints:[{name:'Default',px:0,cols:3},{name:'Tablet',px:576,cols:6},{name:'Small Desktop',px:768,cols:9},{name:'Desktop',px:1024,cols:12}],order:1,className:'',visible:'true',disabled:'false'});
const groups=[['ui_group_live','Semafor în timp real'],['ui_group_queues','Coloane de vehicule'],['ui_group_chart','Lungimea coloanelor (m)'],['ui_group_params','Parametri controler']];
groups.forEach(([id,name],i)=>config(id,'ui-group',{name,page:'ui_page_1',width:'6',height:'1',order:i+1,showTitle:true,className:'',visible:'true',disabled:'false',groupType:'default'}));

const template=`<template>
  <div class="ix">
    <div class="status" :class="{alarm: msg.payload?.alarm, manual: msg.payload?.manual}">{{ msg.payload?.status || 'Se așteaptă date OPC UA…' }}</div>
    <div class="signals">
      <div v-for="d in dirs" :key="d.k" class="signal">
        <b>{{ d.n }}</b>
        <span v-for="c in colors" :key="c" class="lamp" :class="[c, {on: msg.payload?.lights?.[d.k] === c || (msg.payload?.flash && c === 'yellow'), blink: msg.payload?.flash && c === 'yellow'}]"></span>
      </div>
    </div>
    <div class="count">{{ msg.payload?.remaining ?? '—' }}<small v-if="typeof msg.payload?.remaining === 'number'"> s</small></div>
    <div class="phase">{{ msg.payload?.phase }}</div>
  </div>
</template>
<script>
export default {
  data () {
    return { dirs: [{k:'N',n:'Nord'},{k:'S',n:'Sud'},{k:'E',n:'Est'},{k:'W',n:'Vest'}], colors: ['red','yellow','green'] }
  }
}
</script>
<style scoped>
.ix{text-align:center}
.status{padding:6px 12px;border-radius:16px;background:#16382f;color:#80edcc;font-size:13px;display:inline-block}
.status.alarm{background:#4a1d26;color:#ff7586}
.status.manual{background:#3d3214;color:#ffcf59}
.lamp.blink{animation:blink 1s steps(1) infinite}
@keyframes blink{50%{background:#34404b;box-shadow:none}}
.signals{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0}
.signal{background:#0b1420;color:#dfeaf5;border-radius:10px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px}
.lamp{width:16px;height:16px;border-radius:50%;background:#34404b}
.lamp.red.on{background:#ff6376;box-shadow:0 0 10px #ff6376}
.lamp.yellow.on{background:#ffcf59;box-shadow:0 0 10px #ffcf59}
.lamp.green.on{background:#5be0be;box-shadow:0 0 10px #5be0be}
.count{font-size:44px;font-weight:700}
.count small{font-size:16px;font-weight:400}
.phase{opacity:.75}
</style>`;
add('lights','ui-template','Semafoare',700,180,{group:'ui_group_live',page:'',ui:'',order:1,width:0,height:0,head:'',format:template,storeOutMessages:true,passthru:false,resendOnRefresh:true,templateScope:'local',className:''},[[]]);

const segments=[{from:0,color:'#5cd65c'},{from:15,color:'#ffc800'},{from:25,color:'#ea5353'}];
[['gN','Nord'],['gS','Sud'],['gE','Est'],['gW','Vest']].forEach(([id,title],i)=>add(id,'ui-gauge',title,700,220+i*40,{group:'ui_group_queues',order:i+1,value:'payload',valueType:'msg',width:3,height:3,gtype:'gauge-half',gstyle:'needle',title,alwaysShowTitle:false,floatingTitlePosition:'top-left',units:'vehicule',icon:'',prefix:'',suffix:'',segments,min:0,max:40,sizeThickness:16,sizeGap:4,sizeKeyThickness:8,styleRounded:true,styleGlow:false,className:''},[]));

add('chart','ui-chart','Evoluție lungimi',700,380,{group:'ui_group_chart',label:'Ultimele 5 minute',order:1,chartType:'line',category:'topic',categoryType:'msg',xAxisLabel:'',xAxisProperty:'',xAxisPropertyType:'timestamp',xAxisType:'time',xAxisFormat:'',xAxisFormatType:'auto',xmin:'',xmax:'',yAxisLabel:'metri',yAxisProperty:'payload',yAxisPropertyType:'msg',ymin:'0',ymax:'',bins:10,action:'append',stackSeries:false,pointShape:'circle',pointRadius:2,showLegend:true,removeOlder:5,removeOlderUnit:'60',removeOlderPoints:'',colors:['#5be0be','#0095FF','#FF7F0E','#A347E1','#2CA02C','#D62728','#FF9896','#9467BD','#C5B0D5'],textColor:['#666666'],textColorDefault:true,gridColor:['#e5e5e5'],gridColorDefault:true,width:6,height:6,className:'',interpolation:'linear'},[[]]);

[['tNS','Verde N–S estimat'],['tEW','Verde E–V estimat'],['tLim','Limite verde'],['tTr','Tranziții']].forEach(([id,label],i)=>add(id,'ui-text',label,700,420+i*40,{group:'ui_group_params',order:i+1,width:0,height:0,label,format:'{{msg.payload}}',layout:'row-spread',style:false,font:'',fontSize:16,color:'#717171',wrapText:false,className:'',value:'payload',valueType:'msg'},[]));

add('note','comment','Model: telefonul nu comandă semaforul, doar citește prin OPC UA',380,40,{info:'Rulează pe Android (Termux) sau iOS (iSH) cu Node-RED instalat local. Setează OPCUA_URL=opc.tcp://<IP server>:4840/UA/Traffic înainte de pornire. Interfața: http://localhost:1881/dashboard'},[]);

fs.writeFileSync(path.join(__dirname,'flows.json'),JSON.stringify(flow,null,2));
console.log('telefon/flows.json:',flow.length,'noduri');
