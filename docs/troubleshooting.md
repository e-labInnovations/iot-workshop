# Troubleshooting

## Uploading

| Symptom | Fix |
|---|---|
| No port in **Tools → Port** | Try another cable (many are charge-only). Install the CP210x or CH340 driver ([student setup](student-setup.md#step-1-arduino-ide--esp32-each-programmer)). On Linux, add yourself to the `dialout` group. |
| `Failed to connect to ESP32: Timed out... Connecting.....` | Hold **BOOT**, click Upload, release when `Writing at 0x...` appears. Unplug anything on GPIO 0, 2, 12, 15. |
| `A fatal error occurred: ... port busy` / `Access denied` | Close the Serial Monitor (or the other app using the port), then upload. |
| Upload OK but Serial Monitor shows garbage | Set the baud rate to **115200**. |
| Board keeps resetting (`Brownout detector was triggered`) | Weak USB port or cable. Use a different port or a powered hub. |

## Sensors

| Symptom | Fix |
|---|---|
| `DHT read failed` / `"temperature":null` | Check VCC→3V3, GND, DATA→GPIO 4. Check `DHT_TYPE` (DHT11 blue, DHT22 white). Bare 4-pin sensors need a 10 kΩ pull-up from DATA to 3V3. |
| Light always 0 or always 100 | Check the divider: LDR between 3V3 and GPIO 34, 10 kΩ between GPIO 34 and GND. |
| Light reading works until Wi-Fi starts | You're on an ADC2 pin. Use GPIO 32 to 39. |
| Button does nothing / triggers by itself | Button legs on the same side are connected internally. Use **diagonally opposite** legs. |

## Wi-Fi

| Message | Fix |
|---|---|
| Endless dots, network missing from the Lab 2 scan | Wrong name (it's case-sensitive), or the network is 5 GHz only. ESP32 needs **2.4 GHz**. |
| Endless dots, network is in the scan | Check the password. If it worked a minute ago, press **EN** (reset): some routers briefly refuse a board that reconnects many times. Enterprise (username + password) and captive-portal networks don't work. |
| Connects, then drops | Weak signal (RSSI below -80 dBm). Move closer to the router. |

## Hotspot (Labs 3, 4, 5, 7)

| Symptom | Fix |
|---|---|
| Phone can't find `ESP32-gNN` | Check `AP_SSID` and that the upload finished. Password must be 8+ characters. |
| Joined, but http://192.168.4.1 won't open | The phone left the hotspot because it has no internet: choose *stay connected*, or turn off mobile data. |
| Lab 4: the second phone doesn't update | The **WebSockets** library isn't installed, or one phone is on a different network. |

## HTTP (Labs 8, 9)

| Serial Monitor says | Fix |
|---|---|
| `HTTP -1` (or another negative number) | Never got an answer. Check `NODE_RED_URL`: `https://<your-app>.onrender.com`, no trailing `/`, no `/red`. Open the same URL + `/api/sensors` in a browser to test. |
| Negative codes only for the first minute | Render was asleep and is waking up (up to about 50 s). It recovers by itself. |
| `HTTP 404` | The lab's flow isn't imported and deployed, or you changed the `http in` URL. Import `nodered-flow.json` from the sketch folder, **Deploy**, and watch the debug sidebar. |
| `DHT11 read failed, check the wiring` | See *Sensors* above. Nothing is posted until the DHT11 reads. |
| Lab 9: the LED never changes | Flip the dashboard switch, then wait for the next poll (5 s). `LED should be:` in the Serial Monitor shows what Node-RED answered. |

## WebSocket to Node-RED (Lab 10)

| Symptom | Fix |
|---|---|
| `WebSocket disconnected` forever | `NODE_RED_HOST` must be the name only (`g05-red.onrender.com`), no `https://`, no `/`. Lab 10's flow (or the starter flow) must be deployed: it has the `/ws/esp32` endpoint. |
| Connected, but the switch does nothing | Check the dashboard switch is the one in your own Node-RED, and that the flow was deployed after import. |

## MQTT (`state=` in the Serial Monitor)

Which settings belong to which lab: Labs 11 and 12 use `broker.emqx.io`, port `1883`, no login. Lab 13 uses your EMQX address, port `8883`, TLS, user `esp32`.


| state | Meaning | Fix |
|---|---|---|
| `-4` | Timeout | Broker unreachable. Check `MQTT_HOST`. |
| `-2` | Connect failed (network / TLS) | Wrong host or port; port **1883** or **8883** blocked by the network; in Lab 13, a wrong `MQTT_HOST` or a missing `ca_cert.h` next to the sketch. For a quick test replace `net.setCACert(EMQX_CA_CERT);` with `net.setInsecure();`: if that works, the problem is the certificate. |
| `-1` / `-3` | Disconnected / connection lost | Wi-Fi dropped, or another client took over your client id (see below). |
| `4` | Bad username/password | Check `MQTT_USER`/`MQTT_PASS` against EMQX **Access Control → Authentication**. EMQX Serverless also answers `4` when `MQTT_USER` is empty (no login). |
| `5` | Not authorised | An ACL rule denies you, or (other brokers) a login is required but `MQTT_USER` is empty. |

**Two devices kicking each other off** (connect, disconnect, connect...): two clients are using the same **client id**. The workshop sketches pick a random one each time; in Node-RED leave *Client ID* empty.

**Messages not arriving:** topics are case-sensitive and must match exactly. Subscribe to `ws/<group>/#` (the slides' live client or MQTTX for the public broker, the EMQX console Online Test for your own) to see everything your group publishes.

**Someone else's data on your dashboard (Labs 11 and 12):** another client on the public broker uses the same group id. Use a more unique one in the topics (e.g. `ws/mec-g05/...`), in the firmware and in Node-RED.

## Node-RED

| Symptom | Fix |
|---|---|
| MQTT nodes show *connecting* (yellow) forever | Broker settings. Labs 11 and 12: server `broker.emqx.io`, port 1883, **Use TLS unticked**, no username. Lab 13: your EMQX address, port 8883, **Use TLS ticked**, username/password on the **Security** tab. Then Deploy again. |
| Nodes show *disconnected* every few seconds | Client id clash: clear the *Client ID* field in the broker config. |
| Connected, but gauges don't move | Topic still says `ws/g01/...`. Change it to your group id in every MQTT node. Check the **debug** sidebar (🐞) for raw messages. |
| Phone says *"This app cannot be installed"* for the dashboard | **Allow App Installation** is off. Dashboard 2 sidebar (chart icon) → edit your dashboard (pencil) → *Installation Options* → tick **Allow App Installation** → Update → **Deploy**, then reload the page on the phone. The workshop flows already switch it on. |
| `Unknown: ui-gauge` etc. after import | The dashboard isn't installed: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**. |
| Editor takes about a minute to open | Render was asleep (cold start). Wait; the keep-alive keeps it awake after that. |
| Palette nodes missing after a Render restart | They are being reinstalled on startup; wait 1 to 2 minutes and refresh. |
| `flow.get(...)` values reset | The `memory` store is lost on restart. Use `flow.set(key, value, "db")` to keep a value in the database. |
| `/api/sensors` says `nothing posted yet` (starter flow only) | No POST has arrived since the last deploy or restart. Check the ESP32 Serial Monitor, or enable the starter flow's Simulator tab and click **use HTTP**. |
| Browser shows an old `/api/led` value | Refresh. The flow sends `Cache-Control: no-store`, but some proxies still cache. |
| Dashboard switch doesn't move when clicked | Expected when the ESP32 is offline: the switch shows the device's **reported** state (`led/state`). |
