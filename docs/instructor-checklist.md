# Instructor checklist

## Dry run (T-3 weeks)

Use **fresh accounts** and a fresh browser profile, and follow [student setup](student-setup.md) exactly as written.

- [ ] Render sign-up with email or Google only (no GitHub linked). The Deploy button works.
- [ ] Neon path works end to end. Turso path works end to end.
- [ ] EMQX Serverless: deployment created, 2 users, Online Test shows a message.
- [ ] Node-RED: dashboard installed from the palette; starter flow imports with no "unknown node" errors.
- [ ] Labs 1 to 7 on a bare ESP32: blink, scan, hotspot page (two phones for Lab 4), station, station + hotspot.
- [ ] Lab 8: `lab08_http_post` posts to the Render app (`HTTP 200`), gauges move.
- [ ] Lab 9: `lab09_http_led_poll`: the switch reaches the LED within 5 s.
- [ ] Lab 10: `lab10_nodered_websocket` connects to `wss://<app>/ws/esp32`; the switch reaches the LED instantly.
- [ ] Labs 11, 12: on `broker.emqx.io:1883`; the slides' live client on `ws/#` shows them; switch ↔ LED.
- [ ] Lab 13: `lab13_mqtt_tls` on EMQX Serverless, Node-RED broker switched to 8883 + TLS.
- [ ] Lab 14: the **AI** tab with a Groq key; "turn on the light" switches the LED.
- [ ] Lab 15: TinyML trainer with a real LDR: record, train, download, upload; works with Wi-Fi off. See the [TinyML guide](tinyml-guide.md).
- [ ] Note the total time and every confusing step; update the setup page.

## Venue network test (T-1 week, at the venue)

From a laptop on the venue Wi-Fi:

```bash
# should print "succeeded" / "open". If one hangs, that port is blocked.
nc -vz <your-app>.onrender.com 443                 # Labs 8 to 10 (HTTPS, WSS)
nc -vz broker.emqx.io 1883                         # Labs 11, 12 (plain MQTT)
nc -vz <your-deployment>.emqxsl.com 8883           # Lab 13 (MQTT over TLS)
nc -vz api.groq.com 443                            # Lab 14 (AI)
# Windows PowerShell: Test-NetConnection broker.emqx.io -Port 1883
```

- [ ] Venue Wi-Fi type: open / WPA2-PSK (ESP32 OK) / captive portal / enterprise (ESP32 **not** OK)
- [ ] Ports reachable: 443 yes / no, 1883 yes / no, 8883 yes / no
- [ ] Mobile data signal (4G/5G) good enough for the hotspot: yes / no
- [ ] Power sockets per table, extension boards needed: ___
- [ ] Projector input (HDMI / VGA), adapter needed: ___

**Decision:** if the ESP32 can't join the venue Wi-Fi *or* 1883/8883 is blocked, use **your own router** on mobile data. If only 1883 is blocked, Labs 11 and 12 can use Lab 13's sketch pointed at `broker.emqx.io:8883` instead. If there's no usable internet at all, use the [Pi backup](backup-plan.md).

## Kit test (T-2 weeks)

- [ ] Each ESP32 uploads `lab01_blink`; the LED blinks.
- [ ] Each DHT11 reads plausible values (`lab08_http_post` prints them before posting).
- [ ] Each LDR changes with light (`lab15_tinyml_collect`, Serial Monitor).
- [ ] Kits labelled `g01`...`g10`; cables tested; spares bagged separately.

## Day before

- [ ] All groups submitted setup details (chase the missing ones by phone)
- [ ] Router + hotspot charged and tested; SSID/password written on a card for the board
- [ ] Pi backup boots and Node-RED/Mosquitto start automatically
- [ ] Slides: date, venue, Wi-Fi details, feedback-form QR updated
- [ ] Printed: progress cards (below), wiring sheet ([hardware](hardware.md)), certificates
- [ ] USB stick: Arduino IDE installers (Win/macOS), CP210x + CH340 drivers, this repo as a ZIP

## Morning of

- [ ] 8:30: router up, Pi up (even if not needed), projector tested
- [ ] Wi-Fi details on the whiteboard
- [ ] Your demo ESP32 already publishing; your dashboard open on the projector
- [ ] Slides' live client (`slides/#live`) connected and subscribed to `ws/#` for Lab 11
- [ ] One volunteer assigned to "setup clinic" for groups that didn't finish setup

## Progress card (print one per group)

```
Group: ______   Members: ___________________________________________

[ ] Setup done before workshop (Node-RED + EMQX + database)
Day 1
[ ] 1  LED blinks                                       ____ (volunteer initials)
[ ] 2  Workshop network found in the scan               ____
[ ] 3  Phone switches the LED on the ESP32's hotspot    ____
[ ] 4  Two phones update together (WebSocket)           ____
[ ] 5  Live graph moves when you breathe on the DHT11 ____
[ ] 6  ESP32 has an IP address on the workshop Wi-Fi    ____
[ ] 7  LED page works from both addresses               ____
[ ] 8  Gauges move with real readings (HTTP)            ____
[ ] 9  Switch reaches the LED within 5 s (polling)      ____
[ ] 10 Switch reaches the LED instantly (WebSocket)     ____
[ ] 11 Readings over MQTT, visible on the projector     ____
[ ] 12 Switch <-> LED over MQTT, real state shown       ____
Day 2
[ ] 13 Own EMQX broker: TLS + login, gone from public   ____
[ ] 14 The AI switched the LED                          ____
[ ] 15 TinyML gesture works with Wi-Fi off              ____
[ ] Build-a-thon project: ___________________________   ____
```
