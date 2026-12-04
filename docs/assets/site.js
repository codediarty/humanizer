/* 한국휴머나이저 사이트 동작 1.0 (2026.11.21): 머리글 · 모바일 메뉴 · 예시 화면(전 · 후) · 비교 탭 · 나타남 · 아래 고정 단추 */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 머리글 그림자 · 모바일 메뉴 */
  var hd = $('#hd');
  function onScroll() { if (hd) hd.classList.toggle('on', window.scrollY > 6); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var mb = $('#menuBtn'), mn = $('#mnav');
  if (mb && mn) mb.addEventListener('click', function () { var on = !mn.classList.contains('open'); mn.classList.toggle('open', on); mb.setAttribute('aria-expanded', on ? 'true' : 'false'); });
  if (mn) mn.addEventListener('click', function (e) { if (e.target.closest('a')) { mn.classList.remove('open'); if (mb) mb.setAttribute('aria-expanded', 'false'); } });

  /* 도구로 가는 단추: 같은 페이지에 도구가 있으면 그리로 내려가 글 칸에 커서 */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-tool]'); if (!a) return;
    var t = document.getElementById('tool'); if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () { var ta = document.getElementById('hzText'); if (ta) try { ta.focus({ preventScroll: true }); } catch (x) { ta.focus(); } }, RM ? 0 : 450);
  });

  /* 예시 데이터 */
  var D = null; try { D = JSON.parse(($('#hzDemoData') || {}).textContent || 'null'); } catch (e) { D = null; }
  function bandCls(b) { return /안전/.test(b) ? 'good' : 'bad'; }
  function bandS(b) { return String(b || '').replace(/^AI 작성률\s*/, ''); }   // 13.39 판정 이름이 'AI 작성률 높음'이라 'AI 작성률 92% · 높음'처럼 한 번만
  function meter(el, rate, band, wait) {
    if (!el) return;
    el.className = 'dm ' + (wait ? 'wait ' : '') + bandCls(band);
    $('b', el).innerHTML = (wait ? '–' : rate + '<small style="font-size:18px">%</small>') + ' <em>' + band + '</em>';
    var bar = $('.dm-bar i', el); if (bar) bar.style.width = (wait ? 0 : Math.max(3, rate)) + '%';
  }

  /* 첫 화면 예시: ① 검사 스캔(보라색 AI 문장 · 문장별 AI 점수) → ② 휴머나이징(바뀔 말이 한 곳씩 지워지고 사람 말로 바뀜, 초록) → ③ AI 작성률 뚝 → 다음 글 */
  var demo = $('#demo');
  if (demo && D && D.samples && D.samples.length) {
    var doc = $('.demo-doc', demo), mFrom = $('.dm.from', demo), mTo = $('.dm.to', demo), fn = $('.demo-bar .fn span', demo), st = $('.demo-state', demo), btn = $('[data-demo-run]', demo);
    var cur = 0, timers = [], phase = 0, hover = false;
    function later(f, ms) { timers.push(setTimeout(f, ms)); }
    function stop() { timers.forEach(clearTimeout); timers = []; }
    function count(el, from, to, ms, band) {
      var b = $('b', el), t0 = performance.now(), bar = $('.dm-bar i', el);
      el.className = 'dm ' + (el.classList.contains('to') ? 'to ' : 'from ') + bandCls(band);
      function f(now) {
        var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3), v = Math.round(from + (to - from) * e);
        b.innerHTML = v + '<small style="font-size:18px">%</small> <em>' + (k < 1 ? '측정 중' : band) + '</em>';
        if (bar) bar.style.width = Math.max(3, v) + '%';
        if (k < 1) requestAnimationFrame(f);
      }
      requestAnimationFrame(f);
    }
    function idle(el, txt) { el.className = 'dm ' + (el.classList.contains('to') ? 'to' : 'from') + ' wait'; $('b', el).innerHTML = '– <em>' + txt + '</em>'; var bar = $('.dm-bar i', el); if (bar) bar.style.width = '0'; }
    function say(t) { if (st) st.innerHTML = t; }
    function setBtn(on) { if (btn) btn.innerHTML = on ? btn.getAttribute('data-again') : btn.getAttribute('data-run'); }
    function play(i) {
      stop(); cur = i; phase = 1; var S = D.samples[i];
      $$('.demo-tabs button', demo).forEach(function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
      if (fn) fn.textContent = S.file;
      var sm = $('.demo-sum', demo); if (sm) sm.innerHTML = '<span>AI 패턴 문장 <b>' + S.before.n + '개 → ' + S.after.n + '개</b></span><span>바꾼 곳 <b>' + S.changes + '곳</b></span><span>숫자 · 이름 · 인용 <b>그대로</b></span>';   /* 2026.11.25 예시 창 아래 요약(탭마다) */
      doc.innerHTML = S.doc; var blk = $('.ai-blk', doc), sents = $$('.s', doc);
      sents.forEach(function (x) { x.classList.add('pre'); });
      idle(mFrom, '검사 중'); idle(mTo, '대기'); setBtn(false);
      say('<span class="dot"></span>AI 작성률 검사 중');
      demo.classList.remove('scanning'); void demo.offsetWidth; demo.classList.add('scanning');
      sents.forEach(function (x, j) { later(function () { x.classList.remove('pre'); }, RM ? 0 : 260 + j * 230); });
      later(function () { count(mFrom, 0, S.before.rate, RM ? 1 : 900, S.before.band); say('<b class="bad">AI 작성률 ' + S.before.rate + '% · ' + bandS(S.before.band) + '</b> · AI 패턴 문장 ' + S.before.n + '개'); }, RM ? 0 : 260 + sents.length * 230);
      later(function () { if (!hover) humanize(); }, RM ? 400 : 1400 + sents.length * 230 + 1600);
    }
    function humanize() {
      if (phase !== 1) return; phase = 2; stop();
      var S = D.samples[cur], xs = $$('.x', doc), n = xs.length, done = 0, blk = $('.ai-blk', doc);
      setBtn(true);
      say('<span class="spin"></span>AI 작성 패턴 처리 중 (<b>0</b>/' + n + ')');   // 13.39 대표 20:47(예전: 휴머나이징 중 · 0 / n곳)
      var gap = RM ? 0 : Math.max(55, Math.min(150, 2600 / Math.max(1, n)));
      xs.forEach(function (x, j) {
        later(function () { x.classList.add('del'); }, j * gap);
        later(function () {
          x.textContent = x.getAttribute('data-n') || ''; x.classList.remove('del'); x.classList.add('ins'); done++;
          var b = st && st.querySelector('b'); if (b) b.textContent = done;
          var s = x.closest('.s'); if (s && !$('.x:not(.ins)', s)) { s.classList.remove('ai'); s.classList.add('hu'); var tg = $('.demo-tag', s); if (tg && S.after.n === 0) { tg.classList.add('ok'); tg.textContent = 'AI 미검출'; } }
        }, j * gap + (RM ? 0 : 260));
      });
      later(function () {
        $$('.s.ai', doc).forEach(function (s) { s.classList.remove('ai'); s.classList.add('hu'); });
        if (S.after.n === 0) $$('.demo-tag:not(.ok)', doc).forEach(function (tg) { tg.classList.add('ok'); tg.textContent = 'AI 미검출'; });
        if (blk) blk.classList.add('done');
        count(mTo, S.before.rate, S.after.rate, RM ? 1 : 1300, S.after.band);
        say('<b class="good">AI 작성률 ' + S.before.rate + '% → ' + S.after.rate + '% · ' + bandS(S.after.band) + '</b> · 바꾼 곳 ' + n + '곳 · 뜻 · 숫자 그대로');
        phase = 3;
        later(function () { if (!hover) play((cur + 1) % D.samples.length); }, RM ? 8000 : 5600);
      }, n * gap + (RM ? 0 : 500));
    }
    $$('.demo-tabs button', demo).forEach(function (b, j) { b.addEventListener('click', function () { play(j); }); });
    if (btn) btn.addEventListener('click', function () { if (phase === 1) humanize(); else play(cur); });
    demo.addEventListener('mouseenter', function () { hover = true; });
    demo.addEventListener('mouseleave', function () { hover = false; if (phase === 3) later(function () { if (!hover) play((cur + 1) % D.samples.length); }, 2500); else if (phase === 1) later(function () { if (!hover) humanize(); }, 1500); });
    var started = false;
    function go() { if (!started) { started = true; play(0); } }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es, o) { es.forEach(function (x) { if (x.isIntersecting) { go(); o.disconnect(); } }); }, { threshold: .3 }).observe(demo); else go();
  }

  /* 큰 비교 화면(전 · 후 나란히) */
  var cmp = $('#cmp');
  if (cmp && D && D.samples) {
    var L = $('.cmp-t.l', cmp), R = $('.cmp-t.r', cmp), pl = $('.pill.l', cmp), pr = $('.pill.r', cmp), ft = $('.cmp-foot', cmp.parentNode);
    function pick(i) {
      var S = D.samples[i];
      $$('.cmp-tabs button').forEach(function (b, j) { b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
      L.innerHTML = S.src; R.innerHTML = S.dst;
      pl.className = 'pill l ' + bandCls(S.before.band); pl.textContent = 'AI 작성률 ' + S.before.rate + '% · ' + bandS(S.before.band);
      pr.className = 'pill r ' + bandCls(S.after.band); pr.textContent = 'AI 작성률 ' + S.after.rate + '% · ' + bandS(S.after.band);
      if (ft) ft.innerHTML = '<span>AI 패턴 문장 <b>' + S.before.n + '개 → ' + S.after.n + '개</b></span><span>바꾼 곳 <b>' + S.changes + '곳</b></span><span>숫자 · 이름 · 인용 <b>그대로</b></span>';
    }
    $$('.cmp-tabs button').forEach(function (b, j) { b.addEventListener('click', function () { pick(j); }); });
    pick(0);
  }

  /* 나타남 */
  window.HZ_SITE = 1;
  var rv = $$('.rv');
  if ('IntersectionObserver' in window && !RM && !navigator.webdriver) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  /* 아래 고정 단추(모바일): 도구가 화면에 없을 때만 */
  var mc = $('#mcta'), tool = document.getElementById('tool');
  if (mc) {
    var seen = !tool;
    if (tool && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (x) { seen = !x.isIntersecting; mc.classList.toggle('on', seen && window.scrollY > 500); }); }).observe(tool);
    }
    window.addEventListener('scroll', function () { mc.classList.toggle('on', seen && window.scrollY > 500); }, { passive: true });
  }
})();

