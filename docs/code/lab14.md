# Lab 14 code: Ask your device (AI in Node-RED)
{% raw %}

[← All sketches](./) · [Lab 14 steps](../lab-guide.md#lab-14-ask-your-device-30-min) · [Source: `node-red/ai/`](https://github.com/e-labInnovations/iot-workshop/tree/main/node-red/ai) · [Next: Lab 15 →](lab15.md)

**What it does:** a chat card on your dashboard. You type a question; Node-RED sends it to an AI model (on Groq) together with your latest sensor reading and the LED state. The AI answers in plain English, and it can switch your LED by itself.

**New ideas:** calling an AI model over HTTP, a system prompt, **tool calling** (letting the AI trigger a real action), an API key kept in an environment variable, a custom dashboard widget (`ui-template`).

## How it's connected

<div class="ns-doc tall" data-story="lab14" data-snoop="0"></div>

**No new sketch.** Your ESP32 keeps running [Lab 12](lab12.md) or [Lab 13](lab13.md) unchanged. Everything new is on the **AI** tab of the starter flow. The ESP32 doesn't know an AI exists: it just receives `ON`/`OFF` on `led/set`, as before.

## What you need

| Thing | Where |
|---|---|
| A Groq API key (free) | <https://console.groq.com/keys>, sign in with Google, **Create API key** |
| The **AI** tab | Already in `node-red/starter-flow.json` |
| The key on the tab | Double-click the **AI** tab → **Environment variables** → `GROQ_API_KEY`, type **credential** → Done → Deploy |
| Optional: another model | Env variable `GROQ_MODEL` (default `openai/gpt-oss-20b`) |

The key is a password to your Groq account. Keep it in the tab's credential variable: Node-RED stores credentials encrypted and never puts them in an export, so it doesn't leak when you share the flow. Never paste it into a function node, a screenshot or a chat.

<!-- libs:start -->

### Libraries to install

Nothing new: Lab 14 runs the Lab 12 or Lab 13 sketch unchanged.

<!-- libs:end -->

## The flow

![Node-RED flow for Lab 14](img/nodered-lab14.png)

<!-- palette:start -->

### Palette (Node-RED nodes this needs)

| Package | Nodes used here | How to install | Tested version |
|---|---|---|---|
| Node-RED (built in) | `debug`, `comment`, `function`, `catch`, `http request`, `mqtt in`, `mqtt out` | Nothing to install | 4.1 |
| @flowfuse/node-red-dashboard | `ui-template` | ☰ → Manage palette → Install → search `@flowfuse/node-red-dashboard` | 1.38.0 |

<!-- palette:end -->

### The journey of one question

1. You type *"It's dark, switch on the light"* in the **chat** card. The card sends `msg.payload = "It's dark, switch on the light"`.
2. **ask the AI** builds a request: a system prompt that includes the latest reading and the LED state, the last few chat turns, your question, and one tool, `set_led`. Output 1 goes to **Groq**; output 2 sends your question back to the chat so it appears as a bubble.
3. **Groq** (an `http request` node) POSTs it to `https://api.groq.com/openai/v1/chat/completions`. It's a plain HTTPS request, just like the ESP32's POST in [Lab 8](lab08.md).
4. The AI decides to call the tool: `set_led` with `{"state":"ON"}`.
5. **read the answer** sees the tool call. It sends `ON` to **led/set** (and the debug node **AI switched the LED**), adds "Done: LED switched ON" to the conversation, and sends the request back to **Groq** for the AI's final words.
6. Groq answers in words: *"It's 12 % light in here, so I've switched the LED on."*
7. **read the answer** sends that text to the **chat** card. Meanwhile the ESP32 has switched its LED and published `led/state`, which **remember LED** stores for the next question.

Steps 4 and 5 are what makes this more than a chatbot: the AI doesn't touch the hardware itself. It only **asks** for `set_led`, and *your* code checks the request and publishes the MQTT command.

### Node by node

| Node | Palette type | What it does | Settings |
|---|---|---|---|
| **sensors** | `mqtt in` | Subscribes to the readings | `ws/g01/sensors`, QoS 1, parsed JSON |
| **remember reading** | `function` | Saves the newest reading in flow context | 0 outputs |
| **led/state** | `mqtt in` | Subscribes to the LED's real state | `ws/g01/led/state`, QoS 1, text |
| **remember LED** | `function` | Saves the LED state in flow context | 0 outputs |
| **chat** | `ui-template` (dashboard 2) | The chat card: bubbles, input box, example buttons | Group **Ask your device (AI)** |
| **ask the AI** | `function` | Builds the AI request | 3 outputs: request to Groq, your question (to the chat), error (to the chat) |
| **Groq** | `http request` | Calls the AI | POST `https://api.groq.com/openai/v1/chat/completions`, return *a parsed JSON object*; URL, headers and body come from the message |
| **read the answer** | `function` | Handles a tool call, an answer, or an HTTP error | 3 outputs: led/set, ask again (back to Groq), answer (to the chat) |
| **led/set** | `mqtt out` | Publishes the AI's command to the ESP32 | `ws/g01/led/set`, QoS 1, retain false |
| **AI switched the LED** | `debug` | Shows each AI command in the debug sidebar | |
| **AI errors** | `catch` | Catches errors thrown in **ask the AI**, **Groq** or **read the answer** | Scope: those three nodes |
| **explain error** | `function` | Turns the error into a chat bubble | |

All MQTT nodes share the same **MQTT broker** config node as the IoT Workshop tab, so this tab follows whatever broker you set in Lab 11 or Lab 13. Change `g01` to your group in its three MQTT nodes too.

## The small function nodes

**remember reading**

```javascript
flow.set("last", { data: msg.payload, at: Date.now() });
return null;
```

`flow.set` stores a value in **flow context**: memory shared by every node on this tab. We keep the reading and the time it arrived (`Date.now()`, milliseconds), so the AI can be told how old it is. `return null` sends nothing on.

**remember LED**

```javascript
flow.set("led", String(msg.payload));
return null;
```

Stores `"ON"` or `"OFF"`, the state the ESP32 really reported.

**explain error**

```javascript
return { payload: { role: "assistant", text: "Something went wrong: " + (msg.error && msg.error.message || "unknown error") } };
```

A **catch** node puts the error in `msg.error`. This turns it into a message the chat shows as an assistant bubble, so a student sees "Something went wrong: ..." instead of a silent failure.

## ask the AI (`node-red/ai/ask.js`)

This is the code inside the **ask the AI** function node. (`build_flow.py` copies the file into the flow; editing the node in Node-RED changes only your copy.)

```javascript
// Turns what you typed into a request for the AI (Groq).
// The AI gets: who it is, the latest sensor reading, the LED state,
// the last few chat turns, and one tool it may use: set_led.
const key = env.get("GROQ_API_KEY");
const question = String(msg.payload || "").trim().slice(0, 500);
if (!question) return null;

const you = { payload: { role: "user", text: question } };   // shows your question in the chat
if (!key) {
    return [null, you, { payload: { role: "assistant",
        text: "I have no AI key yet. In Node-RED: double-click the \"AI\" tab, Environment variables, set GROQ_API_KEY, Deploy." } }];
}

const last = flow.get("last");                 // set by "remember reading"
const led = flow.get("led") || "unknown";      // set by "remember LED"
let reading = "No reading yet: the device may be offline.";
if (last) {
    const age = Math.round((Date.now() - last.at) / 1000);
    reading = `Latest reading (${age} s ago): ${JSON.stringify(last.data)}.`;
}

const system =
    "You are the voice of a small IoT device that students built today: an ESP32 with a " +
    "DHT11 (temperature in °C, humidity in %), a light sensor (light in %, 0 = dark) and an LED. " +
    reading + ` The LED is ${led}. ` +
    "Answer in 1 to 3 short, friendly sentences, using the real numbers. " +
    "Call set_led when the user asks to change the LED, or when it clearly helps (for example it is dark). " +
    "If the reading is old or missing, say the device seems offline.";

const history = flow.get("chat") || [];        // last turns, so "and now?" makes sense
msg.messages = [{ role: "system", content: system }, ...history, { role: "user", content: question }];
msg.question = question;
msg.round = 1;
msg.headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
msg.tools = [{
    type: "function",
    function: {
        name: "set_led",
        description: "Turn the device's LED on or off",
        parameters: { type: "object", properties: { state: { type: "string", enum: ["ON", "OFF"] } }, required: ["state"] },
    },
}];
msg.payload = {
    model: env.get("GROQ_MODEL") || "openai/gpt-oss-20b",
    messages: msg.messages,
    tools: msg.tools,
    reasoning_effort: "low",
    max_tokens: 400,
};
return [msg, you, null];
```

### Line by line

```javascript
const key = env.get("GROQ_API_KEY");
```

Reads the key from the **AI** tab's environment variables. `env.get` looks at the node, then its tab, then Node-RED's own environment.

```javascript
const question = String(msg.payload || "").trim().slice(0, 500);
if (!question) return null;
```

The text from the chat card, without spaces at the ends, cut at 500 characters (a long paste would cost more tokens). An empty question does nothing.

```javascript
const you = { payload: { role: "user", text: question } };   // shows your question in the chat
```

A message for the chat card, so your question appears as a bubble on the right.

```javascript
if (!key) {
    return [null, you, { payload: { role: "assistant",
        text: "I have no AI key yet. In Node-RED: double-click the \"AI\" tab, Environment variables, set GROQ_API_KEY, Deploy." } }];
}
```

No key? Don't call Groq at all. The node has 3 outputs, so it returns an array of 3: nothing to Groq, your question to the chat, and a helpful reply to the chat.

```javascript
const last = flow.get("last");                 // set by "remember reading"
const led = flow.get("led") || "unknown";      // set by "remember LED"
let reading = "No reading yet: the device may be offline.";
if (last) {
    const age = Math.round((Date.now() - last.at) / 1000);
    reading = `Latest reading (${age} s ago): ${JSON.stringify(last.data)}.`;
}
```

Reads back what the two small nodes saved and writes a sentence like `Latest reading (3 s ago): {"temperature":28.4,"humidity":61}.` The age matters: if the last reading is 10 minutes old, the AI should say the device seems offline rather than report stale numbers as "now".

```javascript
const system =
    "You are the voice of a small IoT device ..." +
    reading + ` The LED is ${led}. ` +
    "Answer in 1 to 3 short, friendly sentences, using the real numbers. " +
    "Call set_led when the user asks to change the LED, or when it clearly helps (for example it is dark). " +
    "If the reading is old or missing, say the device seems offline.";
```

The **system prompt**: instructions the AI reads before your question. It says who the AI is, what sensors exist and their units, the live data, how to answer, and when to use the tool. The model knows nothing about your room; everything it says about it comes from this text.

```javascript
const history = flow.get("chat") || [];        // last turns, so "and now?" makes sense
msg.messages = [{ role: "system", content: system }, ...history, { role: "user", content: question }];
```

AI models remember nothing between requests. To make a follow-up like *"and now?"* work, we send the last few turns again each time: system prompt, then the history, then the new question. `...history` spreads the saved array into this one.

```javascript
msg.question = question;
msg.round = 1;
```

Kept on the message for **read the answer**: the question (to save in the history) and a round counter (to stop endless tool loops).

```javascript
msg.headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
```

HTTP headers for the **Groq** node. `Authorization: Bearer <key>` is how most AI APIs check who you are. The `http request` node sends any headers it finds in `msg.headers`.

```javascript
msg.tools = [{
    type: "function",
    function: {
        name: "set_led",
        description: "Turn the device's LED on or off",
        parameters: { type: "object", properties: { state: { type: "string", enum: ["ON", "OFF"] } }, required: ["state"] },
    },
}];
```

The **tool** the AI may call. We describe it with a name, a sentence and a JSON Schema for its arguments: exactly one field, `state`, which must be `"ON"` or `"OFF"`. The model never runs code; when it wants the LED changed, it replies with "call `set_led` with `{"state":"ON"}`" and our code decides what to do.

```javascript
msg.payload = {
    model: env.get("GROQ_MODEL") || "openai/gpt-oss-20b",
    messages: msg.messages,
    tools: msg.tools,
    reasoning_effort: "low",
    max_tokens: 400,
};
return [msg, you, null];
```

The request body, in the OpenAI-compatible format Groq accepts. `openai/gpt-oss-20b` is a fast open model that supports tool calling (about half a second per answer on Groq). It is a *reasoning* model: it thinks before answering, and `reasoning_effort: "low"` keeps that thinking short, so answers come quickly and cost fewer tokens; switching an LED doesn't need deep thought. `max_tokens` caps the answer length. Output 1 (the request) goes to **Groq**, output 2 (your question) to the chat.

## read the answer (`node-red/ai/answer.js`)

```javascript
// Reads the AI's answer. Three possibilities:
//   1. it wants to use the tool set_led  -> send led/set to the ESP32, tell the AI it worked, ask again
//   2. it answered in words              -> show it in the chat
//   3. something went wrong              -> explain it in the chat
const say = (text) => [null, null, { payload: { role: "assistant", text } }];

if (msg.statusCode !== 200) {
    const why = { 401: "the GROQ_API_KEY is wrong", 429: "too many questions right now, wait a minute" }[msg.statusCode];
    return say(`The AI didn't answer (HTTP ${msg.statusCode}${why ? ": " + why : ""}).`);
}

