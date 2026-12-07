// Protocolul serial Arduino Uno ↔ Node-RED (USB, 115200 baud, linii terminate cu \n).
//   Arduino → PC, de 4 ori pe secundă:  Q,n,s,e,w   senzorul fiecărei direcții: 0 = liber, 1 = ocupat (câte 1 senzor IR)
//   PC → Arduino, ca răspuns:           L,ns,ew     culoarea fiecărei axe: R / Y / G, sau F,F pentru avarie
// Arduino clipește singur galbenul în avarie și trece pe roșu total dacă nu primește comenzi valide.
const COLOR={red:'R',yellow:'Y',green:'G'};

// Pe machetă senzorii sunt montați cu axele inversate față de etichetele din programul plăcii:
// câmpurile n,s (D2, D3) sunt de fapt Vest și Est, iar e,w (D5, D4) sunt Nord și Sud.
// Corecția se face aici, ca placa să nu trebuiască reprogramată.
function parseSensors(line){
  const m=/^Q,([0-2]),([0-2]),([0-2]),([0-2])$/.exec(String(line).trim());
  return m?{N:+m[3],S:+m[4],E:+m[2],W:+m[1]}:null;
}

function lightsCommand(s){
  if(!s.fault&&s.phase==='FLASH')return 'L,F,F';
  return 'L,'+(COLOR[s.lights.N]||'R')+','+(COLOR[s.lights.E]||'R');
}

// O linie de la Arduino: în modul hardware senzorii devin cozile controlerului
// (senzor ocupat = vehiclesPerZone vehicule, implicit 1); în simulare LED-urile doar urmăresc simularea.
function handleLine(traffic,line,vehiclesPerZone=1){
  const zones=parseSensors(line);
  if(!zones)return null;
  if(traffic.mode==='hardware'){
    const queues=Object.fromEntries(Object.entries(zones).map(([d,z])=>[d,Math.min(99,z*vehiclesPerZone)]));
    traffic.sensors({queues});
  }
  return lightsCommand(traffic.snapshot());
}

module.exports={parseSensors,lightsCommand,handleLine};
