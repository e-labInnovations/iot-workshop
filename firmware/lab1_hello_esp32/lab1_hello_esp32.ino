/*
 * Lab 1: Hello ESP32
 * Blink the on-board LED and print chip info to the Serial Monitor.
 *
 * Board:  ESP32 Dev Module (Tools > Board > esp32 > ESP32 Dev Module)
 * Serial: 115200 baud
 */

const int LED_PIN = 2;  // on-board blue LED on most ESP32 DevKit V1 boards

void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(LED_PIN, OUTPUT);

  Serial.println();
  Serial.println("Hello from ESP32!");
  Serial.printf("Chip model : %s (rev %d.%d)\n", ESP.getChipModel(), ESP.getChipRevision() / 100, ESP.getChipRevision() % 100);
  Serial.printf("CPU        : %d cores @ %lu MHz\n", ESP.getChipCores(), (unsigned long)ESP.getCpuFreqMHz());
  Serial.printf("Flash      : %lu MB\n", (unsigned long)(ESP.getFlashChipSize() / (1024 * 1024)));
  Serial.printf("Free heap  : %lu bytes\n", (unsigned long)ESP.getFreeHeap());
  Serial.printf("Chip ID    : %012llX\n", ESP.getEfuseMac());
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED ON");
  delay(500);

  digitalWrite(LED_PIN, LOW);
  Serial.println("LED OFF");
  delay(500);
}

/*
 * Try this:
 *  1. Make it blink faster. What is the shortest delay you can still see?
 *  2. Blink "SOS" in Morse code (... --- ...).
 *  3. Print how long the board has been running, using millis().
 */
