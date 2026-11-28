// Lab 2: List the Wi-Fi networks around you

#include <WiFi.h>

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
}

void loop() {
  Serial.println("Scanning...");
  int count = WiFi.scanNetworks();

  for (int i = 0; i < count; i++) {
    Serial.print(WiFi.SSID(i));
    Serial.print("   ");
    Serial.print(WiFi.RSSI(i));   // signal: -30 great ... -90 very weak
    Serial.println(" dBm");
  }

  Serial.println();
  delay(5000);
}
