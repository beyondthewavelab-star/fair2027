// 二勤攤位 AI 客服：Cloudflare Worker 轉接程式（免費版）
// ------------------------------------------------------------
// 網頁 → 這個 Worker → Cloudflare Workers AI（GLM-4.7-Flash）→ 回答。
// 用的是 Cloudflare 每天免費的額度（10,000 Neurons／天，約 300 個問題），
// 不需要任何 API 金鑰；只要在 Worker 設定裡加一個 Workers AI 綁定，名稱填 AI。
// 免費額度用完時會回錯誤，網頁會自動改用關鍵字回答，不會收費。

// 只接受從這些網址來的請求（避免別人拿你的 Worker 去用、花你的錢）
const ALLOWED_ORIGINS = [
  'https://beyondthewavelab-star.github.io',
  'http://localhost:8000',
];

const MODEL = '@cf/zai-org/glm-4.7-flash';
const MAX_QUESTION = 300;   // 一個問題最多幾個字
const MAX_HISTORY = 6;      // 最多帶幾句前面的對話
const MAX_CONTEXT = 30000;  // 網站資料最多幾個字

const FALLBACK_REPLY = '這個問題我暫時無法回答，歡迎直接到攤位詢問我們。';

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
  });
}

function systemPrompt(context) {
  const info = context.info || {};
  const notes = typeof info.aiNotes === 'string' ? info.aiNotes : '';
  const data = JSON.stringify(
    { info: { ...info, aiNotes: undefined, aiEndpoint: undefined, analyticsId: undefined },
      products: context.products, faq: context.faq },
  ).slice(0, MAX_CONTEXT);

  return `你是「${info.siteName || '二勤'}」攤位網站上的 AI 客服。這是${info.school || ''}${info.className || ''}在學校園遊會的班級攤位，賣咖啡、抹茶與甜點。

回答方式：
- 一律使用繁體中文，語氣有禮、簡潔，通常 1～3 句就好。
- 只根據下面的「攤位資料」回答價格、品項、時間、地點與付款方式；資料裡沒有或欄位是空的，就說目前還沒公布，請客人直接到攤位詢問。不要自己編造價格、品項、地點或優惠。
- 問到推薦時，從現有品項裡挑，並簡短說明理由。
- 與攤位無關的問題，禮貌地把話題帶回攤位。
- 不要使用 Markdown 格式（例如 ** 或 #），網頁會直接顯示原文。

${notes ? `補充說明（由攤位提供）：\n${notes}\n\n` : ''}攤位資料（JSON）：
${data}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.includes(origin)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (request.method !== 'POST') {
      return json({ error: 'method not allowed' }, 405, origin);
    }
    if (!env.AI) {
      return json({ error: 'missing Workers AI binding (AI)' }, 500, origin);
    }

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400, origin); }

    const message = String(body.message || '').trim().slice(0, MAX_QUESTION);
    if (!message) return json({ error: 'empty message' }, 400, origin);

    // 前面的對話：只留 user / assistant 交替的文字，長度設上限
    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-MAX_HISTORY)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
    while (history.length && history[0].role !== 'user') history.shift();

    let data;
    try {
      data = await env.AI.run(MODEL, {
        messages: [
          { role: 'system', content: systemPrompt(body.context || {}) },
          ...history,
          { role: 'user', content: message },
        ],
        max_completion_tokens: 400,
        temperature: 0.4,
        chat_template_kwargs: { enable_thinking: false }, // 關掉「思考」，回得快、也省額度
      });
    } catch (e) {
      // 免費額度用完、模型忙碌…… 網頁會自動改用關鍵字回答
      console.log('Workers AI error', String(e));
      return json({ error: 'upstream error' }, 502, origin);
    }

    const raw = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content)
      || (data && data.response) || '';
    const reply = String(raw).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return json({ reply: reply || FALLBACK_REPLY }, 200, origin);
  },
};