const m = msg.payload.choices[0].message;
const calls = m.tool_calls || [];

if (calls.length && msg.round < 3) {
    let command = null;
    msg.messages.push({ role: "assistant", content: m.content || "", tool_calls: calls });
    for (const c of calls) {
        let state = null;
        try { state = JSON.parse(c.function.arguments).state; } catch (e) { /* bad arguments */ }
        const ok = c.function.name === "set_led" && (state === "ON" || state === "OFF");
        if (ok) command = { payload: state };
        msg.messages.push({ role: "tool", tool_call_id: c.id, content: ok ? `Done: LED switched ${state}.` : "That tool call was not valid." });
    }
    msg.round += 1;
    msg.headers = { Authorization: "Bearer " + env.get("GROQ_API_KEY"), "Content-Type": "application/json" };
    msg.payload = { model: env.get("GROQ_MODEL") || "openai/gpt-oss-20b", messages: msg.messages,
        tools: msg.tools, tool_choice: "none", reasoning_effort: "low", max_tokens: 300 };
    return [command, msg, null];           // command to the ESP32, and ask the AI for its final words
}

const text = (m.content || "").trim() || "Done.";
const history = (flow.get("chat") || []).concat([{ role: "user", content: msg.question }, { role: "assistant", content: text }]);
flow.set("chat", history.slice(-8));       // remember the last 4 questions and answers
return say(text);
```

### Line by line

```javascript
const say = (text) => [null, null, { payload: { role: "assistant", text } }];
```

A helper that returns a message on output 3 only: an assistant bubble for the chat.

```javascript
if (msg.statusCode !== 200) {
    const why = { 401: "the GROQ_API_KEY is wrong", 429: "too many questions right now, wait a minute" }[msg.statusCode];
    return say(`The AI didn't answer (HTTP ${msg.statusCode}${why ? ": " + why : ""}).`);
}
```

The **Groq** node puts the HTTP status in `msg.statusCode`. Anything but 200 becomes a chat message; for the two common ones (401 wrong key, 429 rate limit) we add the reason.

```javascript
const m = msg.payload.choices[0].message;
const calls = m.tool_calls || [];
```

The answer is in `choices[0].message`. If the AI wants a tool, `tool_calls` is a list; otherwise it's missing and we use an empty list.

```javascript
if (calls.length && msg.round < 3) {
    let command = null;
    msg.messages.push({ role: "assistant", content: m.content || "", tool_calls: calls });
```

The AI asked for a tool (and we haven't looped too often: at most 2 tool rounds). First we add the AI's own tool-call message to the conversation, as the API requires.

```javascript
    for (const c of calls) {
        let state = null;
        try { state = JSON.parse(c.function.arguments).state; } catch (e) { /* bad arguments */ }
        const ok = c.function.name === "set_led" && (state === "ON" || state === "OFF");
        if (ok) command = { payload: state };
        msg.messages.push({ role: "tool", tool_call_id: c.id, content: ok ? `Done: LED switched ${state}.` : "That tool call was not valid." });
    }
```

For each tool call: the arguments arrive as JSON **text**, so we parse them (inside `try`, in case the model sends something broken). We **check** the call: right tool name, and the state really is `ON` or `OFF`. Only then do we prepare the command. Never trust an AI's output blindly before it touches hardware. Then we add a `tool` message with the result, linked by `tool_call_id`, so the AI knows what happened.

```javascript
    msg.round += 1;
    msg.headers = { Authorization: "Bearer " + env.get("GROQ_API_KEY"), "Content-Type": "application/json" };
    msg.payload = { model: env.get("GROQ_MODEL") || "openai/gpt-oss-20b", messages: msg.messages,
        tools: msg.tools, tool_choice: "none", reasoning_effort: "low", max_tokens: 300 };
    return [command, msg, null];           // command to the ESP32, and ask the AI for its final words
}
```

Build the second request: the whole conversation so far, now including the tool result. `tool_choice: "none"` tells the model "no more tools, just answer in words". Output 1 sends `ON`/`OFF` to **led/set** (if the call was valid), output 2 loops the request back to **Groq**.

```javascript
const text = (m.content || "").trim() || "Done.";
const history = (flow.get("chat") || []).concat([{ role: "user", content: msg.question }, { role: "assistant", content: text }]);
flow.set("chat", history.slice(-8));       // remember the last 4 questions and answers
return say(text);
```

A normal answer in words. Save the question and answer in the chat history, keeping only the last 8 messages (4 questions, 4 answers) so requests stay small, and show the answer in the chat.

## The chat card (`node-red/ai/chat.vue`)

A Dashboard 2 **ui-template** node holds a small [Vue](https://vuejs.org/) component: HTML, a script and CSS.

```html
<template>
  <div class="ai-chat">
    <div class="log" ref="log">
      <div v-for="(m, i) in items" :key="i" :class="['bubble', m.role]">{{ m.text }}</div>
      <div v-if="busy" class="bubble assistant thinking">thinking…</div>
    </div>
    <form class="ask" @submit.prevent="ask">
      <input v-model="text" maxlength="500" placeholder="Ask your device… e.g. Is it hot in here? Turn on the light." />
      <button type="submit" :disabled="!text.trim()">Send</button>
    </form>
    <div class="chips">
      <button v-for="q in examples" :key="q" type="button" @click="text = q; ask()">{{ q }}</button>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      items: [{ role: 'assistant', text: "Hi! I can read my sensors and switch my LED. Ask me anything." }],
      text: '',
      busy: false,
      examples: ['How is the room?', 'Turn on the light', 'Is it dark here?', 'Switch everything off'],
    }
  },
  watch: {
    msg(m) {
      const p = m && m.payload
      if (!p || !p.text) return
      this.items.push(p)
      if (p.role === 'assistant') this.busy = false
      this.$nextTick(() => { const l = this.$refs.log; if (l) l.scrollTop = l.scrollHeight })
    },
  },
  methods: {
    ask() {
      const t = this.text.trim()
      if (!t) return
      this.send({ payload: t })
      this.text = ''
      this.busy = true
      setTimeout(() => { this.busy = false }, 30000)
    },
  },
}
</script>

