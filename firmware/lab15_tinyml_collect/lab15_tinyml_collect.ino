// Lab 15 (part 1): Stream the light sensor to the TinyML trainer
//
// Prints one light reading 20 times a second. Open the trainer page
// (utils.elabins.com/iot-workshop/tinyml/) in Chrome or Edge and press Connect.
// Close the Arduino Serial Monitor first: only one program can use the port.
//
// Wiring: LDR from 3V3 to GPIO 34, 10 kΩ from GPIO 34 to GND (see docs/hardware.md).

#define LDR_PIN 34

void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.println(analogRead(LDR_PIN));   // 0 (dark) to 4095 (bright)
  delay(50);                             // 20 readings per second
}
