# How devices talk: protocols explained

[Lab guide](lab-guide.md) · [Code explained](code/) · [Node-RED flows](code/nodered.md)

A **protocol** is an agreed way of talking: who speaks first, what the messages look like, and what the answer means. Your ESP32 uses five of them in this workshop. Each one below has a short animation: it plays by itself when you scroll to it, or press **Next** to go step by step.

The yellow labels are messages travelling. The dark box on the right shows what **someone else on the same Wi-Fi** could read, if they wanted to.

## The big picture

Every message travels in layers, like a letter in an envelope in a postbag:

| Layer | Job | In this workshop |
|---|---|---|
| **Wi-Fi** | Radio link to the router (or to the ESP32's own hotspot) | Labs 2 to 7 |
| **IP** | Addresses: who is `192.168.4.1`, who is `nodered.elabins.com` | Every lab with a network |
| **TCP** | A reliable "phone call" between two addresses, on a numbered door (**port**) | Under everything below |
| **TLS** *(optional)* | A locked tunnel inside that call | `https://`, `wss://`, MQTT on 8883 |
| **HTTP, WebSocket, MQTT** | The actual language: requests, live messages, publish/subscribe | The labs |

So "MQTT over TLS on port 8883" just means: MQTT language, inside a TLS tunnel, on TCP door 8883.

## HTTP: ask, answer, hang up

**Used in:** Labs 3 and 7 (your phone asks the ESP32), Labs 8 and 9 (the ESP32 asks Node-RED).

HTTP is how the web works. The **client** opens a connection, sends one **request** (`GET` to read, `POST` to send data), the **server** sends one **response** with a status code (`200` OK, `404` not found), and the call ends.

<div class="ns-doc" data-story="http"></div>

- **Good:** simple, works everywhere, every browser and server speaks it.
- **Not so good:** only the client can start. A server can't tell the ESP32 "switch the LED now", so the ESP32 has to keep asking (**polling**, Lab 9). Every request also opens a fresh connection, which is slow.

## TLS: the locked tunnel

**Used in:** everything with an **s**: `https://`, `wss://`, MQTT on port 8883 (Labs 8 to 10 and 13).

TLS isn't a separate language. It's a lock you put around HTTP, WebSocket or MQTT. Before any data is sent, the two sides do a **handshake**: the server shows a **certificate** ("I really am `xxxx.emqxsl.com`, signed by DigiCert"), the ESP32 checks it against the root certificate it trusts (`ca_cert.h`), and both agree on a secret key. After that, everything is scrambled for anyone else.

Try the switches: a **fake server** pretending to be your broker, and the ESP32 code with `setCACert()` (checks the certificate) or `setInsecure()` (doesn't check).

<div class="ns-doc tall" data-story="tls"></div>

- **Encryption** hides *what* you send. The snooper still sees *who* you talk to.
- **The certificate check** makes sure you're talking to the real server. `setInsecure()` keeps the encryption but skips the check: fine for a quick test (Labs 8 to 10), not for real devices. Lab 13 does it properly.

## HTTPS: HTTP inside TLS

**Used in:** Labs 8 and 9 (Render only accepts `https://`).

Exactly the HTTP from above, sent through the TLS tunnel. Same requests, same answers, but the snooper sees only noise.

<div class="ns-doc" data-story="https"></div>

## WebSocket: a call that stays open

**Used in:** Labs 4 and 5 (phones ↔ ESP32), Lab 10 (ESP32 ↔ Node-RED).

A WebSocket starts as an HTTP request that says *"Upgrade: websocket"*. If the server agrees, the connection **stays open**, and from then on **either side can send at any moment**: no asking, no waiting. That's why the LED reacts instantly in Lab 10, and why both phones update together in Lab 4.

<div class="ns-doc" data-story="ws"></div>

- **Good:** instant in both directions, one connection for everything.
- **Not so good:** it's one-to-one. If ten devices and three dashboards need to talk, someone has to keep track of all the connections. That's what MQTT solves.

## WSS: WebSocket inside TLS

**Used in:** Lab 10 (`wss://<your-app>.onrender.com/ws/esp32`).

The same open WebSocket, wrapped in TLS: like HTTPS is to HTTP.

<div class="ns-doc" data-story="wss"></div>

## MQTT: everyone talks through a broker

**Used in:** Labs 11 and 12 (public `broker.emqx.io:1883`), Lab 14 and all the Extras.

Nobody talks to anybody directly. Every device keeps one open connection to a **broker** (a post office). A device **publishes** a message on a **topic** like `ws/g05/sensors`; the broker hands a copy to everyone who **subscribed** to that topic. The ESP32 doesn't know who is listening, and doesn't need to.

<div class="ns-doc" data-story="mqtt"></div>

- **Good:** many-to-many for free, tiny messages, built for unreliable networks. **Retained** messages give a new subscriber the last value straight away; a **last will** lets the broker announce "offline" for a device that vanished ([Extra 2](code/extras/extra02.md)).
- **Watch out:** on a public broker with port 1883 there's no lock and no login. Anyone can subscribe to `ws/#` and read, or even send, your messages. That's the point of Lab 13.

## MQTT over TLS: the secure version

**Used in:** Lab 13 (your own EMQX Serverless broker, port 8883, certificate check and username/password).

Same MQTT, every connection to the broker inside its own TLS tunnel, plus a login so strangers can't publish to your LED.

<div class="ns-doc tall" data-story="mqtts"></div>

## Side by side

| | Port | Line stays open? | Who can start talking? | Locked (TLS)? | Labs |
|---|---|---|---|---|---|
| **HTTP** | 80 | No, one call per message | Only the client | No | 3, 7 |
| **HTTPS** | 443 | No, one call per message | Only the client | Yes | 8, 9 |
| **WebSocket** | 80 (81 in Lab 4) | Yes | Either side | No | 4, 5 |
| **WSS** | 443 | Yes | Either side | Yes | 10 |
| **MQTT** | 1883 | Yes, to the broker | Anyone, via the broker | No | 11, 12 |
| **MQTT over TLS** | 8883 | Yes, to the broker | Anyone, via the broker | Yes | 13 |

## Which one should my project use?

| If you need... | Use |
|---|---|
| A phone page that talks to the ESP32 on its own hotspot | **HTTP** (simple) or **WebSocket** (live updates) |
| To send readings to a web service or an API now and then | **HTTPS** |
| One dashboard controlling one device, instantly | **WSS** |
| Many devices, many dashboards, alerts, logging | **MQTT**, with **TLS and a login** for anything real |
