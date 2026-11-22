# Node-RED starter flow

`starter-flow.json` gives every group a working dashboard in a few minutes. It needs **@flowfuse/node-red-dashboard** (Dashboard 2.0) installed from the palette.

## Import

1. ☰ → **Import** → select `starter-flow.json` → **Import**.
2. Double-click the **EMQX** broker config: Server = your deployment address, Port `8883`, **Use TLS** ticked (TLS config *System CAs*), and on the **Security** tab the username `nodered` and its password.
3. Replace `g01` with your group id in every MQTT node's topic.
4. **Deploy**, then open `/dashboard`.

## What's in it

**Tab "IoT Workshop"**

| Subscribes to | Shows |
|---|---|
| `ws/g01/sensors` (JSON) | Temperature + humidity gauges, light gauge, RSSI, 1-hour history chart, raw JSON in the debug sidebar |
| `ws/g01/status` | Device online/offline (Last Will) |
| `ws/g01/led/state` | LED switch (decoupled: shows the device's reported state) |
| `ws/g01/button` | Pop-up notification |

The LED switch publishes `ON`/`OFF` to `ws/g01/led/set`.

**Tab "Simulator (no hardware)"**: disabled by default. Enable it to fake an ESP32: it publishes sensors every 5 s, an `online` status, and answers `led/set` with `led/state`. Disable it when the real board is online.

## Regenerating

`build_flow.py` generates the JSON (instructors only):

```bash
python3 build_flow.py                                   # starter-flow.json
python3 build_flow.py --group g05 --broker 192.168.0.10 --port 1883 --no-tls --out pi-g05.json
```
