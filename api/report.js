module.exports = async (req, res) => {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const reportId = "RPT-" + Date.now().toString(36).toUpperCase();

    // Logged in Vercel Runtime Logs for developer moderation review
    console.log("[AI_CONTENT_REPORT]", JSON.stringify({
      reportId,
      contentType: String(body.contentType || "unknown").slice(0, 40),
      reason: String(body.reason || "unspecified").slice(0, 100),
      details: String(body.details || "").slice(0, 500),
      snippet: String(body.snippet || "").slice(0, 300),
      timestamp: new Date().toISOString()
    }));

    return res.status(200).json({
      ok: true,
      reportId,
      message: "Report submit ho gayi hai. Dhanyavaad!"
    });
  } catch (err) {
    console.error("Report API error:", err);
    return res.status(500).json({ error: "Report submit nahi ho saki." });
  }
};
