# Backup plan: Raspberry Pi, no internet needed

Use this if the venue has no usable internet, or EMQX/Render can't be reached on the day. Everything runs on a Raspberry Pi connected to **your own router**:

```
ESP32 ──Wi-Fi──▶ your router ◀──LAN── Raspberry Pi
                     ▲                 ├─ Mosquitto     :1883 (MQTT), :9001 (WebSocket)
              student laptops          └─ Node-RED ×10  :1801 ... :1810 (one per group)
```

The labs stay the same; only the broker settings change.

## Prepare (at home, with internet, T-1 week)

1. Raspberry Pi 4 or 5 (4 GB+), Raspberry Pi OS 64-bit, Docker installed:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER   # log out and back in
   ```
2. Copy the `backup/` folder of this repo to the Pi, then:
   ```bash
   cd backup
   docker compose build     # downloads Node-RED 5 + Dashboard 2.0 into a local image
   docker compose up -d
   docker compose ps        # all services "running"
   ```
3. Give the Pi a **fixed IP** on your router (DHCP reservation), e.g. `192.168.0.10`.
4. Test: open `http://192.168.0.10:1801` (g01's editor), import `node-red/starter-flow.json`, then set the broker as shown below and deploy.
5. Reboot the Pi and check that everything comes back by itself (`restart: unless-stopped`).

Each group's Node-RED keeps its flows in its own Docker volume. These editors have **no password**: fine on a closed workshop router, never on the internet.

## Switch over on the day

Labs 1 to 7 don't need the internet at all: run them as normal.

**Labs 8 and 9** (`lab08_http_post`, `lab09_http_led_poll`) use HTTPS. The Pi speaks plain HTTP, so change three lines:

```cpp
#define NODE_RED_URL  "http://192.168.0.10:1805"   // 18NN, NN = group number
WiFiClient client;                                // was: WiFiClientSecure client;
// client.setInsecure();                          // delete this line
```

**Lab 10** (`lab10_nodered_websocket`): plain WebSocket instead of `wss://`:

```cpp
#define NODE_RED_HOST  "192.168.0.10"
webSocket.begin(NODE_RED_HOST, 1805, "/ws/esp32");  // was: beginSSL(NODE_RED_HOST, 443, ...)
```

**Labs 11 and 12** (`lab11_mqtt_publish`, `lab12_mqtt_pubsub`): the Pi's broker instead of the public one:

```cpp
#define WIFI_SSID   "IoT-Workshop"                // your router
mqtt.setServer("192.168.0.10", 1883);            // was: "broker.emqx.io"
```

**Lab 13** (TLS + login) and **Lab 14** (AI) need the internet. Offline, explain them on the slides, or demo them from your own phone hotspot. **Lab 15** (TinyML) works fully offline once the trainer page is open: save it (Ctrl+S) on each laptop beforehand.

**Node-RED** (each group's editor at `http://<pi-ip>:18NN`, where NN = group number):

- Broker config: Server `mosquitto` (the Docker service name), Port `1883`, **Use TLS unticked**, no username.
- Dashboard: `http://<pi-ip>:18NN/dashboard`.

**Watching messages:** MQTTX (desktop) on `mqtt://<pi-ip>:1883`, or MQTTX web on `ws://<pi-ip>:9001`. Subscribe to `ws/#` to see every group.

## Partial outage: only port 8883 is blocked

If students' laptops have internet (so Render works) but the ESP32s can't reach EMQX on 8883, the quickest fix is still your own router on mobile data. If only **1883** is blocked, run Labs 11 and 12 with Lab 13's sketch pointed at `broker.emqx.io` (port 8883, any username works there). If that's impossible, run the whole session on the Pi: the labs are identical.

## Using EMQX instead of Mosquitto (optional)

On a Pi 4/5 you can swap Mosquitto for the open-source EMQX image to show students the same dashboard they use in the cloud (connected clients, topics, live traffic). Mosquitto is the default here because it is lighter, has no login, and has fewer moving parts on the day.
