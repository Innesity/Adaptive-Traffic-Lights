# Proiect 4 — Intersecție semaforizată adaptivă IoT

Proiect funcțional în Node-RED, cu simulare pe PC, server OPC UA, interfață web pentru Android/iOS și machetă cu Arduino Uno conectat prin USB (varianta Arduino–PC–Telefon). Este o machetă educațională, nu un controler certificat pentru circulație publică.

## Deschidere imediată

- Interfața (React): http://127.0.0.1:1880/ — duce la `/app/` (vezi secțiunea „Interfața React”)
- Interfața veche, cu aceleași funcții: http://127.0.0.1:1880/vechi
- Editor Node-RED: http://127.0.0.1:1880/red/
- Telefon în aceeași rețea Wi-Fi: http://192.168.0.249:1880/ (IP-ul PC-ului la instalare; poate varia).
- OPC UA: `opc.tcp://127.0.0.1:4840/UA/Traffic` sau IP-ul PC-ului pentru un client LAN.
- Aplicația Node-RED pentru telefon (client OPC UA + Dashboard 2.0): http://127.0.0.1:1881/dashboard după `npm run start:telefon` (vezi secțiunea „Aplicația Node-RED pentru telefon”).

Pornire: pe macOS, dublu-click pe `porneste.command` (deschide și interfața în browser); altfel, deschide un terminal în acest folder și rulează `npm.cmd start` (Windows), respectiv `npm start` (macOS/Linux). Oprire în terminal: Ctrl+C. Nu porni două instanțe simultan pe același port. Instalarea este locală proiectului.

Comenzile din interfață (control manual, scenarii, configurație) nu cer cheie de acces. Interfața web se adaptează la ecran și nu necesită instalare; există și aplicații native pentru Android și iOS (vezi secțiunile lor).

Dacă telefonul nu se conectează: verifică aceeași rețea, IP-ul PC-ului și permisiunea firewall pentru portul TCP 1880 pe rețeaua privată. Nu am modificat firewall-ul. Nu publica porturile 1880/4840 pe Internet. Editorul acceptă numai conexiuni locale. OPC UA este configurat pentru laborator, Anonymous/None; variabilele sale reflectă telemetria, iar scrierea lor nu comandă semafoarele. API-ul de comenzi nu are cheie de acces: oricine din aceeași rețea Wi-Fi care deschide interfața poate comanda semafoarele. Folosește exclusiv o rețea de laborator de încredere.

## Fișiere

| Fișier | Rol |
|---|---|
| `flows.json` | Flux Node-RED complet, încărcat automat |
| `controller.js` | Mașina de stări, cozi, temporizare și protecții |
| `settings.js` | Porturi, acces editor, context global |
| `public/index.html` | Interfața veche, servită la `/vechi` (stiluri Tailwind CSS) |
| `public/tailwind.src.css` → `public/tailwind.css` | Tema Tailwind și CSS-ul compilat cu `npm run build:css` (inclus inline de `settings.js`) |
| `web/` | Interfața React + TypeScript, servită la `/app` din build-ul `web/dist/` |
| `hardware/arduino_uno/arduino_uno.ino` | Programul plăcii Arduino Uno: citire senzori IR, comandă LED-uri, protecții locale |
| `arduino.js` | Protocolul serial Arduino ↔ Node-RED (folosit de fluxul principal) |
| `opcua-variables.json` | Variabilele și tipurile OPC UA |
| `android/`, `ios/` | Aplicațiile native (Kotlin, respectiv Swift) |
| `porneste.command`, `start.ps1` | Pornirea serverului pe macOS, respectiv Windows |
| `test/` | Teste automate și verificare OPC UA reală |
| `RAPORT.md` | Explicația proiectului și scenariul de prezentare |
| `package-lock.json` | Versiuni reproductibile ale dependențelor |
| `build-flows.js` | Regenerează fluxul din cod; nu rula dacă ai editări nesalvate manual în flux |
| `telefon/` | Aplicația Node-RED pentru telefon: `flows.json` (client OPC UA + Dashboard 2.0), `settings.js`, `package.json` pentru instalare pe telefon, `build-flows.js` |

