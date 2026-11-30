// The vision model's answer, back to the camera card.
if (msg.statusCode !== 200) {
    const why = { 401: "the GROQ_API_KEY is wrong", 413: "the picture is too big", 429: "too many questions, wait a minute" }[msg.statusCode];
    return { topic: "answer", payload: `The AI didn't answer (HTTP ${msg.statusCode}${why ? ": " + why : ""}).` };
}
const text = (msg.payload.choices[0].message.content || "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")   // some models show their "thinking": hide it
    .trim();
return { topic: "answer", payload: text || "I couldn't tell." };
