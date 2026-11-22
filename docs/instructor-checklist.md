# Instructor checklist

## Dry run (T-3 weeks)

Use **fresh accounts** and a fresh browser profile, and follow [student setup](student-setup.md) exactly as written.

- [ ] Render sign-up with email or Google only (no GitHub linked). The Deploy button works.
- [ ] Neon path works end to end. Turso path works end to end.
- [ ] EMQX Serverless: deployment created, 2 users, Online Test shows a message.
- [ ] Node-RED: dashboard installed from the palette; starter flow imports with no "unknown node" errors.
- [ ] ESP32 `lab4_mqtt_publish` reaches EMQX with **certificate checking on** (`TLS_INSECURE 0`).
- [ ] `lab6_two_way_control`: dashboard switch ↔ LED, button toast, offline status after unplugging.
- [ ] Note the total time and every confusing step; update the setup page.

## Venue network test (T-1 week, at the venue)

From a laptop on the venue Wi-Fi:

```bash
# should print "succeeded" / "open". If it hangs, port 8883 is blocked.
nc -vz <your-deployment>.emqxsl.com 8883           # macOS / Linux
Test-NetConnection <your-deployment>.emqxsl.com -Port 8883   # Windows PowerShell
```

- [ ] Venue Wi-Fi type: open / WPA2-PSK (ESP32 OK) / captive portal / enterprise (ESP32 **not** OK)
- [ ] Port 8883 reachable: yes / no
- [ ] Mobile data signal (4G/5G) good enough for the hotspot: yes / no
- [ ] Power sockets per table, extension boards needed: ___
- [ ] Projector input (HDMI / VGA), adapter needed: ___

**Decision:** if the ESP32 can't join the venue Wi-Fi *or* 8883 is blocked, use **your own router** on mobile data. If there's no usable internet at all, use the [Pi backup](backup-plan.md).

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
- [ ] One volunteer assigned to "setup clinic" for groups that didn't finish setup

## Progress card (print one per group)

```
Group: ______   Members: ___________________________________________

[ ] Setup done before workshop (Node-RED + EMQX + database)
[ ] 1  LED blinks, chip info printed                   ____ (volunteer initials)
[ ] 2  Real sensor values printed                      ____
[ ] 3  ESP32 has an IP address                         ____
[ ] 4  Sensor JSON visible in EMQX                     ____
[ ] 5  Live dashboard on a phone                       ____
[ ] 6  Switch ↔ LED, button toast, online/offline      ____
[ ] 7  Challenge demoed: ____________________________  ____
```
