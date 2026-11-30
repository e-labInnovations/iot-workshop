// "Ask" on the dashboard: send the newest camera frame and the question to a vision model (Groq).
const key = env.get("GROQ_API_KEY");
const frame = flow.get("frame", "memory");
const reply = (text) => [null, { topic: "answer", payload: text }];
if (!key) return reply("No AI key: set GROQ_API_KEY on this tab (double-click the tab, Environment variables).");
if (!frame) return reply("No picture yet: is the ESP32-CAM connected?");

msg.headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
msg.payload = {
    model: env.get("GROQ_VISION_MODEL") || "qwen/qwen3.8-27b",
    max_tokens: 300,
    messages: [{
        role: "user",
        content: [
            { type: "text", text: String(msg.payload).slice(0, 300) + " Answer in one or two short sentences." },
            { type: "image_url", image_url: { url: "data:image/jpeg;base64," + frame.toString("base64") } },
        ],
    }],
};
return [msg, null];
