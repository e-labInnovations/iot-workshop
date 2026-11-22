/*
 * Lab 3: Connect to Wi-Fi
 * Join the workshop Wi-Fi, print IP and signal strength, reconnect if dropped.
 * ESP32 supports 2.4 GHz Wi-Fi only.
 */

#include <WiFi.h>

// ====== EDIT ME ======
#define WIFI_SSID  "IoT-Workshop"
#define WIFI_PASS  "change-me"
// =====================

const char* statusText(wl_status_t s) {
  switch (s) {
    case WL_IDLE_STATUS:     return "idle";
    case WL_NO_SSID_AVAIL:   return "SSID not found (wrong name, or 5 GHz only?)";
    case WL_CONNECTED:       return "connected";
    case WL_CONNECT_FAILED:  return "connect failed (wrong password?)";
    case WL_CONNECTION_LOST: return "connection lost";
    case WL_DISCONNECTED:    return "disconnected";
    default:                 return "unknown";
  }
}

void connectWiFi() {
  Serial.printf("Connecting to \"%s\"", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("Connected! IP: %s  RSSI: %d dBm  MAC: %s\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI(), WiFi.macAddress().c_str());
  } else {
    Serial.printf("Failed: %s\n", statusText(WiFi.status()));
  }
}

void scanNetworks() {
  Serial.println("Scanning nearby networks...");
  int n = WiFi.scanNetworks();
  for (int i = 0; i < n; i++) {
    Serial.printf("  %2d. %-24s %4d dBm  ch %d\n", i + 1, WiFi.SSID(i).c_str(), WiFi.RSSI(i), WiFi.channel(i));
  }
  WiFi.scanDelete();
}

void setup() {
  Serial.begin(115200);
  delay(500);
  WiFi.mode(WIFI_STA);
  scanNetworks();
  connectWiFi();
}

void loop() {
  static unsigned long lastCheck = 0;
  if (millis() - lastCheck > 10000) {
    lastCheck = millis();
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("Wi-Fi dropped, reconnecting...");
      connectWiFi();
    } else {
      Serial.printf("Still connected, RSSI %d dBm\n", WiFi.RSSI());
    }
  }
}

/*
 * RSSI guide: -30 to -60 dBm great, -60 to -70 OK, below -80 unreliable.
 * Try this: walk away from the router and watch the RSSI drop.
 */