Fluxul folosește obiectele din `functionGlobalContext`, deci importarea doar a `flows.json` într-o instalare străină nu este suficientă. Copiază întregul proiect și pornește cu `settings.js`.

## Algoritm

Două axe compatibile: Nord–Sud și Est–Vest. Sunt modelate și semafoarele de pietoni (vezi secțiunea Arduino). Nu sunt modelate viraje stânga sau priorități pentru vehicule de urgență.

`Tverde(axă) = clamp(ceil(max(Q1, Q2) × 2 secunde), 8 secunde, 30 secunde)`

Se folosește maximul deoarece cele două sensuri de pe aceeași axă se descarcă simultan. În simulare, fiecare axă primește alternativ verde, inclusiv la coadă zero. Parametrii se pot modifica, în limite validate. Durata fazei verzi se calculează la începutul fazei. Verdele se poate închide mai devreme doar la o comandă manuală sau, în modul „Senzori Arduino”, când sunt mașini numai pe axa cu roșu; și atunci trece prin galben și roșu total. Lungimea aproximativă este `Q × 6 metri` și reprezintă o estimare, nu o măsurătoare metrică directă.

Secvență: N–S verde → N–S galben (3 s) → roșu total (2 s) → E–V verde → E–V galben (3 s) → roșu total (2 s). Pe automat, limita superioară implicită de roșu pentru o axă este aproximativ 37 s (2 + 30 + 3 + 2), fără incidente. Ciclul durează 26–70 s. Simularea generează sosiri probabilistice (N 0,22 · S 0,18 · E 0,12 · V 0,10 vehicule/s) și descarcă aproximativ un vehicul la 2 s pe fiecare sens verde. Ratele sunt sub capacitatea intersecției, deci cozile oscilează în jurul unei valori medii (Nord ≈ 5–6 vehicule) în loc să crească până la limita de 99; testul automat verifică acest lucru pe 2 ore simulate.

În hardware, peste 5 s fără date sau o întârziere mare a ceasului duce la roșu total. Placa Arduino trece singură pe roșu total dacă nu primește comenzi 1,5 s (cablu USB scos, Node-RED oprit). După recuperare, se păstrează pauza de degajare. O cădere completă a alimentării sau blocarea sistemului de operare necesită protecții electrice externe; protecția software nu le înlocuiește.

## Control manual

Cardul „Control manual semafoare” din interfață are cinci comenzi:

| Buton | Efect |
|---|---|
| Automat | Revine la ciclul adaptiv |
| Roșu total | Toate direcțiile pe roșu, menținut |
| Avarie | Galben intermitent pe toate direcțiile (0,5 s aprins / 0,5 s stins), menținut |
| Verde N–S / Verde E–V | Verde menținut pe axa aleasă, cealaltă pe roșu |

Reguli de siguranță, verificate automat de un test cu 20.000 de pași și comenzi aleatoare:

- Un verde nu se întrerupe brusc: dacă axa verde nu mai este dorită, trece imediat pe galben (durata completă), apoi roșu total, apoi starea cerută.
- Un verde nou sau avaria pornesc numai după roșu total; ieșirea din avarie trece tot prin roșu total.
- Interblocarea N–S / E–V rămâne valabilă; un defect de senzori în modul hardware are prioritate și impune roșu total.
- Starea manuală se menține fără limită de timp (în interfață cifra devine „M”). La revenirea în Automat, faza curentă își continuă temporizarea normală.

Pe machetă, Arduino primește comanda de avarie și clipește singur galbenul pe ambele semafoare (0,5 s aprins / 0,5 s stins). Telefonul afișează „CONTROL MANUAL” prin variabila OPC UA `Manual`, dar doar citește; comenzile se dau din interfața web sau din API.

## Arduino Uno — montaj și rulare

