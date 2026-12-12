const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = (u) => fetch(u).then((r) => r.json());

// 沒填的欄位顯示灰色提示字
function fill(el, v) {
  el.textContent = v || el.dataset.ph || '';
  el.classList.toggle('ph', !v);
}

// 圖片路徑一律用相對路徑（GitHub Pages 的網址會多一層 /專案名稱/）
const rel = (u) => String(u || '').replace(/^\/+/, '');

// ---------- 瀏覽統計：Google Analytics（在 data/info.json 填 analyticsId 才會啟用） ----------
function loadAnalytics(id) {
  if (!id) return;
  const s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date()); gtag('config', id);
}
function trackPage(page) {
  if (window.gtag) gtag('event', 'page_view', { page_title: page, page_location: location.href });
}

// 三份資料一次載入，AI 客服也會用到
const DATA = Promise.all(['data/info.json', 'data/products.json', 'data/faq.json'].map(getJSON))
  .then(([info, products, faq]) => ({ info, products, faq }));

// ---------- 班級與攤位資訊 ----------
DATA.then(({ info }) => {
  loadAnalytics(info.analyticsId);
  const st = info.stall;
  let dateText = '';
  if (st.date) {
    const [y, mo, da] = st.date.split('-').map(Number);
    dateText = `${mo} 月 ${da} 日（${'日一二三四五六'[new Date(Date.UTC(y, mo - 1, da)).getUTCDay()]}）`;
  }
  const vals = {
    siteName: info.siteName, school: info.school, className: info.className, slogan: info.slogan,
    description: info.description, aboutText: info.about.text, teacher: info.about.teacher,
    stallNumber: st.number, location: st.location, time: st.time, dateText,
  };
  document.title = info.siteName ? `${info.siteName}｜${info.school || ''}園遊會` : '園遊會班級攤位';
  document.querySelectorAll('[data-bind]').forEach((el) => fill(el, vals[el.dataset.bind]));

  if (info.heroImage) $('#heroArt img').src = rel(info.heroImage);
  $('#features').innerHTML = info.features.length
    ? info.features.map((f) => `<li>${esc(f)}</li>`).join('')
    : [1, 2, 3].map((n) => `<li class="ph">特色 ${n}</li>`).join('');
  $('#stats').innerHTML = info.about.stats.length
    ? info.about.stats.map((s) => `<div class="stat"><strong>${esc(s.num)}</strong><span>${esc(s.label)}</span></div>`).join('')
    : [1, 2, 3].map(() => '<div class="stat ph-card"><strong>00</strong><span>數字說明</span></div>').join('');
  fill($('#payment'), st.payment.join('、'));
  if (st.mapImage) {
    $('#mapImg').src = rel(st.mapImage); $('#mapImg').hidden = false; $('#mapPh').hidden = true;
    Object.assign($('#pin').style, { left: `${+st.x}%`, top: `${+st.y}%` }); $('#pin').hidden = false;
  }

  if (st.date) {
    const start = new Date(`${st.date}T${(st.time.match(/\d{1,2}:\d{2}/) || ['00:00'])[0].padStart(5, '0')}:00+08:00`);
    const tick = () => {
      const days = Math.ceil((start - Date.now()) / 864e5);
      $('#countdown').textContent = days > 0 ? `${days} 天` : days === 0 ? '就是今天！' : '感謝光臨';
    };
    tick(); setInterval(tick, 60e3);
  }
  showNotice(info.notice);
});

