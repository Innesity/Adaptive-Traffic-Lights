// TOȚI PINII APRINȘI — Arduino Uno.
// Pune pe HIGH, permanent, toți cei 20 de pini: D0–D13 și A0–A5 (A0–A5 ca ieșiri digitale).
//
// ATENȚIE:
// - D0/D1 sunt pinii USB (RX/TX). Cât timp rulează programul nu poți folosi Serial Monitor.
//   Upload-ul funcționează în continuare.
// - Fiecare LED are nevoie de rezistorul lui (220 Ω – 1 kΩ). Placa suportă în total ~200 mA
//   pe toți pinii; cu 20 de LED-uri la 220 Ω treci peste limită, așa că folosește 1 kΩ.
// - Nu încărca programul cu senzorii IR legați pe D2–D5: pinii ar forța ieșirile senzorilor.

void setup() {
  for (uint8_t pin = 0; pin <= 19; pin++) {  // 0–13 = D0–D13, 14–19 = A0–A5
    pinMode(pin, OUTPUT);
    digitalWrite(pin, HIGH);
  }
}

void loop() {
  // Nimic: pinii rămân aprinși.
}