Arhitectura este varianta Arduino–PC–Telefon din cerință: Arduino Uno citește senzorii și aprinde LED-urile, iar logica rămâne în Node-RED pe PC. Placa se conectează prin cablul USB, care o și alimentează. În flux, nodurile `serial in` / `serial out` (modulul `node-red-node-serialport`) integrează placa direct în Node-RED.

```text
 4 senzori IR ─► Arduino Uno ─USB serial─► Node-RED pe PC (controler, OPC UA, interfață) ─OPC UA─► telefon
    20 LED-uri ◄─────────────────────────── comenzi L,ns,ew
```

Necesar: Arduino Uno și cablu USB, 4 senzori IR FC-51 (câte 1 pe fiecare direcție), 20 de LED-uri (pe fiecare direcție, un semafor roșu/galben/verde pentru mașini și unul roșu/verde pentru pietoni), 20 de rezistoare de 220 Ω, două breadboarduri și fire. Uno lucrează la 5 V, deci modulele IR obișnuite se leagă direct, fără adaptor de nivel. Nu alimenta lămpi de putere direct din pinii plăcii.

| Funcție | Pin Arduino Uno |
|---|---|
| Senzor Vest | D2 |
| Senzor Est | D3 |
| Senzor Nord | D5 |
| Senzor Sud | D4 |
| LED Nord + Sud roșu/galben/verde (breadboardul 1) | D6, D7, D8 |
| LED Est + Vest roșu/galben/verde (breadboardul 2) | D9, D10, D11 |
| Pietoni Vest + Est roșu/verde (traversează drumul Est–Vest) | D12, D13 |
| Pietoni Nord + Sud roșu/verde (traversează drumul Nord–Sud) | A0, A1 |

Senzorii sunt montați cu axele inversate față de etichetele din programul plăcii (`SENSOR_PINS`): placa îi raportează în ordinea D2, D3, D5, D4, iar `arduino.js` îi reasociază la Vest, Est, Nord, Sud, fără reprogramarea plăcii.

Semafoarele de pietoni au doar roșu și verde, iar fiecare pereche are aceleași culori (pini comuni). Pietonii merg pe lângă mașinile care au verde și nu traversează niciodată un drum cu verde la mașini:
- pietonii **Vest + Est** traversează drumul Est–Vest: verde doar în faza verde Nord–Sud, intermitent cât Nord–Sud are galben;
- pietonii **Nord + Sud** traversează drumul Nord–Sud: verde doar în faza verde Est–Vest, intermitent cât Est–Vest are galben.

Verdele intermitent durează exact cât galbenul mașinilor (implicit 3 s) și anunță roșul; drumul traversat are roșu în tot acest timp. La roșu total, defect sau fără comenzi toți pietonii au roșu, iar în avarie sunt stinși. Arduino calculează singur culoarea pietonilor din comanda pentru mașini (tabelul `PEDESTRIANS` din program).

Fiecare pin de LED aprinde două LED-uri în paralel (semafoarele celor două direcții de pe aceeași axă), fiecare cu rezistorul lui de 220 Ω. Fiecare breadboard primește 5V și GND de la Arduino.

- D0 și D1 rămân libere: sunt legătura USB cu PC-ul.
- LED: pin → rezistor → piciorul lung (anod); piciorul scurt (catod) → GND.
- Senzorii sunt module FC-51 (pini OUT, GND, VCC): OUT → pinul din tabel, GND → GND comun, VCC → 5V. Ieșirea este activă pe LOW (LED-ul de obstacol de pe modul se aprinde la detecție); programul folosește și pull-up intern. Pentru senzori activi pe HIGH schimbă `SENSOR_ACTIVE` din program.
- Alimentare: un FC-51 consumă ~40 mA la 5 V, deci 4 module ≈ 0,16 A; cu placa și LED-urile, totalul este ≈ 0,25 A, sub limita de 0,5 A a portului USB. Merge din pinul 5V al plăcii, dar dacă placa se resetează sau senzorii dau citiri instabile, alimentează senzorii dintr-o sursă separată de 5 V (minimum 1 A) și leagă GND-ul sursei de GND-ul plăcii. Nu lega 5V-ul sursei externe la pinul 5V al plăcii.
- Reglaj: rotește potențiometrul albastru până când LED-ul de obstacol se aprinde doar când mașinuța este în dreptul senzorului (distanța utilă este de câțiva cm). Mașinuțele negre sau lucioase reflectă slab infraroșul; dacă nu sunt detectate, lipește bandă albă pe partea văzută de senzor.

