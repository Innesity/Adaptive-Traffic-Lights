const fs=require('fs'),path=require('path');
const {Controller}=require('./controller');
// Portul serverului OPC UA (folosit în flows.json ca ${OPCUA_PORT}).
process.env.OPCUA_PORT=process.env.OPCUA_PORT||'4840';
// Portul serial al plăcii Arduino Uno (folosit în flows.json ca ${ARDUINO_PORT}).
// Portul se alege după sistemul de operare:
// - Windows: COM3 (portul plăcii pe PC-ul de laborator);
// - macOS/Linux: căutăm o placă Arduino (USB 2341/2A03) sau o clonă cu CH340 (1A86).
// ARDUINO_PORT setat explicit are prioritate pe orice sistem.
const WINDOWS_ARDUINO_PORT='COM3';
if(!process.env.ARDUINO_PORT&&process.platform==='win32')process.env.ARDUINO_PORT=WINDOWS_ARDUINO_PORT;
if(!process.env.ARDUINO_PORT){
 let found;
 try{
  const out=require('child_process').execFileSync(process.execPath,['-e',"require('serialport').SerialPort.list().then(p=>console.log(JSON.stringify(p)))"],{cwd:__dirname,encoding:'utf8',timeout:10000});
  found=JSON.parse(out).find(p=>/^(2341|2a03|1a86)$/i.test(p.vendorId||''));
 }catch(e){}
 process.env.ARDUINO_PORT=found?found.path:'ARDUINO_NECONECTAT';
}
// Un senzor pe direcție: ocupat = 1 mașină. Cu mașini pe ambele axe, verdele durează „Verde minim” (implicit 8 s).
process.env.VEHICLES_PER_ZONE=process.env.VEHICLES_PER_ZONE||'1';
console.log('Arduino Uno: '+(process.env.ARDUINO_PORT==='ARDUINO_NECONECTAT'?'nicio placă detectată (conectează placa și repornește, sau setează ARDUINO_PORT)':'port '+process.env.ARDUINO_PORT));
// Dashboard-ul web: index.html cu CSS-ul Tailwind compilat (npm run build:css) pus inline,
// ca pagina să fie un singur răspuns și să meargă fără internet.
function dashboardHtml(){
 const html=fs.readFileSync(path.join(__dirname,'public/index.html'),'utf8');
 let css='';
 try{css=fs.readFileSync(path.join(__dirname,'public/tailwind.css'),'utf8');}
 catch(e){console.warn('Lipsește public/tailwind.css: rulează „npm run build:css”.');}
 return html.replace('<link rel="stylesheet" href="tailwind.css">',()=>'<style>'+css+'</style>');
}
module.exports={
 uiPort:Number(process.env.PORT||1880),uiHost:'0.0.0.0',httpAdminRoot:'/red',httpNodeRoot:'/',
 // Interfața React compilată (npm run build:web): path = folderul de pe disc, root = adresa din browser.
 httpStatic:[{path:path.join(__dirname,'web/dist'),root:'/app/'}],
 flowFile:path.join(__dirname,'flows.json'), userDir:__dirname,
 functionGlobalContext:{traffic:new Controller(),arduino:require('./arduino'),dashboard:dashboardHtml()},
 serialReconnectTime:5000,
 httpAdminMiddleware(req,res,next){const ip=req.socket.remoteAddress;if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip))return res.status(403).send('Editor disponibil doar pe PC');next();},
 // Comenzile din interfață nu cer cheie de acces.
 httpNodeMiddleware(req,res,next){res.setHeader('Cache-Control','no-store');next();},
 logging:{console:{level:'info',metrics:false,audit:false}}, editorTheme:{projects:{enabled:false}},
};
