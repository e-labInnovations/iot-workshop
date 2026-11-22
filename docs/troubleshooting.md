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

## MQTT (`state=` in the Serial Monitor)

| state | Meaning | Fix |
|---|---|---|
| `-4` | Timeout | Broker unreachable. Check `MQTT_HOST`. |
| `-2` | Connect failed (network / TLS) | Wrong host or port; port **8883** blocked by the network; `USE_TLS` doesn't match the port. For a quick test set `TLS_INSECURE 1`: if that works, the problem is the certificate. |
| `-1` / `-3` | Disconnected / connection lost | Wi-Fi dropped, or another client took over your client id (see below). |
| `4` | Bad username/password | Check `MQTT_USER`/`MQTT_PASS` against EMQX **Access Control → Authentication**. |
| `5` | Not authorised | The broker requires auth (or an ACL rule denies you). Add the user in EMQX. |

**Two devices kicking each other off** (connect, disconnect, connect...): two clients are using the same **client id**. The workshop firmware builds a unique one from the chip id; in Node-RED leave *Client ID* empty.

**Messages not arriving:** topics are case-sensitive and must match exactly. Subscribe to `ws/<group>/#` in the EMQX console to see everything your group publishes.

## Node-RED

| Symptom | Fix |
|---|---|
| MQTT nodes show *connecting* (yellow) forever | Broker settings: server = EMQX address, port 8883, **Use TLS ticked**, username/password on the **Security** tab. Then Deploy again. |
| Nodes show *disconnected* every few seconds | Client id clash: clear the *Client ID* field in the broker config. |
| Connected, but gauges don't move | Topic still says `ws/g01/...`. Change it to your group id in every MQTT node. Check the **debug** sidebar (🐞) for raw messages. |
| `Unknown: ui-gauge` etc. after import | The dashboard isn't installed: **☰ → Manage palette → Install → @flowfuse/node-red-dashboard**. |
| Editor takes about a minute to open | Render was asleep (cold start). Wait; the keep-alive keeps it awake after that. |
| Palette nodes missing after a Render restart | They are being reinstalled on startup; wait 1 to 2 minutes and refresh. |
| `flow.get(...)` values reset | Context is in memory only and lost on restart. Store important data in the database. |
| Dashboard switch doesn't move when clicked | Expected when the ESP32 is offline: the switch shows the device's **reported** state (`led/state`). |
