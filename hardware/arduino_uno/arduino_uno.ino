// Proiect 4 — Intersecție semaforizată: Arduino Uno conectat prin USB la PC-ul cu Node-RED.
// 4 senzori IR (câte 1 pe fiecare direcție) + două semafoare (axa Nord–Sud și axa Est–Vest)
// + semafoare de pietoni (roșu/verde), calculate pe placă din culoarea mașinilor.
// Fiecare pin de LED comandă două LED-uri în paralel (fiecare cu rezistorul lui de 220 Ω):
// pinii 6–8 aprind semafoarele Nord și Sud (breadboardul 1), pinii 9–11 pe Est și Vest (breadboardul 2).
//
// Protocol serial (115200 baud, linii terminate cu \n):
//   Arduino → PC, la 250 ms:  Q,n,s,e,w   senzorul fiecărei direcții: 0 = liber, 1 = ocupat
//   PC → Arduino:             L,ns,ew     culoarea axelor: R (roșu), Y (galben), G (verde); L,F,F = avarie
//
// Protecții locale: o comandă care ar da verde/galben pe ambele axe este refuzată (roșu total),
// iar fără comenzi valide timp de 1,5 s (cablu scos, Node-RED oprit) semafoarele trec pe roșu total.
// D0/D1 rămân libere: sunt folosite de legătura USB.
// D12, D13: semafoarele de pietoni Vest și Est; A0, A1: semafoarele de pietoni Nord și Sud (fiecare pereche în paralel).

// Senzori: câte unul pe fiecare direcție.
const uint8_t SENSORS_PER_DIRECTION = 1;
const uint8_t SENSOR_PINS[4][SENSORS_PER_DIRECTION] = {
  {2},  // Nord
  {3},  // Sud
  {5},  // Est
  {4},  // Vest
};
// Senzorii folosiți sunt module IR FC-51 (comparator LM393): ieșirea OUT trece pe LOW când detectează un obiect.
// Dacă senzorii tăi dau HIGH la detecție, schimbă în HIGH.
const uint8_t SENSOR_ACTIVE = LOW;

// LED-uri: roșu, galben, verde.
const uint8_t NS_LEDS[3] = {6, 7, 8};    // mașini Nord + Sud
const uint8_t EW_LEDS[3] = {9, 10, 11};  // mașini Est + Vest

// Semafoare de pietoni: pin roșu, pin verde și axa de mașini pe care o taie trecerea.
// Pietonii au verde cât axa tăiată are roșu și cealaltă axă are verde; cât cealaltă axă are galben,
// verdele lor clipește (urmează roșu); în rest, roșu.
// În avarie (galben intermitent la mașini) semafoarele de pietoni sunt stinse.
// Pentru un semafor nou de pietoni adaugă o linie aici.
struct PedestrianSignal {
  uint8_t redPin;
  uint8_t greenPin;
  char crossesAxis;  // 'E' = traversează drumul Est–Vest, 'N' = traversează drumul Nord–Sud
};
const PedestrianSignal PEDESTRIANS[] = {
  {12, 13, 'E'},  // Vest + Est (aceiași pini): traversează drumul Est–Vest → verde în timpul verdelui Nord–Sud
  {A0, A1, 'N'},  // Nord + Sud (aceiași pini): traversează drumul Nord–Sud → verde în timpul verdelui Est–Vest
};
const uint8_t PEDESTRIAN_COUNT = sizeof(PEDESTRIANS) / sizeof(PEDESTRIANS[0]);

const unsigned long SEND_INTERVAL_MS = 250;
const unsigned long COMMAND_TIMEOUT_MS = 1500;
const unsigned long FLASH_HALF_PERIOD_MS = 500;  // galben de avarie și verde intermitent la pietoni

char rxLine[16];
uint8_t rxLength = 0;
unsigned long lastSend = 0;
unsigned long lastCommand = 0;
bool commandReceived = false;
bool flashMode = false;
// Starea fiecărei perechi de pietoni: 'R' = roșu, 'G' = verde, 'B' = verde intermitent.
char pedestrianState[PEDESTRIAN_COUNT];

void setAxis(const uint8_t leds[3], char color) {
  digitalWrite(leds[0], color == 'R' ? HIGH : LOW);
  digitalWrite(leds[1], color == 'Y' ? HIGH : LOW);
  digitalWrite(leds[2], color == 'G' ? HIGH : LOW);
}

// Verde: drumul traversat are roșu și celălalt are verde. Intermitent: celălalt a trecut pe galben.
// Intermitentul vine doar după verde: dacă pietonii aveau roșu (de ex. placa a pornit în timpul galbenului), rămân pe roșu.
char nextPedestrianState(uint8_t i, char ns, char ew) {
  char crossed = PEDESTRIANS[i].crossesAxis == 'E' ? ew : ns;
  char parallel = PEDESTRIANS[i].crossesAxis == 'E' ? ns : ew;
  if (crossed == 'R' && parallel == 'G') return 'G';
  if (crossed == 'R' && parallel == 'Y' && pedestrianState[i] != 'R') return 'B';
  return 'R';
}

