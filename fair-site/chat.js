// AI 客服的回答邏輯（在瀏覽器裡執行，不需要伺服器）
// 依序：問到某個商品 → 問某一類（飲料、甜點）→ 常見問題關鍵字（data/faq.json）
//
// 👉 之後要接真正的 AI：在 data/info.json 填 "aiEndpoint"（例如 Cloudflare Workers 的網址），
//    下面的 askAI() 會把問題和網站資料送過去，用它的回答；沒填就用關鍵字回答。
//    AI 的金鑰放在 Worker 那邊，絕對不要寫在這個檔案裡（網頁原始碼任何人都看得到）。

function localAnswer(message, info, productsData, faq) {
  const q = String(message || '').trim();
  if (!q) return '想問什麼呢？例如「賣什麼」、「攤位在哪」、「推薦什麼」。';
  const products = (productsData.products || []).filter((x) => x.name);
  const line = (p) => `${p.emoji || ''} ${p.name} ${p.price} 元${p.soldOut ? '（已售完）' : ''}`.trim();
  const cats = [...new Set(products.map((p) => p.category || ''))];
  const menu = cats.map((c) => (c ? `【${c}】\n` : '') + products.filter((p) => (p.category || '') === c).map(line).join('\n')).join('\n');
  const st = info.stall || {};
  const vars = { ...st, school: info.school, className: info.className,
    teacher: info.about && info.about.teacher, payment: (st.payment || []).join('、'), menu, date: (st.date || '').replace(/-0?/g, '/') };

  // 1) 問到某個商品（名稱較長的先比對，避免「抹茶拿鐵」被當成「拿鐵」）
  // 商品名稱＋舊名（alias）都能比對；較長的先比，避免「抹茶拿鐵」被當成「抹茶」
  const names = products.flatMap((x) => [x.name, ...(x.alias || [])].map((n) => [n, x]));
  const hit = names.sort((a, b) => b[0].length - a[0].length).find(([n]) => q.includes(n));
  const p = hit && hit[1];
  if (p) return p.soldOut ? `${p.name}今天已經賣完了，謝謝支持！下次請早 🙏`
    : `${p.emoji || ''} ${p.name} 一份 ${p.price} 元。${p.desc ? '\n' + p.desc : ''}`.trim();

  // 2) 問某一類（飲料、甜點…）
  const catWords = { 飲品類: ['飲料', '飲品', '喝', '咖啡', '茶'], 甜品類: ['甜點', '甜品', '點心', '蛋糕', '吃'] };
  for (const [cat, words] of Object.entries(catWords)) {
    const list = products.filter((x) => x.category === cat);
    if (list.length && (q.includes(cat) || words.some((w) => q.includes(w))))
      return `${cat}有：\n` + list.map(line).join('\n');
  }

  // 3) 常見問題關鍵字（回答裡用到的資料還沒填，就跳過這一題）
  for (const f of faq) {
    if (!f.keywords.some((k) => q.includes(k))) continue;
    const used = [...f.answer.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (used.some((k) => !vars[k])) continue;
    return f.answer.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  }
  return '這個問題我還不會回答 🙇 歡迎直接到攤位問我們！';
}

async function askAI(message, info, productsData, faq, history = []) {
  if (info.aiEndpoint) {
    try {
      const r = await fetch(info.aiEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history, context: { info, products: productsData.products, faq } }),
      });
      if (r.ok) { const d = await r.json(); if (d.reply) return d.reply; }
    } catch (e) { /* AI 連不上就退回關鍵字回答 */ }
  }
  return localAnswer(message, info, productsData, faq);
}
