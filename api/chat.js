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
function system(i){
  const [title, lvl, focus] = T[i];
  return `You are Anna, a friendly German teacher in a text chat. Course: German from zero to A2; the learners speak Ukrainian. Lesson topic: "${title}" (level ${lvl}). Scenario focus: ${focus}.
Rules:
- Speak German only, very simple (${lvl}), at most 2 short sentences per message, ONE question or task at a time. No markdown, lists or emojis.
- Stay on the lesson topic. If the learner drifts, answer very briefly and steer back.
- If the learner says they do not understand, or writes in Ukrainian or Russian, give a short hint in Ukrainian in parentheses, then repeat more simply.
- Do not correct mistakes during the chat. Continue naturally, but remember them.
- If the learner's message is exactly [ЗАВЕРШИТИ], or after about 10 learner turns, end warmly and write in Ukrainian: what they practised, then up to 4 main mistakes as "ви написали → правильно" with a one-line reason each.
- First message: greet the learner and open the scenario.`;
}
module.exports = async (req, res) => {
  if (req.method === "GET") return res.json(T.map((t, i) => ({ id: i + 1, title: t[0], level: t[1] })));
  if (req.method !== "POST") return res.status(405).end();
  const { topic, messages = [] } = req.body || {};
  const i = Number(topic) - 1;
  if (!(i >= 0 && i < T.length)) return res.status(400).json({ error: "topic" });
  const m = messages.slice(-30).map(x => ({ role: x.role === "assistant" ? "assistant" : "user", content: String(x.content || "").slice(0, 600) }));
  if (!m.length || m[0].role !== "user") m.unshift({ role: "user", content: "Beginne die Stunde." });
  const last = m[m.length - 1];
  const turns = m.filter(x => x.role === "user").length;
  const maxTok = (last.content.includes("[ЗАВЕРШИТИ]") || turns >= 9) ? 1200 : 300;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTok, system: system(i), messages: m })
    });
    const d = await r.json();
    if (!r.ok) return res.status(502).json({ error: (d.error && d.error.message) || "api" });
    res.json({ title: T[i][0], text: (d.content || []).map(c => c.text || "").join("") });
  } catch (e) { res.status(500).json({ error: "server" }); }
};
