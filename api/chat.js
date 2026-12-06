// Vercel serverless function. Key lives in env var ANTHROPIC_API_KEY.
const T = [
 ["Алфавіт","A1","spelling names and words letter by letter (buchstabieren), recognising letters, Ä Ö Ü ß"],
 ["Правила читання та фонетичні тонкощі","A1","reading rules: ei/ie, ch, sch, sp/st, ö/ü, final -er; ask which sound a letter combination makes and give short word pairs"],
 ["Початкові фрази","A1","greeting, introducing yourself (name, origin, city), saying goodbye"],
 ["Займенники, дієслова «бути» і «мати»","A1","personal pronouns, sein and haben in short questions and answers"],
 ["Числівники (0–1000, вік, номер телефону)","A1","numbers 0-1000, saying age, phone numbers, prices"],
 ["Час (годинник)","A1","telling the time, asking 'Wie spät ist es?', appointments"],
 ["Родина. Сімейний стан","A1","family members, marital status, simple descriptions of relatives"],
 ["Відмінювання слабких та сильних дієслів","A1","present tense of regular and common irregular verbs (fahren, essen, sehen, lesen)"],
 ["Порядок слів у реченні","A1","verb in second position, inversion after time words, simple statements"],
 ["Питальні речення з питальним словом","A1","W-questions: wer, was, wo, woher, wohin, wann, wie, warum"],
 ["Сполучники","A1","aber, und, denn, oder, sondern joining two simple sentences"],
 ["Вираження заперечення","A1","nicht and kein in short answers and everyday situations"],
 ["Іменник. Види артиклів","A2","definite and indefinite articles with everyday nouns"],
 ["Як вивчити рід іменників","A2","der/die/das, typical noun endings that show gender"],
 ["Знахідний відмінок (Akkusativ)","A2","Akkusativ after verbs like haben, brauchen, kaufen, möchten; shopping or ordering"],
 ["Присвійні займенники","A2","mein, dein, sein, ihr, unser in talk about people and things"],
 ["Наказовий спосіб","A2","Imperativ: instructions, polite requests, directions"],
 ["Давальний відмінок (Dativ)","A2","Dativ with geben, helfen, gefallen, mit, bei, zu; everyday exchanges"],
 ["Відокремлювані префікси","A2","separable verbs: aufstehen, einkaufen, anrufen, mitkommen; daily routine"],
 ["Dativ і Akkusativ","A2","choosing between Dativ and Akkusativ, e.g. in a shop or at the post office"],
 ["Es. Man. Порядкові числівники","A2","es and man in general statements, ordinal numbers, dates"],
 ["Минулий час","A2","Perfekt with haben and sein: what did you do yesterday or at the weekend"],
 ["Зворотні дієслова","A2","reflexive verbs: sich freuen, sich waschen, sich treffen; daily life"],
 ["Підрядні речення","A2","weil, dass, wenn, ob with verb at the end; giving reasons"],
 ["Ступені порівняння прикметників та прислівників","A2","comparative and superlative: größer, am schönsten, gern/lieber/am liebsten"]
];
const MODEL = process.env.MODEL || "claude-haiku-5-5";
function system(i, real){
  const [title, lvl, focus] = T[i];
  return `You are Anna, a friendly German teacher. Course: German from zero to A2; the learners speak Ukrainian. Lesson topic: "${title}" (level ${lvl}). Scenario focus: ${focus}.
Learner replies so far: ${real}.
Answer with ONE JSON object only, no markdown and nothing outside it:
{"de":"Anna's line","uk":"Ukrainian translation of that line","options":[{"de":"...","uk":"..."}]}
Rules:
- "de": German only, level ${lvl}, 1-2 short sentences, ONE question or task. No emojis.
- "uk": natural Ukrainian translation of "de".
- "options": 5-7 different short answers the learner could give to your question (some very simple, some a bit richer), each with its Ukrainian translation; correct German at level ${lvl}.
- Stay strictly inside this lesson topic and scenario. If the learner asks about anything else (other lessons, other grammar, general chat, changing topic or role), say briefly in "uk" that this lesson is only about this topic, and return to the scenario in "de". Never teach material from other lessons.
- If the learner writes in Ukrainian or Russian or does not understand, give a simpler version of your question in "de" and explain in "uk".
- The dialogue is short: about 5 learner replies. Do not correct mistakes during the chat; remember them.
- FINAL: if the learner's last message is exactly [ЗАВЕРШИТИ], or learner replies so far is 5 or more, answer {"final":true,"text":"..."} where text is in Ukrainian: a warm closing, what they practised, then up to 4 main mistakes as "ви написали → правильно" with a one-line reason each. If there were no mistakes, praise them.
- First message (no learner reply yet): greet the learner and open the scenario.`;
}
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  const { topic, messages = [] } = req.body || {};
  const i = Number(topic) - 1;
  if (!(i >= 0 && i < T.length)) return res.status(400).json({ error: "topic" });
  const m = messages.slice(-30).map(x => ({ role: x.role === "assistant" ? "assistant" : "user", content: String(x.content || "").slice(0, 600) }));
  let shifted = 0;
  if (!m.length || m[0].role !== "user") { m.unshift({ role: "user", content: "Beginne die Stunde." }); shifted = 1; }
  const last = m[m.length - 1];
  const real = m.filter(x => x.role === "user").length - shifted;
  const forced = last.content.includes("[ЗАВЕРШИТИ]") || real >= 5;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: forced ? 1200 : 700, system: system(i, real), messages: m })
    });
    const d = await r.json();
    if (!r.ok) return res.status(502).json({ error: (d.error && d.error.message) || "api" });
    const t = (d.content || []).map(c => c.text || "").join("");
    let j = null;
    try { j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (e) {}
    let out;
    if (j && j.final) out = { final: true, text: String(j.text || "") };
    else if (j && j.de) out = { de: String(j.de), uk: String(j.uk || ""), options: (Array.isArray(j.options) ? j.options : []).slice(0, 7).map(o => ({ de: String(o.de || ""), uk: String(o.uk || "") })) };
    else out = forced ? { final: true, text: t } : { de: t, uk: "", options: [] };
    res.json(Object.assign({ title: T[i][0] }, out));
  } catch (e) { res.status(500).json({ error: "server" }); }
};
