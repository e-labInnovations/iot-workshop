# Instructor checklist

## Dry run (T-3 weeks)

Use **fresh accounts** and a fresh browser profile, and follow [student setup](student-setup.md) exactly as written.

- [ ] Render sign-up with email or Google only (no GitHub linked). The Deploy button works.
- [ ] Neon path works end to end. Turso path works end to end.
- [ ] EMQX Serverless: deployment created, 2 users, Online Test shows a message.
- [ ] Node-RED: dashboard installed from the palette; starter flow imports with no "unknown node" errors.
- [ ] Lab 4: `lab4_http_post` posts to the Render app (`200` in the Serial Monitor), gauges move, switch reaches the LED within 5 s. Try `HTTPS_CHECK 1` once too.
- [ ] Lab 5: `lab5_mqtt_publish` on `broker.emqx.io:1883`; the slides' live client on `ws/#` shows it.
- [ ] Lab 6: `lab6_two_way_control` on the public broker: dashboard switch ↔ LED, button toast, offline status after unplugging.
- [ ] Lab 7: same sketch on EMQX Serverless with **certificate checking on** (`TLS_INSECURE 0`), Node-RED broker switched to 8883 + TLS.
- [ ] Note the total time and every confusing step; update the setup page.

## Venue network test (T-1 week, at the venue)

From a laptop on the venue Wi-Fi:

```bash
# should print "succeeded" / "open". If one hangs, that port is blocked.
nc -vz <your-app>.onrender.com 443                 # Lab 4 (HTTPS)
nc -vz broker.emqx.io 1883                         # Labs 5, 6 (plain MQTT)
nc -vz <your-deployment>.emqxsl.com 8883           # Lab 7 (MQTT over TLS)
# Windows PowerShell: Test-NetConnection broker.emqx.io -Port 1883
```

- [ ] Venue Wi-Fi type: open / WPA2-PSK (ESP32 OK) / captive portal / enterprise (ESP32 **not** OK)
- [ ] Ports reachable: 443 yes / no, 1883 yes / no, 8883 yes / no
- [ ] Mobile data signal (4G/5G) good enough for the hotspot: yes / no
- [ ] Power sockets per table, extension boards needed: ___
- [ ] Projector input (HDMI / VGA), adapter needed: ___

**Decision:** if the ESP32 can't join the venue Wi-Fi *or* 1883/8883 is blocked, use **your own router** on mobile data. If only 1883 is blocked, Labs 5 and 6 can use `broker.emqx.io:8883` with `USE_TLS 1` instead. If there's no usable internet at all, use the [Pi backup](backup-plan.md).

## Kit test (T-2 weeks)

- [ ] Each ESP32 uploads `lab1_hello_esp32` and prints chip info.
- [ ] Each DHT11 reads plausible values with `lab2_sensors`.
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
- [ ] Slides' live client (sheet 32, `#live`) connected and subscribed to `ws/#` for Lab 5
- [ ] One volunteer assigned to "setup clinic" for groups that didn't finish setup

## Progress card (print one per group)

```
Group: ______   Members: ___________________________________________

[ ] Setup done before workshop (Node-RED + EMQX + database)
[ ] 1  LED blinks, chip info printed                   ____ (volunteer initials)
[ ] 2  Real sensor values printed                      ____
[ ] 3  ESP32 has an IP address                         ____
[ ] 4  HTTP: gauges on a phone, switch reaches LED     ____
[ ] 5  MQTT: readings on dashboard + projector         ____
[ ] 6  Switch ↔ LED instantly, button toast, offline   ____
[ ] 7  Own EMQX broker: TLS + login, gone from public  ____
[ ] 8  Challenge demoed: ____________________________  ____
```
