// api/tts.js
// Azure Speech — Anna German School
// Voice: Seraphina

const esc = (s) =>
  s.replace(/&/g, "&amp;")
   .replace(/</g, "&lt;")
   .replace(/>/g, "&gt;")
   .replace(/"/g, "&quot;")
   .replace(/'/g, "&apos;");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.SPEECH_KEY;
  const region = process.env.SPEECH_REGION || "northeurope";

  if (!key) {
    return res.status(500).json({ error: "Speech key missing" });
  }

  const voice = "de-DE-SeraphinaMultilingualNeural";

  const text = String(
    (req.body && req.body.text) || ""
  ).trim().slice(0, 1000);

  if (!text) {
    return res.status(400).json({ error: "Text is empty" });
  }

  const ssml = `
    <speak version="1.0"
      xmlns="http://www.w3.org/2001/10/synthesis"
      xml:lang="de-DE">
      <voice name="${voice}">
        <prosody rate="-8%">
          ${esc(text)}
        </prosody>
      </voice>
    </speak>
  `;

  try {
    const response = await fetch(
      `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat":
            "audio-24khz-48kbitrate-mono-mp3",
          "User-Agent": "anna-german"
        },
        body: ssml
      }
    );

    if (!response.ok) {
      return res.status(502).json({
        error: "Azure Speech error",
        status: response.status
      });
    }

    const audio = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(audio);

  } catch (error) {
    return res.status(500).json({
      error: "Speech server error"
    });
  }
};