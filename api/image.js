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
      error: "Server par GEMINI_API_KEY set nahi hai. Vercel Environment Variables mein GEMINI_API_KEY add karein."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const rawPrompt = String(body.prompt || "").trim().slice(0, 1000);
    const style = String(body.style || "Realistic").trim().slice(0, 60);

    if (!rawPrompt) {
      return res.status(400).json({ error: "Image prompt khali hai." });
    }

    const styleHints = {
      "Realistic": "ultra-detailed photorealistic photography, natural lighting, sharp focus, 4k",
      "3D Pixar Style": "3D animated movie style, expressive charming lighting, smooth cinematic render, vibrant colors",
      "Cinematic": "cinematic film still, dramatic lighting, rich depth of field, high detail",
      "Anime": "high-quality Japanese anime art style, vibrant colors, crisp line art, detailed background",
      "Digital Art": "modern stylized digital illustration, crisp shading, glowing accents, clean composition"
    };
    const finalPrompt = `${rawPrompt}, ${styleHints[style] || style}, high quality, safe for all audiences, no watermarks, no text overlay`;

    // Method 1: Gemini 2.5 Flash Image model
    const geminiImgUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${encodeURIComponent(apiKey)}`;
    const r1 = await fetch(geminiImgUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: finalPrompt }] }],
        generationConfig: { responseModalities: ["IMAGE", "TEXT"] }
      })
    });

    if (r1.ok) {
      const d1 = await r1.json();
      const parts = d1?.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData && p.inlineData.data);
      if (imgPart) {
        const mime = imgPart.inlineData.mimeType || "image/png";
        return res.status(200).json({
          image: `data:${mime};base64,${imgPart.inlineData.data}`
        });
      }
    }

    // Method 2: Fallback to Imagen 3
    const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(apiKey)}`;
    const r2 = await fetch(imagenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt: finalPrompt }],
        parameters: { sampleCount: 1, aspectRatio: "1:1" }
      })
    });

    const d2 = await r2.json();
    if (r2.ok && d2?.predictions?.[0]?.bytesBase64Encoded) {
      const mime = d2.predictions[0].mimeType || "image/png";
      return res.status(200).json({
        image: `data:${mime};base64,${d2.predictions[0].bytesBase64Encoded}`
      });
    }

    const errMsg = d2?.error?.message || "Image generation fail hui. Prompt badal kar ya API quota check karke dobara try karein.";
    return res.status(502).json({ error: errMsg });
  } catch (err) {
    console.error("Image API error:", err);
    return res.status(500).json({ error: "Image generate karne mein error aaya." });
  }
};
