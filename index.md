# IoT Workshop

**Build your own IoT cloud with ESP32, MQTT (EMQX) and Node-RED.**

```
ESP32 + sensors ──MQTT/TLS──▶ EMQX Serverless ◀──MQTT/TLS── Node-RED on Render ──▶ live dashboard
```

Day 1: 12 short labs (3 more on day 2). First the ESP32 on its own (Labs 1 to 7), then the cloud in three stages, with the same dashboard throughout:

1. **HTTP and WebSocket**: the ESP32 talks to its own Node-RED on Render (Labs 8 to 10)
2. **MQTT**: the public `broker.emqx.io:1883`, no TLS, no login (Labs 11, 12)
3. **MQTT + TLS**: the group's own EMQX Serverless with certificate check and login (Lab 13)

## Students

<div class="home-cards">
  <section class="hc-group"><h3><i data-lucide="rocket"></i>Start here</h3>
    <a class="hc" href="docs/student-setup.html"><b><i data-lucide="users"></i>Group setup</b><span>Before the workshop, about 45 min as a group</span></a>
    <a class="hc" href="docs/lab-guide.html"><b><i data-lucide="list-checks"></i>Lab guide</b><span>Labs 1 to 15, step by step, with checkpoints</span></a>
    <a class="hc" href="slides/"><b><i data-lucide="presentation"></i>Slides</b><span>The workshop deck: open on your laptop</span></a>
  </section>
  <section class="hc-group"><h3><i data-lucide="book-open"></i>Understand it</h3>
    <a class="hc" href="docs/protocols.html"><b><i data-lucide="network"></i>Protocols explained</b><span>HTTP, TLS, WebSocket, MQTT: animated</span></a>
    <a class="hc" href="docs/code/"><b><i data-lucide="code-xml"></i>Code explained</b><span>Every sketch, line by line, with an animated network scene</span></a>
    <a class="hc" href="docs/code/nodered.html"><b><i data-lucide="workflow"></i>Node-RED flows</b><span>Every node of the starter flow, drawn live</span></a>
  </section>
  <section class="hc-group"><h3><i data-lucide="package"></i>Build more</h3>
    <a class="hc" href="docs/code/extras/"><b><i data-lucide="puzzle"></i>Extras</b><span>12 small ESP32 + Node-RED projects, including Telegram bots, for fast groups and day 2</span></a>
    <a class="hc" href="docs/code/libraries.html"><b><i data-lucide="library"></i>Libraries & examples</b><span>Authors, GitHub links, built-in examples to try</span></a>
    <a class="hc" href="tinyml/"><b><i data-lucide="brain-circuit"></i>TinyML trainer</b><span>Lab 15: train gestures in the browser, run them on the ESP32</span></a>
  </section>
  <section class="hc-group"><h3><i data-lucide="wrench"></i>Hardware & help</h3>
    <a class="hc" href="docs/pinout.html"><b><i data-lucide="cpu"></i>ESP32 pinout</b><span>Every pin, 38-pin and 30-pin boards</span></a>
    <a class="hc" href="docs/hardware.html"><b><i data-lucide="cable"></i>Hardware & wiring</b><span>Kit list, wiring, the workshop pins</span></a>
    <a class="hc" href="docs/troubleshooting.html"><b><i data-lucide="life-buoy"></i>Troubleshooting</b><span>Upload, Wi-Fi, MQTT, Node-RED problems</span></a>
  </section>
  <section class="hc-group"><h3><i data-lucide="git-branch"></i>Code & feedback</h3>
    <a class="hc" href="https://github.com/e-labInnovations/iot-workshop/tree/main/firmware"><b><i data-lucide="git-branch"></i>Firmware on GitHub</b><span>All sketches and their Node-RED flows</span></a>
    <a class="hc" href="node-red/starter-flow.json"><b><i data-lucide="file-json"></i>Node-RED starter flow</b><span>Import once: dashboard, HTTP, WebSocket, MQTT, AI</span></a>
    <a class="hc" href="feedback/"><b><i data-lucide="message-square-heart"></i>Feedback form</b><span>After the workshop: two minutes, it really helps</span></a>
  </section>
</div>

## Instructors

- [Workshop plan](docs/workshop-plan.md): goals, timeline, schedule, risks
- [Instructor checklist](docs/instructor-checklist.md): dry run, venue test, progress cards
- [Backup plan](docs/backup-plan.md): Raspberry Pi, no internet needed
- [TinyML guide](docs/tinyml-guide.md): Lab 15 explained, how to rehearse and teach it

Source: [github.com/e-labInnovations/iot-workshop](https://github.com/e-labInnovations/iot-workshop)