<style scoped>
.ai-chat { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.log { height: 280px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
.bubble { max-width: 85%; padding: 8px 12px; border-radius: 14px; line-height: 1.4; white-space: pre-wrap; }
.bubble.user { align-self: flex-end; background: #0f766e; color: #fff; border-bottom-right-radius: 4px; }
.bubble.assistant { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }
.thinking { color: #64748b; font-style: italic; }
.ask { display: flex; gap: 8px; }
.ask input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }
.ask button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }
.ask button:disabled { opacity: .5; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button { padding: 4px 10px; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; font-size: 13px; cursor: pointer; }
</style>
```

**`<template>`: what you see**

- `.log` is the scrolling list of bubbles. `v-for="(m, i) in items"` draws one `<div>` per message; `:class="['bubble', m.role]"` gives it the class `user` or `assistant`, which the CSS uses to put it right (teal) or left (white).
- `v-if="busy"` shows a grey *thinking…* bubble while waiting.
- The `<form>` holds the input. `v-model="text"` links the box to the `text` variable both ways. `@submit.prevent="ask"` runs `ask()` on Enter or Send, without reloading the page. The button is disabled while the box is empty.
- `.chips` are the example questions; clicking one fills the box and sends it.

**`<script>`: how it behaves**

- `data()` holds the component's state: the list of messages (starting with a greeting), the text being typed, `busy`, and the examples.
- `watch: { msg(m) { ... } }`: Dashboard 2 sets `msg` every time a message arrives at the node's input. If it has a `payload.text`, it is added to the list; an assistant message also clears `busy`. `$nextTick` waits until Vue has drawn the new bubble, then scrolls to the bottom.
- `ask()`: `this.send({ payload: t })` sends a message out of the node's output, to **ask the AI**. Then it clears the box and shows *thinking…*; a 30 s timer clears it in case no answer ever comes.

**`<style scoped>`: how it looks.** `scoped` means these CSS rules apply only inside this card, so they can't break the rest of the dashboard.

## On the dashboard

```
Hi! I can read my sensors and switch my LED. Ask me anything.
                                   It's dark, switch on the light
It's only 12 % light in here, so I've switched the LED on.
```

In the Node-RED debug sidebar, **AI switched the LED** shows `"ON"`, and on the ESP32's Serial Monitor (Lab 12 or 13): `Received ON`.

### Node-RED flow for just this lab

Saved next to the code: [`node-red/ai/nodered-flow.json`](https://github.com/e-labInnovations/iot-workshop/blob/main/node-red/ai/nodered-flow.json). It opens on its own tab, **Lab 14: AI chat**, with the dashboard and broker settings it needs. Import it (☰ → **Import** → select the file or paste it → **Import** → **Deploy**) **instead of** the starter flow, not as well: both use the same URLs and topics. Needs `@flowfuse/node-red-dashboard`. After importing, set your Groq key: double-click the tab, **Environment variables**, `GROQ_API_KEY`. Never share the key.

```json
[
  {
    "id": "ws_ai_tab",
    "type": "tab",
    "label": "Lab 14: AI chat",
    "disabled": false,
    "info": "**Ask your device.** Type in the chat on the dashboard. Node-RED sends your question, the latest sensor reading and the LED state to an AI model (Groq). The AI answers, and can switch the LED by itself.\n\n**Setup:** get a free key at https://console.groq.com/keys, then double-click this tab, *Environment variables*, set `GROQ_API_KEY` (type: credential), Done, Deploy.\n\nOptional: `GROQ_MODEL` (default `openai/gpt-oss-20b`).",
    "env": [
      {
        "name": "GROQ_API_KEY",
        "value": "",
        "type": "cred"
      }
    ]
  },
  {
    "id": "ws_ai_c1",
    "type": "comment",
    "z": "ws_ai_tab",
    "name": "AI) dashboard chat -> Groq -> answer (and maybe led/set)",
    "info": "1. **ask the AI** builds the request: system prompt with the latest reading, chat history, and one tool (`set_led`).\n2. **Groq** is a plain HTTP request, like the ESP32's POST in Lab 8.\n3. **read the answer**: if the AI called `set_led`, publish led/set and ask the AI again for its final words; otherwise show the answer.",
    "x": 250,
    "y": 40,
    "wires": []
  },
  {
    "id": "ws_ai_in_sensors",
    "type": "mqtt in",
    "z": "ws_ai_tab",
    "name": "sensors",
    "topic": "ws/g01/sensors",
    "qos": "1",
    "datatype": "json",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 120,
    "y": 100,
    "wires": [
      [
        "ws_ai_mem"
      ]
    ]
  },
  {
    "id": "ws_ai_mem",
    "type": "function",
    "z": "ws_ai_tab",
    "name": "remember reading",
    "func": "flow.set(\"last\", { data: msg.payload, at: Date.now() });\nreturn null;",
    "outputs": 0,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [],
    "x": 330,
    "y": 100,
    "wires": []
  },
  {
    "id": "ws_ai_in_led",
    "type": "mqtt in",
    "z": "ws_ai_tab",
    "name": "led/state",
    "topic": "ws/g01/led/state",
    "qos": "1",
    "datatype": "utf8",
    "broker": "ws_broker",
    "nl": false,
    "rap": true,
    "rh": 0,
    "inputs": 0,
    "x": 120,
    "y": 150,
    "wires": [
      [
        "ws_ai_led"
      ]
    ]
  },
  {
    "id": "ws_ai_led",
    "type": "function",
    "z": "ws_ai_tab",
    "name": "remember LED",
    "func": "flow.set(\"led\", String(msg.payload));\nreturn null;",
    "outputs": 0,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [],
    "x": 330,
    "y": 150,
    "wires": []
  },
  {
    "id": "ws_ai_chat",
    "type": "ui-template",
    "z": "ws_ai_tab",
    "group": "ws_grp_ai",
    "page": "",
    "ui": "",
    "name": "chat",
    "order": 1,
    "width": 0,
    "height": 0,
    "head": "",
    "format": "<template>\n  <div class=\"ai-chat\">\n    <div class=\"log\" ref=\"log\">\n      <div v-for=\"(m, i) in items\" :key=\"i\" :class=\"['bubble', m.role]\">{{ m.text }}</div>\n      <div v-if=\"busy\" class=\"bubble assistant thinking\">thinking…</div>\n    </div>\n    <form class=\"ask\" @submit.prevent=\"ask\">\n      <input v-model=\"text\" maxlength=\"500\" placeholder=\"Ask your device… e.g. Is it hot in here? Turn on the light.\" />\n      <button type=\"submit\" :disabled=\"!text.trim()\">Send</button>\n    </form>\n    <div class=\"chips\">\n      <button v-for=\"q in examples\" :key=\"q\" type=\"button\" @click=\"text = q; ask()\">{{ q }}</button>\n    </div>\n  </div>\n</template>\n\n<script>\nexport default {\n  data() {\n    return {\n      items: [{ role: 'assistant', text: \"Hi! I can read my sensors and switch my LED. Ask me anything.\" }],\n      text: '',\n      busy: false,\n      examples: ['How is the room?', 'Turn on the light', 'Is it dark here?', 'Switch everything off'],\n    }\n  },\n  watch: {\n    msg(m) {\n      const p = m && m.payload\n      if (!p || !p.text) return\n      this.items.push(p)\n      if (p.role === 'assistant') this.busy = false\n      this.$nextTick(() => { const l = this.$refs.log; if (l) l.scrollTop = l.scrollHeight })\n    },\n  },\n  methods: {\n    ask() {\n      const t = this.text.trim()\n      if (!t) return\n      this.send({ payload: t })\n      this.text = ''\n      this.busy = true\n      setTimeout(() => { this.busy = false }, 30000)\n    },\n  },\n}\n</script>\n\n<style scoped>\n.ai-chat { display: flex; flex-direction: column; gap: 8px; width: 100%; }\n.log { height: 280px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }\n.bubble { max-width: 85%; padding: 8px 12px; border-radius: 14px; line-height: 1.4; white-space: pre-wrap; }\n.bubble.user { align-self: flex-end; background: #0f766e; color: #fff; border-bottom-right-radius: 4px; }\n.bubble.assistant { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }\n.thinking { color: #64748b; font-style: italic; }\n.ask { display: flex; gap: 8px; }\n.ask input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; }\n.ask button { padding: 10px 16px; border: 0; border-radius: 8px; background: #0f766e; color: #fff; font-weight: 600; cursor: pointer; }\n.ask button:disabled { opacity: .5; }\n.chips { display: flex; flex-wrap: wrap; gap: 6px; }\n.chips button { padding: 4px 10px; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; font-size: 13px; cursor: pointer; }\n</style>\n",
    "storeOutMessages": false,
    "passthru": false,
    "resendOnRefresh": false,
    "templateScope": "local",
    "className": "",
    "x": 110,
    "y": 240,
    "wires": [
      [
        "ws_ai_ask"
      ]
    ]
  },
  {
    "id": "ws_ai_ask",
    "type": "function",
    "z": "ws_ai_tab",
    "name": "ask the AI",
    "func": "// Turns what you typed into a request for the AI (Groq).\n// The AI gets: who it is, the latest sensor reading, the LED state,\n// the last few chat turns, and one tool it may use: set_led.\nconst key = env.get(\"GROQ_API_KEY\");\nconst question = String(msg.payload || \"\").trim().slice(0, 500);\nif (!question) return null;\n\nconst you = { payload: { role: \"user\", text: question } };   // shows your question in the chat\nif (!key) {\n    return [null, you, { payload: { role: \"assistant\",\n        text: \"I have no AI key yet. In Node-RED: double-click the \\\"AI\\\" tab, Environment variables, set GROQ_API_KEY, Deploy.\" } }];\n}\n\nconst last = flow.get(\"last\");                 // set by \"remember reading\"\nconst led = flow.get(\"led\") || \"unknown\";      // set by \"remember LED\"\nlet reading = \"No reading yet: the device may be offline.\";\nif (last) {\n    const age = Math.round((Date.now() - last.at) / 1000);\n    reading = `Latest reading (${age} s ago): ${JSON.stringify(last.data)}.`;\n}\n\nconst system =\n    \"You are the voice of a small IoT device that students built today: an ESP32 with a \" +\n    \"DHT11 (temperature in °C, humidity in %), a light sensor (light in %, 0 = dark) and an LED. \" +\n    reading + ` The LED is ${led}. ` +\n    \"Answer in 1 to 3 short, friendly sentences, using the real numbers. \" +\n    \"Call set_led when the user asks to change the LED, or when it clearly helps (for example it is dark). \" +\n    \"If the reading is old or missing, say the device seems offline.\";\n\nconst history = flow.get(\"chat\") || [];        // last turns, so \"and now?\" makes sense\nmsg.messages = [{ role: \"system\", content: system }, ...history, { role: \"user\", content: question }];\nmsg.question = question;\nmsg.round = 1;\nmsg.headers = { Authorization: \"Bearer \" + key, \"Content-Type\": \"application/json\" };\nmsg.tools = [{\n    type: \"function\",\n    function: {\n        name: \"set_led\",\n        description: \"Turn the device's LED on or off\",\n        parameters: { type: \"object\", properties: { state: { type: \"string\", enum: [\"ON\", \"OFF\"] } }, required: [\"state\"] },\n    },\n}];\nmsg.payload = {\n    model: env.get(\"GROQ_MODEL\") || \"openai/gpt-oss-20b\",\n    messages: msg.messages,\n    tools: msg.tools,\n    reasoning_effort: \"low\",\n    max_tokens: 400,\n};\nreturn [msg, you, null];\n",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "request to Groq",
      "your question (to the chat)",
      "error (to the chat)"
    ],
    "x": 290,
    "y": 240,
    "wires": [
      [
        "ws_ai_groq"
      ],
      [
        "ws_ai_chat"
      ],
      [
        "ws_ai_chat"
      ]
    ]
  },
  {
    "id": "ws_ai_groq",
    "type": "http request",
    "z": "ws_ai_tab",
    "name": "Groq",
    "method": "POST",
    "ret": "obj",
    "paytoqs": "ignore",
    "url": "https://api.groq.com/openai/v1/chat/completions",
    "tls": "",
    "persist": false,
    "proxy": "",
    "insecureHTTPParser": false,
    "authType": "",
    "senderr": false,
    "headers": [],
    "x": 470,
    "y": 240,
    "wires": [
      [
        "ws_ai_answer"
      ]
    ]
  },
  {
    "id": "ws_ai_answer",
    "type": "function",
    "z": "ws_ai_tab",
    "name": "read the answer",
    "func": "// Reads the AI's answer. Three possibilities:\n//   1. it wants to use the tool set_led  -> send led/set to the ESP32, tell the AI it worked, ask again\n//   2. it answered in words              -> show it in the chat\n//   3. something went wrong              -> explain it in the chat\nconst say = (text) => [null, null, { payload: { role: \"assistant\", text } }];\n\nif (msg.statusCode !== 200) {\n    const why = { 401: \"the GROQ_API_KEY is wrong\", 429: \"too many questions right now, wait a minute\" }[msg.statusCode];\n    return say(`The AI didn't answer (HTTP ${msg.statusCode}${why ? \": \" + why : \"\"}).`);\n}\n\nconst m = msg.payload.choices[0].message;\nconst calls = m.tool_calls || [];\n\nif (calls.length && msg.round < 3) {\n    let command = null;\n    msg.messages.push({ role: \"assistant\", content: m.content || \"\", tool_calls: calls });\n    for (const c of calls) {\n        let state = null;\n        try { state = JSON.parse(c.function.arguments).state; } catch (e) { /* bad arguments */ }\n        const ok = c.function.name === \"set_led\" && (state === \"ON\" || state === \"OFF\");\n        if (ok) command = { payload: state };\n        msg.messages.push({ role: \"tool\", tool_call_id: c.id, content: ok ? `Done: LED switched ${state}.` : \"That tool call was not valid.\" });\n    }\n    msg.round += 1;\n    msg.headers = { Authorization: \"Bearer \" + env.get(\"GROQ_API_KEY\"), \"Content-Type\": \"application/json\" };\n    msg.payload = { model: env.get(\"GROQ_MODEL\") || \"openai/gpt-oss-20b\", messages: msg.messages,\n        tools: msg.tools, tool_choice: \"none\", reasoning_effort: \"low\", max_tokens: 300 };\n    return [command, msg, null];           // command to the ESP32, and ask the AI for its final words\n}\n\nconst text = (m.content || \"\").trim() || \"Done.\";\nconst history = (flow.get(\"chat\") || []).concat([{ role: \"user\", content: msg.question }, { role: \"assistant\", content: text }]);\nflow.set(\"chat\", history.slice(-8));       // remember the last 4 questions and answers\nreturn say(text);\n",
    "outputs": 3,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [
      "led/set",
      "ask again (after the tool)",
      "answer (to the chat)"
    ],
    "x": 650,
    "y": 240,
    "wires": [
      [
        "ws_ai_out_led",
        "ws_ai_dbg"
      ],
      [
        "ws_ai_groq"
      ],
      [
        "ws_ai_chat"
      ]
    ]
  },
  {
    "id": "ws_ai_out_led",
    "type": "mqtt out",
    "z": "ws_ai_tab",
    "name": "led/set",
    "topic": "ws/g01/led/set",
    "qos": "1",
    "retain": "false",
    "respTopic": "",
    "contentType": "",
    "userProps": "",
    "correl": "",
    "expiry": "",
    "broker": "ws_broker",
    "x": 870,
    "y": 200,
    "wires": []
  },
  {
    "id": "ws_ai_dbg",
    "type": "debug",
    "z": "ws_ai_tab",
    "name": "AI switched the LED",
    "active": true,
    "tosidebar": true,
    "console": false,
    "tostatus": false,
    "complete": "payload",
    "targetType": "msg",
    "statusVal": "",
    "statusType": "auto",
    "x": 900,
    "y": 160,
    "wires": []
  },
  {
    "id": "ws_ai_catch",
    "type": "catch",
    "z": "ws_ai_tab",
    "name": "AI errors",
    "scope": [
      "ws_ai_groq",
      "ws_ai_ask",
      "ws_ai_answer"
    ],
    "uncaught": false,
    "x": 120,
    "y": 320,
    "wires": [
      [
        "ws_ai_err"
      ]
    ]
  },
  {
    "id": "ws_ai_err",
    "type": "function",
    "z": "ws_ai_tab",
    "name": "explain error",
    "func": "return { payload: { role: \"assistant\", text: \"Something went wrong: \" + (msg.error && msg.error.message || \"unknown error\") } };",
    "outputs": 1,
    "timeout": 0,
    "noerr": 0,
    "initialize": "",
    "finalize": "",
    "libs": [],
    "outputLabels": [],
    "x": 310,
    "y": 320,
    "wires": [
      [
        "ws_ai_chat"
      ]
    ]
  },
  {
    "id": "ws_broker",
    "type": "mqtt-broker",
    "name": "MQTT broker",
    "broker": "broker.emqx.io",
    "port": "1883",
    "tls": "",
    "clientid": "",
    "autoConnect": true,
    "usetls": false,
    "protocolVersion": "4",
    "keepalive": "60",
    "cleansession": true,
    "autoUnsubscribe": true,
    "birthTopic": "",
    "birthQos": "0",
    "birthRetain": "false",
    "birthPayload": "",
    "birthMsg": {},
    "closeTopic": "",
    "closeQos": "0",
    "closeRetain": "false",
    "closePayload": "",
    "closeMsg": {},
    "willTopic": "",
    "willQos": "0",
    "willRetain": "false",
    "willPayload": "",
    "willMsg": {},
    "userProps": "",
    "sessionExpiry": ""
  },
  {
    "id": "ws_grp_ai",
    "type": "ui-group",
    "name": "Ask your device (AI)",
    "page": "ws_ui_page",
    "width": "6",
    "height": "1",
    "order": 4,
    "showTitle": true,
    "className": "",
    "visible": "true",
    "disabled": "false",
    "groupType": "default"
  },
  {
    "id": "ws_ui_base",
    "type": "ui-base",
    "name": "IoT Workshop",
    "path": "/dashboard",
    "appIcon": "",
    "includeClientData": true,
    "acceptsClientConfig": [
      "ui-notification",
      "ui-control"
    ],
    "showPathInSidebar": false,
    "headerContent": "page",
    "navigationStyle": "default",
    "titleBarStyle": "default",
    "allowInstall": true
  },
  {
    "id": "ws_ui_page",
    "type": "ui-page",
    "name": "My IoT Device",
    "ui": "ws_ui_base",
    "path": "/home",
    "icon": "chip",
    "layout": "grid",
    "theme": "ws_ui_theme",
    "breakpoints": [
      {
        "name": "Default",
        "px": "0",
        "cols": "3"
      },
      {
        "name": "Tablet",
        "px": "576",
        "cols": "6"
      },
      {
        "name": "Small Desktop",
        "px": "768",
        "cols": "9"
      },
      {
        "name": "Desktop",
        "px": "1024",
        "cols": "12"
      }
    ],
    "order": 1,
    "className": "",
    "visible": "true",
    "disabled": "false"
  },
  {
    "id": "ws_ui_theme",
    "type": "ui-theme",
    "name": "Workshop",
    "colors": {
      "surface": "#0f766e",
      "primary": "#0f766e",
      "bgPage": "#f1f5f9",
      "groupBg": "#ffffff",
      "groupOutline": "#e2e8f0"
    },
    "sizes": {
      "density": "default",
      "pagePadding": "12px",
      "groupGap": "12px",
      "groupBorderRadius": "8px",
      "widgetGap": "12px"
    }
  }
]
```


## Try this

- Ask *"How is the room?"* while breathing on the DHT11, then *"and now?"*. The history makes the follow-up work.
- Unplug the ESP32, wait a minute, and ask again: the reading's age makes the AI say the device seems offline.
- Change the system prompt in **ask the AI**: make the device talk like a pirate, or answer in Malayalam.
- Add a second tool, for example `get_history`, or `set_alarm` that publishes to your own topic.
- Ask *"Turn the LED purple"*. The tool only allows `ON`/`OFF`, so watch how the AI handles it.

## If it doesn't work

| What you see | Why |
|---|---|
| "I have no AI key yet" | `GROQ_API_KEY` isn't set on the **AI** tab, or you didn't Deploy after setting it. |
| "The AI didn't answer (HTTP 401 ...)" | The key is wrong, or was deleted in the Groq console. |
| "HTTP 429" | Too many questions in a minute on your key (free-tier limit). Wait a little. |
| The AI says the device is offline | No reading on `ws/<group>/sensors` recently: check the ESP32, and `g01` → your group in the **sensors** node on the AI tab. |
| The AI says it switched the LED, but nothing happens | The **led/set** topic on the AI tab still says `g01`, or the ESP32 isn't running Lab 12/13. Check the debug sidebar for **AI switched the LED**. |
| "Something went wrong: ..." | An error inside the flow; the text says which. Often no internet on the Node-RED side. |
{% endraw %}
