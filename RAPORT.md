# Intersecție semaforizată adaptivă cu integrare IoT

## 1. Obiectiv

Realizarea unei machete software/hardware care estimează lungimea coloanelor de vehicule și adaptează timpul verde. Proiectul 4 este realizat în Node-RED, expune date prin server OPC UA și oferă vizualizare de pe telefon.

## 2. Arhitectură

```text
 4 senzori IR → Arduino Uno → USB serial (Q,n,s,e,w) → Node-RED pe PC
      6 LED-uri ← Arduino Uno ← USB serial (L,ns,ew) ← controler adaptiv
                                                         │
   Node-RED pe telefon (client OPC UA) ← server OPC UA ← telemetrie
            │                                            │
   Dashboard 2.0 pe telefon            Android/iOS ← Wi-Fi / HTTP ← interfață web
```

Telefonul rulează propria instanță Node-RED (folderul `telefon/`), care citește prin OPC UA toate cele 23 de variabile și le afișează în Dashboard 2.0. Astfel serverul OPC UA nu este doar expus, ci și consumat de aplicația mobilă.

S-a ales varianta Arduino–PC–Telefon permisă de cerință: Arduino Uno face achiziția și comanda LED-urilor, iar placa este integrată direct în fluxul Node-RED prin nodurile `serial in` / `serial out`. Arduino verifică și el interblocarea și trece singur pe roșu total dacă legătura cu PC-ul se întrerupe.

În modul Simulare, senzorii sunt înlocuiți de un generator de trafic, iar LED-urile machetei urmăresc simularea. Controlerul este același în ambele moduri. Fluxul Node-RED conține ceasul de o secundă, funcția de control, publicarea OPC UA și rutele HTTP. Codul controlerului este separat pentru testare automată și reutilizare.

## 3. Achiziția și estimarea cozilor

Fiecare direcție are doi senzori IR de obstacol (FC-51, 8 în total) plasați la distanțe cunoscute. Ultimul senzor ocupat indică numărul estimat de poziții de vehicul ocupate. Metoda presupune o coadă compactă; nu detectează fidel spațiile libere intermediare și nu distinge o coadă mai lungă decât zona instrumentată. Macheta este la scară: fiecare zonă de senzor reprezintă 8 vehicule reale (configurabil), astfel încât cozile măsurate (0/8/16 vehicule) dau verde minim, intermediar și maxim (8/16/30 s). Lungimea echivalentă se calculează cu 6 metri per vehicul. Pentru extindere se pot adăuga senzori sau o cameră cu numărare de vehicule, păstrând același contract API.

## 4. Strategia de control

Timpul verde este proporțional cu cea mai mare coadă de pe axa care urmează să fie deservită, limitat între un minim și un maxim. Cu N=20, S=16, E=3, V=2 se obțin 30 s pentru N–S și 8 s pentru E–V. Formula se recalculează la începutul fiecărei faze. Alternanța obligatorie împiedică blocarea pe termen nelimitat a unei axe cu trafic redus.

Interblocarea rezultă dintr-o singură mașină de stări: numai una dintre axe poate fi verde/galben. Tranzițiile trec obligatoriu prin galben și roșu total. Pierderea senzorilor este un defect explicit afișat în interfață și publicat prin OPC UA.

Operatorul poate prelua controlul manual: roșu total, avarie (galben intermitent pe toate direcțiile) sau verde menținut pe o axă. Comanda manuală nu ocolește mașina de stări: un verde nedorit se închide prin galben complet și roșu total, iar starea cerută începe abia după roșu total. Un test automat cu 20.000 de pași și comenzi manuale aleatoare verifică lipsa conflictelor, durata integrală a galbenului și faptul că apar doar tranziții permise. Comanda activă este publicată prin variabila OPC UA `Manual`.

## 5. Corespondența cu cerințele

| Cerință | Implementare | Stadiu |
|---|---|---|
| Software Node-RED și OPC UA | Flux și modul node-red-contrib-opcua, 23 de variabile | Instalat și testat pe PC |
| Hardware IoT (varianta Arduino–PC–Telefon) | Arduino Uno integrat în Node-RED prin port serial; program cu protecții locale și tabel de conexiuni | Program compilat pentru Uno și protocol testat automat; neîncărcat încă pe placă |
| Comunicație la distanță | USB serial (Arduino–PC), Wi-Fi cu HTTP și OPC UA (PC–telefon) | Test local; telefonul necesită aceeași rețea |
| Android sau iOS | Aplicație Node-RED pe telefon: client OPC UA + Dashboard 2.0; plus interfață web responsive | Testată pe PC, inclusiv deconectare/reconectare; instalarea în Termux neverificată pe telefon real |
| Măsurare cozi și adaptare | Simulare + senzori discreți, algoritm limitat min/max | Logică testată automat |

## 6. Demonstrație de 5 minute

1. Deschide interfața și explică cele patru cozi, temporizatorul și cele două axe.
2. Selectează „Aglomerat N–S”. Observă că verdele estimat N–S crește până la 30 s.
3. Selectează „Aglomerat E–V”; schimbarea se aplică la începutul următoarei faze corespunzătoare. Apoi, în „Control manual semafoare”, apasă „Avarie” (observă galben → roșu total → galben intermitent), „Verde E–V” și „Automat”.
4. Deschide editorul la `/red/` și urmărește legătura dintre ceas, controler și serverul OPC UA.
5. Pornește aplicația de telefon (`npm run start:telefon` sau Termux) și arată Dashboard-ul la `/dashboard`: aceleași cozi și faze, citite prin OPC UA. Oprește serverul principal pentru a arăta mesajul „DECONECTAT”, apoi repornește-l.
6. Rulează `npm run test:integration`: sunt citite efectiv 23 de variabile prin OPC UA, apoi se verifică trecerea pe roșu la lipsa datelor. Testul revine la simulare.
7. Pentru machetă: conectează Arduino prin USB, selectează „Senzori Arduino”, ocupă succesiv senzorii unei direcții și urmărește coada (8/16 vehicule, verde 16/30 s). Scoate cablul USB pentru a demonstra protecția locală: semafoarele trec pe roșu total în 1,5 s.

## 7. Rezultate și limite

Testele logice verifică lipsa suprapunerilor pe 10.000 de pași, temporizările de tranziție, faptul că simularea rămâne stabilă (cozile nu cresc nelimitat) pe 2 ore și că protocolul serial nu trimite niciodată către Arduino o comandă conflictuală. Testul de integrare verifică HTTP și OPC UA prin clienți reali. Aceste teste nu demonstrează funcționarea electrică a unei plăci neconectate și nu constituie certificare de siguranță. Modelul nu include pietoni, viraje conflictuale, optimizare coordonată între intersecții sau validare metrologică a senzorilor. Performanța față de un control cu timpi ficși nu a fost măsurată experimental; nu se afirmă o reducere procentuală a așteptării.

## 8. Concluzie

Soluția demonstrează lanțul complet de achiziție, decizie, comandă și vizualizare IoT într-o implementare reproductibilă. Separarea achiziției hardware de algoritm permite demonstrarea imediată pe PC și conectarea machetei cu Arduino Uno fără modificarea controlerului.
