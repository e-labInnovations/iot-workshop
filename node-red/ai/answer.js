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
