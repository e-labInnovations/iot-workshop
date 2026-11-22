# Workshop plan (instructor)

**Build your own IoT cloud: ESP32 + MQTT (EMQX) + Node-RED**

A one-day, hands-on workshop for college students. Groups of 4 each run their own free cloud stack:

```
ESP32 + sensors ──MQTT/TLS──▶ EMQX Serverless ◀──MQTT/TLS── Node-RED on Render ──▶ Dashboard (browser/phone)
   (their desk)                (their account)                 (their account, flows in Neon/Turso)
```

Every group leaves with a working, always-on IoT system they own and can keep extending.

## 1. Goals

By the end of the day every group can:

1. Program an ESP32 and read real sensors (temperature, humidity, light, button).
2. Explain publish/subscribe, topics, QoS, retained messages and Last Will.
3. Send sensor data securely (TLS) to a cloud MQTT broker.
4. Build a live dashboard in Node-RED.
5. Control the device from the dashboard and see its *real* state come back (closed loop).
6. Add one piece of automation of their own (alert, rule, schedule).

## 2. Format and assumptions

| Item | Plan |
|---|---|
| Duration | 1 day, about 7 h including breaks (9:30 to 16:30) |
| Students | 32 to 40, groups of 4, so 8 to 10 groups |
| Staff | 1 instructor + 1 volunteer per 3 to 4 groups (2 to 3 volunteers) |
| Kit | 1 kit per group (see [hardware](hardware.md)) |
| Laptops | At least 2 per group (one for Arduino IDE, one for Node-RED/EMQX) |
| Prerequisites | Basic C/Arduino helpful, not required |
| Cost to students | Zero. All cloud services are on free plans with no credit card |

Change the numbers to suit; the schedule below scales by adding or removing groups.

### Group roles (rotate after lunch)

| Role | Owns |
|---|---|
| Hardware lead | Breadboard, wiring, sensor checks |
| Firmware lead | Arduino IDE, uploading, Serial Monitor |
| Cloud lead | EMQX console, Node-RED editor, dashboard |
| Reporter | Notes, checkpoints, final demo, the group's progress card |

## 3. Free services used (checked November 2026)

