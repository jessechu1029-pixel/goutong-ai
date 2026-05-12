const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
app.use(express.json());
app.use(express.static('public'));
const DB_FILE = path.join(__dirname, 'db.json');
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) return { users: {}, families: {} };
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch { return { users: {}, families: {} }; }
}
function writeDB(data) { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }
app.get('/api/user/:name', (req, res) => { const db = readDB(); const u = db.users[req.params.name]; if (!u) return res.status(404).json({ error: 'not_found' }); res.json(u); });
app.post('/api/user', (req, res) => { const { name, pwd, role, familyCode } = req.body; const db = readDB(); if (db.users[name]) return res.status(409).json({ error: 'exists' }); db.users[name] = { pwd, role, familyCode }; writeDB(db); res.json({ ok: true }); });
app.get('/api/family/:code', (req, res) => { const db = readDB(); const f = db.families[req.params.code]; if (!f) return res.status(404).json({ error: 'not_found' }); res.json(f); });
app.post('/api/family', (req, res) => { const { code, createdBy } = req.body; const db = readDB(); if (db.families[code]) return res.status(409).json({ error: 'exists' }); db.families[code] = { createdBy, msgs: [] }; writeDB(db); res.json({ ok: true }); });
app.post('/api/family/:code/msg', (req, res) => { const db = readDB(); const f = db.families[req.params.code]; if (!f) return res.status(404).json({ error: 'not_found' }); f.msgs.push(req.body); writeDB(db); res.json({ ok: true }); });
app.post('/api/family/:code/mood', (req, res) => { const db = readDB(); const f = db.families[req.params.code]; if (!f) return res.status(404).json({ error: 'not_found' }); if (!f.moods) f.moods = []; f.moods.push(req.body); writeDB(db); res.json({ ok: true }); });
app.post('/api/soften', async (req, res) => {
  const { text, role } = req.body;
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return res.json({ result: text });
  const sys = { child: '你是親子溝通助手。說話者是青少年，訊息傳給家長。在保留原意與情緒核心的前提下，把語氣調整得更平和易溝通。規則：原文夠平和就直接輸出不修改；不加任何說明括弧或前後語；只柔化攻擊性詞語；語氣過激時轉換為表達真實感受的句子。只輸出訊息本身。', parent: '你是親子溝通助手。說話者是家長，訊息傳給孩子。在保留原意的前提下，把命令式、焦慮式語氣轉為溫和、尊重、邀請溝通的方式。規則：原文夠溫和就直接輸出不修改；不加任何說明括弧或前後語；威脅辱罵轉為表達擔憂關心。只輸出訊息本身。' };
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + apiKey }, body: JSON.stringify({ model: 'llama-3.3-70b-versatile', max_tokens: 400, messages: [{ role: 'system', content: sys[role] || sys.child }, { role: 'user', content: text }] }) });
    const data = await r.json();
    res.json({ result: data.choices?.[0]?.message?.content?.trim() || text });
  } catch { res.json({ result: text }); }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('running on port ' + PORT));
setInterval(() => { fetch('http://localhost:' + PORT).catch(() => {}); }, 300000);