void setPedestrian(const PedestrianSignal& p, bool red, bool green) {
  digitalWrite(p.redPin, red ? HIGH : LOW);
  digitalWrite(p.greenPin, green ? HIGH : LOW);
}

void pedestriansRed() {
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) {
    pedestrianState[i] = 'R';
    setPedestrian(PEDESTRIANS[i], true, false);
  }
}

void allRed() {
  flashMode = false;
  pedestriansRed();
  setAxis(NS_LEDS, 'R');
  setAxis(EW_LEDS, 'R');
}

bool isColor(char c) {
  return c == 'R' || c == 'Y' || c == 'G';
}

// Interblocare: cel puțin o axă pe roșu, sau avarie pe ambele axe.
bool isSafe(char ns, char ew) {
  if (ns == 'F' && ew == 'F') return true;
  return (ns == 'R' && isColor(ew)) || (ew == 'R' && isColor(ns));
}

void applyCommand(char ns, char ew) {
  if (!isSafe(ns, ew)) {
    allRed();
    return;
  }
  lastCommand = millis();
  commandReceived = true;
  if (ns == 'F') {
    flashMode = true;
    for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) pedestrianState[i] = 'R';  // după avarie nu urmează intermitent
    return;
  }
  flashMode = false;
  // Întâi se stinge verdele pietonilor care nu mai au voie, apoi se schimbă mașinile,
  // iar verdele pietonilor se aprinde ultimul: nicio clipă cu pietoni și mașini în conflict.
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) {
    pedestrianState[i] = nextPedestrianState(i, ns, ew);
    if (pedestrianState[i] == 'R') setPedestrian(PEDESTRIANS[i], true, false);
  }
  // Axa care trece pe roșu se schimbă prima, ca să nu existe nicio clipă cu două axe permisive.
  if (ns == 'R') {
    setAxis(NS_LEDS, ns);
    setAxis(EW_LEDS, ew);
  } else {
    setAxis(EW_LEDS, ew);
    setAxis(NS_LEDS, ns);
  }
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) {
    if (pedestrianState[i] == 'G') setPedestrian(PEDESTRIANS[i], false, true);
  }
}

void handleLine(const char* line) {
  // Format așteptat: L,x,y
  if (strlen(line) == 5 && line[0] == 'L' && line[1] == ',' && line[3] == ',') {
    applyCommand(line[2], line[4]);
  }
}

void readSerial() {
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      rxLine[rxLength] = '\0';
      handleLine(rxLine);
      rxLength = 0;
    } else if (rxLength < sizeof(rxLine) - 1) {
      rxLine[rxLength++] = c;
    } else {
      rxLength = 0;  // linie prea lungă: o ignorăm
    }
  }
}

// Ultimul senzor ocupat dă lungimea cozii (presupune o coadă compactă).
uint8_t occupiedZones(uint8_t direction) {
  uint8_t zones = 0;
  for (uint8_t i = 0; i < SENSORS_PER_DIRECTION; i++) {
    if (digitalRead(SENSOR_PINS[direction][i]) == SENSOR_ACTIVE) zones = i + 1;
  }
  return zones;
}

void sendSensors() {
  Serial.print('Q');
  for (uint8_t d = 0; d < 4; d++) {
    Serial.print(',');
    Serial.print(occupiedZones(d));
  }
  Serial.print('\n');
}

void updateFlash() {
  bool on = (millis() / FLASH_HALF_PERIOD_MS) % 2 == 0;
  setAxis(NS_LEDS, on ? 'Y' : '-');
  setAxis(EW_LEDS, on ? 'Y' : '-');
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) setPedestrian(PEDESTRIANS[i], false, false);  // pietoni stinși
}

// Verdele intermitent al pietonilor: clipește local, între comenzile primite de la PC.
void updatePedestrianBlink() {
  bool on = (millis() / FLASH_HALF_PERIOD_MS) % 2 == 0;
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) {
    if (pedestrianState[i] == 'B') setPedestrian(PEDESTRIANS[i], false, on);
  }
}

void setup() {
  for (uint8_t d = 0; d < 4; d++) {
    for (uint8_t i = 0; i < SENSORS_PER_DIRECTION; i++) pinMode(SENSOR_PINS[d][i], INPUT_PULLUP);
  }
  for (uint8_t i = 0; i < 3; i++) {
    pinMode(NS_LEDS[i], OUTPUT);
    pinMode(EW_LEDS[i], OUTPUT);
  }
  for (uint8_t i = 0; i < PEDESTRIAN_COUNT; i++) {
    pinMode(PEDESTRIANS[i].redPin, OUTPUT);
    pinMode(PEDESTRIANS[i].greenPin, OUTPUT);
  }
  allRed();
  Serial.begin(115200);
}

void loop() {
  readSerial();

  unsigned long now = millis();
  if (now - lastSend >= SEND_INTERVAL_MS) {
    lastSend = now;
    sendSensors();
  }

  if (!commandReceived || now - lastCommand > COMMAND_TIMEOUT_MS) {
    allRed();
    commandReceived = false;
  } else if (flashMode) {
    updateFlash();
  } else {
    updatePedestrianBlink();
  }
}