Așază senzorul fiecărei direcții în amonte față de linia de oprire (de exemplu la 6 cm pe machetă). Un senzor arată doar dacă pe direcția lui este o mașină sau nu (`VEHICLES_PER_ZONE`, implicit 1 mașină pe senzor ocupat).

În modul „Senzori Arduino” (și pe automat), semafoarele urmează senzorii:
- mașină doar pe axa cu roșu, niciuna pe axa cu verde → verdele se închide imediat, prin galben (3 s) și roșu total (2 s);
- după roșu total, verdele merge la axa care are mașini, dacă cealaltă nu are;
- mașini pe ambele axe sau pe niciuna → ciclul merge după timpii stabiliți: fiecare verde durează „Verde minim” (implicit 8 s).

Controlul manual are prioritate față de senzori. În simulare, durata verdelui se adaptează în continuare după lungimea cozilor.

Pași:

1. Deschide `hardware/arduino_uno/arduino_uno.ino` în Arduino IDE, alege placa „Arduino Uno” și portul ei (Tools → Port), apoi apasă Upload.
2. Închide Serial Monitor din Arduino IDE: portul poate fi folosit de un singur program.
3. Pornește proiectul cu `npm start`. Portul se alege după sistemul de operare: pe Windows se folosește `COM3` (constanta `WINDOWS_ARDUINO_PORT` din `settings.js`), iar pe macOS/Linux Node-RED găsește singur placa (Arduino original sau clonă cu CH340). Portul folosit apare în terminal. Pentru alt port, setează portul manual: `$env:ARDUINO_PORT='COM5'; npm.cmd start`.
4. În interfață, „Configurare și hardware” → „Senzori Arduino” pentru ca senzorii să comande cozile. În modul Simulare, LED-urile machetei urmăresc simularea, deci macheta se poate prezenta și fără senzori montați.

Protocolul serial (115200 baud) este descris în `arduino.js`: placa trimite `Q,n,s,e,w` de 4 ori pe secundă, iar Node-RED răspunde cu `L,ns,ew` (R/Y/G pentru fiecare axă, `L,F,F` pentru avarie). Protecții pe placă: o comandă care ar da verde sau galben pe ambele axe este refuzată, iar fără comenzi valide 1,5 s semafoarele trec pe roșu total. În modul „Senzori Arduino”, dacă placa nu mai trimite date 5 s, controlerul trece și el pe roșu total.

## Aplicația Node-RED pentru telefon

Cerința 4 cere o aplicație Node-RED pe Android/iOS care citește datele semaforului. Folderul `telefon/` este o a doua instanță Node-RED, separată de controler:

```text
server OPC UA (PC, port 4840) ──OPC UA──► Node-RED pe telefon ──► Dashboard 2.0 în browserul telefonului
```

- Fluxul „Telefon · client OPC UA” citește o dată pe secundă, într-o singură cerere `readmultiple`, toate cele 23 de variabile din `opcua-variables.json`.
- Dashboard-ul (`/dashboard`) arată cele patru semafoare, faza și secundele rămase, câte un indicator pentru fiecare coadă, graficul lungimii coloanelor pe ultimele 5 minute și parametrii controlerului.
- Dacă nu mai sosesc date timp de 3 s, interfața afișează „DECONECTAT” în loc de valori vechi; clientul se reconectează singur când serverul revine.
- Telefonul doar citește. Comenzile se dau din interfața web a PC-ului (`/api/control`).

Pe PC (demonstrație, rulează în paralel cu `npm start`):

```sh
npm run start:telefon
# deschide http://127.0.0.1:1881/dashboard
```