/* 2026.11.25 대표 '충전하기 단추를 누르지 않아도 큰 칸 안 아무 데나 눌러도 들어가지게': 요금 칸(.pk)은 칸 안 어디를 눌러도
   그 칸의 충전 단추를 누른 것과 같게. 충전 창 안의 고르기 칸은 지금처럼 고르기만(창 · 폼 · label 안은 건드리지 않음) */
(function () {
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var card = t.closest('.pk'); if (!card) return;
    if (t.closest('a[href], button, input, label, select, textarea, summary, [role=button]')) return;   // 단추 · 링크는 원래대로
    if (card.closest('dialog, [role=dialog], form')) return;
    try { if (String(window.getSelection ? window.getSelection() : '').length) return; } catch (x) {}   // 글자를 끌어 고르는 중이면 그대로
    var go = card.querySelector('a.btn[data-pack], button[data-pack], a.btn[href]'); if (!go) return;
    e.preventDefault(); go.click();
  });
})();

/* ================================================================
 * 13.43 머리 '토큰 충전' 옆 남은 토큰 · 메일 단추 코드 먼저(2026.11.25 대표) · 안내 페이지용(am.js 와 같은 일)
 *  - '결제한 사람들 토큰 얼마 남았는지 가시성 좋게', 'AIMarker · 형제 · 카피휴먼 모두 토큰 충전 옆에 잔여 토큰',
 *    '뭐가 됐든 메일로 온 링크로 들어가게 되면 그 토큰으로 적용이 되어야지'
 *  - 주소에 코드(?pass=)가 있으면 어느 페이지든 그 코드를 이 브라우저 코드로 먼저 저장(글 검사 화면은 그 화면이 이어서 확인)
 *  - 이 브라우저에 토큰 코드(am_pass)가 있으면 어느 페이지에서나 '토큰 충전' 바로 옆에 '남은 토큰 N'. 코드가 없으면 넣지 않음
 *  - 마지막으로 본 값을 바로 보여 주고 서버(am.pass, 차감 없음)로 새로 읽음. 검사 · 휴머나이징 응답에 실린 남은 토큰으로도 바로 바뀜
 *  - 10토큰 미만은 붉은색. 누르면 '토큰 충전'과 같은 곳. 휴머나이징 흐름 · 엔진은 그대로(서버 응답을 읽기만 함)
 * ================================================================ */
