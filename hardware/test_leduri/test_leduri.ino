// TEST LED-uri — Arduino Uno, macheta intersecției.
// Aprinde pe rând fiecare LED, apoi toate odată, apoi le clipește pe toate. Se repetă la nesfârșit.
// În Serial Monitor (115200 baud) apare numele LED-ului aprins, ca să vezi care nu merge.
//
// LED-uri testate:
//   D6, D7, D8     = semafoarele Nord și Sud (roșu, galben, verde) — breadboardul 1
//   D9, D10, D11   = semafoarele Est și Vest (roșu, galben, verde) — breadboardul 2
//   D13            = LED-ul „L” de pe placă
// Fiecare pin aprinde două LED-uri deodată (ambele semafoare ale axei).
// LED-urile TX/RX de pe placă clipesc singure când se trimite text pe serial; LED-ul ON stă mereu aprins.
// Pinii D2–D5 (senzorii IR) NU sunt atinși: rămân intrări, ca să nu forțăm ieșirile senzorilor.
//
// După test, încarcă la loc hardware/arduino_uno/arduino_uno.ino.

const uint8_t LED_PINS[] = {6, 7, 8, 9, 10, 11, LED_BUILTIN};
const char* LED_NAMES[] = {
  "N+S rosu (D6)", "N+S galben (D7)",  "N+S verde (D8)",
  "E+V rosu (D9)", "E+V galben (D10)", "E+V verde (D11)",
  "L pe placa (D13)",
};
const uint8_t LED_COUNT = sizeof(LED_PINS) / sizeof(LED_PINS[0]);

void setAll(uint8_t level) {
  for (uint8_t i = 0; i < LED_COUNT; i++) digitalWrite(LED_PINS[i], level);
}

void setup() {
  for (uint8_t i = 0; i < LED_COUNT; i++) pinMode(LED_PINS[i], OUTPUT);
  setAll(LOW);
  Serial.begin(115200);
  Serial.println(F("Test LED-uri pornit"));
}

void loop() {
  // 1. Pe rând, câte unul.
  for (uint8_t i = 0; i < LED_COUNT; i++) {
    Serial.print(F("Aprins: "));
    Serial.println(LED_NAMES[i]);
    digitalWrite(LED_PINS[i], HIGH);
    delay(700);
    digitalWrite(LED_PINS[i], LOW);
    delay(150);
  }

  // 2. Toate aprinse.
  Serial.println(F("Toate aprinse"));
  setAll(HIGH);
  delay(3000);

  // 3. Toate clipesc de 5 ori.
  Serial.println(F("Toate clipesc"));
  for (uint8_t k = 0; k < 5; k++) {
    setAll(LOW);
    delay(250);
    setAll(HIGH);
    delay(250);
  }
  setAll(LOW);
  delay(800);
}
