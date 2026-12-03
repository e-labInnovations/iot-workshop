# Extras: ESP32 + Node-RED

[← All sketches](../) · [Node-RED flows](../nodered.md) · [Lab guide](../../lab-guide.md)

Small projects for groups that finish early, or building blocks for your **day 2 project**. Each one is a short sketch plus a small Node-RED flow, and each needs only the parts in your kit.

All of them start from **[Lab 12](../lab12.md)**: the public broker `broker.emqx.io:1883`, your Wi-Fi in the `#define` lines, topics that start with `ws/<group>/`. Change `g01` to your group in the sketch **and** in the flow.

| # | Extra | You'll see | Parts | Node-RED learns |
|---|---|---|---|---|
| 1 | [Button → notification](extra01.md) | Press the button, a pop-up appears on the dashboard | button | `ui-notification`, counting in context |
| 2 | [Online / offline badge](extra02.md) | Pull the USB cable: the dashboard says "offline" by itself | none | MQTT **last will**, retained messages |
| 3 | [Dimmer slider](extra03.md) | Drag a slider, the LED gets brighter | LED | `ui-slider`, PWM on the ESP32 |
| 4 | [Night light in the cloud](extra04.md) | Cover the light sensor, the LED turns on | LDR, LED | A rule in a function node, `flow` context |
| 5 | [Too-hot alert](extra05.md) | Warm the DHT11: pop-up + LED blinks | DHT11, LED | Thresholds, "only once per crossing" |
| 6 | [LED scheduler](extra06.md) | Set on/off times, the LED follows the clock | LED | `inject` repeat, time zones |
| 7 | [Inside vs outside](extra07.md) | Your room next to the real weather outside | DHT11 | `http request` to a free weather API |
| 8 | [Morse messenger](extra08.md) | Type a word, the LED blinks it in Morse | LED | Text input → MQTT → device |
| 9 | [Friend's button](extra09.md) | Your button switches another group's LED | button, LED | Topics as addresses, two devices talking |
| 10 | [Telegram alert](extra10.md) | Button press or too hot: a message on your phone | button, DHT11 | Telegram bot, sender node, env variables |
| 11 | [Control from Telegram](extra11.md) | `/on` `/off` `/status` in Telegram switch the LED | LED | Telegram commands, replying to who asked |
| 12 | [Ask your room](extra12.md) | `/temp` answers with the latest reading and its age | DHT11 | Answering from memory, data age |

## How to use one

1. Open the sketch in `firmware/extras/x0N_.../`, set Wi-Fi and your group, upload.
2. In Node-RED: **☰ → Import** → select `nodered-flow.json` from the same folder (or use **Copy** / **Download** on the page) → **Import** → **Deploy**.
3. Open `/dashboard`: the extra adds its own card to your page.

The extras use their own node ids, so they can sit next to the starter flow. Where an extra uses the same topic as the starter flow (for example `led/set`), both react: that's MQTT working as designed.

## Make your own

Every extra follows the same pattern, and so can your project:

```
sensor ──publish──► broker ──► Node-RED (rule, dashboard, alert, API) ──publish──► broker ──► ESP32 does something
```

The Telegram extras (10 to 12) need one more thing: your own Telegram bot (2 minutes with @BotFather) and the Node-RED palette `node-red-contrib-telegrambot`. [Extra 10](extra10.md) walks you through it.

Pick a sensor you have, pick an action, and decide **where the decision lives**: on the chip (fast, works offline) or in Node-RED (easy to change from the dashboard).