(function () {
  'use strict';
  if (window.AM && typeof window.AM.call === 'function') return;   // 글 검사 화면(am.js 가 있는 쪽)은 am.js 가 맡음
  /* 안내 · 요금 페이지(am.js 없음): 남은 토큰만 읽는 작은 연결. 서버 크레딧 → 토큰(10크레딧 = 1토큰, am.js 와 같은 셈) */
  var API = window.HZ_API || 'https://script.google.com/macros/s/AKfycby6Mo_qORon9V0ZnMeN4xUFx-yzD1gOh5xBbyZJl25vBsHbF6aealbLYs3gWGqeMrsr7Q/exec';
  var AM = { root: '/', call: function (action, data, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 20000) : 0;
    return fetch(API, { method: 'POST', body: JSON.stringify(Object.assign({ action: action, _o: location.hostname }, data || {})), signal: ctl ? ctl.signal : undefined, redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.pass && j.pass.credit && typeof j.pass.cr === 'number') j.pass.cr = Math.round(j.pass.cr * 10 / 100 * 10) / 10; return j; })
      .finally(function () { if (t) clearTimeout(t); });
  } };
  var KEY = 'am_pass', LAST = 'am_tok_last', LOW = 10, el = null, got = 0, lastRef = 0, inflight = '', bad = {};
  var ICO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2"/></svg>';
  function sget(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function sput(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 없이 */ } }
  function norm(c) { return String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  function fmtC(c) { return norm(c).replace(/(.{4})(?=.)/g, '$1-'); }
  function code() { var c = norm(sget(KEY)); return c.length === 16 ? c : ''; }
  function memo() { try { var o = JSON.parse(sget(LAST) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function memoGet(c) { var o = memo()[c.slice(-6)]; return o && typeof o.l === 'number' ? o.l : null; }
  function memoPut(c, l) {
    var o = memo(); o[c.slice(-6)] = { l: l, t: Date.now() };
    Object.keys(o).sort(function (a, b) { return (o[b].t || 0) - (o[a].t || 0); }).slice(5).forEach(function (k) { delete o[k]; });
    sput(LAST, JSON.stringify(o));
  }
  function fmt(x) { x = +x || 0; return x >= 100 ? Math.floor(x).toLocaleString('ko-KR') : (Math.round(x * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }
  function full(x) { return (Math.round((+x || 0) * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }

  /* 메일 단추 주소의 코드: 글 검사 화면이 아니면 여기서 저장하고 주소에서 지움(글 검사 화면은 그 화면이 같은 코드를 넣고 지움) */
  try {
    var q = new URLSearchParams(location.search), qc = norm(q.get('pass'));
    if (/^[2-9A-HJ-NP-Z]{16}$/.test(qc)) {
      sput(KEY, fmtC(qc));
      if (!document.getElementById('hzText')) { q.delete('pass'); var rest = q.toString(); history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); }
    }
  } catch (eQ) { /* 주소 그대로 */ }

  function host() { return document.querySelector('.k-hd-r') || document.querySelector('.hd .hd-r'); }
  function buyLink(h) { var a = [].slice.call(h.querySelectorAll('a')).filter(function (x) { return x !== el && /^\s*토큰 충전\s*$/.test(x.textContent || ''); }); return a[0] || null; }
  function paint(l) {
    var c = code(), h = host();
    if (!h) return;
    if (!c || bad[c]) { if (el && el.parentNode) el.parentNode.removeChild(el); el = null; document.documentElement.classList.remove('am-tok-on'); return; }
    if (l == null) l = memoGet(c);
    if (!el || !el.parentNode) {
      var a = buyLink(h);
      el = document.createElement('a'); el.className = 'am-tok';
      el.href = a ? a.getAttribute('href') : (AM.root || '/') + 'pricing/';
      if (a && a.parentNode === h) h.insertBefore(el, a.nextSibling); else h.insertBefore(el, h.querySelector('.k-menu-btn, .menu-btn, #menuBtn'));
    }
    el.classList.toggle('low', l != null && l < LOW); el.classList.toggle('wait', l == null);
    el.innerHTML = ICO + '<span class="am-tok-l"><span class="am-tok-p">남은 </span>토큰</span><b>' + (l != null ? fmt(l) : '<i class="am-tok-d"></i>') + '</b>';
    var t = '남은 토큰 ' + (l != null ? full(l) : '확인 중') + ' · 지금 쓰는 코드 끝 ' + c.slice(-4) + (l != null && l < LOW ? ' · 토큰이 얼마 남지 않았습니다. 눌러서 충전하세요.' : ' · 눌러서 충전');
    el.title = t; el.setAttribute('aria-label', t);
    document.documentElement.classList.add('am-tok-on');
  }
  /* 서버 응답을 지켜봄: 토큰 코드 상태(pass)가 실린 응답이면 그 코드의 남은 토큰을 기억하고, 지금 코드면 바로 칸을 바꿈 */
  var call0 = AM.call;
  AM.call = function (action, data) {
    var p = norm(data && data.pass), mine = p.length === 16 && action === 'am.pass';
    if (mine) inflight = p;
    return call0.apply(this, arguments).then(function (j) {
      if (mine && inflight === p) inflight = '';
      try {
        if (p.length === 16 && j && j.pass && typeof j.pass.cr === 'number') {
          if (j.pass.credit) { delete bad[p]; memoPut(p, j.pass.cr); got = Date.now(); } else bad[p] = 1;   // 예전 이용권(횟수제)은 토큰이 아니라 칸을 띄우지 않음
          if (p === code()) paint(j.pass.credit ? j.pass.cr : null); else setTimeout(function () { if (p === code()) paint(); }, 80);   // 새 코드를 넣는 중이면 저장된 뒤에
        } else if (p.length === 16 && j && j.ok === false && j.code === 'PASS') { bad[p] = 1; setTimeout(function () { paint(); }, 80); }
      } catch (e) { /* 칸만 못 바꿈 */ }
      return j;
    }, function (e) { if (mine && inflight === p) inflight = ''; throw e; });
  };
  function refresh() {
    var c = code(); paint();
    if (!c || inflight === c) return;
    lastRef = Date.now();
    AM.call('am.pass', { pass: fmtC(c) }, 20000).catch(function () { /* 다음에 */ });
  }
  function start() {
    paint();
    if (!code()) return;
    setTimeout(function () { if (inflight !== code() && Date.now() - got > 5000) refresh(); }, 900);   // 글 검사 화면은 그 화면이 먼저 읽으므로 겹치지 않게
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('storage', function (e) { if (e.key === KEY) { delete bad[code()]; refresh(); } });
  window.addEventListener('focus', function () { if (code() && Date.now() - lastRef > 30000 && Date.now() - got > 30000) refresh(); });
  AM.tokPaint = paint;
})();

/* 실시간 현황판 신호(2026.11.26 · 현황판 1.0.0): 들어옴 · 화면을 보는 동안 30초마다 머묾 · 나감.
   글 · 이름 · 메일 · 토큰 코드는 보내지 않음(이 브라우저의 무작위 번호 · 본 쪽 주소 · 들어온 사이트 이름만). 검색 로봇은 보내지 않음. 실패해도 화면에 영향 없음 */
(function () {
  try {
    if (window.__lvOn) return; window.__lvOn = 1;
    if (Date.now() < Date.UTC(2026, 10, 26, 15, 0)) return;   // 2026.11.27 00:00(한국)부터 셈(대표 11.27 결정, 개인정보처리방침 11.26 알림 · 처음엔 12.03)
    var U = "https://script.google.com/macros/s/AKfycbynqa4gSpMjYlnOHPH6xaM3d2vys7aVMJHLuxQL_9osna0026p-Z6uywH2d4d0fzUbK_w/exec";
    var d = document, l = location, nav = navigator, S = null;
    if (nav.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|facebookexternalhit|yeti|daumoa/i.test(nav.userAgent || "")) return;
    var host = l.hostname.replace(/^www\./, "");
    if (!/\./.test(host) || /localhost|127\.0\.0\.1|github\.io$/.test(host)) return;
    try { S = window.localStorage; } catch (e0) { S = null; }
    var gt = function (k) { try { return S ? S.getItem(k) : null; } catch (e) { return null; } };
    var st = function (k, v) { try { if (S) S.setItem(k, v); } catch (e) { /* 무시 */ } };
    var v = gt("lv_id"), f = 0;
    if (!v) { v = (Math.random().toString(36).slice(2, 10) + Date.now().toString(36)).slice(0, 16); f = 1; }   // 1.1: 저장은 들어옴을 보낼 때
    var day = new Date(Date.now() + 324e5).toISOString().slice(0, 10), n = gt("lv_day") !== day ? 1 : 0;
    var rf = ""; try { rf = d.referrer ? new URL(d.referrer).hostname.replace(/^www\./, "") : ""; } catch (e1) { rf = ""; }
    if (rf === host) rf = "";
    var send = function (t, x) {
      var q = U + "?a=h&t=" + t + "&s=" + encodeURIComponent(host) + "&v=" + v + "&p=" + encodeURIComponent(l.pathname.slice(0, 80)) + (x || "");
      try { if (nav.sendBeacon && nav.sendBeacon(q)) return; } catch (e2) { /* 아래로 */ }
      try { fetch(q, { method: "POST", mode: "no-cors", keepalive: true }); } catch (e3) { /* 무시 */ }
    };
    var c = 0, timer = 0, on = false;
    var beat = function () { if (d.visibilityState !== "visible") return; if (++c > 120) { clearInterval(timer); return; } send("h"); };
    var start = function () { if (on) return; on = true; if (f) st("lv_id", v); if (n) st("lv_day", day); send("v", "&n=" + n + "&f=" + f + "&r=" + encodeURIComponent(rf)); timer = setInterval(beat, 30000); };
    d.addEventListener("visibilitychange", function () { if (!on) return; send(d.visibilityState === "visible" ? "h" : "x"); });
    addEventListener("pagehide", function () { if (!on && !d.prerendering) start(); if (on) send("x"); });   // 1.1: 다 뜨기 전에 나가도 들어옴은 보냄
    var go = function () { setTimeout(start, 300); };
    var ready = function () { if (d.prerendering) d.addEventListener("prerenderingchange", go, { once: true }); else go(); };   // 1.1: 미리 열어 둔 쪽은 실제로 볼 때부터
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", ready); else ready();   // 1.1: 쪽이 다 뜨기(load)를 기다리지 않음
  } catch (e) { /* 신호 실패는 무시 */ }
})();

/* 2026.12.04 앱 안 브라우저 안내 1.1(R4)
   네이버 · 카카오톡 같은 앱 안 브라우저에서 열면 파일 올리기 · 받기가 막힐 수 있어서:
   1) 파일 칸이 있는 쪽 맨 위에 한 줄 안내와 '크롬으로 열기'(아이폰은 'Safari로 열기') 단추. 닫으면 이 창에서는 다시 안 보임
      머리글이 화면 위에 고정된 쪽(카피클린 아임웹)은 머리글을 가리지 않게 머리글 바로 아래에 둠(1.1)
   2) 파일을 받을 때 짧은 알림(받기는 막지 않고, 잠시 뒤 저절로 사라짐)
   대표(19:49) '좀 번거롭게 하는건 싫은데': 손님 흐름을 막는 창은 두지 않음. 단추를 누른 사람에게만 열리지 않을 때의 방법을 보여 줌.
   저절로 옮기지 않음(결제 뒤 돌아오는 주소를 건드리지 않게). 휴대폰의 앱 안 브라우저에서만 움직임.
   확인용: 주소 끝에 #iabtest=naver · #iabtest=kakao · #iabtest=ios 를 붙이면 컴퓨터에서도 같은 화면이 나옴(실제로 옮기지는 않음) */
(function () {
  'use strict';
  if (window.__iabOn) return;
  window.__iabOn = 1;
  var d = document, ua = navigator.userAgent || '';
  var T = /iabtest=(naver|kakao|ios)/.exec(location.hash || '');
  var test = T ? T[1] : '';
  var android = test ? test !== 'ios' : /Android/i.test(ua);
  var ios = test ? test === 'ios' : (/iPhone|iPad|iPod/i.test(ua));
  if (!android && !ios) return;
  try { if (window.top !== window.self) return; } catch (e0) { return; }
  try { if (!test && ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true)) return; } catch (e1) { /* 그대로 */ }
  if (/^\/(live|admin)(\/|$)/.test(location.pathname)) return;
  var APPS = [
    [/KAKAOTALK/i, '카카오톡', 'kakao'], [/NAVER\(inapp/i, '네이버 앱'], [/DaumApps/i, '다음 앱'], [/everytimeApp/i, '에브리타임'],
    [/BAND\//, '밴드'], [/KAKAOSTORY/i, '카카오스토리'], [/Instagram/i, '인스타그램'], [/FBAN|FBAV|FB_IAB|FBIOS/, '페이스북'],
    [/Barcelona/, '스레드'], [/\bLine\//, '라인', 'line'], [/musical_ly|BytedanceWebview|TikTok/i, '틱톡']
  ];
  var app = '', kind = '', i;
  if (test) { app = test === 'kakao' ? '카카오톡' : '네이버 앱'; kind = test === 'kakao' ? 'kakao' : ''; }
  else {
    for (i = 0; i < APPS.length; i++) { if (APPS[i][0].test(ua)) { app = APPS[i][1]; kind = APPS[i][2] || ''; break; } }
    if (!app) {
      if (android && /; ?wv\)/.test(ua)) app = '이 앱';
      else if (ios && !/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Whale|DuckDuckGo/.test(ua)) app = '이 앱';
    }
  }
  if (!app) return;
  try { if (d.documentElement.className.indexOf('is-twa') >= 0) return; } catch (e2) { /* 그대로 */ }

  var BR = android ? (kind ? '다른 브라우저' : '크롬') : 'Safari';
  var GO = android && !kind ? '크롬으로 열기' : BR + '로 열기';
  var canOpen = android || !!kind;
  var mem = {}, barEl = null, ov = null, lastFocus = null, dlShown = false, toastEl = null, toastT = 0;

  function seen(k) { try { return window.sessionStorage.getItem(k) === '1'; } catch (e) { return !!mem[k]; } }
  function mark(k) { try { window.sessionStorage.setItem(k, '1'); } catch (e) { mem[k] = 1; } }
  function ev(n) { try { if (typeof window.gtag === 'function') window.gtag('event', n, { iab_app: app }); } catch (e) { /* 무시 */ } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function here() { return location.href.split('#')[0]; }
  function hasFile() { return !!d.querySelector('input[type=file]'); }

  function css() {
    if (d.getElementById('iab-css')) return;
    var s = d.createElement('style');
    s.id = 'iab-css';
    s.textContent =
      '.iab-bar{display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important;width:100%!important;margin:0!important;padding:9px 10px 9px 14px!important;' +
      'background:#FFF5E5!important;border:0!important;border-bottom:1px solid #F1D29C!important;color:#5C3B00!important;font-family:inherit!important;font-size:14px!important;font-weight:500!important;line-height:1.45!important;' +
      'text-align:left!important;letter-spacing:0!important;position:relative!important;z-index:2147482000!important;float:none!important}' +
      '.iab-bar.iab-ab{position:absolute!important;left:0!important;right:0!important;box-shadow:0 4px 12px rgba(0,0,0,.08)!important}' +
      '.iab-t{flex:1 1 auto!important;min-width:0!important;margin:0!important;padding:0!important;color:inherit!important;font:inherit!important;word-break:keep-all!important;overflow-wrap:break-word!important}' +
      '.iab-t b,.iab-dlg b,.iab-toast b{font-weight:700!important;color:inherit!important}' +
      '.iab-go,.iab-x,.iab-b,.iab-dx,.iab-tx{-webkit-appearance:none!important;appearance:none!important;box-sizing:border-box!important;margin:0!important;font-family:inherit!important;cursor:pointer!important;text-transform:none!important;letter-spacing:0!important;box-shadow:none!important;text-decoration:none!important;width:auto!important;float:none!important}' +
      '.iab-go{flex:none!important;border:0!important;border-radius:8px!important;background:#1F2937!important;color:#fff!important;font-size:13px!important;font-weight:700!important;line-height:1!important;padding:0 12px!important;height:36px!important;min-height:36px!important;white-space:nowrap!important}' +
      '.iab-x{flex:none!important;border:0!important;background:transparent!important;color:#8A6A2E!important;font-size:22px!important;font-weight:400!important;line-height:1!important;padding:0!important;width:32px!important;height:36px!important;min-width:32px!important}' +
      '.iab-ov{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;z-index:2147483000!important;background:rgba(15,23,42,.5)!important;display:flex!important;align-items:flex-end!important;justify-content:center!important;margin:0!important;padding:0!important}' +
      '.iab-dlg{position:relative!important;box-sizing:border-box!important;width:100%!important;max-width:480px!important;margin:0!important;background:#fff!important;color:#1F2937!important;border-radius:16px 16px 0 0!important;' +
      'padding:22px 20px 18px!important;padding-bottom:calc(18px + env(safe-area-inset-bottom))!important;box-shadow:0 -8px 28px rgba(0,0,0,.2)!important;text-align:left!important;font-family:inherit!important;font-size:15px!important;line-height:1.6!important;letter-spacing:0!important}' +
      '.iab-dlg h2{margin:0 36px 10px 0!important;padding:0!important;font-family:inherit!important;font-size:18px!important;font-weight:700!important;line-height:1.4!important;color:#111827!important;letter-spacing:-.01em!important;text-align:left!important}' +
      '.iab-dlg p{margin:0 0 8px!important;padding:0!important;font-family:inherit!important;font-size:14.5px!important;font-weight:400!important;line-height:1.65!important;color:#374151!important;word-break:keep-all!important;text-align:left!important}' +
      '.iab-row{display:flex!important;flex-direction:column!important;gap:8px!important;margin:16px 0 0!important;padding:0!important}' +
      '.iab-b{display:block!important;width:100%!important;height:48px!important;min-height:48px!important;border-radius:10px!important;font-size:15.5px!important;font-weight:700!important;line-height:1!important;padding:0 16px!important;text-align:center!important}' +
      '.iab-p{border:0!important;background:#1F2937!important;color:#fff!important}' +
      '.iab-s{border:1px solid #D1D5DB!important;background:#fff!important;color:#374151!important}' +
      '.iab-dx{position:absolute!important;top:12px!important;right:10px!important;width:40px!important;height:40px!important;border:0!important;background:transparent!important;color:#6B7280!important;font-size:24px!important;line-height:1!important;padding:0!important}' +
      '.iab-toast{position:fixed!important;left:12px!important;right:12px!important;top:12px!important;top:calc(12px + env(safe-area-inset-top))!important;z-index:2147483001!important;box-sizing:border-box!important;max-width:520px!important;margin:0 auto!important;' +
      'background:#111827!important;color:#fff!important;border-radius:12px!important;padding:12px 44px 12px 14px!important;font-family:inherit!important;font-size:14px!important;font-weight:400!important;line-height:1.55!important;text-align:left!important;word-break:keep-all!important;overflow-wrap:anywhere!important;box-shadow:0 8px 24px rgba(0,0,0,.25)!important}' +
      '.iab-tx{position:absolute!important;top:6px!important;right:6px!important;width:34px!important;height:34px!important;border:0!important;background:transparent!important;color:#D1D5DB!important;font-size:20px!important;line-height:1!important;padding:0!important}' +
      '.iab-go:focus-visible,.iab-x:focus-visible,.iab-b:focus-visible,.iab-dx:focus-visible,.iab-tx:focus-visible{outline:3px solid #2563EB!important;outline-offset:2px!important}';
    (d.head || d.documentElement).appendChild(s);
  }

  function toast(html, ms) {
    if (!d.body) return;
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    clearTimeout(toastT);
    toastEl = d.createElement('div');
    toastEl.className = 'iab-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.innerHTML = html + '<button type="button" class="iab-tx" aria-label="알림 닫기">×</button>';
    d.body.appendChild(toastEl);
    var el = toastEl;
    el.querySelector('.iab-tx').addEventListener('click', function () { if (el.parentNode) el.parentNode.removeChild(el); });
    toastT = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, ms || 6000);
  }

  function legacyCopy(u) {
    try {
      var ta = d.createElement('textarea');
      ta.value = u; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;';
      d.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, u.length);
      var ok = d.execCommand('copy');
      d.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function copyUrl() {
    var u = here();
    var done = function (ok) {
      ev('iab_copy');
      toast(ok ? '주소를 복사했어요. ' + BR + ' 주소창에 붙여 넣어 주세요.' : '아래 주소를 길게 눌러 복사해 주세요.<br>' + esc(u), ok ? 5000 : 15000);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        navigator.clipboard.writeText(u).then(function () { done(true); }, function () { done(legacyCopy(u)); });
        return;
      }
    } catch (e) { /* 아래로 */ }
    done(legacyCopy(u));
  }

  function closeDlg() {
    if (!ov) return;
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null;
    d.removeEventListener('keydown', onKey, true);
    try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) { /* 그대로 */ }
  }
  function onKey(e) { if (e.key === 'Escape' || e.keyCode === 27) { e.preventDefault(); closeDlg(); } }
  function dlg(title, body, btns) {
    closeDlg();
    lastFocus = d.activeElement;
    ov = d.createElement('div');
    ov.className = 'iab-ov';
    var h = '<div class="iab-dlg" role="dialog" aria-modal="true" aria-labelledby="iabT"><button type="button" class="iab-dx" aria-label="닫기">×</button><h2 id="iabT">' + title + '</h2>' + body + '<div class="iab-row">';
    for (var k = 0; k < btns.length; k++) h += '<button type="button" class="iab-b ' + (btns[k].p ? 'iab-p' : 'iab-s') + '" data-iab="' + k + '">' + btns[k].t + '</button>';
    ov.innerHTML = h + '</div></div>';
    d.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      var t = e.target;
      if (t === ov || (t.closest && t.closest('.iab-dx'))) { closeDlg(); return; }
      var b = t.closest ? t.closest('[data-iab]') : null;
      if (b) btns[+b.getAttribute('data-iab')].f();
    });
    d.addEventListener('keydown', onKey, true);
    var p = ov.querySelector('.iab-p');
    if (p) { try { p.focus(); } catch (e) { /* 그대로 */ } }
  }

  function steps(failed) {
    var how = android ? '화면의 <b>⋮</b> 또는 <b>⋯</b> 메뉴에서 <b>다른 브라우저로 열기</b>를 눌러 주세요.'
      : '화면의 <b>⋯</b> 메뉴나 <b>공유</b> 단추에서 <b>Safari로 열기</b>를 눌러 주세요.';
    dlg(failed ? '바로 열리지 않았나요?' : BR + '에서 열어 주세요',
      (failed ? '' : '<p><b>' + app + '</b> 안에서는 파일을 올리거나 결과 파일을 받을 때 막힐 수 있어요.</p>') +
      '<p>' + how + '</p><p>메뉴가 없으면 주소를 복사해 ' + BR + ' 주소창에 붙여 넣어 주세요.</p>',
      [{ t: '주소 복사', p: 1, f: copyUrl }, { t: '닫기', f: closeDlg }]);
  }
  function openOut() {
    if (test) return true;   // 확인용: 옮기지 않고 '바로 열리지 않았나요?' 쪽을 보여 줌
    var u = here();
    if (kind === 'kakao') location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u);
    else if (kind === 'line') location.href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'openExternalBrowser=1';
    else if (android) location.href = 'intent://' + u.replace(/^https?:\/\//i, '') + '#Intent;scheme=https;package=com.android.chrome;end';
    else return false;
    return true;
  }
  function go() {
    ev('iab_open');
    closeDlg();
    if (!canOpen || !openOut()) { steps(false); return; }
    var left = false;
    var onVis = function () { if (d.visibilityState === 'hidden') left = true; };
    var onHide = function () { left = true; };
    d.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    setTimeout(function () {
      d.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
      if (!left && d.visibilityState !== 'hidden') steps(true);
    }, 2200);
  }
  function covering(el) {   // 이 안내 줄을 덮고 있는, 화면 위에 고정된 넓은 머리글(없으면 null)
    var r = el.getBoundingClientRect();
    if (!r.height || !d.elementsFromPoint) return null;
    var xs = [r.left + 12, r.left + r.width / 2, r.right - 12], ys = [r.top + 4, r.bottom - 4], a, b, k, list, e, fr;
    for (a = 0; a < xs.length; a++) {
      for (b = 0; b < ys.length; b++) {
        list = d.elementsFromPoint(xs[a], ys[b]);
        for (k = 0; k < list.length; k++) {
          e = list[k];
          if (e === el || el.contains(e) || e === d.body || e === d.documentElement) continue;
          if (window.getComputedStyle(e).position !== 'fixed') continue;
          fr = e.getBoundingClientRect();
          if (fr.width >= window.innerWidth * 0.5 && fr.top <= r.top + 4 && fr.bottom < window.innerHeight * 0.5) return e;
        }
      }
    }
    return null;
  }
  function place() {   // 1.1: 맨 위에 두되, 고정 머리글에 가려지면 머리글 높이만큼 비워 둔 칸 바로 뒤(없으면 머리글 바로 아래에 겹쳐)
    if (barEl.parentNode) barEl.parentNode.removeChild(barEl);
    barEl.className = 'iab-bar';
    barEl.style.removeProperty('top');
    d.body.insertBefore(barEl, d.body.firstChild);
    var F = covering(barEl);
    if (!F) return;
    var hb = Math.round(F.getBoundingClientRect().bottom), sp = null, e, er, pos, old, oldP;
    d.body.removeChild(barEl);
    if ((window.pageYOffset || 0) < 2) {
      old = F.style.getPropertyValue('visibility'); oldP = F.style.getPropertyPriority('visibility');
      try {
        F.style.setProperty('visibility', 'hidden', 'important');
        e = d.elementFromPoint(window.innerWidth / 2, Math.max(1, hb - 2));
      } catch (x) { e = null; } finally {
        if (old) F.style.setProperty('visibility', old, oldP); else F.style.removeProperty('visibility');
      }
      while (e && e !== d.body && e !== d.documentElement) {
        er = e.getBoundingClientRect(); pos = window.getComputedStyle(e).position;
        if (pos === 'fixed' || pos === 'absolute') break;
        if (er.top <= 1 && Math.abs(er.bottom - hb) <= 3 && er.width >= window.innerWidth * 0.5) { sp = e; break; }
        e = e.parentElement;
      }
    }
    if (sp && sp.parentNode) {
      sp.parentNode.insertBefore(barEl, sp.nextSibling);
      if (!covering(barEl)) return;
      sp.parentNode.removeChild(barEl);
    }
    barEl.className = 'iab-bar iab-ab';
    barEl.style.setProperty('top', hb + 'px', 'important');
    d.body.appendChild(barEl);
  }
  function bar() {
    if (barEl) {   // 나중에 생긴 고정 머리글이 덮으면 다시 자리 잡기(쪽 맨 위에 있을 때만)
      if (barEl.parentNode && (window.pageYOffset || 0) < 2 && covering(barEl)) place();
      return true;
    }
    if (seen('iab_x') || !d.body || !hasFile()) return false;
    barEl = d.createElement('div');
    barEl.setAttribute('role', 'region');
    barEl.setAttribute('aria-label', '앱 안 브라우저 안내');
    barEl.innerHTML = '<p class="iab-t"><b>' + app + '</b> 안에서는 파일 올리기 · 받기가 안 될 수 있어요.</p>' +
      '<button type="button" class="iab-go">' + GO + '</button><button type="button" class="iab-x" aria-label="안내 닫기">×</button>';
    barEl.addEventListener('click', function (e) {
      var t = e.target;
      if (!t.closest) return;
      if (t.closest('.iab-x')) { mark('iab_x'); if (barEl.parentNode) barEl.parentNode.removeChild(barEl); ev('iab_x'); }
      else if (t.closest('.iab-go')) go();
    });
    place();
    ev('iab_show');
    return true;
  }
  function tryBar() { try { bar(); } catch (e) { /* 그대로 */ } }

  css();
  d.addEventListener('click', function (e) {   // 파일을 받을 때(내려받기 링크를 누르거나 스크립트가 누를 때): 받기는 그대로 두고 알림만
    var t = e.target;
    if (dlShown || !t || t.nodeType !== 1 || !t.closest || t.closest('.iab-ov,.iab-bar,.iab-toast')) return;
    if (!t.closest('a[download]')) return;
    dlShown = true;
    ev('iab_dl');
    setTimeout(function () { toast('<b>' + app + '</b> 안에서는 파일이 안 받아질 수 있어요. 안 받아지면 결과를 복사해 두고, 다음부터는 ' + BR + '에서 열어 주세요.', 12000); }, 400);
  }, true);
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', tryBar); else tryBar();
  if (d.readyState === 'complete') setTimeout(tryBar, 1500);
  else window.addEventListener('load', function () { tryBar(); setTimeout(tryBar, 1500); });
})();
