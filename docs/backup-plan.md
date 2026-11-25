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

**ESP32**, Lab 4 (`lab4_http_post`): point it at the group's Node-RED on the Pi. Plain `http://` works; the sketch picks a plain client for it.

```cpp
#define NODE_RED_URL  "http://192.168.0.10:1805"   // 18NN, NN = group number
```

Labs 5 and 6 (`lab5_mqtt_publish` / `lab6_two_way_control`, EDIT ME block):

```cpp
#define WIFI_SSID   "IoT-Workshop"      // your router
#define MQTT_HOST   "192.168.0.10"      // the Pi
#define MQTT_PORT   1883
#define USE_TLS     0                   // plain MQTT on the local network
```

`MQTT_USER` / `MQTT_PASS` can stay as they are; the backup broker ignores them.

Lab 7 (TLS + login) needs the internet. Offline, explain it on the slides and skip the hands-on part, or show it from your own phone hotspot.

**Node-RED** (each group's editor at `http://<pi-ip>:18NN`, where NN = group number):

- Broker config: Server `mosquitto` (the Docker service name), Port `1883`, **Use TLS unticked**, no username.
- Dashboard: `http://<pi-ip>:18NN/dashboard`.

**Watching messages:** MQTTX (desktop) on `mqtt://<pi-ip>:1883`, or MQTTX web on `ws://<pi-ip>:9001`. Subscribe to `ws/#` to see every group.

## Partial outage: only port 8883 is blocked

If students' laptops have internet (so Render works) but the ESP32s can't reach EMQX on 8883, the quickest fix is still your own router on mobile data. If only **1883** is blocked, run Labs 5 and 6 on `broker.emqx.io:8883` with `USE_TLS 1` (any username works there). If that's impossible, run the whole session on the Pi: the labs are identical.

## Using EMQX instead of Mosquitto (optional)

On a Pi 4/5 you can swap Mosquitto for the open-source EMQX image to show students the same dashboard they use in the cloud (connected clients, topics, live traffic). Mosquitto is the default here because it is lighter, has no login, and has fewer moving parts on the day.
