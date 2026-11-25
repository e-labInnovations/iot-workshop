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
| Light works in Lab 2 but not with Wi-Fi | You're on an ADC2 pin. Use GPIO 32 to 39. |
| Button does nothing / triggers by itself | Button legs on the same side are connected internally. Use **diagonally opposite** legs. |

## Wi-Fi (`lab3_wifi` prints the reason)

| Message | Fix |
|---|---|
| `SSID not found` | Wrong name (it's case-sensitive), or the network is 5 GHz only. ESP32 needs **2.4 GHz**. |
| `connect failed (wrong password?)` | Check the password. Enterprise (username + password) and captive-portal networks don't work. |
| Connects, then drops | Weak signal (RSSI below -80 dBm). Move closer to the router. |

## HTTP (Lab 4, `lab4_http_post`)

| Serial Monitor says | Fix |
|---|---|
| `POST failed: connection refused` / `send header failed` | Check `NODE_RED_URL`: `https://<your-app>.onrender.com`, no trailing `/`, no `/red`. Open the same URL + `/api/sensors` in a browser to test. |
| `POST failed: read Timeout` on the first posts | Render was asleep and is waking up (up to about 50 s). It recovers by itself. |
| `POST -> HTTP 404` | The starter flow isn't deployed, or you changed the `http in` URL. Deploy, then check `GET /api/sensors` in a browser. |
| `POST -> HTTP 400` | The body isn't JSON or the `Content-Type: application/json` header is missing. |
| `POST failed` only with `HTTPS_CHECK 1` | Certificate problem. Set `HTTPS_CHECK 0` to confirm, then tell an instructor (Render may have changed certificate issuer). |
| Gauges move but the switch never reaches the LED | The LED comes from the POST **reply**: look for `"led":"ON"` in the Serial Monitor after you flip the switch. Wait for the next post (5 s). |

## MQTT (`state=` in the Serial Monitor)

Which settings belong to which lab: Labs 5 and 6 use `broker.emqx.io`, port `1883`, `USE_TLS 0`, `MQTT_USER ""`. Lab 7 uses your EMQX address, port `8883`, `USE_TLS 1`, user `esp32`.


| state | Meaning | Fix |
|---|---|---|
| `-4` | Timeout | Broker unreachable. Check `MQTT_HOST`. |
| `-2` | Connect failed (network / TLS) | Wrong host or port; port **1883** or **8883** blocked by the network; `USE_TLS` doesn't match the port (1883 needs `0`, 8883 needs `1`). For a quick test set `TLS_INSECURE 1`: if that works, the problem is the certificate. |
| `-1` / `-3` | Disconnected / connection lost | Wi-Fi dropped, or another client took over your client id (see below). |
| `4` | Bad username/password | Check `MQTT_USER`/`MQTT_PASS` against EMQX **Access Control → Authentication**. EMQX Serverless also answers `4` when `MQTT_USER` is empty (no login). |
| `5` | Not authorised | An ACL rule denies you, or (other brokers) a login is required but `MQTT_USER` is empty. |

**Two devices kicking each other off** (connect, disconnect, connect...): two clients are using the same **client id**. The workshop firmware builds a unique one from the chip id; in Node-RED leave *Client ID* empty.

**Messages not arriving:** topics are case-sensitive and must match exactly. Subscribe to `ws/<group>/#` (the slides' live client or MQTTX for the public broker, the EMQX console Online Test for your own) to see everything your group publishes.

**Someone else's data on your dashboard (Labs 5 and 6):** another client on the public broker uses the same group id. Pick a more unique `GROUP_ID` (e.g. `mec-g05`) in the firmware and the Node-RED topics.

## Node-RED

| Symptom | Fix |
|---|---|
| MQTT nodes show *connecting* (yellow) forever | Broker settings. Labs 5 and 6: server `broker.emqx.io`, port 1883, **Use TLS unticked**, no username. Lab 7: your EMQX address, port 8883, **Use TLS ticked**, username/password on the **Security** tab. Then Deploy again. |
| Nodes show *disconnected* every few seconds | Client id clash: clear the *Client ID* field in the broker config. |
| Connected, but gauges don't move | Topic still says `ws/g01/...`. Change it to your group id in every MQTT node. Check the **debug** sidebar (🐞) for raw messages. |
| `Unknown: ui-gauge` etc. after import | The dashboard isn't installed: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**. |
| Editor takes about a minute to open | Render was asleep (cold start). Wait; the keep-alive keeps it awake after that. |
| Palette nodes missing after a Render restart | They are being reinstalled on startup; wait 1 to 2 minutes and refresh. |
| `flow.get(...)` values reset | Context is in memory only and lost on restart. Store important data in the database. |
| `/api/sensors` says `nothing posted yet` | No POST has arrived since the last deploy or restart. Check the ESP32 Serial Monitor, or enable the Simulator and click **use HTTP**. |
| Browser shows an old `/api/led` value | Refresh. The flow sends `Cache-Control: no-store`, but some proxies still cache. |
| Dashboard switch doesn't move when clicked | Expected when the ESP32 is offline: the switch shows the device's **reported** state (`led/state`). |
