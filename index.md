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

1. **Before the workshop:** [Group setup](docs/student-setup.md) (about 45 min, do it as a group)
2. **On the day:** [Lab guide](docs/lab-guide.md) · [Code explained](docs/code/) · [Libraries & examples](docs/code/libraries.md) · [Node-RED flows](docs/code/nodered.md) · [Extras](docs/code/extras/) · [Hardware & wiring](docs/hardware.md) · [ESP32 pinout](docs/pinout.md) · [Troubleshooting](docs/troubleshooting.md)
3. **Slides:** [Open the slides](slides/)
4. **AI:** [TinyML trainer](tinyml/) (Lab 15)
5. **After the workshop:** [Feedback form](feedback/)
6. **Code:** [firmware](https://github.com/e-labInnovations/iot-workshop/tree/main/firmware) · [Node-RED starter flow](node-red/starter-flow.json)

## Instructors

- [Workshop plan](docs/workshop-plan.md): goals, timeline, schedule, risks
- [Instructor checklist](docs/instructor-checklist.md): dry run, venue test, progress cards
- [Backup plan](docs/backup-plan.md): Raspberry Pi, no internet needed
- [TinyML guide](docs/tinyml-guide.md): Lab 15 explained, how to rehearse and teach it

Source: [github.com/e-labInnovations/iot-workshop](https://github.com/e-labInnovations/iot-workshop)
