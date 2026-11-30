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
