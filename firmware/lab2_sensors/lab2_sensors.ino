/*
 * Lab 2: Read sensors
 * DHT11/DHT22 (temperature + humidity), LDR (light) and a push button.
 * No delay() in loop(): we use millis() so the button stays responsive.
 *
 * Library: "DHT sensor library" by Adafruit (+ "Adafruit Unified Sensor")
 * Wiring:  see docs/hardware.md
 */

#include <DHT.h>

#define DHT_PIN     4
#define DHT_TYPE    DHT11   // change to DHT22 if you have the white sensor
#define LDR_PIN     34      // ADC1 pin: ADC2 pins stop working once Wi-Fi is on
#define BUTTON_PIN  19      // button to GND, internal pull-up
#define LED_PIN     2

const unsigned long READ_EVERY_MS = 2000;

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastRead = 0;
int lastButton = HIGH;
unsigned long lastButtonChange = 0;

int readLightPercent() {
  int raw = analogRead(LDR_PIN);        // 0..4095 (12-bit)
  return map(raw, 0, 4095, 0, 100);     // more light = higher value (see wiring)
}

void setup() {
  Serial.begin(115200);
  delay(500);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  dht.begin();
  Serial.println("\nLab 2: sensors ready");
}

void loop() {
  unsigned long now = millis();

  // Button: print on press, with 50 ms debounce
  int b = digitalRead(BUTTON_PIN);
  if (b != lastButton && now - lastButtonChange > 50) {
    lastButtonChange = now;
    lastButton = b;
    if (b == LOW) {
      Serial.println("Button pressed!");
      digitalWrite(LED_PIN, !digitalRead(LED_PIN));  // toggle LED
    }
  }

  // Sensors: every READ_EVERY_MS (DHT11 can't be read faster than ~1 s)
  if (now - lastRead >= READ_EVERY_MS) {
    lastRead = now;
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    int light = readLightPercent();

    if (isnan(t) || isnan(h)) {
      Serial.println("DHT read failed: check wiring and DHT_TYPE");
    } else {
      Serial.printf("Temp: %.1f C  Humidity: %.1f %%  Light: %d %%\n", t, h, light);
    }
  }
}

/*
 * Try this:
 *  1. Cover the LDR with your hand. Does the light value go down?
 *  2. Turn the LED on automatically when light < 30 %.
 *  3. Print the Serial Plotter format: "temp:28.5,hum:60,light:45"
 */