Pe Android, cu [Termux](https://termux.dev) (instalat din F-Droid):

```sh
pkg update && pkg install nodejs-lts
# copiază folderul telefon/ pe telefon, apoi în el:
npm install
OPCUA_URL=opc.tcp://192.168.0.249:4840/UA/Traffic npm start
# în browserul telefonului: http://localhost:1881/dashboard
```

Înlocuiește `192.168.0.249` cu IP-ul PC-ului care rulează serverul OPC UA și permite portul TCP 4840 în firewall. Pe iOS nu există Node.js nativ; se poate folosi iSH (lent) sau varianta de rezervă: rulezi `npm run start:telefon` pe PC și deschizi `http://<IP-PC>:1881/dashboard` din Safari. Instalarea pe Android nu a fost verificată pe un telefon real; fluxul a fost testat pe PC, inclusiv deconectarea și reconectarea serverului.

Pentru modificarea dashboard-ului poți edita fluxul în editorul instanței de telefon (`/red`) sau în `telefon/build-flows.js` urmat de `npm run build:telefon`.

Programul Arduino a fost compilat pentru Uno, iar protocolul serial are teste automate. Versiunea curentă, cu verde intermitent la pietoni, a fost verificată și într-o simulare a plăcii, dar nu a fost încă încărcată pe placa reală (test planificat pentru ianuarie 2027). Cablajul trebuie verificat pe machetă înaintea prezentării.

## API și OPC UA

- `GET /api/state`: starea curentă, cozi, lumini, pietoni, durate și istoric. `pedestriansBlink` este `true` cât verdele pietonilor clipește; în `pedestrians` culoarea rămâne `green`.
- `POST /api/control`: corp de exemplu `{"action":"queues","queues":{"N":20,"S":16,"E":3,"W":2}}`.
- Mod: `{"action":"mode","mode":"hardware"}` sau `simulation`.
- Configurare: `{"action":"config","config":{"minGreen":8,"maxGreen":30}}`.
- Control manual: `{"action":"manual","target":"flash"}`; `target` este `auto`, `allRed`, `flash`, `NS` sau `EW`.
- `POST /api/sensors`: `{"queues":{"N":3,"S":2,"E":1,"W":0}}`, doar în modul hardware. Intrare alternativă prin HTTP (folosită de testul de integrare); Arduino trimite datele prin portul serial.

Într-un client OPC UA (de exemplu UaExpert): conectează endpoint-ul, alege None/Anonymous și citește `ns=1;s=QueueN`, `ns=1;s=Phase`, `ns=1;s=Remaining` etc. Lista completă are 23 de variabile în `opcua-variables.json`. Valorile se publică o dată pe secundă; inițializarea durează câteva secunde. Portul se poate schimba cu variabila de mediu `OPCUA_PORT` (implicit 4840). Parametrii sunt expuși pentru citire. `Manual` arată comanda manuală activă (`auto`, `allRed`, `flash`, `NS`, `EW`); în avarie `LightN`…`LightW` alternează între `yellow` și `off`, iar `Remaining` este 0 cât timp o stare manuală este menținută. Persistența configurației între reporniri nu este implementată: se reiau valorile implicite.

## Verificare

```sh
npm test
# Cu Node-RED pornit; comută temporar în hardware și apoi revine la simulare:
npm run test:integration
```

Testele verifică 10.000 de pași fără faze conflictuale, protocolul serial Arduino (validarea liniilor, scalarea pe zone, nicio comandă conflictuală în 20.000 de pași), intervalele galben/roșu, regulile pietonilor (inclusiv verdele intermitent exact cât galbenul), limitele adaptării, stabilitatea simulării pe 2 ore, validarea datelor, recuperarea după timeout, comenzile HTTP și citirea reală a tuturor variabilelor OPC UA. Dacă instanța principală rulează pe alte porturi, setează `PORT` și `OPCUA_PORT` înainte de `npm run test:integration`. Nu rula testul de integrare pe un montaj care deservește trafic real.

Instalarea npm a raportat 19 vulnerabilități în dependențe (5 moderate, 14 high); proiectul este livrat ca demonstrație locală. Rulează `npm audit` înaintea unei utilizări în alt context; actualizările dependențelor necesită retestare.

Surse tehnice: https://nodered.org/docs/ și https://github.com/mikakaraila/node-red-contrib-opcua .

## Interfața React

Folderul `web/` conține interfața web principală, scrisă cu React și TypeScript, cu aceleași funcții ca pagina veche de la `/vechi`. Node-RED o servește la `/app`, iar `/` duce automat acolo; build-ul se află în `web/dist/`. El este inclus în proiect, deci pentru folosire ajung `npm ci` și `npm start`.

Pentru modificarea ei:

```sh
npm --prefix web ci     # o singură dată
npm start               # serverul, într-un terminal
npm run dev:web         # în alt terminal; deschide http://localhost:5173/app/
npm run build:web       # verifică tipurile și reface web/dist/
```

- Rulează `npm run build:web` înainte de commit și comite `web/dist/` împreună cu sursele; altfel `/app` rămâne la versiunea veche.
- `dev:web` trimite comenzile către serverul de pe portul 1880. Dacă placa Arduino este conectată, macheta reacționează. Pentru lucru fără machetă, folosește un server separat:

  ```sh
  ARDUINO_PORT=ARDUINO_NECONECTAT PORT=1890 OPCUA_PORT=4850 npm start
  API_TARGET=http://127.0.0.1:1890 npm run dev:web    # în alt terminal
  ```

- Tema (culorile) este comună cu pagina veche și se află în `public/tailwind.src.css`. După modificarea ei, rulează atât `npm run build:css`, cât și `npm run build:web`.
- Forma datelor de la server este descrisă în `web/src/types.ts`. Dacă se schimbă `snapshot()` din `controller.js`, trebuie actualizat și acest fișier; nu există un test care să le compare.

## Aplicația Android

Aplicație nativă (Kotlin, Jetpack Compose) în folderul `android/`. Face aceleași lucruri ca interfața web: arată semafoarele, faza și secundele rămase, senzorii sau cozile și graficul, și trimite comenzile (control manual, mod Simulare / Senzori Arduino, scenarii, verde minim/maxim) către `/api/state` și `/api/control`.

- Fișierul de instalare: `Intersectie.apk` (în folderul proiectului). Pe telefon trebuie permisă instalarea din surse necunoscute.
- La prima pornire, apasă rotița și scrie adresa PC-ului, de exemplu `192.168.1.20:1880`. Telefonul și PC-ul trebuie să fie în aceeași rețea Wi-Fi.
- Prin cablul USB (cu depanare USB activată) merge adresa implicită `127.0.0.1:1880` după comanda `adb reverse tcp:1880 tcp:1880` pe PC.
- Reconstruire: în `android/`, `./gradlew assembleDebug` (necesită JDK 17 și Android SDK); APK-ul apare în `android/app/build/outputs/apk/debug/`.

## Aplicația iOS

Aplicație nativă (Swift, SwiftUI, iOS 16+) în folderul `ios/`, cu aceleași ecrane și comenzi ca aplicația Android, pe aceeași API (`/api/state`, `/api/control`).

- Necesită Xcode (gratuit, din App Store). Deschide `ios/Intersectie.xcodeproj`.
- Target `Intersectie` → Signing & Capabilities → Team: alege contul tău Apple (merge și un cont gratuit, „Personal Team”). Dacă identificatorul `ro.smioti.intersectie` e respins, schimbă-l în ceva unic.
- Conectează iPhone-ul prin cablu, selectează-l sus în Xcode și apasă Run (⌘R). Pe iPhone: activează Developer Mode (Settings → Privacy & Security) și, cu cont gratuit, aprobă dezvoltatorul în Settings → General → VPN & Device Management. Cu cont gratuit aplicația expiră după 7 zile și trebuie reinstalată din Xcode.
- La prima pornire, permite accesul la „Rețeaua locală”, apoi apasă rotița și scrie adresa Mac-ului, de exemplu `192.168.1.20:1880` (aceeași rețea Wi-Fi) sau IP-ul Tailscale al Mac-ului.