| Service | Free plan | Used for |
|---|---|---|
| **EMQX Serverless** | 1M connection-minutes/month, 1 GB traffic, 1M rule actions, up to 1000 connections, **no credit card**, spend limit 0 by default (the deployment just stops at the quota, no bill) | MQTT broker |
| **Render** (free web service) | 750 instance-hours/month **per workspace**, enough for one always-on service | Node-RED ([ashad-red](https://github.com/e-labInnovations/ashad-red)) |
| **Neon** or **Turso** | Free Postgres / libSQL | Stores Node-RED flows, credentials and settings |

Rough usage for one group: Node-RED connected 24/7 is about 44,600 connection-minutes/month, plus one ESP32 24/7 is about 89,000. That is under 10% of the EMQX free quota. Traffic at one message every 5 s is a few MB per day.

EMQX Serverless only accepts **TLS** (port 8883, or WebSocket TLS on 8084). Plain 1883 is not available. The workshop firmware already includes the right CA certificate (DigiCert Global Root G2, valid to 2038).

Setup guide for Node-RED on Render: [Run Node-RED 24/7 for free on Render with Turso or Neon](https://elabins.com/blog/run-node-red-247-for-free-on-render-with-turso-or-neon).

## 4. Timeline before the workshop

| When | Task | Done |
|---|---|---|
| T-4 weeks | Confirm venue, date, student count, number of groups. Book projector, power strips, tables. | ☐ |
| T-4 weeks | Order kits + 20% spares (ESP32 boards and USB cables fail most). | ☐ |
| T-3 weeks | **Full dry run with brand-new accounts** (Render, Neon or Turso, EMQX), following [student setup](student-setup.md) word for word. Time it. Fix anything confusing. | ☐ |
| T-3 weeks | Confirm the Render "Deploy" button works for an account **with no GitHub linked** (public repo deploys are supported by Render, but verify once). | ☐ |
| T-2 weeks | Publish this site. Send the [student setup](student-setup.md) page to all groups with a deadline (T-3 days). Collect group list + group ids (`g01`...`g10`). | ☐ |
| T-2 weeks | Test every kit: flash `lab6_two_way_control` with the simulator settings, check sensors. Label each kit with its group id. | ☐ |
| T-1 week | **Venue network test** (see [instructor checklist](instructor-checklist.md)): can a laptop on the venue Wi-Fi reach port 8883? If not, the workshop runs on your own router + mobile data. | ☐ |
| T-1 week | Prepare the Raspberry Pi backup ([backup plan](backup-plan.md)) and test it with one ESP32. | ☐ |
| T-3 days | Setup deadline. Each group submits: Node-RED URL, EMQX deployment address, "test message seen in EMQX: yes/no". Chase the missing ones. | ☐ |
| T-1 day | Charge everything. Print progress cards and the wiring sheet. Re-test the router + hotspot. Update the slides with date/venue. | ☐ |
| Day, 8:30 | Router up, Pi up, projector tested, kits on tables, Wi-Fi details on the board. | ☐ |

## 5. Schedule (day of)

Sheet numbers refer to the [slides](../slides/) (type the number + Enter to jump).

| Time | Block | Sheets | What happens | Checkpoint |
|---|---|---|---|---|
| 9:30 | Welcome, what IoT is | 1 to 6 | Hosts, today's journey, IoT loop, flip-card examples, the four layers, what we'll build | Groups seated, kits opened |
| 9:50 | The device | 7 to 14 | Board explorer (why ESP32), ESP32 hotspot tour, setup()/loop(), **code simulator**, functions, delay() vs millis() game | |
| 10:10 | **Lab 1**: Hello ESP32 | 15 | Upload blink, Serial Monitor | ✅ LED blinks, chip info printed |
| 10:30 | Sensors + **Lab 2** | 16 to 18 | DHT11, LDR divider slider, button; wire and read | ✅ Real temperature/light values |
| 11:05 | Break (15 min) | | Volunteers fix stragglers | |
| 11:20 | **Lab 3**: Wi-Fi | 19 | Connect, read RSSI | ✅ IP address printed |
| 11:35 | Messaging | 20 to 26 | **HTTP vs MQTT race**, pub/sub sandbox, topic design, **Last Will demo**, TLS | |
| 12:05 | WebSockets | 27 to 29 | Upgrade handshake, **live MQTT-over-WebSocket client** (students publish from MQTTX on their phones), ESP32 WebSocket server | |
| 12:20 | Lunch (45 min) | | Rotate roles after lunch | |
| 13:05 | EMQX + **Lab 4** | 30 to 32 | Fill in broker details, publish sensor JSON | ✅ Messages visible in EMQX console |
| 13:45 | Node-RED + **Lab 5** | 33 to 35 | Nodes and wires, Render/Neon, import starter flow | ✅ Live gauges + chart on phone |
| 14:30 | Closing the loop + **Lab 6** | 36 to 37 | Decoupled switch demo, upload two-way firmware | ✅ Switch ↔ LED, button toast, online/offline |
| 15:00 | Break (10 min) | | | |
| 15:10 | Other platforms + **Challenge** | 38 to 39 | Dashboard alternatives (filter chips), then each group builds one automation | ✅ Automation demoed to a volunteer |
| 15:40 | Your own IoT project | 40 to 43 | 9-step project approach, wireless picker, ideas and traps | |
| 16:00 | Demos + wrap-up | 44 to 46 | 2 min per group, good habits, where next, feedback form, certificates | |
| 16:30 | End | | | |

**Buffer rule:** if more than a third of groups are behind at a checkpoint, the instructor solves it live on the projector and everyone catches up from the reference code. Never let the fast groups wait more than about 10 minutes: hand them the "Try this" extras at the end of each sketch.

## 6. What students run

| Lab | Folder / file | Topic(s) |
|---|---|---|
| 1 | `firmware/lab1_hello_esp32` | - |
| 2 | `firmware/lab2_sensors` | - |
| 3 | `firmware/lab3_wifi` | - |
| 4 | `firmware/lab4_mqtt_publish` | `ws/<group>/sensors` |
| 5 | `node-red/starter-flow.json` | subscribes `ws/<group>/sensors`, `status`, `led/state`, `button` |
| 6 | `firmware/lab6_two_way_control` | + `ws/<group>/led/set`, `led/state`, `status` (LWT), `button` |

Topic design (same in firmware, flow and slides):

| Topic | Direction | Payload | Retained |
|---|---|---|---|
| `ws/<group>/sensors` | ESP32 → | `{"temperature":28.4,"humidity":61,"light":47,"led":false,"rssi":-58,"uptime":123}` | no |
| `ws/<group>/status` | ESP32 → | `online` / `offline` (Last Will) | yes |
| `ws/<group>/led/set` | → ESP32 | `ON` / `OFF` / `TOGGLE` | no |
| `ws/<group>/led/state` | ESP32 → | `ON` / `OFF` (the real state) | yes |
| `ws/<group>/button` | ESP32 → | `pressed` | no |

## 7. Risks and fallbacks

| Risk | Likelihood | Impact | Mitigation / fallback |
|---|---|---|---|
| Venue Wi-Fi has a captive portal or WPA2-Enterprise (ESP32 can't join) | High | High | Bring your own 2.4 GHz router, uplinked to a 4G hotspot/dongle |
| Venue firewall blocks outbound 8883 | Medium | High | Test at T-1 week. Own router on mobile data avoids it. Last resort: [Pi backup](backup-plan.md) |
| No internet at all on the day | Low | High | [Pi backup](backup-plan.md): Mosquitto + Node-RED on the local router, firmware `USE_TLS 0` |
| Group didn't finish setup | High | Medium | 15 min "setup clinic" during Lab 1 to 2 run by one volunteer; the Simulator tab lets them do Labs 5 to 6 without waiting |
| ESP32 not detected | High | Medium | Spare data cables, CP210x/CH340 driver installers on a USB stick, spare boards |
| Upload fails ("Failed to connect") | Medium | Low | Hold BOOT while uploading; lower upload speed to 115200 |
| DHT11 reads `nan` / `null` | Medium | Low | Check wiring and DHT_TYPE; spare sensors. The dashboard still works with light + RSSI |
| Render instance cold (first request 50 s+) | Low | Low | Groups open their Node-RED before lunch; keep-alive keeps it warm |
| Render palette install slow after restart | Low | Low | Don't restart the service during the workshop |
| EMQX free quota reached | Very low | Medium | Deployment stops (no bill). Each group has its own deployment, so one hitting quota doesn't affect others |
| Instructor's laptop / projector fails | Low | Medium | Slides are a static site: open from any phone/laptop |

## 8. Assessment and certificates

- Each group carries a **progress card** (in the [instructor checklist](instructor-checklist.md)). A volunteer ticks each checkpoint.
- Certificate of participation for everyone; "completed" for groups that reach Lab 6; a small prize for the best challenge demo.
- Feedback form at the end (Google Form QR on the last slide).

## 9. After the workshop

- Students keep their accounts. Their Node-RED stays online 24/7 and flows survive restarts (stored in Neon/Turso).
- Share the site link plus "where next" resources (last slide).
- Remind them: values saved with `flow.set()`/`global.set()` are lost on restart (only flows, credentials and settings are stored in the database).
- Collect the best projects for a showcase post.
