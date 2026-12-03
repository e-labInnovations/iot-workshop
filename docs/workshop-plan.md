# Workshop plan (instructor)

**Build your own IoT cloud: ESP32 + MQTT (EMQX) + Node-RED**

A two-day, hands-on workshop for college students. **Day 1:** short labs that build one device up step by step, from a blinking LED to the cloud. **Day 2:** security, AI, then a build-a-thon where each group solves a real problem. Groups of 4 each run their own free cloud stack:

```
ESP32 + sensors ──MQTT/TLS──▶ EMQX Serverless ◀──MQTT/TLS── Node-RED on Render ──▶ Dashboard (browser/phone)
   (their desk)                (their account)                 (their account, flows in Neon/Turso)
```

Every sketch is bare-minimum (no complex conditions or string handling), and each lab adds one idea:

| Part | Labs | What students do | What they learn |
|---|---|---|---|
| Device | 1 | Blink | Upload, `setup()`/`loop()`, Serial Monitor |
| Wi-Fi | 2 to 7 | Scan; own hotspot + web page; WebSocket to two phones; station; both at once | AP vs station, HTTP request/response, why WebSocket |
| Cloud | 8 to 10 | POST readings to Node-RED; poll `/api/led`; one `wss://` connection | The device is behind a router, so it must start every conversation |
| MQTT | 11, 12 | Publish on `broker.emqx.io:1883`; subscribe to `led/set`, report `led/state` | Pub/sub, topics, retained messages, a decoupled switch |
| Security | 13 | Own EMQX Serverless, `8883`, certificate checked, login | Why plain MQTT is unsafe; TLS |
| AI | 14, 15 | Dashboard chat with an AI that can switch the LED; TinyML gestures on the chip | AI in the cloud vs on the chip ([TinyML guide](tinyml-guide.md)) |

Lab 13 can't be skipped to: EMQX Serverless accepts TLS only, so Labs 11 and 12 use the public broker, and students see on the projector why that isn't enough.

Every group leaves with a working, always-on IoT system they own and can keep extending.

## 1. Goals

By the end of the two days every group can:

1. Program an ESP32, use its Wi-Fi as a hotspot and as a station, and serve a web page from it.
2. Explain HTTP, WebSocket and MQTT (publish/subscribe, topics, retained messages), and what each fixes.
3. Send sensor data to their own cloud dashboard, and control the device from it with its *real* state coming back.
4. Secure the connection with TLS and a login.
5. Explain where AI can run (cloud, browser, chip), use a cloud AI from Node-RED, and train a tiny model that runs on the ESP32.
6. Plan and build a small IoT project that solves a real problem.

## 2. Format and assumptions

| Item | Plan |
|---|---|
| Dates | 2 to 3 December 2026 (Wednesday, Thursday), Electronics Lab, Malabar College of Advanced Studies, Vengara. Co-sponsored by KSCSTE. Coordinator: Dr. Shabeeba P. |
| Duration | 2 days, 9:30 to 17:00 (day 2 ends 16:30) |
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