// ---------- 開頁公告（同一次瀏覽只跳一次） ----------
function showNotice(n) {
  if (!n || !n.enabled || sessionStorage.getItem('noticeSeen')) return;
  if (n.image) { $('#noticeImg').src = rel(n.image); $('#noticeImg').alt = n.title || '公告'; $('#noticeImg').hidden = false; $('#noticeText').hidden = true; }
  $('#noticeTitle').textContent = n.title || '';
  $('#noticeBody').textContent = n.text || '';
  $('#notice').hidden = false;
  $('#noticeClose').focus();
}
function closeNotice() { $('#notice').hidden = true; sessionStorage.setItem('noticeSeen', '1'); }
$('#noticeClose').onclick = closeNotice;
$('#notice').onclick = (e) => { if (e.target.id === 'notice') closeNotice(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#notice').hidden) closeNotice(); });

// ---------- 商品（依分類分組） ----------
const CAT_ART = ['img/art5.jpg', 'img/art1.jpg', 'img/art2.jpg', 'img/art4.jpg'];
const CAT_EN = { 飲品類: 'Drinks', 甜品類: 'Desserts', 點心類: 'Snacks', 主食類: 'Meals' };
function itemHTML(p) {
  // 每個商品：圖片、品名＋價格、文字敘述（沒填的顯示灰色提示）
  return `<article class="item${p.soldOut ? ' sold-out' : ''}">
    ${p.tag ? `<span class="tag-label">${esc(p.tag)}</span>` : ''}
    <div class="item-pic${p.image ? '' : ' empty'}">${p.image
      ? `<img src="${esc(rel(p.image))}" alt="${esc(p.name)}" loading="lazy">`
      : `<span class="pic-emoji" aria-hidden="true">${esc(p.emoji)}</span><span class="pic-ph">圖片待上傳</span>`}</div>
    <div class="item-body">
      <div class="item-top"><h4>${esc(p.name)}</h4><div class="price">${esc(p.price)}<small>元</small></div></div>
      <p class="${p.desc ? '' : 'ph'}">${esc(p.desc || '文字敘述')}</p>
    </div>
  </article>`;
}
DATA.then(({ products: data }) => {
  const products = (data.products || []).filter((p) => p.name);
  if (!products.length) {
    $('#productList').innerHTML = `<div class="menu-cat"><div class="cat-head"><img src="${CAT_ART[0]}" alt=""><h3>分類</h3></div>
      <div class="items">${[1, 2, 3].map(() => `<article class="item ph-card"><div class="item-pic">?</div>
      <div class="item-body"><h4>商品名稱</h4><p>商品說明</p></div><div class="price">00<small>元</small></div></article>`).join('')}</div></div>`;
    return observeReveal();
  }
  const cats = [...new Set([...(data.categories || []), ...products.map((p) => p.category || '商品')])]
    .filter((c) => products.some((p) => (p.category || '商品') === c));
  $('#productList').innerHTML = cats.map((c, i) => `
    <div class="menu-cat">
      <div class="cat-head"><img src="${CAT_ART[i % CAT_ART.length]}" alt="">
        <div><h3>${esc(c)}</h3>${CAT_EN[c] ? `<p>${CAT_EN[c].toUpperCase()}</p>` : ''}</div></div>
      <div class="items">${products.filter((p) => (p.category || '商品') === c).map(itemHTML).join('')}</div>
    </div>`).join('');
  observeReveal();
});

// ---------- 切換頁面：點上方選項只顯示該頁（網址 #about 這種形式，可用瀏覽器上一頁） ----------
const PAGES = ['home', 'about', 'stall', 'products', 'ai'];
const links = [...document.querySelectorAll('.nav-menu a, .nav-logo')];
function route() {
  const id = location.hash.slice(1);
  const page = PAGES.includes(id) ? id : 'home';
  document.querySelectorAll('.page').forEach((s) => { s.hidden = s.dataset.page !== page; });
  links.forEach((a) => a.classList.toggle('active', a.hash === '#' + page));
  $('.float-btn').hidden = page === 'ai';
  $('#nav-toggle').checked = false;
  window.scrollTo(0, 0);
  trackPage(page);
  if (page === 'ai') setTimeout(() => $('#chatInput').focus({ preventScroll: true }), 50);
}
window.addEventListener('hashchange', route);
route();
function observeReveal() {}

// ---------- AI 客服（回答邏輯在 chat.js） ----------
const log = $('#chatLog');
function addMsg(text, who) {
  const m = document.createElement('div');
  m.className = `msg ${who}`; m.textContent = text;
  log.appendChild(m); log.scrollTop = log.scrollHeight;
  return m;
}
async function ask(q) {
  addMsg(q, 'me');
  const t = addMsg('輸入中…', 'bot typing');
  try {
    const d = await DATA;
    const reply = await askAI(q, d.info, d.products, d.faq);
    t.remove(); addMsg(reply, 'bot');
  } catch { t.remove(); addMsg('連線失敗，請稍後再試。', 'bot'); }
}
addMsg('嗨！我是攤位 AI 客服 😊 想知道價格、位置或推薦，都可以問我。', 'bot');
$('#chatQuick').innerHTML = ['菜單有什麼？', '有什麼飲料？', '有什麼甜點？', '攤位在哪？']
  .map((q) => `<button type="button">${q}</button>`).join('');
$('#chatQuick').onclick = (e) => { if (e.target.tagName === 'BUTTON') ask(e.target.textContent); };
$('#chatForm').onsubmit = (e) => {
  e.preventDefault();
  const q = $('#chatInput').value.trim();
  if (q) { $('#chatInput').value = ''; ask(q); }
};
