// Node-RED pentru telefon: client OPC UA + Dashboard 2.0 (http://localhost:1881/dashboard).
const path=require('path');
// Adresa serverului OPC UA al intersecției (PC-ul cu Node-RED la care este conectat Arduino). Pe telefon: IP-ul din rețeaua Wi-Fi.
process.env.OPCUA_URL=process.env.OPCUA_URL||'opc.tcp://127.0.0.1:4840/UA/Traffic';
module.exports={
 uiPort:Number(process.env.PORT||1881),uiHost:'0.0.0.0',httpAdminRoot:'/red',httpNodeRoot:'/',
 flowFile:path.join(__dirname,'flows.json'),userDir:__dirname,credentialSecret:false,
 httpAdminMiddleware(req,res,next){const ip=req.socket.remoteAddress;if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip))return res.status(403).send('Editor disponibil doar pe dispozitiv');next();},
 logging:{console:{level:'info',metrics:false,audit:false}},editorTheme:{projects:{enabled:false}},
};