EMQX Serverless only accepts **TLS** (port 8883, or WebSocket TLS on 8084). Plain 1883 is not available, which is why stage 2 uses the public `broker.emqx.io` (free, no account, 1883 open; it also serves 8883 with the same DigiCert root, and WebSocket TLS on 8084 for the slides' live client). The workshop firmware includes the right CA certificate (DigiCert Global Root G2, valid to 2038).

Render serves **HTTPS only** (plain `http://` gets a 301 redirect). Labs 8 to 10 therefore use HTTPS / `wss://` with `setInsecure()` (encrypted, server not checked); Lab 13 is the one that checks the certificate. Every HTTP request does a full TLS handshake (about 2.5 s on an ESP32), a good contrast with one open WebSocket or MQTT connection.

Lab 14 needs a free **Groq** API key per group (console.groq.com, sign in with Google). Lab 15 needs Chrome or Edge on a laptop (Web Serial).

Setup guide for Node-RED on Render: [Run Node-RED 24/7 for free on Render with Turso or Neon](https://elabins.com/blog/run-node-red-247-for-free-on-render-with-turso-or-neon).

## 4. Timeline before the workshop

| When | Task | Done |
|---|---|---|
| T-4 weeks | Confirm venue, date, student count, number of groups. Book projector, power strips, tables. | ☐ |
| T-4 weeks | Order kits + 20% spares (ESP32 boards and USB cables fail most). | ☐ |
| T-3 weeks | **Full dry run with brand-new accounts** (Render, Neon or Turso, EMQX), following [student setup](student-setup.md) word for word. Time it. Fix anything confusing. | ☐ |
| T-3 weeks | Confirm the Render "Deploy" button works for an account **with no GitHub linked** (public repo deploys are supported by Render, but verify once). | ☐ |
| T-2 weeks | Publish this site. Send the [student setup](student-setup.md) page to all groups with a deadline (T-3 days). Collect group list + group ids (`g01`...`g10`). | ☐ |
| T-2 weeks | Test every kit: flash `lab01_blink`, check the DHT11 (`lab08_http_post` prints it) and the LDR (`lab15_tinyml_collect`). Label each kit with its group id. | ☐ |
| T-1 week | **Venue network test** (see [instructor checklist](instructor-checklist.md)): can a laptop on the venue Wi-Fi reach ports 443, **1883** and 8883? If not, the workshop runs on your own router + mobile data. | ☐ |
| T-1 week | Prepare the Raspberry Pi backup ([backup plan](backup-plan.md)) and test it with one ESP32. | ☐ |
| T-3 days | Setup deadline. Each group submits: Node-RED URL, EMQX deployment address, "test message seen in EMQX: yes/no". Chase the missing ones. The EMQX part is only needed for Lab 13 (day 2), so a group missing it can still do all of day 1. | ☐ |
| T-1 day | Charge everything. Print progress cards and the wiring sheet. Re-test the router + hotspot. Update the slides with date/venue. | ☐ |
| Day, 8:30 | Router up, Pi up, projector tested, kits on tables, Wi-Fi details on the board. | ☐ |

## 5. Schedule

Sheet numbers refer to the [slides](../slides/) (type the number + Enter to jump).

### Day 1: from blink to the cloud

| Time | Block | Sheets | What happens | Checkpoint |
|---|---|---|---|---|
| 9:30 | Welcome, what IoT is | 1 to 6 | Hosts, the two days, IoT loop, examples, the four layers, what we'll build | Groups seated, kits opened |
| 9:50 | The device | 7 to 14 | Why ESP32, board tour, setup()/loop(), **code simulator**, delay() vs millis() | |
| 10:10 | **Lab 1**: Blink | 15 | Upload, Serial Monitor | ✅ 1 |
| 10:25 | Wi-Fi + **Lab 2** | 16, 17 | Scan the air, signal strength | ✅ 2 |
| 10:40 | Hotspot, web server, **Lab 3** | 18 to 20 | AP vs station, GET /on, phones control the LED | ✅ 3 |
| 11:10 | Break (15 min) | | Volunteers fix stragglers | |
| 11:25 | WebSocket + **Lab 4** | 21 to 23 | Upgrade handshake, push to two phones | ✅ 4 |
| 11:55 | **Lab 5**: first sensor | 24 | Wire the DHT11, JSON over the WebSocket, the phone draws a live graph | ✅ 5 |
| 12:15 | **Labs 6, 7** | 25, 26 | Join the workshop Wi-Fi; both at once | ✅ 6, 7 |
| 12:40 | Lunch (45 min) | | Rotate roles after lunch | |
| 13:25 | Talking to the cloud | 27 to 31 | Three ways, Node-RED, Render | |
| 13:40 | HTTP, TLS, HTTPS + **Lab 8** | 32 to 36 | Protocol animations, import Lab 8's flow, POST readings | ✅ 8 |
| 14:25 | **Lab 9** + the race | 37, 38 | Poll /api/led, count the seconds, HTTP vs MQTT race | ✅ 9 |
| 14:50 | WebSocket to Node-RED + **Lab 10** | 39 to 41 | One open line, instant LED | ✅ 10 |
| 15:15 | Break (10 min) | | | |
| 15:25 | MQTT + **Lab 11** | 42 to 46 | Pub/sub sandbox, topics, **live client on `ws/#`** on the projector | ✅ 11 |
| 16:00 | Closing the loop + **Lab 12** | 47 to 50 | Retained messages, decoupled switch | ✅ 12 |
| 16:40 | Day 2 brief | 64, 65 | The build-a-thon: think of a real problem tonight (college, home, farm, lab) | |
| 16:55 | End (buffer to 17:00) | | | |

### Day 2: secure it, add AI, build your own

| Time | Block | Sheets | What happens | Checkpoint |
|---|---|---|---|---|
| 9:30 | Recap + Lock it down + **Lab 13** | 62, 51 to 55 | All protocols on one page, TLS, own EMQX broker | ✅ 13 |
| 10:15 | Add some AI + **Lab 14** | 56 to 58 | Three places AI runs; dashboard chat that switches the LED | ✅ 14 |
| 10:50 | Break (10 min) | | | |
| 11:00 | TinyML + **Lab 15** | 59 to 61 | Train gestures in the browser, run them on the chip, Wi-Fi off | ✅ 15 |
| 11:50 | Your own IoT project | 63, 65 to 68 | Platforms, the 9-step approach, wireless picker, ideas and traps; each group picks a problem and fills a one-page plan | Plan approved by a mentor |
| 12:20 | Build-a-thon, part 1 | | Parts handed out; build the simplest version first | |
| 12:50 | Lunch (45 min) | | | |
| 13:35 | Build-a-thon, part 2 | | Mentors check in at 14:30 ("does the basic version work?") | |
| 15:30 | Demos | | 3 min per group: the problem, a live demo, what they'd add | |
| 16:10 | Wrap-up | 69 to 71 | Good habits, where next, **feedback form QR**, certificates, best project | |
| 16:30 | End | | | |

**Judging (build-a-thon):** solves a real problem (30 %), works live (30 %), explained clearly (20 %), uses one of the building blocks from the labs: dashboard control, MQTT, the AI chat or a TinyML model (20 %, the AI blocks count double).

If day 1 runs late, Lab 12 moves to day 2 at 9:30 and Lab 13 becomes an instructor demo.

**Buffer rule:** if more than a third of groups are behind at a checkpoint, the instructor solves it live on the projector and everyone catches up from the reference code. Never let the fast groups wait more than about 10 minutes: hand them the "Try this" extras at the end of each sketch.

## 6. What students run

| Lab | Folder | Talks to | Topic(s) / endpoint |
|---|---|---|---|
| 1, 2 | `lab01_blink`, `lab02_wifi_scan` | - | - |
| 3, 4 | `lab03_ap_webserver`, `lab04_ap_websocket` | Phones on the ESP32's hotspot | `http://192.168.4.1`, `ws://192.168.4.1:81` |
| 6, 7 | `lab06_station`, `lab07_station_ap` | Workshop Wi-Fi (+ hotspot) | - |
| 8 | `lab08_http_post` + its `nodered-flow.json` (or the full `node-red/starter-flow.json`) | Their Node-RED over HTTPS | `POST /api/sensors` |
| 9 | `lab09_http_led_poll` | Their Node-RED over HTTPS | `GET /api/led` |
| 10 | `lab10_nodered_websocket` | Their Node-RED over `wss://` | `/ws/esp32` |
| 11 | `lab11_mqtt_publish` | `broker.emqx.io:1883` | `ws/<group>/sensors` |
| 12 | `lab12_mqtt_pubsub` | `broker.emqx.io:1883` | + `ws/<group>/led/set`, `led/state` |
| 13 | `lab13_mqtt_tls` | Own EMQX Serverless `:8883`, TLS + login | same topics |
| 14 | (Lab 12 or 13) + the starter flow's **AI** tab | Groq, through Node-RED | same topics |
| 15 | `lab15_tinyml_collect`, then the generated `lab15_tinyml_model` | The [TinyML trainer](../tinyml/) over USB | - |

Topic design (same in firmware, flow and slides):

| Topic | Direction | Payload | Retained |
|---|---|---|---|
| `ws/<group>/sensors` | ESP32 → | `{"temperature":28.40,"humidity":61.00}` | no |
| `ws/<group>/led/set` | → ESP32 | `ON` / `OFF` | no |
| `ws/<group>/led/state` | ESP32 → | `ON` / `OFF` (the real state) | yes |

The starter flow also listens on `status` and `button`: not used by the bare-minimum sketches, but ready for build-a-thon projects (Last Will, a push button).

## 7. Risks and fallbacks

| Risk | Likelihood | Impact | Mitigation / fallback |
|---|---|---|---|
| Venue Wi-Fi has a captive portal or WPA2-Enterprise (ESP32 can't join) | High | High | Bring your own 2.4 GHz router, uplinked to a 4G hotspot/dongle |
| Venue firewall blocks outbound 1883 (Labs 11, 12) | Medium | Medium | Test at T-1 week. Own router on mobile data avoids it. Or run Labs 11 and 12 with Lab 13's sketch pointed at `broker.emqx.io:8883` (any username), which keeps the "anyone can read it" lesson |
| Venue firewall blocks outbound 8883 (Lab 13) | Medium | High | Test at T-1 week. Own router on mobile data avoids it. Last resort: [Pi backup](backup-plan.md) |
| Public broker slow or down | Low | Medium | Skip to Lab 13 on the groups' own EMQX; or the Pi's Mosquitto on 1883 |
| Groq down or rate-limited (Lab 14) | Low | Low | Each group has its own key; the chat explains HTTP 429. Show the instructor's working demo instead |
| No Chrome/Edge, or Web Serial blocked (Lab 15) | Medium | Low | Pair with a group that has it; the trainer's simulated sensor shows the whole flow without hardware |
| No internet at all on the day | Low | High | Labs 1 to 7 and 15 need no internet. For 8 to 12: [Pi backup](backup-plan.md), Mosquitto + Node-RED on the local router |
| Group didn't finish setup | High | Medium | "Setup clinic" during Labs 1 to 7 (which need no cloud) run by one volunteer. Node-RED is needed from Lab 8, EMQX only for Lab 13 on day 2. The Simulator tab (HTTP or MQTT mode) lets them work without the board |
| ESP32 not detected | High | Medium | Spare data cables, CP210x/CH340 driver installers on a USB stick, spare boards |
| Upload fails ("Failed to connect") | Medium | Low | Hold BOOT while uploading; lower upload speed to 115200 |
| DHT11 reads `nan` | Medium | Low | Check wiring; spare sensors. The sketches skip failed readings, so nothing is sent until it reads |
| Render instance cold (first request 50 s+) | Low | Medium | Groups open their Node-RED before Lab 8; keep-alive keeps it warm. The first ESP32 posts may time out (`read Timeout`), then work |
| Render palette install slow after restart | Low | Low | Don't restart the service during the workshop |
| EMQX free quota reached | Very low | Medium | Deployment stops (no bill). Each group has its own deployment, so one hitting quota doesn't affect others |
| Instructor's laptop / projector fails | Low | Medium | Slides are a static site: open from any phone/laptop |

## 8. Assessment and certificates

- Each group carries a **progress card** (in the [instructor checklist](instructor-checklist.md)). A volunteer ticks each checkpoint.
- Certificate of participation for everyone; "completed" for groups that reach Lab 15; a prize for the best build-a-thon project.
- Feedback form at the end: QR on the last slide, answers go straight to the instructors' Telegram.

## 9. After the workshop

- Students keep their accounts. Their Node-RED stays online 24/7 and flows survive restarts (stored in Neon/Turso).
- Share the site link plus "where next" resources (last slide).
- Remind them: values saved with `flow.set()`/`global.set()` are lost on restart unless they use the `db` store: `flow.set(key, value, "db")`.
- Collect the best projects for a showcase post.
