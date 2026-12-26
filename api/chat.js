module.exports = async (req, res) => {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "Server par GEMINI_API_KEY set nahi hai. Vercel Settings > Environment Variables mein GEMINI_API_KEY add karein."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const { mode = "chat", messages = [], prompt = "", systemPrompt = "" } = body;

    let contents = [];
    if (mode === "chat" && Array.isArray(messages) && messages.length > 0) {
      contents = messages.slice(-12).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.text || "").slice(0, 4000) }]
      }));
    } else if (prompt) {
      contents = [{ role: "user", parts: [{ text: String(prompt).slice(0, 4000) }] }];
    } else {
      return res.status(400).json({ error: "Prompt khali hai." });
    }

    const defaultSystem =
      "You are Smart AI App, a helpful, safe, friendly AI assistant. Reply naturally in the same language as the user (Hindi, Hinglish, or English). Keep answers clear, accurate, and family-safe.";

    const payload = {
      systemInstruction: {
        parts: [{ text: systemPrompt ? String(systemPrompt).slice(0, 1000) : defaultSystem }]
      },
      contents,
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" }
      ],
      generationConfig: {
        temperature: 0.75,
        maxOutputTokens: 1500
      }
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      const msg = data?.error?.message || "Gemini API error";
      return res.status(response.status).json({ error: msg });
    }

    const candidate = data?.candidates?.[0];
    if (candidate?.finishReason === "SAFETY") {
      return res.status(200).json({
        reply: "Safety policy ke karan is topic par jawab nahi diya ja sakta. Kripya koi aur sawal poochein."
      });
    }

    const reply = (candidate?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({ error: "AI se khali jawab aaya. Dobara try karein." });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    console.error("Chat API error:", err);
    return res.status(500).json({ error: "Server error aaya. Thodi der baad try karein." });
  }
};
