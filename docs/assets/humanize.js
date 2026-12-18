/* AMKeep 1.0(2026.12.08 밤, 대표 '모바일로 휴머나이징 돌렸는데 결과물이 보이지 않고 텍스트 입력 화면으로 돌아가 있다 · 파일도 자동으로 다운로드 안 됐다')
 * 휴대폰은 다른 앱으로 옮기거나 화면이 꺼지면 브라우저가 이 창을 멈추거나 새로 불러와, 휴머나이징 결과가 사라지고 글 입력 화면으로 돌아갈 수 있음.
 *  ① 처리하는 동안 화면이 저절로 꺼지지 않게(화면 켜 두기, 되는 브라우저만) + 휴대폰에서는 '이 화면에 머물러 달라'는 한 줄
 *  ② 끝난 휴머나이징 결과(원문 · 바꾼 글 · 판정)와 올린 파일을 이 브라우저(IndexedDB)에만 3일 보관. 서버로 보내지 않음
 *  ③ 다시 들어오면 글 칸 위에 '지난 결과가 남아 있어요' 한 줄 → 결과 보기(같은 결과 화면 · 파일 받기 단추) · 지우기
 */
(function () {
  if (window.AMKeep) return;
  var DBN = 'am_keep', TTL = 3 * 864e5, K = window.AMKeep = { v: '1.0' };
  function db(mode, fn) {
    return new Promise(function (ok) {
      try {
        var rq = indexedDB.open(DBN, 1);
        rq.onupgradeneeded = function () { try { rq.result.createObjectStore('k'); } catch (e0) { /* 그대로 */ } };
        rq.onerror = function () { ok(null); };
        rq.onsuccess = function () {
          try {
            var d = rq.result, tx = d.transaction('k', mode), r = fn(tx.objectStore('k'));
            tx.oncomplete = function () { d.close(); ok(r && 'result' in r ? r.result : true); };
            tx.onerror = tx.onabort = function () { try { d.close(); } catch (e1) { /* 그대로 */ } ok(null); };
          } catch (e2) { ok(null); }
        };
      } catch (e) { ok(null); }
    });
  }
  var lock = null, want = false, note = null, touch = false;
  try { touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { touch = false; }
  function grab() {
    try {
      if (!want || lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(function (l) {
        if (!want) { try { l.release(); } catch (e0) { /* 그대로 */ } return; }
        lock = l; try { l.addEventListener('release', function () { lock = null; }); } catch (e1) { /* 그대로 */ }
      }, function () { /* 안 되는 브라우저 */ });
    } catch (e) { /* 그대로 */ }
  }
  function noteShow(on) {
    try {
      if (!touch) return;
      if (on && !note && document.body) {
        note = document.createElement('div'); note.className = 'amk-note'; note.setAttribute('role', 'status');
        note.textContent = '처리하는 동안 이 화면을 켜 둔 채 머물러 주세요. 다른 앱으로 옮기면 멈출 수 있어요.';
        note.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;background:#111827;color:#fff;font-size:13px;line-height:1.5;padding:10px 14px;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.25);text-align:center;pointer-events:none';
        document.body.appendChild(note);
      } else if (!on && note) { if (note.parentNode) note.parentNode.removeChild(note); note = null; }
    } catch (e) { /* 그대로 */ }
  }
  K.busy = function (on) {
    want = !!on;
    if (want) grab(); else if (lock) { try { lock.release(); } catch (e) { /* 그대로 */ } lock = null; }
    noteShow(want);
  };
  document.addEventListener('visibilitychange', function () { if (want && document.visibilityState === 'visible') grab(); });
  K.save = function (fx, src) {
    try {
      if (!fx || !fx.text || !window.indexedDB) return;
      var f = JSON.parse(JSON.stringify(fx)); delete f.dl;
      var s = null, file = null;
      if (src) { s = {}; for (var k in src) { var v = src[k]; if (k === 'file') { file = v || null; continue; } if (v == null || (typeof v !== 'object' && typeof v !== 'function')) s[k] = v; } }
      var rec = { v: 1, at: Date.now(), host: location.hostname, fx: f, src: s, file: file };
      db('readwrite', function (st) { return st.put(rec, 'last'); }).then(function (r) { if (r === null && file) { rec.file = null; db('readwrite', function (st) { return st.put(rec, 'last'); }); } });
    } catch (e) { /* 저장 없이 */ }
  };
  K.clear = function () { return db('readwrite', function (st) { return st.delete('last'); }); };
  K.last = function () {
    if (!window.indexedDB) return Promise.resolve(null);
    return db('readonly', function (st) { return st.get('last'); }).then(function (r) {
      if (!r || !r.fx || !r.at || r.host !== location.hostname) return null;
      if (Date.now() - r.at > TTL) { K.clear(); return null; }
      return r;
    }, function () { return null; });
  };
  function when(t) { var d = new Date(t), p = function (n) { return ('0' + n).slice(-2); }; return (d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  K.offer = function (anchor, restore) {
    if (!anchor || !anchor.parentNode || typeof restore !== 'function') return;
    K.last().then(function (r) {
      if (!r || document.getElementById('amkLast')) return;
      var fx = r.fx || {}, a = fx.after && typeof fx.after.rate === 'number' ? fx.after.rate : null, b = typeof fx.beforeRate === 'number' ? fx.beforeRate : null;
      var bits = [when(r.at)]; if (r.src && r.src.name) bits.push(r.src.name); if (a !== null && b !== null) bits.push('AI 작성률 ' + b + '% → ' + a + '%');
      var bar = document.createElement('div'); bar.id = 'amkLast'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', '지난 휴머나이징 결과');
      bar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 10px;padding:10px 12px;border:1px solid #c7d7fe;background:#eef4ff;border-radius:12px;font-size:13.5px;line-height:1.5;color:#1e293b';
      bar.innerHTML = '<span style="flex:1 1 220px;min-width:0"><b style="font-weight:700">지난 휴머나이징 결과가 남아 있어요</b><br><span style="color:#475569">' + esc(bits.join(' · ')) + '</span></span>' +
        '<span style="display:flex;gap:6px;flex:0 0 auto"><button type="button" data-amk="open" style="appearance:none;border:0;background:#1d4ed8;color:#fff;font-weight:700;font-size:13px;padding:8px 12px;border-radius:9px;cursor:pointer">결과 보기</button>' +
        '<button type="button" data-amk="del" style="appearance:none;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:13px;padding:8px 10px;border-radius:9px;cursor:pointer">지우기</button></span>';
      bar.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-amk]') : null; if (!t) return;
        if (t.getAttribute('data-amk') === 'del') { K.clear(); if (bar.parentNode) bar.parentNode.removeChild(bar); return; }
        var src = r.src ? Object.assign({}, r.src) : null; if (src && r.file) src.file = r.file;
        var ok = false; try { ok = restore(r.fx, src) !== false; } catch (e2) { ok = false; }
        if (ok && bar.parentNode) bar.parentNode.removeChild(bar);
      });
      anchor.parentNode.insertBefore(bar, anchor);
    });
  };
})();

/* 한국휴머나이저 AI 작성률 검사 · 휴머나이징 12.1 (2026.10.21 오후) → 13.13 (2026.10.31)
   - 13.43(2026.11.25 밤 손님 '결제 후 사용하고 있는데 갑자기 무료 ai 표절률 검사가 안되네요' · 대표 '결제한사람들도 그런 버튼을 어디에 만들어야 부자연스럽지않을까?'):
     13.42 에서 글을 넣으면 저절로 하던 무료 검사를 멈추면서(AUTO_RUN) 토큰 코드가 있는 손님은 무료 검사로 가는 길이 없어졌음.
     두 단추(결과서 · 휴머나이징) 아래 설명 줄 오른쪽(좁으면 설명 아래 오른쪽)에 'AI 작성률 무료 검사 · 토큰 차감 없음' 단추(#hzFree, freeBtn)를 더함.
     누르면 코드가 없을 때와 같은 무료 검사(0토큰, check opt.free). 코드가 없는 손님 화면 · 두 단추 · 결과서 · 휴머나이징은 그대로
   - 13.42(2026.11.25 대표 '처리 실패가 되면 안 돼 · 성능은 예전과 똑같이 · 단추를 눌러야 시작 · 진행 화면은 전체 화면으로'):
     멈춘 조각은 정해 둔 시간 뒤 한 번 더 보내고(hedge, 유료는 서버 rid 로 한 번만 빠짐) · 실패한 작업을 이어서 하면 끝난 조각은 그대로(jobFor) ·
     파일 · 붙여 넣기 · 예시는 글만 넣고 단추를 기다림(AUTO_RUN) · 처리 중에는 화면 전체 진행 화면(stageOpen · stageEnd). 엔진 · 보내는 값은 그대로
   - 13.30(2026.11.21 밤) 토큰 코드가 있어도 'AI 작성률 검사'는 무료 검사(코드 없을 때와 같은 범위 · 0토큰, 파일을 올리면 바로 검사).
     토큰은 휴머나이징과, 토큰 숫자가 적힌 '전체 검사 결과 보기'(모든 문장 위치 · 구간 · 결과상세내역서, check opt.paid)를 누를 때만 빠짐.
     같은 글을 이미 전체 검사했으면(조각이 모두 S.cache) 토큰 없이 전체 화면 그대로. 코드만 넣으면 무료 결과는 그대로 두고 단추만 토큰 화면으로(resume).
     같은 날 대표: 왼쪽 단추는 'AI 작성률 결과서'(전체 검사 · PDF, 1,000자 2토큰 = 5만 자 100토큰), 오른쪽은 '휴머나이징 · AI 작성률 낮추기'(1,000자 4토큰), 두 단추 같은 너비(.hz12-go.two). 충전 칸 쪽수 10 · 30 · 80 · 200.
     같은 날 대표: '성능과 결과는 똑같이, 처리 속도만' → 6,000자 조각을 4개씩 동시에(par · PAR). 보내는 값은 그대로라 결과 같음, 시간은 3~4분의 1.
     토큰 코드로 오늘 무료 검사를 다 썼으면 전체 검사를 고를 수 있게(freeDayPaid). 한 번에 넣는 글 5만 자 → 10만 자 → 20만 자(같은 날 대표, PAID_MAX · textin.js MAXC · tok.js MAXC, 토큰은 글자 수만큼. 서버 무료 검사 하루 30 → 80번)
   - 13.26(2026.11.19) 글자 수 단가를 새 값으로: AI 작성률 검사 1,000자 4토큰(최소 2) · AI 휴머나이징 1,000자 8토큰(최소 4). 서버 AM서버.gs 1.3.0 과 같게. 13.30 휴머나이징 1,000자 6토큰
     코드마다 값이 다를 수 있음: 서버가 코드 상태(pass.rm)에 그 코드의 비율(새 값 1 · 그 전에 만든 코드 0.5)을 실어 주면 어림에 곱함(rateMul). rm 이 없으면(예전 판 서버) 서버 단가표 그대로.
     예전 값 코드(rm < 1)에는 더 충전하지 않고 새 코드로 받음: 충전 창은 '어디에 충전할까요'를 감추고, 이 글에 드는 토큰을 새 코드의 값으로 보여 줌(openBuy · needLine).
   - 13.24(2026.11.12 밤): ③ 다듬기 칸 머리 문구를 'AI 작성률에 필터링되는 문장을 인간화(휴머나이징)해 드립니다'로(예전 머리 문구는 설명 첫 문장으로, nextHtml).
     넣은 글이 없을 때 안내는 파일 먼저 + 그 자리 '파일 올리기'(need · data-act pick). 예시 창 'AI 패턴 줄이기'(k.js focusTool)는 #hzCheck 를 누른 것과 같음.
     충전 칸 설명은 '레포트(라이트 · 플러스) · 논문(프로 · 맥스) 검사와 휴머나이징 약 N페이지'(PRODS doc · pg = 대표가 정한 값, 1페이지 약 1,200자로 셈한 값보다 적거나 같게. build.py CREDITS 와 같게)
   - 13.17 요금(월 구독 없이 한 번 충전): 라이트 100 · 플러스 350 · 프로 1,000(BEST 추천, 기본) · 맥스 2,000토큰(2026.11.22 대표: 토큰 양만 늘림, 값 그대로)(아임웹 96 · 97 · 98 · 99, 결제하면 서버가 바로 확인해 보통 1분 안에 코드 메일, 13.18).
     무료 검사는 글 전체(13.30 부터 20만 자까지, 6,000자 조각마다 같은 기준)를 한 번에 보고, 가장 뚜렷한 문장 2개만 열어 둠(나머지는 결제 뒤).
     결제하러 가는 동안 하던 일(글 · 올린 파일)을 이 브라우저에만 24시간 맡겨 두고(localStorage am_hz_job + IndexedDB), 메일 단추로 연 새 창이나
     이 창에 코드가 들어오면 한 창에서만 이어서 함(am_hz_job_run). 다른 창에서 코드가 들어오면 이 창도 코드를 받음(storage 이벤트)
   - 12.1 누구나 한 흐름으로: ① 글 넣기(붙여넣기 · 파일 올리기) → ② AI 작성률 확인 → ③ 자연스럽게 다듬기(결제하면 이어서).
     첫 화면과 /humanize/ 가 같은 도구(_src/pages/hz-tool.inc + 이 파일). 말투 고르기는 없애고 늘 '자동'(서버가 올린 글을 보고 정함).
     파일은 assets/textin.js 가 이 브라우저 안에서 글만 꺼냄(한글 HWP · HWPX, 워드 DOCX, PDF, 텍스트). 붙여 넣은 글과 같은 정리 규칙(canon).
     무료일 때는 파일을 올리거나 글을 붙여 넣거나 예시를 고르면 바로 검사(13.30 부터 토큰이 있어도 검사는 무료라 똑같이 바로 검사).
     결과는 판정 · AI 검출 문장 · ③ 다듬기 안내를 먼저, 판정 근거와 자세한 분석은 펼쳐 보기로. 수치는 언제나 서버가 낸 실제 값.
     다듬기를 누르면 이 글에 드는 토큰을 보여 주고, 토큰이 없으면 모자라지 않는 가장 작은 충전을 골라 둔 채 충전 창을 엶.
     코드를 넣거나 결제하고 돌아오면 같은 글을 바로 휴머나이징. 다듬은 글은 올린 파일 형식 그대로 받음(13.23: .hwp · .hwpx · .docx 는 원본에서 바뀐 문단만, .pdf 는 새로 조판, .txt · .md 는 같은 텍스트). 붙여 넣은 글은 새 워드 파일
   - 13.2 토큰: 1토큰 = 100원(서버 PASS 1.2 는 아직 1크레딧 = 10원이라 am.js 가 숫자를 토큰으로 바꿔 줌). 글자 수만큼 빠짐
     (13.26 부터 AI 작성률 검사 1,000자 4토큰 · 100자 단위 0.4 · 최소 2, AI 휴머나이징 1,000자 8토큰 · 100자 단위 0.8 · 최소 4(13.30 부터 6토큰 · 0.6), 600자 이하 도우미 · 짧은 다시 검사는 0).
     값은 돈으로 먼저(이 글 360원), 토큰은 소수 한 자리까지. 10토큰(1,000원) 이상이면 한 번 묻고, 모자라면 같은 코드에 충전.
     충전은 지금 코드에 더하거나 새 코드로. 예전 이용권 코드는 그대로 씀(횟수로 셈)
   - 11.0: '표현 다듬기'와 '고급 휴머나이징'을 화면에서 '휴머나이징' 하나로(서버 요청 · 이용권 횟수 규칙은 그대로, hum() 이 고름).
     결과 머리는 보고서 모양(판정 알약 · 검사 정보 → 판정 글과 근거 | 작성률 막대 → 수치). 게이지 차오름 · 숫자 세기 같은 장식 움직임 없음
   - 9.0 결과 화면: 판정을 한눈에(AI 검출됨 · AI 일부 검출 · AI 검출 안 됨 · 판단 보류)와 정식 판정(부적합 · 고위험 · 안전),
     문장 표시는 한 가지(AI 검출, 빨간 형광펜). 높음 · 중간 · 낮음 3단계 표시는 쓰지 않음(판정 기준 숫자는 그대로)
   - 8.1: 인간화 엔진 HUM(서버 1.27.0, 생성 AI 없이). 무료 맛보기(첫 문단) · 이용권은 6,000자씩 나눠 전체 · 다른 버전 ·
     말투 자동(보고서 · 과제는 한다체) · 한다체 · 해요체 · 습니다체 · 다시 쓴 문장 후보 2개(도우미)
   - 판정 기준 AMJ-1.6(2026.11.12 밤, 한국어 글 전체를 검사기 결과확인서 기준 문장 점수로 · 매우 엄격): AI 작성률 · 판정(안전 · 고위험 · 부적합)과 판정 근거 · 구간(문단)별 검출 · AI 문체 특성 · 종합 분석 의견
   - 무료 맛보기(앞 6,000자, 이용권 첫 조각과 같은 범위 · 같은 값): 작성률 · 판정 · 근거 · 글자 수 · 구간 수 · 특성 이름 · 의견과 가장 뚜렷한 문장 2개.
     위치(AI 검출 문장 · 구간) · 특성 예시 · 먼저 고칠 문장 · 결과상세내역서는 결제 뒤에 열림
   - 결제: 토스페이먼츠 바로 결제(서버가 키를 켰을 때) → 돌아오면 서버 승인 → 이용권 코드 → 같은 글을 바로 다시 검사 → 결과상세내역서.
     키가 없으면 주문 메일 방식. 글은 결제창으로 가는 동안 이 브라우저(세션 저장소)에만 잠시 둠
   - 서버 am.style · am.humanize · am.pass · am.passinfo · am.buy · am.payok. 판별 규칙 · 가중치는 서버에만 */
(function () {
  'use strict';
  var AM = window.AM || {}, $ = function (s, el) { return (el || document).querySelector(s); };
  var box = $('#hz'); if (!box || !AM.call) return;
  var ta = $('#hzText'), out = $('#hzOut'), btnC = $('#hzCheck'), btnP = $('#hzPro') || document.createElement('button'), passEl = $('#hzPass');
  var inEl = $('#hzIn'), sumEl = $('#hzSum'), stepsEl = $('#hzSteps'), chipEl = $('#hzFileChip'), busyEl = $('#hzBusy'), exEl = $('#hzEx'), emptyEl = $('#hzEmpty'), fileIn = $('#hzFile');
  var TI = window.AMTextIn || { canon: function (t) { return String(t || '').replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, ''); } };
  var FREE_MAX = 6000, PAID_MAX = 200000, CHUNK = 6000, HUM_MAX = 6000, HELP_MAX = 600, FREE_SHOW = 2;   // 13.13 무료 검사도 글 전체 · 열어 두는 문장 2개, 13.30 한 번에 20만 자
  var S = { pass: '', ps: null, passMsg: '', proReady: true, info: null, busy: false, res: null, fx: null, edits: {}, sel: -1, side: 'ai', cache: {}, fcache: {}, first: true, paid: null, variant: 0, toneUsed: '', src: null, intent: '', job: null };
  var TAB = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);   // 13.13 이 창 이름(하던 일을 한 창에서만 이어서)
  function cur() { return TI.canon(ta.value); }   // 12.1 보내는 글은 늘 같은 규칙으로 정리(붙여 넣은 글 · 파일 글 · 예시 모두)
  var CAT = { 0: '말투', 1: '번역투', 2: '상투적 연결어', 3: '빈말 · 과장 수식', 4: '틀에 박힌 도입 · 마무리', 5: '대화창 복사 흔적', 6: '문장 리듬', 7: '딱딱한 어휘' };
  var ROOT = document.body.getAttribute('data-root') || '/';
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 판정 기준 AMJ-1.6(서버 detect.js와 같은 숫자 · 같은 문장 틀). 여러 조각(6,000자씩)을 합칠 때만 사이트에서 다시 계산 */
  var J = { HI: 85, MID: 65, SHORT: 60, SEG_AI: 20, UNFIT_RATE: 40, RISK_RATE: 20, UNFIT_SEG: 50,
    B: { unfit: ['부적합', '부적합 · 개선 필요'], risk: ['고위험', '고위험 · 수정 권고'], safe: ['안전', '안전 · AI 패턴 적음'], short: ['판단 보류', '판단 보류 · 글이 짧음'] } };
  var SHOW_LIST = false;   // 2026.11.21 밤 대표: 사이트(충전 창 포함)에는 정가 · 50% 표시를 하지 않음(아임웹 상품 쪽 표시는 그대로)
  var PRODS = [   // 13.17(10.31) 새 요금(대표): 라이트 · 플러스 · 프로(BEST 추천, 기본) · 맥스(최고 혜택) = 아임웹 96 · 97 · 98 · 99(build.py CREDITS 와 같게. 서버 products 는 결제 페이지 주소만 가져옴)
    { id: 'lt', name: '라이트', price: 9900, list: 19800, cr: 100, base: 100, per: '99원', who: '가볍게 AI 작성률 낮추기', doc: '레포트', pg: 10 },
    { id: 'pl', name: '플러스', price: 19900, list: 39800, cr: 350, base: 350, per: '약 57원', who: '합리적으로 AI 작성률 낮추기', doc: '레포트', pg: 35 },
    { id: 'pr', name: '프로', price: 39900, list: 79800, cr: 1000, base: 1000, per: '약 40원', save: 30, badge: '추천 요금제', best: 1, who: '더 강력하게 AI 작성률 낮추기', doc: '논문', pg: 100 },
    { id: 'mx', name: '맥스', price: 69900, list: 139800, cr: 2000, base: 2000, per: '약 34원', save: 40, saveTx: '약 40%', badge: '최대 할인 혜택', top: 1, who: '넉넉한 토큰으로 반복 낮추기', doc: '논문', pg: 250 }
  ];   // 13.24 doc · pg = '레포트(라이트 · 플러스) · 논문(프로 · 맥스) 검사와 휴머나이징 약 몇 페이지'(대표가 정한 값. 1페이지 약 1,200자로 셈한 값보다 적거나 같음: build.py CREDITS 와 같게)
  var PG_CHARS = 1200;
  var RPT = 'AI 작성률 결과서';   // 13.30 토큰으로 받는 전체 검사의 이름(왼쪽 단추 · 무료 결과의 안내 단추). 대표: '리포트'보다 '결과서'
  var OLD_ID = { t10: 'lt', t40: 'pr', t80: 'mx', c3: 'lt', c10: 'pl', c30: 'pr', c50: 'mx', s1: 'pr', d1: 'pr', m1: 'pr', q1: 'pr' };   // 13.17 예전 칸 주소(#buy-t40 · ?pack=c30)는 새 칸으로
  var CR0 = { unit: { per: 100, cr: 0.3, min: 1.5 }, pro: { per: 100, cr: 0.6, min: 3 } }, ASK = Infinity;   // 11.23 1.5배(새로 산 코드 값, 예전 코드는 서버 rm 2/3 을 곱함) · 13.2 토큰 단가(서버 credit.cost 가 오면 am.js 가 토큰으로 바꾼 그 값) · 이만큼 넘으면 한 번 물음 · 13.32 부터 묻지 않음(단추에 토큰 숫자가 적혀 있어 누르면 바로 실행)
  var HUM_L = 'AI 작성률을 낮추는 중입니다.', HUM_SUB = 'AI 특유의 언어 패턴과 문장 구조를 정밀하게 분석하고, 원문의 의미와 문맥을 유지하며 자연어 표현을 최적화하고 있습니다.';   // 13.38 대표 문구(2026.11.24 20:05)
  var FREE_FIRST = false;   // 13.36 → 13.36b(2026.11.24 17:00 대표 '처음오는 손님한테는 그렇게 보이면 문제 없지 한번 결제해서 토큰 되어있는사람은 방금전처럼 … 수정해줘'): 코드가 없는 손님은 원래대로 'AI 작성률 무료 검사' 하나, 토큰 코드가 있는 사람은 13.30 두 단추(결과서 · 휴머나이징, 토큰 숫자) 화면. true 로 두면 코드가 있어도 무료 검사 하나
  var SUM_EDIT = false;   // 13.37(2026.11.24 20:00 대표): 검사 결과 위 줄은 '뒤로' + 'AI 작성률 낮추기'. true 면 예전 '글 고치기' · '새 글'

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var n2 = function (n) { return Number(n || 0).toLocaleString('ko-KR'); };
  var TW = 100;   // 13.2 1토큰 = 100원
  function r1(x) { return Math.round((+x || 0) * 10) / 10; }
  function tk(x) { return r1(x).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }   // 토큰 수(소수 한 자리까지)
  function won(x) { return n2(Math.round(r1(x) * TW)) + '원'; }   // 토큰 → 원
  function tkw(x) { return tk(x) + '토큰'; }   // 13.3 값은 토큰으로만(1토큰 = 100원은 충전 창 · 요금 페이지에 한 번)
  function per1k(kind) { var c = costT()[kind]; return c && c.per ? r1(c.cr * 1000 / c.per * rateMul()) : 0; }   // 1,000자에 드는 토큰(지금 코드의 값)
  var pad3 = function (n) { return ('00' + n).slice(-3); };
  function cid() { var c = ''; try { c = localStorage.getItem('am_cid') || ''; if (!c) { c = 'w' + Math.random().toString(36).slice(2, 12); localStorage.setItem('am_cid', c); } } catch (e) { c = c || 'w' + Math.random().toString(36).slice(2, 12); } return c; }
  function sget(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function sset(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 저장 없이 */ } }
  function ssget(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ssset(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 없이 */ } }
  function tone() { return 'auto'; }   // 12.1 말투는 늘 자동(올린 글을 보고 서버가 정함, 정한 말투는 결과에 표시)
  function toneFor() { var t = tone(); return t === 'auto' && S.toneUsed ? S.toneUsed : t; }   // 문장 도우미는 글 전체에서 정한 말투로
  function withDesc(p) {   // 13.5 설명: 레포트(3,000자) 검사와 휴머나이징 몇 편 · 누구에게 → 13.24 레포트 · 논문 검사와 휴머나이징 약 몇 페이지(pg 가 있는 칸)
    if (!p || !p.cr) return p;
    var cyc = r1(costOf('pro', 3000, true)),   /* 13.30 검사는 무료라 휴머나이징만 */ k = cyc ? Math.floor(r1(p.cr / cyc) + 1e-9) : 0, bn = r1(p.cr - (p.base || p.cr));
    return Object.assign({}, p, { bonus: bn > 0 ? bn : 0, desc: p.pg ? (p.doc || '논문') + ' 검사와 휴머나이징 약 ' + n2(p.pg) + '페이지' : k ? '레포트(3,000자) 약 ' + n2(k) + '편' : (p.who || '') });   // 13.7 짧게(값 · 대상 없이)
  }
  function prodList() {   // 13.5 칸은 사이트 표(PRODS)가 기준. 서버 am.passinfo products 는 결제 페이지 주소(link)만 가져옴
    var L = (S.info && S.info.products) || [], A = window.AMP || {};   // 한국휴머나이저: 이 사이트 상품 번호(products.js)가 있으면 서버 주소(AIMarker 상품)보다 먼저
    return PRODS.map(function (p) { if (A.idx && A.idx[p.id]) return p; var s = L.filter(function (x) { return x && x.id === p.id; })[0]; return s && s.link ? Object.assign({}, p, { link: s.link }) : p; });
  }
  function prod(id) { id = OLD_ID[id] || id; var L = prodList(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return withDesc(L[i]); return null; }
  function prods() { return prodList().map(withDesc); }
  function isCrId(id) { return /^(c\d+|t\d+|topup|new|best)$/.test(id || '') || !!prod(id); }   // 12.1 개인 토큰 충전만 여기서(기업 상품은 order.js)
  /* 토큰 셈(서버와 같은 식, 13.2 부터 토큰 단위). 600자 이하 검사는 0, 휴머나이징은 길이와 상관없이 최소 토큰(단가표의 min).
     13.26 코드마다 값이 다를 수 있어 지금 코드의 비율(rateMul)을 곱함. list 가 참이면 새로 충전하는 토큰의 값(단가표 그대로) */
  function costT() {   // 서버 단가표(am.passinfo). rm 을 주는 서버(1.3.0 부터)인데 손에 든 표가 그 전 것이면(서버가 바뀌기 전에 연 창) 사이트의 새 표로 셈
    var t = S.info && S.info.credit && S.info.credit.cost;
    if (!t) return CR0;
    return S.pass && S.ps && S.ps.credit && typeof S.ps.rm === 'number' && t.unit && t.unit.cr < CR0.unit.cr ? CR0 : t;
  }
  function rateMul() { var m = S.pass && S.ps && S.ps.credit ? S.ps.rm : 1; return typeof m === 'number' && m > 0 && m <= 1 ? m : 1; }
  function oldRate() { return isCr() && rateMul() < 1; }   // 예전 값 코드: 더 충전하지 않고 새 코드로 받음(서버 am.buy 도 새 코드로 돌림)
  function costOf(kind, len, list) { var c = costT()[kind]; if (!c || !c.per) return 0; return r1(Math.max(c.min, Math.ceil(len / c.per) * c.cr) * (list ? 1 : rateMul())); }
  function isCr() { return !!(S.pass && S.ps && S.ps.credit); }
  function crLeft() { return isCr() ? Math.max(0, S.ps.cr || 0) : 0; }
  function chkCost(parts, fresh) { return r1(parts.reduce(function (a, p) { return a + ((!fresh && S.cache['c|' + p]) || p.length <= HELP_MAX ? 0 : costOf('unit', p.length)); }, 0)); }   // 2026.12.03 fresh: 저장해 둔 판정을 쓰지 않고 토큰으로 새로 검사할 때의 값
  function humCost(parts) { return r1(parts.reduce(function (a, p) { return a + costOf('pro', p.length); }, 0)); }
  function ymd(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[1] + '.' + m[2] + '.' + m[3] : ''; }
  function lowHtml(name, len, need, freeLbl) {   // 토큰이 모자랄 때
    return '<div class="hz7-err"><b>토큰이 모자라요</b><span>이 글(' + n2(len) + '자)의 ' + esc(name) + '에 ' + tkw(need) + '이 들고, 남은 토큰은 ' + tkw(crLeft()) + '입니다. ' + (oldRate() ? '새로 충전한 토큰은 새 코드로 메일로 오고, 그 코드로 바로 이어서 합니다.' : '같은 코드에 충전하면 바로 이어서 합니다.') + '</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="topup" data-need="' + need + '" data-len="' + len + '" data-what="' + esc(name) + '">충전하기</button>' + (freeLbl ? '<button class="btn btn-g btn-s" type="button" data-again>' + esc(freeLbl) + '</button>' : '') + '</div></div>';
  }
  function ask(name, len, need, go) {   // 10토큰(1,000원) 이상이면 한 번 묻기
    S.prevOut = out.innerHTML; S.ask = go;
    out.innerHTML = '<div class="hz7-ask" role="group" aria-label="토큰 확인"><b>' + esc(name) + ' · ' + tkw(need) + '</b><span>이 글(' + n2(len) + '자)은 ' + tk(need) + '토큰이 빠집니다. 남은 토큰 ' + tk(crLeft()) + ' → ' + tk(crLeft() - need) + '. 처리하지 못하면 빠지지 않습니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-ask>' + esc(name) + '하기</button><button class="btn btn-g btn-s" type="button" data-ask-no>취소</button></div></div>';
    var b = out.querySelector('[data-ask]'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
    stat(name + '에 ' + tk(need) + '토큰이 빠집니다. 계속하려면 ' + name + '하기를 누르세요.');
  }
  var RETRY = { 'am.style': 1, 'am.humanize': 1, 'am.passinfo': 1 };   // 응답이 없으면 한 번 더(무료 요청만. 이용권 요청은 늦게 끝나면 횟수가 두 번 빠질 수 있어 다시 보내지 않음)
  /* 13.42(2026.11.25 대표 14:07 '처리 실패가 되면 안 돼 · 속도는 예전처럼' · 14:13 '제일 중요한 건 성능이 동일해야 돼'):
     11.25 01:29 부터 구글 서버(Apps Script)가 요청 일부를 시작하지 못하고 멈춤(실행 기록 '0초 실패', 그 전 7일은 0건). 예전에는 그 조각 하나를
     30~120초 기다리다 작업 전체를 실패로 끝냈음. 이제 검사 · 휴머나이징 조각은 정해 둔 시간 안에 답이 없으면 같은 요청을 한 번 더 보내고
     먼저 온 답을 씀(나머지는 멈춤). 연결이 끊기면 바로 다시. 모두 세 번까지. 보내는 값(글 · 말투 · 버전 · 코드)은 그대로라 결과는 같음.
     유료 조각은 서버가 같은 조각을 한 번만 빼는 서버(am.passinfo rid:1, AIMarker 서버 1.6.4)일 때만 작업 번호(rid)를 붙여 다시 보냄 */
  var HX = { 'am.style': [10000, 20000], 'am.humanize': [20000, 30000] }, HX_TRY = 3;
  function hedge(action, d, total, rid) {
    if (rid) d.rid = rid;
    var W = HX[action];
    return new Promise(function (ok, no) {
      var n = 0, live = 0, end = false, last = null, tm = 0, cs = [], t0 = Date.now();
      var dl = setTimeout(function () { if (end) return; stop(); var e = new Error('timeout'); e.name = 'AbortError'; no(e); }, total + 1000);
      function stop() { end = true; clearTimeout(tm); clearTimeout(dl); cs.forEach(function (c) { try { c.abort(); } catch (x) { /* 그대로 */ } }); }
      function next(ms) {
        if (end) return;
        if (n < HX_TRY) { clearTimeout(tm); tm = setTimeout(fire, ms || 0); }
        else if (!live) { stop(); no(last || { name: 'AbortError', message: '' }); }
      }
      function fire() {
        if (end || n >= HX_TRY) return;
        n++; live++; if (n > 1) slowNote();
        var c = 'AbortController' in window ? new AbortController() : null; if (c) cs.push(c);
        AM.call(action, d, Math.max(15000, total - (Date.now() - t0)), c && c.signal).then(function (r) {
          live--; if (end) return;
          if (r && (r.ok || (r.code && r.code !== 'SERVER'))) { stop(); ok(r); return; }   // 결과, 또는 서버가 정한 답(토큰 모자람 등)은 그대로
          last = r; if (!live) next(800);
        }, function (e) {
          live--; if (end) return;
          last = e; if (!live || (e && e.name === 'TypeError')) next(e && e.name === 'TypeError' ? 400 : 0);
        });
        clearTimeout(tm); if (n < HX_TRY) tm = setTimeout(fire, W[Math.min(n, W.length) - 1]);
      }
      fire();
    });
  }
  /* 13.42 작업 하나 = 같은 글 · 같은 버전 · 같은 코드. 실패한 작업을 다시 하면 같은 작업 번호(rid)와 이미 받은 조각을 그대로 써서 남은 조각만 보냄
     (서버는 같은 번호 · 같은 조각이면 토큰을 다시 빼지 않음). 성공한 뒤 다시 누르면 예전처럼 새 작업 */
  function hstr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function jobKey(kind, t, v) { return kind + '|' + (v || 0) + '|' + S.pass + '|' + t.length + '|' + hstr(t); }
  function contJob(kind, t, v) { var J = (S.jobs || {})[kind]; return J && J.fail && !J.ok && J.key === jobKey(kind, t, v) ? J : null; }
  function jobFor(kind, t, v) {
    S.jobs = S.jobs || {};
    var J = contJob(kind, t, v);
    if (J) { J.fail = false; J.cont = true; return J; }
    J = S.jobs[kind] = { key: jobKey(kind, t, v), id: kind + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), done: {}, tn: '', cont: false, fail: false, ok: false };
    return J;
  }
  function enAll(s) { s = String(s || ''); var la = (s.match(/[A-Za-z]/g) || []).length, hg = (s.match(/[\uAC00-\uD7A3\u3131-\u318E]/g) || []).length; return la >= 80 && hg <= Math.max(5, la * 0.01); }   // 2026.12.04 영어 1.0: 글 전체가 영어인지(영문 80자 이상 · 한글이 거의 없음)
  var EN_M = { v: null, r: false };
  function enDoc(x) { var v = ta ? ta.value : ''; if (!String(v).trim()) return enAll(x); if (v !== EN_M.v) { EN_M.v = v; EN_M.r = enAll(v); } return EN_M.r; }   // 글 칸의 글 전체로 판단(같은 글은 한 번만 셈)
  function call(action, data, ms, rid) {
    var d = Object.assign({ cid: cid() }, data || {}), t = ms || 60000;
    if ((action === 'am.style' || action === 'am.humanize') && d.en == null && enDoc(d.text)) d.en = 1;   // 2026.12.04 영어 1.0: 글 전체가 영어인 문서만 en:1(서버 영어 판정 · 영어 휴머나이저). 한국어 · 섞인 글은 보내지 않아 그대로
    var p = HX[action] && (!d.pass || (rid && S.info && S.info.rid)) ? hedge(action, d, t, d.pass ? rid : '') : RETRY[action] && !d.pass && AM.callRetry ? AM.callRetry(action, d, t, action === 'am.passinfo' ? null : slowNote) : AM.call(action, d, t);
    return p.then(function (r) { if (!r || !r.ok) throw r || { message: '응답이 없습니다. 잠시 뒤 다시 시도해 주세요.' }; if (r.pass && !(S.busy && d.pass && S.ps && r.pass.credit && S.ps.credit && typeof r.pass.cr === 'number' && typeof S.ps.cr === 'number' && r.pass.cr > S.ps.cr)) { S.ps = r.pass; renderPass(); } return r; });   // 13.30 동시에 보낸 조각의 답은 순서가 섞여 오므로 작업 중에는 남은 토큰이 더 적은 답만
  }
  function slowNote() {   // 13.42 늦은 조각을 다시 보낼 때 진행 화면에 한 줄(같은 조각은 토큰이 한 번만)
    var el = stageEl && $('.hz42-slow', stageEl);
    if (el) el.hidden = false;
    stat('응답이 늦은 구간을 한 번 더 보냈습니다');
  }
  function ico(name) {
    var P = { files: '<path d="M20 7h-3a2 2 0 0 1-2-2V2"/><path d="M9 18a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7l4 4v10a2 2 0 0 1-2 2Z"/><path d="M3 7.6v12.8A1.6 1.6 0 0 0 4.6 22h9.8"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', check: '<path d="M20 6 9 17l-5-5"/>', alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', back: '<path d="M15 18l-6-6 6-6"/>', file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>', card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>', upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>', pen: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>', shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>', open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' };
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  /* ---------- 예시 · 글자 수 · 파일 ---------- */
  var HU = '지난 토요일에 동생이랑 망원동 시장에 갔다. 원래는 칼국수만 먹고 오려고 했는데 입구에서 파는 꽈배기 냄새를 못 참고 두 개나 사 먹었다. 설탕을 너무 많이 묻혀서 옷에 다 떨어졌음 ㅋㅋ\n\n칼국수집은 줄이 생각보다 길어서 20분쯤 기다렸다. 국물은 멸치 맛이 진하고 면이 좀 두꺼운 편인데 나는 이게 좋았다. 동생은 김치가 너무 시다고 투덜거렸지만 결국 한 그릇 다 비움. 다음엔 평일에 가 봐야겠다.';
  var EX = {
    report: '현대 사회에서 인공지능은 다양한 분야에서 핵심적인 요소로 사용되고 있다. 이러한 기술은 업무 효율을 높이는 데 있어서 긍정적인 영향을 미치고 있다. 또한, 인공지능을 효과적으로 활용하기 위해서는 데이터에 대한 이해가 필수적이다. 뿐만 아니라, 개인정보 보호와 같은 윤리적 문제를 판단하는 능력도 함께 길러야 한다. 결론적으로, 인공지능 교육은 이제 모든 학생이 거쳐야 할 과정이라고 할 수 있다.',
    thesis: '본 연구는 대학생의 생성형 AI 활용 수준이 학업 자기효능감과 학업 성취에 미치는 영향을 분석하는 것을 목적으로 한다. 이를 위해 수도권 소재 4년제 대학 재학생 312명을 대상으로 설문 조사를 실시하였으며, 수집된 자료는 구조방정식 모형을 통해 분석하였다.\n\n연구 결과, 생성형 AI 활용 수준은 학업 자기효능감에 유의미한 정적 영향을 미치는 것으로 나타났다. 또한, 학업 자기효능감은 생성형 AI 활용과 학업 성취 간의 관계를 부분 매개하는 것으로 확인되었다. 이러한 결과는 생성형 AI가 학습 과정에 있어서 중요한 역할을 할 수 있음을 시사한다.\n\n본 연구는 생성형 AI 활용에 관한 실증적 근거를 제공하였다는 점에서 의의가 있다. 향후 연구에서는 다양한 전공과 학년을 고려한 추가적인 분석이 필요할 것으로 판단된다.',
    journal: '최근 디지털 전환이 가속화됨에 따라 중소기업의 데이터 활용 역량은 경쟁력을 결정하는 핵심 요인으로 부각되고 있다. 그러나 기존 연구들은 대기업을 중심으로 수행되어 왔으며, 중소기업의 특수성을 제대로 반영하지 못하였다는 한계가 있다. 이에 본 연구는 국내 중소기업 213개사를 대상으로 데이터 활용 역량이 혁신 성과에 미치는 영향을 실증적으로 분석하고자 한다. 구체적으로, 데이터 수집, 분석, 활용의 세 가지 하위 요인을 설정하고, 조직 문화의 조절 효과를 검증하였다. 분석 결과, 데이터 분석 역량은 혁신 성과에 유의한 정(+)의 영향을 미치는 것으로 나타났으며, 개방적 조직 문화는 이러한 관계를 강화하는 것으로 확인되었다. 이러한 결과는 중소기업의 데이터 역량 강화를 위한 정책적 시사점을 제공한다는 점에서 의의가 있다.',
    grad: '본 과제에서는 조직 내 심리적 안전감에 관한 최근 연구 동향을 검토하고, 향후 연구 방향을 제시하고자 한다. 심리적 안전감은 구성원이 대인관계에서의 위험을 감수하더라도 부정적인 결과를 겪지 않을 것이라는 믿음으로 정의된다. 선행 연구들은 심리적 안전감이 학습 행동, 지식 공유, 혁신 행동 등에 긍정적인 영향을 미친다는 점을 일관되게 보고하고 있다. 그러나 대부분의 연구가 횡단적 설계에 의존하고 있어 인과관계를 명확히 규명하는 데 한계가 있다. 또한, 문화적 맥락에 따라 심리적 안전감의 형성 과정이 다르게 나타날 수 있음에도 불구하고, 이에 대한 비교 연구는 상대적으로 부족한 실정이다. 따라서 향후 연구에서는 종단적 설계와 다문화 비교를 통해 심리적 안전감의 동태적 특성을 보다 체계적으로 탐구할 필요가 있다.',
    essay: '저는 대학 시절 봉사 동아리 활동을 통해 협업의 중요성을 배웠습니다. 동아리 활동에 있어서 저는 기획을 맡았습니다. 기획 과정에서 다양한 의견이 충돌하였습니다. 저는 팀원들과 대화를 진행함으로써 갈등을 해결하였습니다. 이처럼, 저는 소통 능력을 가지고 있습니다. 따라서, 귀사에서도 이러한 역량을 발휘할 수 있다고 볼 수 있습니다.',
    blog: '물론입니다! 아래는 성수동 카페 방문 후기입니다.\n\n## 분위기\n**넓은 공간**: 카페는 다양한 좌석을 제공하고 있습니다. 또한, 조용한 분위기를 가지고 있습니다. 결론적으로, 공부하기에 매우 좋은 장소라고 할 수 있습니다.\n\n도움이 되셨으면 좋겠습니다. 궁금한 점이 있으면 언제든지 물어보세요!',
    mixed: HU + '\n\n시장 방문은 지역 경제 활성화에 있어서 중요한 역할을 합니다. 또한, 전통시장은 다양한 먹거리와 문화를 경험할 수 있는 공간으로서 그 가치가 높습니다. 따라서, 앞으로도 많은 사람들이 전통시장을 방문하는 것이 바람직하다고 할 수 있습니다.',
    human: HU
  };
  function count() {
    var t = cur(), n = t.length, lim;
    if (S.pass && !FREE_FIRST) lim = ' / 한 번에 20만 자';   // 13.30 · 13.36 첫 화면은 무료 검사 안내
    else lim = ' / 무료 검사 20만 자까지';
    $('#hzCount').textContent = n2(n);
    $('#hzLimit').textContent = lim;
    var has = !!ta.value.replace(/\s+/g, '');
    if (emptyEl) emptyEl.hidden = has;
    if (exEl) exEl.hidden = has;
    box.classList.toggle('has-text', has);
    if (S.res && !S.busy) box.classList.toggle('stale', t !== S.res.src && !(S.fx && S.fx.text === t));
    tags();
  }
  /* 13.43 토큰 코드가 있는 손님의 무료 검사 단추: 두 단추 아래 설명 줄(#hzNote) 안 오른쪽(좁으면 설명 아래 오른쪽).
     설명 줄은 모드가 바뀌면 다시 그려지므로(tags) 그때마다 다시 붙임. 누르면 코드가 없을 때와 같은 무료 검사
     (0토큰 · 오늘 무료 횟수 안에서, 다 썼으면 freeDayPaid 안내) */
  var btnF = null;
  function freeBtn(on) {
    var go = $('#hzGo'), nb = $('#hzNote'); if (!go) return;
    if (!btnF && on) {
      var sv = btnC.querySelector('svg');
      btnF = document.createElement('button'); btnF.type = 'button'; btnF.id = 'hzFree'; btnF.className = 'hz43-free';
      btnF.innerHTML = (sv ? sv.outerHTML : '') + '<span><b>AI 작성률 무료 검사</b><small>토큰 차감 없음</small></span>';
      btnF.title = '토큰을 쓰지 않고 AI 작성률만 봅니다';
      btnF.addEventListener('click', function () { if (S.busy) return; S.wantPdf = false; check(undefined, { free: true }); });
    }
    if (btnF) { var host = nb || go; if (btnF.parentNode !== host) host.appendChild(btnF); btnF.hidden = !on; btnF.disabled = !!S.busy; }
    go.classList.toggle('hz43', !!on);
  }
  function tags() {   // 12.1 단추: 무료면 'AI 작성률 무료 검사' 하나, 토큰이면 검사 · 휴머나이징 둘. 13.30 토큰이 있어도 검사 꼬리표는 '무료', 휴머나이징만 이 글에 드는 토큰
    var tc = $('#hzChkTag'), tp = $('#hzProTag'), cl = $('#hzChkL'), t = cur();
    var nb = $('#hzNote'), nm = S.pass && !FREE_FIRST ? 'ex' : 'lk';   // 13.30 토큰 코드가 있으면 자물쇠 안내 대신 두 단추가 하는 일을 한 줄로
    if (nb && nb._m !== nm) { nb._m = nm; nb.classList.toggle('hz-ex', nm === 'ex'); nb.innerHTML = nm === 'ex' ? ico('info') + '<span><b>결과서</b>는 AI 패턴이 걸린 문장을 하나하나 상세히 진단하고, <b>휴머나이징</b>은 글을 다듬어 AI 작성률을 낮춰 줍니다</span>' : ico('lock') + '<span>가입 없이 무료 · 글과 파일은 저장하지 않습니다</span>'; }
    var stale = box.classList.contains('stale');
    if (FREE_FIRST) { if (cl) cl.textContent = stale ? '바뀐 글 다시 검사' : 'AI 작성률 무료 검사'; if (tc) tc.hidden = true; btnP.hidden = true; }   // 13.36 토큰 코드가 있어도 첫 화면은 무료 검사 하나
    else if (isCr()) {
      var P = t.replace(/\s+/g, '') ? chunk(t).parts : [];
      if (cl) cl.innerHTML = esc(RPT) + '<small>문장별 진단</small>';   // 13.30 왼쪽은 토큰으로 받는 리포트(전체 검사: 모든 문장 위치 · 구간 · PDF). 무료 검사는 파일 · 붙여 넣기로 저절로
      if (tc) { tc.hidden = false; tc.textContent = P.length ? tk(chkCost(P)) + '토큰' : '1,000자 ' + tk(per1k('unit')) + '토큰'; }
      if (tp) tp.textContent = P.length ? tk(humCost(P)) + '토큰' : '1,000자 ' + tk(per1k('pro')) + '토큰';
      btnP.hidden = false;
    } else if (S.pass) { if (cl) cl.innerHTML = esc(RPT) + '<small>문장별 진단</small>'; if (tc) { tc.hidden = false; tc.textContent = '이용권'; } if (tp) tp.textContent = '이용권'; btnP.hidden = false; }
    else { if (cl) cl.textContent = stale ? '바뀐 글 다시 검사' : 'AI 작성률 무료 검사'; if (tc) tc.hidden = true; btnP.hidden = true; }
    if (S.humWant && (!S.pass || FREE_FIRST)) { btnP.hidden = false; if (tp) { var Pw = t.replace(/\s+/g, '') ? chunk(t).parts : []; tp.textContent = Pw.length ? tk(humCost(Pw)) + '토큰' : ''; } }   // 2026.11.21 첫 화면 '휴머나이징 하기'
    var go = $('#hzGo'), two = !btnP.hidden; if (go) go.classList.toggle('two', two);
    btnC.classList.toggle('k-btn-p', !two); btnC.classList.toggle('k-btn-l', two);   // 13.30 대표: 휴머나이징이 메인이라 파란 단추, 결과서는 흰 단추(무료 검사 하나일 때는 검사가 파란 단추)
    btnP.classList.toggle('k-btn-p', two); btnP.classList.toggle('k-btn-l', !two);
    freeBtn(two && !!S.pass && !FREE_FIRST);   // 13.43
  }
  ta.addEventListener('input', function () { count(); if (S.src && cur() !== S.src.text) S.src.edited = true; });
  ta.addEventListener('input', function () { if (out.querySelector('.hz20-need') && cur().replace(/\s+/g, '')) out.innerHTML = ''; });   // 2026.11.21 글을 넣기 시작하면 '먼저 넣어 주세요' 안내는 걷음

  /* ---------- 12.1 진행 단계 · 넣은 글 접기 ---------- */
  function setStep(n, all) {
    if (!stepsEl) return;
    [].forEach.call(stepsEl.querySelectorAll('[data-step]'), function (li) { var k = +li.getAttribute('data-step'); li.classList.toggle('done', k < n || !!all); li.classList.toggle('on', k === n && !all); if (k === n && !all) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  }
  function fileLabel() { var s = S.src; return s && (!s.edited || srcLike(cur())) ? s.name + (s.applied || cur() !== s.text ? ' · 고친 글' : '') : '업로드 글'; }
  function sumActs(noHum) {   // 13.37 검사 결과 위 줄 단추: '뒤로'(사이트 안 이전 화면) + 'AI 작성률 낮추기'(글 전체 휴머나이징과 같음)
    var h = '<button type="button" class="k-btn k-btn-l k-btn-s hz37-back" data-act="sumback">' + ico('back') + '<span>뒤로</span></button>';
    if (S.res || S.fx) h += '<button type="button" class="k-btn k-btn-l k-btn-s hz37-new" data-act="new" title="글 칸을 비우고 다른 문서를 넣습니다"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>새 문서</span></button>';   // 2026.12.02 23:19 대표 '새 문서 단추는 어디 있어?'
    if (noHum || S.fx || !S.res) return h;
    h += '<span class="hz37-br" aria-hidden="true"></span>';   // 2026.12.03: 낮추기 · 상세 결과서는 늘 둘째 줄(왼쪽 주 단추, 오른쪽 결과서)
    var t = Object.keys(S.edits).length ? buildText() : cur(), c = S.pass && isCr() ? ' · ' + tk(humCost(chunk(t).parts)) + '토큰' : '';
    if (sumTri()) return h + sumTriHtml(t);   // 2026.12.04 대표: 무료 검사 결과에도 한 번에 · 만 낮추기 · 상세 결과서만, 잘 보이게
    return h + '<button type="button" class="k-btn k-btn-p k-btn-s hz37-hum" data-act="sumhum">' + ico('pen') + '<span>AI 작성률 낮추기' + c + '</span></button>' + sumCert();
  }
  function sumTri() { var M = S.res; return !!(M && M.band && M.band.key !== 'short' && !(M.full && S.pass)); }   // 상세 결과를 아직 안 받은 검사 결과(무료 검사 포함)
  function sumTriHtml(t) {
    var M = S.res, show = !S.pass || isCr(), kb = bothCost(S.fullT || srcText()), h = humCost(chunk(t).parts), cc = chkCost(chunk(M.src || '').parts.filter(function (x) { return x; }));
    return '<div class="hz37-tri" role="group" aria-label="AI 작성률 낮추기 · 상세 결과서">' +
      '<button type="button" class="k-btn k-btn-p hz37-both" data-act="sumboth">' + ico('files') + '<span class="tx"><b>AI 작성률 낮추기 + 상세 결과서</b><small>개선 문서와 그 상세 결과서 PDF' + (show ? ' · ' + esc(bothNote(kb)) : '') + '</small></span>' + (show ? '<span class="tk">' + tk(kb.h + kb.c) + '토큰</span>' : '') + '</button>' +
      '<button type="button" class="k-btn k-btn-l hz37-one" data-act="sumhum">' + ico('pen') + '<span class="tx">AI 작성률만 낮추기' + (show ? '<small class="tkn"><i> · </i>' + tk(h) + '토큰</small>' : '') + '</span></button>' +
      '<button type="button" class="k-btn k-btn-l hz37-rep" data-act="sumcert">' + ico('file') + '<span class="tx">상세 결과서만 받기' + (show ? '<small class="tkn"><i> · </i>' + tkF(cc) + '</small>' : '') + '</span></button></div>';
  }
  function sumCert() {   // 2026.12.03 10:07 대표 '저기 우측에도 상세 검사 결과서 PDF 다운로드가 있어야지': 받은 상세 결과면 바로 PDF, 아니면 상세 검사(토큰) 뒤 PDF 저절로
    var M = S.res; if (!M || !M.band || M.band.key === 'short') return '';
    var full = !!(M.full && S.pass), c = full ? 0 : chkCost(chunk(M.src || '').parts.filter(function (p) { return p; })), show = !S.pass || isCr();
    return '<span class="hz37-gap" aria-hidden="true"></span><button type="button" class="k-btn k-btn-l k-btn-s hz37-cert" data-act="sumcert" title="AI 작성률 상세 결과서(PDF)를 내려받습니다">' + ico('file') + '<span>' + (full ? '상세 결과서 다운로드' : '상세 결과서 받기' + (show ? ' · ' + tkF(c) : '')) + '</span></button>';
  }
  function collapse(on, noHum) {   // 결과가 나오면 넣은 글은 한 줄로 접어 결과가 먼저 보이게. 13.37 noHum: 처리 중 · 다듬은 결과에서는 'AI 작성률 낮추기'를 빼고 '뒤로'만
    if (!sumEl || !inEl) return;
    if (on) {
      var s = S.src && (!S.src.edited || srcLike(cur())) ? S.src : null;
      sumEl.innerHTML = '<span class="ic">' + ico('file') + '</span><span class="nm"><b>' + esc(fileLabel()) + '</b><small>' + (s ? esc(s.kindKo) + ' · ' : '') + n2(cur().length) + '자</small></span><span class="sp"></span>' + (SUM_EDIT ? '<button type="button" class="k-btn k-btn-l k-btn-s" data-act="edit">글 고치기</button><button type="button" class="k-btn k-btn-l k-btn-s" data-act="new">새 글</button>' : sumActs(noHum));
      sumEl.hidden = false; inEl.hidden = true; box.classList.add('folded');
    } else { sumEl.hidden = true; inEl.hidden = false; box.classList.remove('folded'); }
  }
  box.addEventListener('click', function (e) {
    var sc = e.target.closest('[data-act="sumcert"]');   // 2026.12.03 위 줄 상세 결과서
    if (sc && box.contains(sc)) { if (S.busy || !S.res) return; if (S.res.full && S.pass) pdfGet(false); else { S.wantPdf = true; var ft0 = S.fullT; S.fullT = null; fullCheck(ft0); } return; }
    var sw = e.target.closest('[data-act="sumboth"]');   // 2026.12.04 위 줄 한 번에
    if (sw && box.contains(sw)) { bothStart(); return; }
    var sb = e.target.closest('[data-act="sumhum"], [data-act="sumback"]');   // 13.37
    if (sb && box.contains(sb)) {
      if (sb.getAttribute('data-act') === 'sumhum') { startHum(); return; }
      if (HV.on && history.state && history.state.hz) { history.back(); return; }   // 다듬은 결과 → 검사 결과 → 글 넣기(13.32 뒤로가기와 같음)
      if (S.busy) return;
      viewIn(); histSet(null);
      try { box.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (x3) { /* 그대로 */ }
      return;
    }
    var b = e.target.closest('[data-act="edit"], [data-act="new"]'); if (!b || !box.contains(b)) return;
    if (S.busy) { toast('지금 처리하는 중이에요. 끝난 뒤 새 문서를 넣어 주세요.'); return; }   // 2026.12.02 23:2x
    collapse(false);
    if (b.getAttribute('data-act') === 'new') { ta.value = ''; S.src = null; renderChip(); out.innerHTML = ''; S.res = null; S.fx = null; box.classList.remove('has-out', 'stale'); setStep(1); count(); histSet(null); try { window.dispatchEvent(new Event('am:hz-out')); } catch (x0) { /* 예전 브라우저 */ } }
    try { ta.focus({ preventScroll: true }); } catch (x) { ta.focus(); }
    try { box.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (x2) { /* 그대로 */ }
  });
  function outShown() { box.classList.add('has-out'); try { window.dispatchEvent(new Event('am:hz-out')); } catch (e) { /* 예전 브라우저 */ } }
  /* 13.32(2026.11.23 대표 '버튼 누르면 실행되면서 실행 화면으로 가야지'): 단추를 누르면 바로 진행 화면이 보이게.
     넣은 글은 한 줄로 접고 진행 단계부터 화면 위쪽에. 예전에는 긴 결과가 짧은 확인 상자 · 진행 막대로 바뀌며
     화면이 아래 구획으로 밀려 다른 곳으로 간 것처럼 보였음 */
  function runShow(kind) {
    collapse(true, true); outShown(); histPush(kind);
    try { var tgt = stepsEl || out, r = tgt.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight * .3) tgt.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) { /* 그대로 */ }
  }
  /* 13.32 뒤로가기: 검사 결과 · 다듬은 결과마다 방문 기록을 하나씩 남겨, 뒤로가기를 누르면 사이트를 나가지 않고
     이전 화면(다듬은 결과 → 검사 결과 → 글 넣기)으로. 처리하는 중에는 그 화면에 머묾(결과가 나오면 보임) */
  var HV = { on: !!(window.history && history.pushState), cur: null, hash: location.hash };
  function histPush(kind) {
    if (!HV.on || !kind || HV.cur === kind) return;
    try { history.pushState({ hz: kind }, '', location.href); HV.cur = kind; HV.hash = location.hash; } catch (e) { /* 그대로 */ }
  }
  function histSet(kind) { if (!HV.on) return; try { history.replaceState(kind ? { hz: kind } : null, '', location.href); HV.cur = kind || null; } catch (e) { /* 그대로 */ } }
  function renderFx() { var F = S.fx; if (!F) return; if (F.free) renderFixFree(); else if (F.kind === 'proFree') renderProFree(); else renderFix(); }
  function viewIn() {   // 글 넣기 화면(검사 결과는 앞으로가기를 위해 그대로 둠)
    if (S.fx) S.fxLast = S.fx;
    S.fx = null; collapse(false); out.innerHTML = ''; box.classList.remove('has-out'); setStep(1);
    try { window.dispatchEvent(new Event('am:hz-out')); } catch (e) { /* 예전 브라우저 */ }
  }
  window.addEventListener('popstate', function (e) {
    if (!HV.on) return;
    var k = (e.state && e.state.hz) || null;
    if (!e.state && location.hash !== HV.hash) { HV.hash = location.hash; return; }   // 쪽 안 링크(#price 등)로 옮겨 간 것
    HV.hash = location.hash;
    if (S.busy) {
      try { history.pushState(HV.cur ? { hz: HV.cur } : null, '', location.href); } catch (x) { /* 그대로 */ }
      stat('처리하는 중이라 이 화면에 그대로 있습니다. 끝나면 결과가 보입니다.'); return;
    }
    HV.cur = k;
    if (k === 'fx' && (S.fx || S.fxLast)) { S.fx = S.fx || S.fxLast; renderFx(); }
    else if ((k === 'res' || k === 'fx') && S.res) { if (S.fx) S.fxLast = S.fx; S.fx = null; renderRes(); collapse(true); setStep(2); outShown(); }
    else viewIn();
    try { var tg = stepsEl || box, rr = tg.getBoundingClientRect(); if (rr.top < 0 || rr.top > window.innerHeight * .35) tg.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (x2) { /* 그대로 */ }
  });

  /* ---------- 12.1 바로 검사(무료일 때만): 파일을 올리거나, 글을 붙여 넣거나, 예시를 고르면 ---------- */
  var autoT = 0;
  /* 13.42(2026.11.25 대표 14:07 '휴머나이징 버튼을 눌러야지 진행되어야지 왜 자동으로 되는거야'): 파일 · 붙여 넣기 · 예시는 글만 넣고 기다림.
     검사 · 휴머나이징은 단추를 눌러야 시작(시작 단추를 잠깐 빛내 알려 줌). AUTO_RUN 을 true 로 두면 예전처럼 바로 검사 */
  var AUTO_RUN = false;
  function autoCheck(why) {
    clearTimeout(autoT);
    if (S.busy) { count(); return; }
    var t = cur(); if (t.replace(/\s+/g, '').length < 60) return;
    if (!AUTO_RUN) { readyCue(why); return; }
    autoT = setTimeout(function () { if (!S.busy) check(); }, why === 'paste' ? 250 : 60);
  }
  function readyCue(why) {   // 13.42 글이 들어오면 시작 단추를 화면 안으로 · 잠깐 빛냄
    var row = btnC && btnC.parentNode; if (!row) return;
    row.classList.remove('hz42-cue'); void row.offsetWidth; row.classList.add('hz42-cue');
    setTimeout(function () { row.classList.remove('hz42-cue'); }, 2600);
    try { var r = row.getBoundingClientRect(); if (r.top < 70 || r.bottom > window.innerHeight - 10) row.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); } catch (e) { /* 그대로 */ }
    stat((why === 'file' ? '파일에서 글을 꺼냈습니다. ' : '글을 넣었습니다. ') + '시작 단추를 누르면 시작합니다.');
  }
  ta.addEventListener('paste', function (e) {
    var cd = e.clipboardData, f = cd && cd.files && cd.files[0];
    if (f && !(cd.getData && cd.getData('text/plain'))) { e.preventDefault(); takeFile(f); return; }   // 파일을 붙여 넣으면 파일로
    var before = ta.value, all = ta.selectionStart === 0 && ta.selectionEnd === ta.value.length;   // 빈 칸이거나 전부 골라 바꿔 붙여 넣는 것
    setTimeout(function () { count(); if ((all || !before.replace(/\s+/g, '')) && ta.value.length >= 60) autoCheck('paste'); }, 0);   // 새 글을 붙여 넣을 때만(나눠 이어 붙이는 중에는 누를 때)
  });

  /* ---------- 12.1 파일: 고르기 · 끌어 놓기 · 붙여 넣기(이 브라우저 안에서 글만 꺼냄) ---------- */
  function renderChip() {
    if (!chipEl) return;
    var s = S.src;
    if (!s) { chipEl.hidden = true; chipEl.innerHTML = ''; return; }
    chipEl.hidden = false;
    chipEl.innerHTML = '<span class="ic">' + ico('file') + '</span><span class="nm"><b>' + esc(s.name) + '</b><small>' + esc(s.kindKo) + ' · ' + n2(s.chars) + '자 꺼냄' + (s.cut ? '(20만 자까지 넣음)' : '') + '</small></span><button type="button" class="x" data-act="unfile" aria-label="올린 파일 빼기">' + ico('x') + '</button>';
  }
  if (chipEl) chipEl.addEventListener('click', function (e) { if (e.target.closest('[data-act="unfile"]')) { S.src = null; ta.value = ''; renderChip(); count(); try { ta.focus(); } catch (x) { /* 그대로 */ } } });
  function busy(on, label) { if (!busyEl) return; busyEl.hidden = !on; var t = $('#hzBusyT'); if (t && label) t.textContent = label; box.classList.toggle('reading', !!on); }
  function takeFile(f) {
    if (!f || S.busy) return;
    if (!window.AMTextIn) { fail({ message: '파일을 여는 도구를 불러오지 못했어요. 새로 고침한 뒤 다시 올려 주세요.' }); return; }
    collapse(false); busy(true, '“' + String(f.name || '파일').slice(0, 40) + '”에서 글을 꺼내는 중');
    AMTextIn.read(f).then(function (r) {
      busy(false);
      var t = r.text, cutAt = 0;
      if (t.length > PAID_MAX) { var k = t.lastIndexOf('\n\n', PAID_MAX); cutAt = k > PAID_MAX * 0.6 ? k : t.lastIndexOf(' ', PAID_MAX) > PAID_MAX * 0.9 ? t.lastIndexOf(' ', PAID_MAX) : PAID_MAX; }   // 문단 경계에서 자름
      ta.value = cutAt ? t.slice(0, cutAt) : t;
      S.src = { name: String(f.name || '파일').slice(0, 80), kind: r.kind, kindKo: r.kindKo, chars: t.length, cut: !!cutAt, cutAt: cutAt, file: f, text: cur(), hasDoc: !!r.doc, edited: false };
      S.docName = S.src.name;
      renderChip(); count();
      stat('“' + S.src.name + '”에서 글 ' + n2(t.length) + '자를 꺼냈습니다');
      if (r.kind === 'pdf') S.src.pdf = true;
      autoCheck('file');   // 13.30 토큰이 있어도 무료 검사로 바로
    }).catch(function (e) {
      busy(false);
      var ours = e && typeof e.code === 'string' && /^(LOCKED|EMPTY|TYPE|BIG|GARBLED|LOAD)$/.test(e.code);
      var m = ours ? e.message : '파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인하거나, 다른 형식(.docx, .hwpx, .pdf)으로 저장해 다시 올려 주세요. 글을 복사해 붙여 넣어도 됩니다.';
      out.innerHTML = '<div class="hz7-err"><b>' + (e && e.code === 'LOCKED' ? '열 수 없는 파일이에요' : '파일을 열지 못했어요') + '</b><span>' + esc(m) + '</span></div>'; stat(m);
    });
  }
  if (fileIn) fileIn.addEventListener('change', function (e) { takeFile(e.target.files && e.target.files[0]); e.target.value = ''; });
  var pickB = $('#hzPick'); if (pickB && fileIn) pickB.addEventListener('click', function () { fileIn.click(); });
  /* 2026.11.21 첫 화면 왼쪽 파일 상자: 누르거나 끌어다 놓으면 아래 도구로 가져와(무료면 바로 검사) 도구 칸으로 내려감. '글 붙여 넣기'는 site.js(data-tool) */
  var heroUp = document.querySelector('[data-hero-drop]');
  var heroTa = document.querySelector('[data-hero-text]');   // 13.39 첫 화면 왼쪽 상자 안 글 칸(있는 사이트만)
  function toTool() { var tw = document.getElementById('tool') || box; try { tw.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (x) { /* 그대로 */ } }
  if (heroUp && fileIn) {
    heroUp.addEventListener('click', function (e) { if (e.target.closest('[data-tool]')) return; if (heroTa && !e.target.closest('[data-hero-pick]')) return; e.preventDefault(); S.heroPick = true; fileIn.click(); });   // 13.39 글 칸이 있는 상자는 '파일로 무료 검사' 단추로만 파일 고르기
    ['dragenter', 'dragover'].forEach(function (n) { heroUp.addEventListener(n, function (e) { e.preventDefault(); heroUp.classList.add('over'); }); });
    ['dragleave', 'dragend'].forEach(function (n) { heroUp.addEventListener(n, function (e) { if (!e.relatedTarget || !heroUp.contains(e.relatedTarget)) heroUp.classList.remove('over'); }); });
    heroUp.addEventListener('drop', function (e) { heroUp.classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); toTool(); takeFile(f); } });   // 13.39 파일이 아니면(글을 끌어 온 것) 글 칸에 그대로 들어가게
    fileIn.addEventListener('change', function () { if (S.heroPick) { S.heroPick = false; toTool(); } });
  }
  /* 13.39(2026.11.24 대표 20:41 '한 화면에 무료 검사 파일 올리기가 좌측에 … 스크롤 내려서 넣어야 하는 게 아니고' · 20:47 '좌에는 한번에 파일 넣을 수 있도록'):
     '텍스트로 무료 검사'는 그 자리에서 글 칸을 펼치고, 붙여 넣거나(60자 이상) 단추 · Ctrl+Enter 를 누르면 아래 도구로 넘겨 바로 검사(결과 칸으로 내려감) */
  function heroGo() {
    if (!heroTa) return;
    var t = heroTa.value;
    if (!t.replace(/\s+/g, '')) { try { heroTa.focus(); } catch (x) { /* 그대로 */ } return; }
    if (S.busy) return;
    collapse(false); S.src = null; renderChip(); ta.value = t; count(); toTool();
    clearTimeout(autoT); autoT = setTimeout(function () { if (!S.busy) check(); }, 60);
  }
  if (heroUp && heroTa) {
    var heroTxB = heroUp.querySelector('[data-hero-tx]'), heroRunB = heroUp.querySelector('[data-hero-run]');
    if (heroTxB) heroTxB.addEventListener('click', function (e) { e.preventDefault(); var on = !heroUp.classList.contains('tx'); heroUp.classList.toggle('tx', on); heroTxB.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { try { heroTa.focus({ preventScroll: true }); } catch (x) { heroTa.focus(); } } });
    if (heroRunB) heroRunB.addEventListener('click', function (e) { e.preventDefault(); heroGo(); });
    heroTa.addEventListener('paste', function (e) {
      var cd = e.clipboardData, f = cd && cd.files && cd.files[0];
      if (f && !(cd.getData && cd.getData('text/plain'))) { e.preventDefault(); toTool(); takeFile(f); return; }   // 파일을 붙여 넣으면 파일로
      if (AUTO_RUN) setTimeout(function () { if (heroTa.value.replace(/\s+/g, '').length >= 60) heroGo(); }, 0);   // 13.42 붙여 넣기만으로는 시작하지 않음(단추 · Ctrl+Enter)
    });
    heroTa.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); heroGo(); } });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ex]');
    if (b && EX[b.getAttribute('data-ex')]) { e.preventDefault(); collapse(false); S.src = null; renderChip(); ta.value = EX[b.getAttribute('data-ex')]; count(); try { ta.focus({ preventScroll: true }); } catch (x) { ta.focus(); } autoCheck('example'); return; }
    var y = e.target.closest('[data-buy]'); if (y && isCrId(y.getAttribute('data-buy'))) { e.preventDefault(); openBuy(y.getAttribute('data-buy'), null, y.hasAttribute('data-need') ? { need: +y.getAttribute('data-need'), len: +y.getAttribute('data-len') || 0, what: y.getAttribute('data-what') || '' } : null); return; }
    var ak = e.target.closest('[data-ask]'); if (ak) { var go = S.ask; S.ask = null; if (go) go(); return; }
    var an = e.target.closest('[data-ask-no]'); if (an) { S.ask = null; out.innerHTML = S.prevOut || ''; stat('취소했습니다'); return; }
    var c = e.target.closest('[data-code]'); if (c) { e.preventDefault(); if (c.hasAttribute('data-intent')) S.intent = c.getAttribute('data-intent'); openCode(); return; }
  });
  var drop = $('#hzDrop');
  ['dragenter', 'dragover'].forEach(function (k) { (k === 'dragenter' ? document : drop).addEventListener(k, function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { if (inEl && inEl.hidden) collapse(false); e.preventDefault(); drop.classList.add('over'); } }); });
  ['dragleave', 'drop'].forEach(function (k) { drop.addEventListener(k, function (e) { if (k === 'dragleave' && drop.contains(e.relatedTarget)) return; drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); takeFile(e.dataTransfer.files[0]); } });
  document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) drop.classList.remove('over'); });
  document.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0 && !drop.contains(e.target)) e.preventDefault(); });   // 칸 밖에 떨어뜨려도 브라우저가 파일을 열지 않게
  document.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length && !drop.contains(e.target)) { e.preventDefault(); drop.classList.remove('over'); takeFile(e.dataTransfer.files[0]); } });

  /* ---------- 토큰 코드(예전 이용권 코드도 같은 칸) ---------- */
  function norm(c) { return String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  function fmtCode(c) { return norm(c).replace(/(.{4})(?=.)/g, '$1-'); }
  function setPass(c) { S.pass = fmtCode(c); sset('am_pass', S.pass); }
  function clearPass() { S.pass = ''; S.ps = null; sset('am_pass', null); }
  function md(s) { var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(s || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일 ' + m[4] + ':' + m[5] : s; }
  function renderPass() {
    var h;
    if (FREE_FIRST && S.pass) h = '<span class="sp"></span><span>' + (S.ps ? (S.ps.credit ? '토큰 코드 적용됨' : '이용권 코드 적용됨') : '코드 확인 중') + '</span><button type="button" class="hz7-link" data-code>코드 바꾸기</button>';   // 13.36 첫 화면은 무료 검사처럼: 남은 토큰 · 충전은 검사 결과 칸에서
    else if (S.pass && S.ps && S.ps.credit) {   // 12.0 토큰
      var c = S.ps;
      h = '<span class="chip on">' + ico('check') + (c.biz ? '기업 토큰' : '토큰') + '</span><span>남은 <b>' + tk(c.cr) + '</b>토큰' + (c.end ? ' · ' + ymd(c.end) + '까지' : '') + (c.cr <= 0 ? ' · 충전하면 이어서 씁니다' : '') + '</span><span class="sp"></span><button type="button" class="hz7-link' + (c.cr < ASK ? ' em' : '') + '" data-buy="topup">충전</button><button type="button" class="hz7-link" data-code>코드 바꾸기</button>';
    } else if (S.pass && S.ps) {
      var p = S.ps, when = p.started ? (p.daily ? md(p.end).replace(/ \d\d:\d\d$/, '') + '까지 · 오늘 ' : md(p.end) + '까지 · ') : (p.daily ? '처음 사용한 날부터 · 하루 ' : '처음 검사한 때부터 24시간 · ');
      h = '<span class="chip on">' + ico('check') + esc(p.name) + '</span><span>' + when + '남은 검사 <b>' + n2(p.left) + '</b>회' + (p.pro ? ', 휴머나이징 <b>' + n2(p.proLeft) + '</b>회' : '') + '</span><span class="sp"></span><button type="button" class="hz7-link" data-code>코드 바꾸기</button>';
    } else if (S.pass) h = '<span class="chip">코드 확인 중</span><span>' + esc(S.pass) + '</span>';
    else h = (S.passMsg ? '<span class="msg">' + esc(S.passMsg) + '</span>' : '') + '<span class="sp"></span><button type="button" class="hz7-link" data-code>토큰 코드 넣기</button>';
    passEl.innerHTML = h; passEl.classList.toggle('free', !S.pass || FREE_FIRST); count(); if (typeof proBtn === 'function') proBtn();
  }
  function peek() {
    if (!S.pass) return renderPass();
    S.psP = call('am.pass', { pass: S.pass }, 20000).then(function (r) { S.ps = r.pass; S.passMsg = ''; renderPass(); })
      .catch(function (e) { if (e && e.code === 'PASS') { S.passMsg = e.message; clearPass(); } renderPass(); })
      .then(function () { S.psP = null; });   // 11.0 hum() 은 남은 횟수를 받은 뒤 엔진을 고름
  }
  var Q = {}; try { new URLSearchParams(location.search).forEach(function (v, k) { Q[k] = v; }); } catch (eQ) { Q = {}; }
  (function () {
    if (Q.pass) { setPass(Q.pass); S.fromMail = true; try { history.replaceState(null, '', location.pathname + location.hash); } catch (e2) { /* 주소 그대로 */ } }
    else if (sget('am_pass')) S.pass = sget('am_pass');
    renderPass(); if (!(Q.pay === 'ok' && Q.paymentKey)) peek();
  })();
  var lastPeek = Date.now();   // 13.13 결제 창에서 돌아오면(창이 다시 앞으로) 남은 토큰을 새로(20초에 한 번까지)
  window.addEventListener('focus', function () { if (!S.pass || S.busy || Date.now() - lastPeek < 20000) return; lastPeek = Date.now(); peek(); });
  var infoP = call('am.passinfo', {}, 20000).then(function (r) { S.info = r; S.proReady = r.proReady !== false; proBtn(); renderPass(); return r; }).catch(function () { proBtn(); return null; });
  function proBtn() { btnP.disabled = !!S.busy; tags(); btnP.title = 'AI 문체를 사람 말투로 바꿉니다(생성 AI 없이 한국휴머나이저 인간화 엔진)'; }   // 11.0 인간화 엔진이 꺼져도(proReady false) 기본 엔진으로 되므로 단추는 켜 둠
  function payReady() { return !!(S.info && S.info.pay && S.info.pay.ready && S.info.pay.clientKey); }

  /* ---------- 글 나누기(같은 글은 언제나 같게) ---------- */
  function chunk(text) {
    var t = String(text).replace(/\r\n?/g, '\n'), parts = [], seps = [];
    if (t.length <= CHUNK) return { parts: [t], seps: [] };
    var ps = t.split(/\n{2,}/), cur = '';
    var push = function (s, sep) { if (!s.trim()) return; if (parts.length) seps.push(sep); parts.push(s); };
    var pend = '\n\n';
    ps.forEach(function (p) {
      if (p.length > CHUNK) {
        if (cur) { push(cur, pend); cur = ''; }
        var bits = p.match(/[^.!?。！？…\n]+[.!?。！？…]+["'”’)\]]*\s*|[^.!?。！？…\n]*\n|[^.!?。！？…\n]+$/g) || [p], c = '', first = true;
        bits.forEach(function (b) {
          if ((c + b).length > CHUNK && c) { push(c, first ? '\n\n' : ''); first = false; c = ''; }
          if (b.length > CHUNK) { for (var i = 0; i < b.length; i += CHUNK) { push(b.slice(i, i + CHUNK), first ? '\n\n' : ''); first = false; } } else c += b;
        });
        if (c) { push(c, first ? '\n\n' : ''); }
        pend = '\n\n';
        return;
      }
      var add = cur ? cur + '\n\n' + p : p;
      if (add.length > CHUNK && cur) { push(cur, pend); pend = '\n\n'; cur = p; } else cur = add;
    });
    if (cur) push(cur, pend);
    return { parts: parts, seps: seps };
  }
  function seq(list, fn) { var res = []; return list.reduce(function (p, x, i) { return p.then(function () { return fn(x, i).then(function (r) { res.push(r); }); }); }, Promise.resolve()).then(function () { return res; }); }
  /* 13.30 처리 속도만(대표: '엔진 성능이나 결과가 바뀌면 절대 안 됨'): 6,000자 조각을 PAR 개씩 동시에 보내고 결과는 원래 순서대로 이어 붙임.
     조각마다 보내는 값(글 · 말투 · 버전 · 코드)은 하나씩 보낼 때와 똑같음. ready() 가 거짓인 동안(말투 '자동'이 아직 안 정해짐)은
     하나씩 보내 첫 조각이 정한 말투를 나머지에 그대로 씀. 실제 서버로 잰 값: 5,900자 6조각 하나씩 약 20초 → 3개씩 7.7초 · 6개씩 4.5초, 결과 같음 */
  var PAR = 4;
  function par(list, fn, ready) {   // 2026.11.22 한 조각이 실패하면 새 조각은 더 보내지 않고(남은 토큰을 쓰지 않게), 이미 보낸 조각이 끝난 뒤 실패를 알림(진행 표시가 실패 안내를 덮지 않게)
    var res = new Array(list.length), next = 0, err = null;
    function one() { var i = next++; return fn(list[i], i).then(function (r) { res[i] = r; }, function (e) { if (!err) err = e || { message: '' }; }); }
    function solo() { return !err && next < list.length && ready && !ready() ? one().then(solo) : Promise.resolve(); }
    function lane() { return !err && next < list.length ? one().then(lane) : Promise.resolve(); }
    return solo().then(function () { var ls = [], k = Math.min(PAR, list.length - next); while (k-- > 0) ls.push(lane()); return Promise.all(ls); }).then(function () { if (err) throw err; return res; });
  }
  function sha(s) {
    try { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); } catch (e) { return Promise.resolve(''); }
  }

  /* ---------- 판정(여러 조각을 합칠 때) · 한눈에 읽는 판정 문구 ---------- */
  var HEAD = { unfit: 'AI 검출됨', risk: 'AI 일부 검출', safe: 'AI 패턴 낮음', caution: 'AI 패턴 주의', short: '판단 보류' };   // 13.3 '안전 · 검출 안 됨'은 증명처럼 읽혀 쓰지 않음. 판별 모델이 못 찾아도 AI처럼 읽히는 표현이 있으면 '주의'
  var ADV = {
    unfit: '현재 상태로 제출하거나 게시하는 것은 권장하지 않습니다. 검출 문장을 내 말로 고쳐 쓰거나 휴머나이징으로 바꾼 뒤 다시 검사해 보세요.',
    risk: '제출하거나 게시하기 전에 검출 문장을 한 번 더 고쳐 쓰는 것을 권합니다. 고친 뒤 다시 검사하면 같은 기준으로 비교할 수 있습니다.',
    safe: '눈에 띄는 AI 작성 패턴이 적습니다. 한국휴머나이저 기준의 추정값이라 다른 검사기와 읽는 사람은 다르게 볼 수 있으니, 제출처의 AI 사용 규정을 함께 확인하세요.',
    short: J.SHORT + '자 이상, 가능하면 세 문장 이상을 넣어 다시 검사해 주세요.'
  };
  /* 2026.12.03 10:07 · 10:11 대표 '20% 미만은 안전, 20~39 고위험, 40 이상 부적합(18%면 안전인데 왜 고위험)' · '카피휴먼도 동일한 기준':
     화면 · 결과확인서의 판정은 AI 작성률로만 정함. 서버(한 조각) · 사이트(여러 조각)가 낸 판정을 여기서 맞춤. 검출 구간 · 문장 수는 근거로만 보여 줌 */
  function rateBand(b, s) {
    if (!b || b.key === 'short') return b;
    var r = Math.round(+s.rate || 0), k = r >= J.UNFIT_RATE ? 'unfit' : r >= J.RISK_RATE ? 'risk' : 'safe';
    return { key: k, ko: J.B[k][0], label: J.B[k][1], why: [k === 'unfit' ? 'AI 작성률 ' + r + '%(부적합 기준 ' + J.UNFIT_RATE + '% 이상)' : k === 'risk' ? 'AI 작성률 ' + r + '%(고위험 기준 ' + J.RISK_RATE + '% 이상)' : 'AI 작성률 ' + r + '%(안전 기준 ' + J.RISK_RATE + '% 미만)'] };
  }
  function judge(s) {
    var why = [], mk = function (k, w) { return { key: k, ko: J.B[k][0], label: J.B[k][1], why: w }; };
    if (s.chars < J.SHORT) return mk('short', ['글자 수 ' + s.chars + '자(' + J.SHORT + '자 미만은 판단하지 않음)']);
    if (s.rate >= J.UNFIT_RATE) why.push('AI 작성률 ' + s.rate + '%(부적합 기준 ' + J.UNFIT_RATE + '% 이상)');
    if (s.segN >= 2 && s.segAi * 100 >= s.segN * J.UNFIT_SEG) why.push('AI 검출 구간 ' + s.segAi + '/' + s.segN + '구간(부적합 기준 전체 구간의 절반 이상)');
    if (s.chat >= 1) why.push('AI 대화창 흔적 ' + s.chat + '곳(부적합 기준 1곳 이상)');
    if (why.length) return mk('unfit', why);
    if (s.rate >= J.RISK_RATE) why.push('AI 작성률 ' + s.rate + '%(고위험 기준 ' + J.RISK_RATE + '% 이상)');
    if (s.segAi >= 1) why.push('AI 검출 구간 ' + s.segAi + '/' + s.segN + '구간(고위험 기준 1구간 이상)');
    if (s.hi + s.mid >= 1) why.push('AI 점수 ' + J.MID + ' 이상 문장 ' + (s.hi + s.mid) + '개(고위험 기준 1개 이상)');
    if (why.length) return mk('risk', why);
    return mk('safe', ['AI 작성률 ' + s.rate + '%(안전 기준 ' + J.RISK_RATE + '% 미만)', 'AI 검출 구간 없음', 'AI 점수 ' + J.MID + ' 이상 문장 없음']);
  }
  // 서버가 보낸 판정 근거도 같은 말로(문장 등급 대신 AI 점수)
  function whyFix(w) { return String(w || '').replace(/AI 가능성 중간 이상 문장/g, 'AI 점수 ' + J.MID + ' 이상 문장').replace(/^(AI 작성률 \d+%)\((\d+)% 미만\)$/, '$1(안전 기준 $2% 미만)'); }
  function q2(t) { return String(t == null ? '' : t).replace(/'([^'\n]{1,40})'/g, '‘$1’'); }   // 서버 글의 곧은 따옴표를 굽은 따옴표로
  function whyMain(w) { return String(w || '').replace(/\(.*\)$/, ''); }
  function josa(w, a, b) { var c = String(w || '').replace(/['"’”)\]\s]+$/, '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b; }
  function nAi(M) { var l = (M && M.lv) || {}; return (l.hi || 0) + (l.mid || 0) + (l.low || 0); }
  function headOf(b) { return HEAD[b && b.key] || (b && b.ko) || '판단 보류'; }
  function vkey(M) { return M && M.band && M.band.key === 'safe' && M.sigN > 0 ? 'caution' : (M && M.band ? M.band.key : 'short'); }   // 13.3 화면 판정: 안전 + 문체 신호 = 주의
  function headM(M) { return HEAD[vkey(M)] || headOf(M.band); }
  function subLine(M) {
    var k = M.band.key, n = nAi(M);
    if (k === 'short') return '글이 ' + n2(M.chars) + '자로 짧아 판단하지 않았습니다. ' + J.SHORT + '자 이상 넣어 주세요.';
    if (!fChars(M)) return M.chat ? 'AI 작성 패턴이 검출된 문장은 없지만, AI 대화창에서 복사한 흔적이 ' + M.chat + '곳 있습니다.' : M.sigN ? '판별 모델은 AI 작성 패턴을 찾지 못했지만, AI처럼 읽히는 표현이 ' + n2(M.sigN) + '곳 있어 검사기에 걸릴 수 있습니다.' : n2(M.n) + '문장에서 AI 작성 패턴을 찾지 못했습니다. 검사한 범위의 결과이며, 다른 검사기는 다르게 볼 수 있습니다.';
    return n2(M.n) + '문장 가운데 ' + n2(n) + '문장에서 AI 작성 패턴이 검출되었습니다.';
  }
  function fChars(o) { return o.flagChars != null ? o.flagChars : (o.aiChars || 0); }   // 2.1 AI 로 검출된 문장의 글자(서버 HUM 2.1 부터 aiChars 는 문장 AI 점수 × 글자 수)
  function opinion(o) {
    var L = [], b = o.band.key, f = o.feat || [], n = nAi(o);
    if (b === 'short') return ['글이 ' + n2(o.chars) + '자로 짧아 판단하지 않았습니다.'];
    L.push(fChars(o) ? '검사한 글 ' + n2(o.chars) + '자 가운데 ' + n2(fChars(o)) + '자(' + (o.chars ? Math.round(fChars(o) / o.chars * 100) : 0) + '%)가 AI가 쓴 글과 비슷한 문장으로 검출되었고, 문장마다 AI 점수를 글자 수만큼 반영한 AI 작성률은 ' + o.rate + '%입니다.' : '검사한 글 ' + n2(o.chars) + '자, ' + n2(o.n) + '문장에서 AI가 쓴 글과 비슷한 문장은 검출되지 않았습니다.');
    if (o.segAi) L.push(o.segN === 1 ? '글 전체(1구간)에서 AI 작성 패턴이 뚜렷합니다.' : o.segN + '개 구간 가운데 ' + o.segAi + '개 구간(' + Math.round(o.segAi / o.segN * 100) + '%)에서 AI 작성 패턴이 뚜렷합니다.');
    else if (o.segN) L.push((o.segN > 1 ? o.segN + '개 구간 모두' : '글 전체(1구간)가') + ' AI 검출 구간 기준(구간 글자의 ' + J.SEG_AI + '% 이상)에 미치지 않았습니다.');
    if (f.length >= 2) L.push('가장 많이 나온 AI 문체 특성은 ‘' + f[0].name + '’' + josa(f[0].name, '과', '와') + ' ‘' + f[1].name + '’입니다.');
    else if (f.length === 1) L.push('가장 많이 나온 AI 문체 특성은 ‘' + f[0].name + '’입니다.');
    else if (o.segAi) L.push('검출 구간에서는 눈에 띄는 표현보다 문장 짜임과 말투가 AI 글과 비슷합니다.');
    if (n) L.push(n2(o.n) + '문장 가운데 ' + n + '문장이 AI 검출 문장입니다. 검출 문장부터 고쳐 쓰면 작성률이 가장 크게 내려갑니다.');
    return L;
  }
  function fixFirst(M) {   // 먼저 고칠 문장(AI 점수 높은 순) · 가장 많이 검출된 구간
    var idx = [];
    M.sentences.forEach(function (s, i) { if (lvOf(s) > 0) idx.push(i); });
    idx.sort(function (a, b) { return (M.sentences[b].p || 0) - (M.sentences[a].p || 0) || a - b; });
    var ai = M.segs.filter(function (g) { return g.ai; });
    var top = ai.slice().sort(function (a, b) { return b.share - a.share || b.a - a.a || a.no - b.no; })[0] || null;
    return { sent: idx.slice(0, 3), top: top, ai: ai };
  }
  function opDetail(M) {   // 결과상세내역서에 적는 고칠 곳
    var F = fixFirst(M), L = [];
    if (F.sent.length) L.push('먼저 고칠 문장: ' + F.sent.map(function (k) { return (k + 1) + '번째'; }).join(' · ') + ' 문장(AI 점수가 높은 순서)');
    if (F.top) {
      L.push('AI 검출이 가장 많은 구간: 구간 ' + pad3(F.top.no) + '(' + n2(F.top.c) + '자 가운데 ' + n2(F.top.a) + '자, ' + F.top.share + '%)');
      L.push('AI 검출 구간 위치: 구간 ' + F.ai.map(function (s) { return pad3(s.no); }).join(' · ') + '(전체 ' + M.segs.length + '구간)');
    }
    return L;
  }

  /* ---------- 결과 합치기 ---------- */
  function lvOf(s) { if (!s || s.lock) return -1; if (s.g != null) return s.g; if (s.ai) return s.p >= 85 ? 3 : 2; return 0; }
  function merge(rs, full, src) {
    var M = { full: full, sentences: [], chars: 0, aiChars: 0, aiN: 0, n: 0, lv: { hi: 0, mid: 0, low: 0 }, segs: [], segN: 0, segAi: 0, segLock: 0, chat: 0, chatList: [], cns: [], cats: {}, sigs: [], samples: [], sigN: 0, cut: false, total: src.length, verse: false, model: '', crit: '', critName: '', note: '', trunc: false, at: new Date(), opDetailN: 0 };
    var poff = 0, soff = 0, fagg = {}, chatM = {}, one = null;
    rs.forEach(function (r, k) {
      var d = r.ai || r.aiAfter || {}, maxp = -1, ss = d.sentences || [];
      if (rs.length === 1) one = d;
      ss.forEach(function (s) { M.sentences.push({ t: s.t, p: s.p, g: s.g, ai: s.ai, nl: s.nl, para: s.para + poff, lock: s.lock, k: k, sig: [] }); if (s.para > maxp) maxp = s.para; });
      (d.segs || []).forEach(function (g) { M.segs.push({ no: M.segs.length + 1, s: g.s + soff, e: Math.min(g.e, Math.max(0, ss.length - 1)) + soff, c: g.c, a: g.a, share: g.share, ai: g.ai, hi: g.hi, mid: g.mid, low: g.low, feat: g.feat || [] }); });
      poff += maxp + 1; soff += ss.length;
      if ((d.n || 0) > ss.length) M.trunc = true;
      M.chars += d.chars || 0; M.aiChars += d.aiChars || 0; M.flagChars = (M.flagChars || 0) + (d.flagChars != null ? d.flagChars : (d.aiChars || 0)); M.aiN += d.aiN || 0; M.n += d.n || 0;   // 2.1 aiChars 는 문장 AI 점수 × 글자 수, flagChars 는 AI 로 검출된 문장의 글자
      if (d.lv) { M.lv.hi += d.lv.hi || 0; M.lv.mid += d.lv.mid || 0; M.lv.low += d.lv.low || 0; }
      M.segN += d.segN || 0; M.segAi += d.segAi || 0; M.segLock += d.segLock || 0; M.chat += d.chat || 0; M.opDetailN += d.opDetailN || 0;
      (d.chatList || []).forEach(function (c) { var o = chatM[c.name] = chatM[c.name] || { name: c.name, n: 0, t: c.t }; o.n += c.n; });
      (d.feat || []).forEach(function (f) { var o = fagg[f.cat] = fagg[f.cat] || { cat: f.cat, name: f.name, segs: 0, n: 0, tags: [], why: f.why, lock: 0 }; o.segs += f.segs; o.n += f.n; if (f.lock) o.lock = 1; (f.tags || []).forEach(function (t) { if (o.tags.indexOf(t) < 0 && o.tags.length < 3) o.tags.push(t); }); });
      if (d.cn) M.cns.push(d.cn);
      M.model = d.model || M.model; M.v = d.v || M.v; M.crit = d.crit || M.crit; M.critName = d.critName || M.critName; if (d.note && (d.ck || !M.ck)) M.note = d.note; if (d.ck) M.ck = 1;   // 13.23 논문 기준으로 잰 조각이 하나라도 있으면 그 안내를 보여 줌 M.verse = M.verse || !!d.verse;
      ((r.before && r.before.cats) || d.cats || []).forEach(function (c) { var o = M.cats[c.cat] = M.cats[c.cat] || { name: c.name, n: 0, ex: [] }; o.n += c.n; });
      (r.paragraphs || []).forEach(function (p) { (p.signals || []).forEach(function (g) { if (g.t) M.sigs.push({ k: k, t: g.t, why: g.why, catKo: g.catKo, cat: g.cat }); }); });
      (r.left || []).forEach(function (g) { if (g.t) M.sigs.push({ k: k, t: g.t, why: g.why, catKo: g.catKo }); });
      if (r.samples) M.samples = M.samples.concat(r.samples);
      M.sigN += r.sigN || 0;
      if (r.before && typeof r.before.score === 'number' && (!M.style || r.before.score > M.style.score)) M.style = { score: r.before.score, level: r.before.level || '', levelKo: r.before.levelKo || '' };
      if (r.cut) M.cut = true;
    });
    M.rate = M.chars ? Math.round(M.aiChars / M.chars * 100) : 0;
    M.chatList = Object.keys(chatM).map(function (k) { return chatM[k]; });
    if (one && one.band) { M.band = { key: one.band.key, ko: one.band.ko, label: one.band.label, why: (one.band.why || []).map(whyFix) }; M.feat = one.feat || []; }
    else {
      M.feat = Object.keys(fagg).map(function (k) { var o = fagg[k]; o.share = M.segAi ? Math.round(o.segs / M.segAi * 100) : 0; return o; }).sort(function (x, y) { return (y.segs - x.segs) || (y.n - x.n) || (x.cat - y.cat); });
      M.band = judge({ chars: M.chars, rate: M.rate, segN: M.segN, segAi: M.segAi, hi: M.lv.hi, mid: M.lv.mid, chat: M.chat });
    }
    if (!HEAD[M.band.key]) M.band = { key: 'short', ko: J.B.short[0], label: J.B.short[1], why: M.band.why || [] };
    M.band = rateBand(M.band, M);   // 2026.12.03 대표: 판정은 AI 작성률로만(20% 미만 안전 · 20~39% 고위험 · 40% 이상 부적합)   // 모르는 판정은 보류로
    M.opinion = opinion(M); M.opDetail = full ? opDetail(M) : [];   // 의견은 늘 이 화면의 말(한 가지 표시)로
    M.level = M.band.key; M.levelKo = M.band.label; M.short = M.chars < 150;
    M.locked = !full; M.shown = M.sentences.filter(function (s) { return !s.lock && (s.g || s.ai); }).length;
    // 문체 신호를 문장에 잇기(같은 조각 안에서 앞에서부터)
    var byK = {}, ptr = {};
    M.sentences.forEach(function (s, i) { (byK[s.k] = byK[s.k] || []).push(i); });
    M.sigs.forEach(function (g) {
      var ids = byK[g.k] || [], from = ptr[g.k] || 0, hit = -1, j;
      for (j = from; j < ids.length; j++) if (M.sentences[ids[j]].t.indexOf(g.t) >= 0) { hit = j; break; }
      if (hit < 0) for (j = 0; j < from; j++) if (M.sentences[ids[j]].t.indexOf(g.t) >= 0) { hit = j; break; }
      if (hit >= 0) { ptr[g.k] = hit; M.sentences[ids[hit]].sig.push(g); }
      var c = g.cat != null && M.cats[g.cat]; if (c && c.ex.length < 3) c.ex.push(g.t);
    });
    return (M.cns.length > 1 ? sha(M.cns.join('|')).then(function (h) { M.cn = h ? 'D-' + h.slice(0, 5).toUpperCase() + '-' + h.slice(5, 10).toUpperCase() : M.cns[0]; return M; }) : Promise.resolve((M.cn = M.cns[0] || '', M)));
  }

  /* ---------- 진행 · 오류 ---------- */
  function setBusy(on) { try { if (window.AMKeep) AMKeep.busy(on); } catch (eK) { /* 그대로 */ } S.busy = on; btnC.disabled = on; btnP.disabled = on; if (btnF) btnF.disabled = on; if (!on) stageEnd(); }   // 13.42 끝나면 전체 화면 진행 화면을 닫음
  /* 13.38(2026.11.24 대표 '좀 너무 간단해서 그래픽이라던지 애니메이션이라던지 좀 더 개선해봐'): 진행 화면에 문서 그림(훑는 빛이 지나가면 AI 패턴 줄이 바뀜) ·
     네 단계 · 조각 점 · 반짝이는 막대. 숫자(i / n)와 막대는 실제로 끝난 조각 수 그대로. 움직임 줄이기 설정이면 멈춘 그림 */
  var P38 = { hum: ['언어 구조 분석', 'AI 패턴 식별', '자연어 최적화', '원문 정합성 검증'], chk: ['문장 단위 분할', '문맥 기반 판독', 'AI 패턴 판정', '판정 결과 산출'], load: ['문장별 분석 결과 확인 완료', 'AI 패턴 검출 데이터 확인 완료', '문장별 AI 작성률 및 판정 결과 불러오는 중'] };   // 2026.12.02 밤 load: 상세 검사 결과(앞 두 줄은 처음부터 완료)
  /* 13.42(2026.11.25 대표 14:07 '화면이 전환되면서 전체적으로 있어보이게 디자인되어야지 저렇게 하단에 허접하게 하면 안 돼'):
     처리 중에는 화면 전체를 덮는 진행 화면. 13.38 그림(문서 · 훑는 빛 · 네 단계 · 조각 점)을 가운데 크게, 둘레에 진행 고리 · 큰 백분율.
     숫자와 고리 · 막대는 실제로 끝난 조각 수 그대로(한 번에 끝나는 일은 도는 고리). 다 끝나면 '완료' 표시를 잠깐 보이고 결과로,
     실패하면 바로 닫고 안내. 움직임 줄이기 설정이면 멈춘 그림. 예전 13.38 칸(결과 자리 안)은 쓰지 않음 */
  var stageEl = null, stageFocus = null, STAGE_SUB = '문장마다 앞뒤 문장과 함께 AI 글 패턴을 살피고, 한국휴머나이저 판정 기준 1.6으로 판정합니다. 표지 · 목차 · 참고문헌 같은 줄은 빼고 본문 문장만 셉니다. 같은 글은 다시 검사해도 같은 결과가 나옵니다.';
  var stageCover = null;   // 2026.12.03 한 번에: 상세 결과서 창을 휴머나이징 창이 뜰 때까지 덮개로 남김
  function stageOpen(k) {
    if (stageEl) return stageEl;
    S.stageErr = false;
    var W = [92, 74, 86, 60, 81, 48];
    var doc = '<div class="hz38-doc hz42-doc" aria-hidden="true">' + W.map(function (w, j) { return '<span class="hz38-ln' + (j % 3 === 1 ? ' f' : '') + '" style="--i:' + j + ';--w:' + w + '%"></span>'; }).join('') + '<span class="hz38-beam"></span><span class="hz38-tag"><span class="dot"></span>' + (k === 'hum' ? 'AI 패턴 제거' : k === 'load' ? '결과 불러오기' : 'AI 패턴 탐지') + '</span></div>';
    var st = P38[k].map(function (x, j) { var dn = k === 'load' && j < P38[k].length - 1; return '<li style="--d:' + j + '"' + (k === 'load' ? ' class="' + (dn ? 'dn' : 'go') + '"' : '') + '><span>' + (dn ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' : (j + 1)) + '</span>' + x + '</li>'; }).join('');
    var el = document.createElement('div');
    el.className = 'hz42 hz38-' + (k === 'load' ? 'chk hz38-load' : k); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'hz42T'); el.setAttribute('aria-describedby', 'hz42S');
    el.innerHTML = '<div class="hz42-card" tabindex="-1"><span class="hz42-eb"><i></i>' + (S.both ? 'AI 작성률 낮추기 + 상세 결과서 진행 중' : k === 'hum' ? '휴머나이징 엔진 가동 중' : k === 'load' ? '상세 검사 결과서 준비' : 'AI 판별 엔진 가동 중') + '</span>' + bothTrk() +
      '<div class="hz42-vis"><svg class="hz42-ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="tr" cx="60" cy="60" r="54"></circle><circle class="pg" cx="60" cy="60" r="54"></circle></svg>' + doc + '</div>' +
      '<div class="hz42-pct" aria-hidden="true"><b>0</b><small>%</small></div><h2 id="hz42T"></h2><p class="hz42-sub" id="hz42S"></p><ol class="hz38-st hz42-st">' + st + '</ol>' +
      '<div class="hz42-bar"><em></em></div><div class="hz42-ft"><span class="hz38-dots"></span><span class="hz38-pc"></span></div><small class="hz42-nt" hidden></small>' +
      '<small class="hz42-slow" hidden>응답이 늦은 구간은 자동으로 다시 처리하고 있어요. 같은 구간은 토큰이 두 번 빠지지 않습니다.</small><small class="hz42-keep">' + (S.both ? '두 파일이 모두 저장될 때까지 이 창을 유지해 주세요.' : '처리가 완료될 때까지 이 창을 유지해 주세요.') + '</small></div>';
    stageFocus = document.activeElement;
    document.body.appendChild(el); document.documentElement.classList.add('hz42-on');
    if (stageCover) { var cv = stageCover; stageCover = null; setTimeout(function () { if (cv.parentNode) cv.parentNode.removeChild(cv); }, RM ? 0 : 420); }   // 새 창이 덮개 위로 다 뜬 뒤 덮개를 걷음
    try { $('.hz42-card', el).focus({ preventScroll: true }); } catch (e) { /* 그대로 */ }
    if (RM) el.classList.add('in'); else requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('in'); }); });
    stageEl = el; return el;
  }
  function stageEnd() {   // setBusy(false) 가 부름(결과나 안내가 결과 자리에 그려진 뒤)
    var el = stageEl; if (!el) return; stageEl = null;
    var ok = !S.stageErr && el.classList.contains('full'), f = stageFocus; S.stageErr = false; stageFocus = null;
    if (ok) { el.classList.add('done'); var h = $('#hz42T', el), b = $('.hz42-pct b', el); if (h) h.textContent = '완료되었습니다'; if (b) b.textContent = '100'; stat('완료되었습니다'); }
    if (S.both === 1 && el.classList.contains('hz38-hum')) { if (ok && S.fx && S.fx.after) { var h3 = $('#hz42T', el); if (h3) h3.textContent = 'AI 작성률 낮추기 완료 · 이어서 상세 결과서'; stageCover = el; setTimeout(bothGo, 1200); return; } S.both = 0; }   // 2026.12.04 14시 대표: 낮추기 창을 덮개로 남기고 개선 문서(0.6초 뒤 저절로)를 받은 뒤 상세 결과서   // 2026.12.03 한 번에: 상세 결과서 창을 덮개로 남기고 바로 휴머나이징
    setTimeout(function () {
      el.classList.remove('in'); el.classList.add('out');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        if (!stageEl) document.documentElement.classList.remove('hz42-on');
        try { if (f && f.focus && document.contains(f) && !f.disabled) f.focus({ preventScroll: true }); } catch (x) { /* 그대로 */ }
      }, RM ? 0 : 320);
    }, ok ? (RM ? 120 : 480) : 0);
  }
  function prog(label, i, n, sub, nt) {
    var pct = n ? Math.round(i / n * 100) : 0, k = label === LOAD_T ? 'load' : /낮추|다듬|말투/.test(label) ? 'hum' : 'chk', el = stageOpen(k), one = n <= 1 && i < n;
    if (sub !== undefined || !el.getAttribute('data-s')) { $('.hz42-sub', el).textContent = sub || STAGE_SUB; el.setAttribute('data-s', '1'); }
    if (nt) { var ne = $('.hz42-nt', el); ne.textContent = nt; ne.hidden = false; }
    var h = $('#hz42T', el); if (h.textContent !== label) { h.textContent = label; stat(label); }
    el.classList.toggle('ind', one);   // 한 번에 끝나는 일은 도는 고리 · 흐르는 막대
    el.classList.toggle('full', n > 0 && i >= n);
    $('.hz42-pct b', el).textContent = String(pct);
    var pg = $('.hz42-ring .pg', el); if (pg) pg.style.strokeDashoffset = String(339.29 * (1 - (one ? 0.22 : pct / 100)));
    $('.hz42-bar em', el).style.width = (one ? 36 : Math.max(4, pct)) + '%';
    var dt = $('.hz38-dots', el), pc = $('.hz38-pc', el), m = Math.min(n, 40), on = n ? Math.round(i / n * m) : 0;
    if (dt) dt.innerHTML = n > 1 ? Array.apply(null, Array(m)).map(function (x, j) { return '<span' + (j < on ? ' class="on"' : j === on ? ' class="nx"' : '') + '></span>'; }).join('') : '';
    if (pc) pc.textContent = n > 1 ? (k === 'hum' ? '언어 패턴 최적화' : k === 'load' ? '상세 결과 불러오기' : 'AI 패턴 판정') + ' (' + i + '/' + n + ')' : '';
  }
  function note(msg) { out.innerHTML = '<div class="hz7-prog"><b>' + esc(msg) + '</b></div>'; stat(msg); }
  function stat(t) { var st = document.getElementById('hzStat'); if (st) st.textContent = t || ''; }   // 화면 읽기 프로그램에는 한 줄만 알림
  function fail(e, retry, redo) {
    S.both = 0;   // 2026.12.03 한 번에 흐름은 어느 단계든 실패하면 멈춤
    S.stageErr = true;   // 13.42 진행 화면은 '완료' 없이 바로 닫음
    var code = e && e.code, slow = !!e && (e.name === 'AbortError' || e.name === 'TypeError');   // 시간 초과 · 연결 끊김
    var m = slow ? (e.name === 'TypeError' ? '서버에 연결하지 못했습니다. 넣은 글은 그대로 있으니 잠시 뒤 다시 시도해 주세요.' : '서버 응답이 늦어 결과를 받지 못했습니다. 넣은 글은 그대로 있으니 다시 시도해 주세요.') : (e && (e.message || e.msg)) || '지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    if (slow && redo && S.contN) m += ' 다시 시도를 누르면 처리가 끝난 ' + S.contN + '개 구간은 그대로 두고 남은 구간만 이어서 처리합니다.' + (S.pass ? ' 같은 구간은 토큰이 두 번 빠지지 않습니다.' : '');   // 13.42
    S.contN = 0;
    var acts = slow && redo ? '<button class="btn btn-p btn-s" type="button" data-redo>다시 시도</button>' : '';
    var again = retry ? '<button class="btn btn-g btn-s" type="button" data-again>무료 검사로 보기</button>' : '';
    if (code === 'PASS') { clearPass(); S.passMsg = m; renderPass(); acts = '<button class="btn btn-g btn-s" type="button" data-code>코드 다시 넣기</button>' + again; }
    else if (code === 'PASS_END' || code === 'PASS_USED') { if (isCr() && e.left != null) { S.ps.cr = Math.max(0, AM.toTok ? AM.toTok(+e.left || 0) : r1((+e.left || 0) / 10)); renderPass(); } if (code === 'PASS_USED' && isCr()) m = '남은 ' + tkw(crLeft()) + '으로는 이 요청을 할 수 없어요. ' + (oldRate() ? '새로 충전한 토큰은 새 코드로 메일로 오고, 그 코드로 바로 이어서 합니다.' : '같은 코드에 충전하면 바로 이어서 합니다.') + ' 처리하지 못한 요청이라 토큰은 빠지지 않았습니다.'; acts = '<button class="btn btn-p btn-s" type="button" data-buy="' + (isCr() ? 'topup' : 't40') + '">' + (code === 'PASS_END' ? '새로 충전하기' : '충전하기') + '</button>' + again; }
    else if (code === 'PASS_NEED') acts = '<button class="btn btn-p btn-s" type="button" data-buy="best">토큰 충전</button><button class="btn btn-g btn-s" type="button" data-code>토큰 코드 넣기</button>';
    else if (code === 'FREE_DAY') { var fb = packFor(0); m = '오늘 무료 검사를 다 썼어요(긴 글은 6,000자마다 한 번으로 셉니다). 토큰을 충전하면 지금 글의 전체 결과와 휴머나이징으로 바로 이어집니다.'; acts = '<button class="btn btn-p btn-s" type="button" data-buy="' + fb.id + '">' + esc(fb.name) + ' ' + tk(fb.cr) + '토큰 충전</button><button class="btn btn-g btn-s" type="button" data-code>토큰 코드 넣기</button>'; }
    out.innerHTML = '<div class="hz7-err"><b>' + (code === 'PASS_NEED' ? '토큰이 필요해요' : code === 'PASS_USED' && isCr() ? '토큰이 모자라요' : slow ? (e.name === 'TypeError' ? '연결하지 못했어요' : '응답이 늦어요') : '처리하지 못했어요') + '</b><span>' + esc(m) + '</span>' + (acts ? '<div class="row">' + acts + '</div>' : '') + '</div>'; stat(m);
    S.retry = retry || null; S.redo = redo || null;
  }
  function need(t) {   // 13.24 넣은 글이 없으면: 파일 먼저(올리기 단추를 안내 안에), 터치 화면은 글 칸에 커서를 두지 않음(자판이 안내를 가림)
    if (String(t).replace(/\s+/g, '')) return true;
    collapse(false);
    out.innerHTML = '<div class="hz7-err hz20-need"><b>검사할 파일을 먼저 넣어 주세요</b><span>한글, 워드, PDF 파일을 올리거나 글을 붙여 넣은 뒤 검사 단추를 누르면 바로 검사합니다.</span>' + (fileIn ? '<div class="row"><button class="btn btn-p btn-s" type="button" data-act="pick">' + ico('upload') + '<span>파일 올리기</span></button></div>' : '') + '</div>';
    stat('검사할 파일을 먼저 넣어 주세요. 파일을 올리거나 글을 붙여 넣은 뒤 검사 단추를 누르면 바로 검사합니다.');
    var touch = window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches, el = (touch && out.querySelector('[data-act="pick"]')) || ta;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    return false;
  }
  function toOut() {   // 12.1 결과가 나오면 진행 단계부터 화면 위쪽에(접힌 글 · 판정이 한눈에)
    try {
      var tgt = stepsEl || out, r = tgt.getBoundingClientRect();
      if (r.top < 60 || r.top > window.innerHeight * .35) tgt.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    } catch (e) { /* 그대로 */ }
    S.first = false;
  }

  /* ---------- 검사 ---------- */
  function check(text, opt) {
    opt = opt || {};
    var t = text != null ? TI.canon(text) : cur();
    if (!need(t) || S.busy) return Promise.resolve(null);
    S.fullT = null;
    if (t.length > PAID_MAX) { out.innerHTML = '<div class="hz7-err">한 번에 20만 자까지 검사합니다. 나눠서 넣어 주세요.</div>'; return Promise.resolve(null); }
    var C0 = chunk(t), C = C0;   // 13.13 무료도 글 전체(6,000자 조각마다 같은 기준 · 같은 값). 무료는 가장 뚜렷한 문장 2개만 열어 둠
    /* 13.30 토큰 코드가 있어도 기본은 무료 검사(0토큰). 전체 검사(토큰)는 '전체 검사 결과 보기'처럼 토큰 숫자가 적힌 단추로 고를 때만(opt.paid).
       같은 글을 이미 전체 검사했으면(조각이 모두 S.cache) 토큰 없이 전체 화면 그대로 */
    var full = !!S.pass && !opt.free && (!!opt.paid || C.parts.every(function (p) { return !!S.cache['c|' + p]; }));
    var JC = full ? jobFor('c', t, 0) : null;   // 13.42 결과서(토큰)는 작업 번호를 붙여 보냄(실패한 작업을 이어서 하면 같은 번호)
    if (full && isCr()) {   // 12.0 토큰: 모자라면 충전 안내, 10토큰 이상이면 한 번 묻기
      var needC = JC && JC.cont ? 0 : chkCost(C.parts, opt.fresh);   // 13.42 이어서 하는 작업은 남은 토큰을 서버가 셈
      if (needC > crLeft()) { out.innerHTML = lowHtml(RPT, t.length, needC, '무료 검사 결과로 보기'); S.retry = function () { check(t, { free: true }); }; stat('토큰이 모자랍니다'); return Promise.resolve(null); }
      if (needC >= ASK && !opt.ok) { ask(RPT, t.length, needC, function () { check(t, Object.assign({}, opt, { ok: true })); }); return Promise.resolve(null); }
    } else if (full && S.ps) {   // 예전 이용권: 남은 횟수보다 많이 필요하면 미리 알림(중간에 멈춰 횟수만 쓰지 않게)
      var needN = C.parts.filter(function (p) { return opt.fresh || !S.cache['c|' + p]; }).length;
      if (needN > S.ps.left) { out.innerHTML = '<div class="hz7-err"><b>남은 횟수가 모자라요</b><span>' + (C.parts.length > 1 ? '이 글은 6,000자씩 ' + C.parts.length + '번으로 나눠 검사해 이용권 ' + needN + '회가 필요합니다.' : '이 글을 검사하려면 이용권 ' + needN + '회가 필요합니다.') + ' 지금 남은 횟수는 ' + S.ps.left + '회입니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="best">토큰 충전</button><button class="btn btn-g btn-s" type="button" data-again>무료 검사 결과로 보기</button></div></div>'; S.retry = function () { check(t, { free: true }); }; return Promise.resolve(null); }
    }
    var load = full && !!S.res && !S.res.full && S.res.src === t, lbl = full ? (load ? LOAD_T : RPT + ' 만드는 중') : 'AI 작성률 무료 검사 중';   // 2026.12.02 밤: 무료 결과를 상세 결과로 열 때
    setBusy(true); prog(lbl, 0, C.parts.length, load ? LOAD_NOTE : full && isCr() ? '문장마다 앞뒤 문맥과 함께 AI 글 패턴을 정밀하게 분석하고 결과서를 만듭니다. 처리하지 못하면 토큰은 빠지지 않습니다.' : ''); if (full) runShow('res');
    var done = 0, tnC = tone();   // 13.30 동시에 보내도 진행 표시는 끝난 조각 수, 말투는 시작할 때 값 하나로
    return par(C.parts, function (part, i) {
      var key = 'c|' + part;
      if (full && !opt.fresh && S.cache[key]) { prog(lbl, ++done, C.parts.length); return Promise.resolve(S.cache[key]); }
      if (!full && S.fcache[key]) { prog(lbl, ++done, C.parts.length); return Promise.resolve(S.fcache[key]); }   // 13.13 같은 글을 다시 보면 무료 횟수를 쓰지 않음
      return call('am.style', { text: part, mode: 'check', tone: tnC, pass: full ? S.pass : '', ci: i }, 120000, JC ? JC.id + '.' + i : '').then(function (r) { if (full && r.full) S.cache[key] = r; else if (!full) S.fcache[key] = r; prog(lbl, ++done, C.parts.length); return r; });
    }).then(function (rs) {
      var isFull = rs.every(function (r) { return r.full; });
      return merge(rs, isFull, t);
    }).then(function (M) {
      if (JC) JC.ok = true;
      M.src = t; M.C = C; if (opt.fix) M.fix = 1; if (!M.full) freeShow(M);
      S.res = M; S.edits = {}; S.sel = -1; S.side = 'ai'; S.fx = null; S.fxLast = null; box.classList.remove('stale'); renderRes(); histPush('res'); if (S.both === 2) { if (M.full) { S.bothPdf = 'run'; bothMark(); bothDone(); } else S.both = 0; } if (M.full && S.wantPdf) { S.wantPdf = false; setTimeout(function () { try { pdfGet(true); } catch (e) { /* 저장 단추로 */ } }, 600); } collapse(true); setStep(2); outShown(); toOut(); return M;
    }).catch(function (e) { S.both = 0; if (JC) JC.fail = true; S.contN = C.parts.filter(function (p) { return !!(full ? S.cache : S.fcache)['c|' + p]; }).length; if (e && e.code === 'FREE_DAY' && !full && S.pass) freeDayPaid(t); else fail(e, function (free) { check(t, { free: free }); }, function () { check(t, opt); }); return null; })
      .then(function (M) { setBusy(false); return M; });
  }
  btnC.addEventListener('click', function () { S.wantPdf = !!S.pass && !FREE_FIRST; check(undefined, { paid: !!S.pass && !FREE_FIRST }); });   // 2026.12.03 12:39 대표 '상세 결과서 PDF 자동 다운로드': 토큰 코드로 하는 상세 검사는 끝나면 결과서 PDF 도 저절로   // 13.30 토큰 코드가 있으면 왼쪽 단추는 리포트(토큰), 없으면 무료 검사
  function freeDayPaid(t) {   // 13.30 토큰 코드로 오늘 무료 검사를 다 썼으면: 전체 검사(토큰 숫자가 적힌 단추)나 휴머나이징으로 바로 이어서
    var c = isCr() ? chkCost(chunk(t).parts) : 0, m = '긴 글은 6,000자마다 한 번으로 셉니다. 무료 검사는 내일 다시 할 수 있고, 지금 ' + RPT + '를 받으면 모든 문장의 위치와 결과상세내역서(PDF)까지 바로 열립니다.';
    S.fullT = t;
    out.innerHTML = '<div class="hz7-err"><b>오늘 무료 검사를 다 썼어요</b><span>' + esc(m) + '</span><div class="row"><button class="btn btn-p btn-s" type="button" data-act="fullcheck">' + (isCr() ? RPT + ' · ' + tkw(c) : '이용권으로 ' + RPT) + '</button><button class="btn btn-g btn-s" type="button" data-act="humall">글 전체 휴머나이징</button></div></div>';
    stat('오늘 무료 검사를 다 썼어요. ' + m);
  }
  function freeShow(M) {   // 13.13 무료: 조각마다 2개씩 온 문장 가운데 글 전체에서 가장 뚜렷한 2개만 열어 두고 나머지는 잠금(위치는 결제 뒤)
    var open = [];
    M.sentences.forEach(function (s, i) { if (!s.lock && (s.g || s.ai)) open.push(i); });
    open.sort(function (a, b) { return (M.sentences[b].p || 0) - (M.sentences[a].p || 0) || a - b; });
    open.slice(FREE_SHOW).forEach(function (i) { M.sentences[i].lock = true; });
    M.shown = Math.min(open.length, FREE_SHOW);
    if (M.samples && M.samples.length > FREE_SHOW) M.samples = M.samples.slice(0, FREE_SHOW);
    M.freeAll = true;
  }

  /* ---------- 결과 그리기 9.0: 한눈에 읽는 판정(머리 · 수치) ---------- */
  function bk(k) { return { unfit: 'u', risk: 'r', safe: 's', caution: 'c', short: 'n' }[k] || 'n'; }
  function bandCls(k) { return 'is-' + bk(k); }   // 판정 색 묶음(is-u 부적합 · is-r 고위험 · is-s 안전 · is-n 보류)
  function stIco(k) {   // 판정 표시: 부적합 원 · 고위험 세모 · 안전 체크 · 보류 줄(색 말고 모양으로도 구분)
    var c = bk(k), P = {
      u: '<circle class="bg" cx="12" cy="12" r="11"/><path class="fg" d="M12 6.9v6.2M12 16.9v.2"/>',
      r: '<path class="bg" d="M10.27 2.95a2 2 0 0 1 3.46 0l9.02 15.6A2 2 0 0 1 21.02 21.5H2.98a2 2 0 0 1-1.73-2.95z"/><path class="fg" d="M12 8.7v5.1M12 17.2v.2"/>',
      s: '<circle class="bg" cx="12" cy="12" r="11"/><path class="fg" d="m7.3 12.3 3.1 3.1 6.3-6.5"/>',
      c: '<path class="bg" d="M10.27 2.95a2 2 0 0 1 3.46 0l9.02 15.6A2 2 0 0 1 21.02 21.5H2.98a2 2 0 0 1-1.73-2.95z"/><path class="fg" d="M12 8.7v5.1M12 17.2v.2"/>',
      n: '<circle class="bg" cx="12" cy="12" r="11"/><path class="fg" d="M7.6 12h8.8"/>' };
    return '<i class="hz9-st ' + bandCls(k) + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + P[c] + '</svg></i>';
  }
  function gauge(rate, band, opt) {   // 11.0 작성률 막대: 큰 숫자 + 구간 막대(안전 0~19 · 고위험 20~39 · 부적합 40~100) + 위치 표시. 움직임 없음
    opt = opt || {};
    var sm = !!opt.sm, v = Math.max(0, Math.min(100, Math.round(rate || 0))), k = opt.cls || bandCls(band && band.key), z = zoneOf(v);
    var pos = function (x) { return Math.max(0.6, Math.min(99.4, x)); };
    if (band && band.key === 'short' && opt.chars != null) {   // 판단 보류: 작성률 대신 판단까지의 글자 수(60자)
      var c = Math.max(0, opt.chars), q = Math.min(100, Math.round(c / J.SHORT * 100));
      return '<div class="hz9-g ' + k + (sm ? ' sm' : '') + '" role="img" aria-label="글자 수 ' + c + '자, ' + J.SHORT + '자부터 판단">' +
        '<p class="gl">글자 수</p><b class="gv">' + c + '<small>자</small></b>' +
        '<div class="mt n" aria-hidden="true"><i class="fill" style="width:' + q + '%"></i><em style="left:' + pos(q) + '%"></em></div>' +
        (sm ? '' : '<div class="tk" aria-hidden="true"><span>0</span><span>' + J.SHORT + '자부터 판단</span></div>') + '</div>';
    }
    return '<div class="hz9-g ' + k + (sm ? ' sm' : '') + '" role="img" aria-label="AI 작성률 ' + v + '퍼센트' + (band ? ', ' + esc(opt.head || headOf(band)) : '') + '">' +
      '<p class="gl">AI 작성률</p><b class="gv">' + v + '<small>%</small></b>' +
      '<div class="mt" aria-hidden="true"><i class="z s' + (z === 'safe' ? ' on' : '') + '"></i><i class="z r' + (z === 'risk' ? ' on' : '') + '"></i><i class="z u' + (z === 'unfit' ? ' on' : '') + '"></i><em style="left:' + pos(v) + '%"></em></div>' +
      (sm ? '' : '<div class="zl" aria-hidden="true"><span class="s' + (z === 'safe' ? ' on' : '') + '">안전<small>0~19</small></span><span class="r' + (z === 'risk' ? ' on' : '') + '">고위험<small>20~39</small></span><span class="u' + (z === 'unfit' ? ' on' : '') + '">부적합<small>40~100</small></span></div>') + '</div>';
  }
  function chip(band) { var p = String(band.label || '').split(' · '); return '<span class="hz9-v ' + bandCls(band.key) + '"><b>' + esc(p[0] || band.ko) + '</b>' + (p[1] ? '<span>' + esc(p[1]) + '</span>' : '') + '</span>'; }
  function zoneOf(rate) { return rate >= J.UNFIT_RATE ? 'unfit' : rate >= J.RISK_RATE ? 'risk' : 'safe'; }
  function scaleHtml(key) {   // 작성률 구간 알약(지금 작성률이 든 구간만 진하게)
    var Z = [['s', 'safe', '안전', '0~19%'], ['r', 'risk', '고위험', '20~39%'], ['u', 'unfit', '부적합', '40% 이상']];
    return '<ul class="hz9-scale" aria-label="AI 작성률 구간">' + Z.map(function (z) { var on = key === z[1]; return '<li class="' + z[0] + (on ? ' on' : '') + '"' + (on ? ' aria-current="true"' : '') + '><i></i>' + z[2] + '<small>' + z[3] + '</small></li>'; }).join('') + '</ul>';
  }
  function scaleFor(M) {   // 판정이 작성률 말고 다른 기준(검출 구간 · 대화창 흔적)으로 정해졌으면 한 줄로 알림
    var b = M.band; if (b.key === 'short') return '';
    var z = zoneOf(M.rate), h = '';
    if (b.key === z) return h;
    var rs = (b.why || []).filter(function (w) { return !/^AI 작성률/.test(w); }).map(whyMain);
    return h + '<p class="hz9-znote">작성률은 ' + { safe: '안전', risk: '고위험', unfit: '부적합' }[z] + ' 구간이지만 ' + (rs.length ? esc(rs.join(', ')) + '에 해당해' : '다른 판정 기준에 해당해') + ' ' + esc(b.ko) + '으로 판정했습니다.</p>';
  }
  function whyHtml(b) {
    var W = b.why || []; if (!W.length) return '';
    return '<div class="hz9-why"><p>판정 근거</p><ul>' + W.map(function (w) { var m = /^(.*?)\((.*)\)$/.exec(w); return '<li>' + (m ? '<b>' + esc(m[1]) + '</b><span>' + esc(m[2]) + '</span>' : '<b>' + esc(w) + '</b>') + '</li>'; }).join('') + '</ul></div>';
  }
  function metaHtml(M) {
    return '<dl class="hz9-meta">' + (M.full ? '' : '<div class="free"><dt class="k-sr">보기 범위</dt><dd>무료 맛보기</dd></div>') +
      '<div><dt>검사 번호</dt><dd>' + esc(M.cn || '-') + '</dd></div><div><dt>검사 시각</dt><dd>' + esc(stamp(M.at)) + '</dd></div><div><dt>판정 기준</dt><dd>' + esc(M.crit || 'AMJ-1.6') + '</dd></div></dl>';
  }
  function statsHtml(M) {
    var pct = function (a, b) { return b ? Math.round(a / b * 100) : 0; }, n = nAi(M), segN = M.segN || 0;
    var cell = function (lb, a, b, unit, p) { return '<div' + (a ? ' class="on"' : '') + '><dt>' + lb + '</dt><dd><b>' + n2(a) + '</b><span>/ ' + n2(b) + unit + '</span><em>' + p + '%</em></dd><dd class="hz9-bar" aria-hidden="true"><i style="width:' + p + '%"></i></dd></div>'; };
    return '<dl class="hz9-stats">' + cell('AI 검출 글자(공백 제외)', fChars(M), M.chars, '자', pct(fChars(M), M.chars)) + cell('AI 검출 문장', n, M.n, '문장', pct(n, M.n)) + cell('AI 검출 구간', M.segAi, segN, '구간', pct(M.segAi, segN)) + '</dl>';
  }
  function headHtml(M) {   // 11.0 보고서 머리: 판정 알약과 검사 정보 → 판정 글 · 근거 | 작성률 막대 → 수치 → 추정값 안내
    var b = M.band;
    return '<section class="hz9-sum ' + bandCls(b.key) + '" aria-label="종합 판정">' +
      '<div class="hz9-shd">' + chip(b) + metaHtml(M) + '</div>' +
      '<div class="hz9-top"><div class="hz9-jd"><h2 class="hz9-hl">' + stIco(b.key) + '<span>' + esc(headOf(b)) + '</span></h2>' +
          '<p class="hz9-sub">' + esc(subLine(M)) + '</p>' + whyHtml(b) + scaleFor(M) + '</div>' +
        gauge(M.rate, b, { chars: M.chars }) +
      '</div>' + (b.key === 'short' ? '' : statsHtml(M)) + '<p class="hz9-est">' + ico('info') + '<span>AI 작성률과 판정은 판별 모델로 계산한 추정값입니다. 증명으로 쓰지 말고, 결과만으로 글쓴이를 단정하지 마세요.</span></p></section>';
  }
  function warn(c, t) { return '<div class="hz7-warn' + (c ? ' ' + c : '') + '">' + ico(c === 'cut' ? 'info' : 'alert') + '<span>' + esc(t) + '</span></div>'; }
  function notesHtml(M) {
    var h = '';
    if (M.cut) h += warn('cut', '무료 맛보기는 앞부분만 검사했습니다(전체 ' + n2(M.total) + '자 가운데 앞 ' + n2(M.cutAt || FREE_MAX) + '자). 토큰으로는 20만 자까지 한 번에 검사합니다.');
    if (M.chat) h += warn('bad', 'AI 대화창에서 복사한 흔적이 있습니다(' + M.chatList.map(function (c) { return c.name + ' ' + c.n + '곳'; }).join(' · ') + '). 제출 전에 꼭 지우세요.');
    if (M.verse) h += warn('', '시나 노랫말처럼 줄이 짧은 글은 판별이 불안정합니다. 참고로만 보세요.');
    else if (M.short && M.band.key !== 'short') h += warn('', '150자보다 짧은 글은 판별이 불안정합니다. 참고로만 보세요.');
    else if (M.band.key === 'safe' && (M.total || 0) < 600) h += warn('', '짧은 글은 판별 모델이 AI가 쓴 글도 낮게 볼 수 있습니다. 제출할 글 전체를 넣으면 더 정확합니다.');
    return h;
  }

  /* ---------- 결과 그리기: 의견 · 특성 · 결제 안내 · 구간 ---------- */
  function opinionHtml(M) {
    var L = M.opinion || [], k = M.band.key, fx = '';
    if (M.full) {
      var F = fixFirst(M);
      if (F.sent.length || F.top) fx = '<div class="hz9-fx"><p>먼저 고칠 곳</p>' +
        (F.sent.length ? '<div><span>문장</span><p class="go">' + F.sent.map(function (i) { return '<button type="button" class="hz9-go" data-i="' + i + '">' + (i + 1) + '번째 문장</button>'; }).join('') + '</p></div>' : '') +
        (F.top ? '<div><span>구간</span><p class="go"><button type="button" class="hz9-go" data-seg="' + F.top.no + '">구간 ' + pad3(F.top.no) + ' · ' + F.top.share + '%</button>' + (F.ai.length > 1 ? '<small>검출 구간 ' + F.ai.length + '곳 가운데 가장 많음</small>' : '') + '</p></div>' : '') + '</div>';
    } else if (M.opDetailN > 0) fx = '<div class="hz9-fx lk">' + ico('lock') + '<p><b>먼저 고칠 문장과 가장 많이 검출된 구간</b><span>토큰으로 열면 눌러서 바로 찾아갑니다</span></p></div>';
    return '<section class="hz9-op"><h3>종합 분석 의견</h3><ul>' + L.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="hz9-adv ' + bandCls(k) + '"><b>' + ({ unfit: '개선 필요', risk: '수정 권고' }[k] || '참고') + '</b><p>' + esc(ADV[k] || ADV.short) + '</p></div>' + fx + '</section>';
  }
  function featHtml(M) {
    var F = M.feat || [];
    if (!F.length && !M.segAi) return '';
    var h = '<section class="hz9-ft"><h3>주요 AI 문체 특성' + (M.segAi ? '<small>검출 구간 ' + M.segAi + '곳 기준</small>' : '') + '</h3>';
    if (!F.length) return h + '<p class="hz9-mute">검출 구간에서 눈에 띄는 표현은 없고, 문장 짜임과 말투가 AI 글과 비슷합니다.</p></section>';
    var more = F.slice(4).map(function (f) { return f.name; });
    return h + '<ol class="hz9-fl">' + F.slice(0, 4).map(function (f) {
      var tags = f.lock ? '<span class="tg lk">' + ico('lock') + '걸린 표현은 토큰으로</span>' : (f.tags || []).map(function (t) { return '<span class="tg">' + esc(t) + '</span>'; }).join('');
      return '<li class="hz9-f"><div class="t"><b>' + esc(f.name) + '</b><em>' + f.segs + '구간 · ' + f.share + '%</em></div><i class="hz9-bar" aria-hidden="true"><i style="width:' + Math.max(3, f.share) + '%"></i></i>' + (tags ? '<p class="tags">' + tags + '</p>' : '') + (f.why ? '<small>' + esc(q2(f.why)) + '</small>' : '') + '</li>';
    }).join('') + '</ol>' + (more.length ? '<p class="hz9-more"><span>그 밖에</span>' + more.map(function (x) { return '<b>' + esc(x) + '</b>'; }).join('') + '</p>' : '') + '</section>';
  }
  function anaHtml(M) {
    if (M.band.key === 'short') return '';
    var ft = featHtml(M);
    return '<div class="hz9-ana' + (ft ? '' : ' one') + '">' + opinionHtml(M) + ft + '</div>';
  }
  function miniHtml(M) {
    var b = M.band;
    return '<div class="hz9-mini" aria-hidden="true"><div class="mh"><b>AI 작성률 검사 결과상세내역서</b><span>' + esc(M.cn || '') + '</span></div>' +
      '<div class="mg">' + gauge(M.rate, b, { sm: 1 }) + '<div><p class="hz9-hl xs">' + stIco(b.key) + '<span>' + esc(headOf(b)) + '</span></p>' + chip(b) + '</div></div>' +
      '<div class="ml">' + (b.key === 'safe' ? '<i></i><i></i><i class="s"></i><i></i><i class="s"></i>' : '<i></i><i class="ai"></i><i class="ai s"></i><i></i><i class="s"></i>') + '</div><span class="mlock">' + ico('lock') + '</span></div>';
  }
  function ctaHtml(M) {
    var b = M.band;
    if (M.full || b.key === 'short') return '';
    var tot = nAi(M), rest = Math.max(0, tot - M.shown), d1 = packFor(0), hot = b.key !== 'safe', segN = M.segLock || M.segN || 0, li = [];
    if (hot && rest) li.push('나머지 AI 검출 문장 ' + n2(rest) + '개의 위치와 검출 이유');
    if (!hot) li.push('문장 ' + n2(M.n) + '개 하나하나의 AI 점수와 판별 결과');
    if (segN > 1) li.push('구간 ' + n2(segN) + '곳의 위치와 구간별 검출 비중');
    if (hot) li.push('AI 문체 특성마다 걸린 표현과 고칠 방향');
    li.push(hot ? '먼저 고칠 문장, 문장 고쳐 쓰기 도우미, 글 전체 휴머나이징' : '글 전체 휴머나이징과 문장 고쳐 쓰기 도우미');
    li.push('결과상세내역서 PDF(검사 번호 · 판정 기준 · 원문 전문 분석)');
    var h3 = hot ? (rest ? 'AI 검출 문장 ' + n2(tot) + '개 가운데 ' + n2(M.shown) + '개만 보여 드렸어요' : '검출 문장을 고치는 도구와 결과상세내역서는 토큰으로') : '검사 결과를 결과상세내역서로 받아 두세요';
    return '<section class="hz9-cta ' + bandCls(b.key) + '"><div class="l"><h3>' + esc(h3) + '</h3><p class="sub">' + (hot ? (payReady() ? '결제하면 이 화면에서 바로 열립니다.' : '토큰 코드를 넣으면 이 화면에서 바로 열립니다.') : '문장별 분석과 판정 근거를 PDF로 정리해 드립니다.') + '</p><ul>' + li.map(function (x) { return '<li>' + ico('lock') + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul></div>' +
      '<div class="r">' + miniHtml(M) + '<button class="btn btn-p btn-l" type="button" data-buy="' + d1.id + '">' + esc(d1.name) + ' ' + tk(d1.cr) + '토큰 충전하고 전체 보기</button><button class="btn btn-g" type="button" data-buy="best">다른 충전 보기</button>' +
      '<p class="fine">' + (function () { var L0 = (M.src || '').length || M.total || 0, c0 = chkCost(chunk(M.src || '').parts.filter(function (p) { return p; })); return c0 ? '이 글(' + n2(L0) + '자) ' + RPT + '는 ' + tkw(c0) + '입니다. ' : '이 글은 600자 이하라 토큰이 남아 있으면 빠지지 않습니다. '; })() + (payReady() ? '카드나 간편결제로 결제하면 코드 입력 없이 바로 열립니다.' : '결제는 공식 결제처 성균관컨설팅에서 하며, 결제가 확인되면 토큰 코드를 메일로 보내 드립니다.') + ' <button type="button" class="hz7-link" data-code>코드가 있어요</button></p>' +
      (hot ? '' : '<p class="fine">결과상세내역서는 검사 결과를 정리한 참고 자료이며, AI를 사용하지 않았다는 증명이 아닙니다.</p>') + '</div></section>';
  }
  function mapHtml(M, ph) {   // 글 처음부터 끝까지 구간 위치(글자 수만큼 너비)
    if (ph) {   // 맛보기: 실제 구간 수와 검출 비율만 맞춘 흐린 자리표시(위치는 고르게 흩뜨림)
      var N = Math.max(1, Math.min(40, M.segLock || M.segN || 1)), R = M.segAi ? Math.max(1, Math.round(M.segAi / Math.max(1, M.segLock || M.segN || 1) * N)) : 0, on = {}, h = '';
      for (var k = 0; k < R; k++) on[Math.min(N - 1, Math.floor((k + .5) * N / R))] = 1;
      for (var i = 0; i < N; i++) h += '<i' + (on[i] ? ' class="ai"' : '') + '></i>';
      return '<div class="hz9-map fake' + (N > 40 ? ' dense' : '') + '" aria-hidden="true">' + h + '</div>';
    }
    return '<div class="hz9-map' + (M.segs.length > 40 ? ' dense' : '') + '">' + M.segs.map(function (g) {
      var t = (g.ai ? 'AI 검출 ' + g.share + '%' : 'AI 패턴 적음') + ', ' + n2(g.c) + '자';
      return '<button type="button"' + (g.ai ? ' class="ai"' : '') + ' style="flex-grow:' + Math.max(1, g.c) + '" data-seg="' + g.no + '" title="구간 ' + pad3(g.no) + ', ' + t + '" aria-label="본문에서 구간 ' + pad3(g.no) + ' 보기, ' + t + '"></button>';
    }).join('') + '</div><div class="hz9-map-l" aria-hidden="true"><span>글 처음</span><span>글 끝</span></div>';
  }
  function tilesHtml(M) {
    var segN = M.segs.length || M.segN || 0;
    if (M.band.key === 'short') return '';
    if (M.full && M.segs.length) {
      var ai = M.segs.filter(function (g) { return g.ai; }).sort(function (a, b) { return b.share - a.share || b.a - a.a || a.no - b.no; }), MAX = 8;
      var head = ai.length ? (segN === 1 ? '글 전체(1구간) <b>검출</b>' : segN + '구간 가운데 <b>' + ai.length + '구간</b> 검출') : (segN === 1 ? '글 전체(1구간)가 검출 기준 미만' : segN + '구간 모두 검출 기준 미만');
      return '<section class="hz9-sec hz9-tiles"><div class="hz9-sec-h"><h3>구간별 검출 현황</h3><p>' + head + ' · 구간 글자의 ' + J.SEG_AI + '% 이상이 AI 검출 문장이면 검출 구간</p></div>' + mapHtml(M) +
        (ai.length ? '<div class="hz9-tl">' + ai.map(function (g, k) { return '<button type="button" class="hz9-t" data-seg="' + g.no + '"' + (k >= MAX && !S.allT ? ' hidden' : '') + '><span class="h"><b>구간 ' + pad3(g.no) + '</b><em>' + (g.share >= 50 ? '수정 권고' : '확인 권고') + '</em></span><strong>' + g.share + '<small>%</small></strong><i class="hz9-bar" aria-hidden="true"><i style="width:' + g.share + '%"></i></i><small>' + n2(g.c) + '자 가운데 ' + n2(g.a) + '자 검출</small></button>'; }).join('') + '</div>' +
          (ai.length > MAX && !S.allT ? '<button type="button" class="hz9-allt" data-allt>검출 구간 ' + ai.length + '곳 모두 보기(검출이 많은 순)</button>' : '') : '') + '</section>';
    }
    if (!M.segAi || !segN) return '';
    return '<section class="hz9-sec hz9-tiles lk"><div class="hz9-sec-h"><h3>구간별 검출 현황</h3><p>' + segN + '구간 가운데 <b>' + M.segAi + '구간</b> 검출</p></div>' + mapHtml(M, true) +
      '<div class="hz9-lockrow">' + ico('lock') + '<span>어느 구간이 몇 % 검출됐는지는 ' + RPT + '에서 열립니다</span></div></section>';
  }

  /* ---------- 결과 그리기: 본문(빨간 형광펜 하나) · 옆 목록 ---------- */
  function sentHtml(M, i) {
    var s = M.sentences[i], ed = S.edits[i] != null, lv = ed ? 0 : lvOf(s), lk = s.lock && M.aiN > M.shown, cls = 'hz-s' + (lv > 0 ? ' ai' : '') + (lk ? ' lk' : '') + (ed ? ' ed' : '') + (S.sel === i ? ' pk' : '');
    var tip = s.lock ? '' : ed ? ' title="고친 문장 · 다시 검사하면 새로 판정합니다"' : lv > 0 ? ' title="AI 검출 문장' + (M.full ? ' · 눌러서 고쳐 쓰기' : '') + '"' : '';
    return '<span class="' + cls + '" data-i="' + i + '"' + tip + (M.full ? ' tabindex="' + (lv > 0 || ed ? 0 : -1) + '" role="button"' : '') + '>' + esc(ed ? S.edits[i] : s.t) + '</span>';
  }
  function runHtml(M, a, b) {   // 문장 a~b를 문단 · 줄 바꿈을 살려 그림
    var h = '', para = null;
    for (var i = a; i <= b && i < M.sentences.length; i++) {
      var s = M.sentences[i];
      if (para === null) { h += '<p data-para="' + s.para + '">'; para = s.para; }
      else if (s.para !== para) { h += '</p><p data-para="' + s.para + '">'; para = s.para; }
      else h += s.nl ? '<br>' : ' ';
      h += sentHtml(M, i);
    }
    return h ? h + '</p>' : '';
  }
  function segHead(g) { return '<div class="hz9-sh"><b>구간 ' + pad3(g.no) + '</b><em class="hz9-ai">AI 검출 ' + g.share + '%</em><span>' + n2(g.c) + '자 가운데 ' + n2(g.a) + '자 · ' + (g.share >= 50 ? '수정 권고' : '확인 권고') + '</span></div>'; }
  function docHtml(M) {
    var h = '';
    if (M.full && M.segs.length) {
      var last = -1;
      M.segs.forEach(function (g) { var a = Math.max(g.s, last + 1); if (a > g.e) return; h += '<div class="hz9-seg' + (g.ai ? ' ai' : '') + '" data-seg="' + g.no + '">' + (g.ai ? segHead(g) : '') + runHtml(M, a, g.e) + '</div>'; last = g.e; });
      if (last < M.sentences.length - 1) h += runHtml(M, last + 1, M.sentences.length - 1);
    } else h = runHtml(M, 0, M.sentences.length - 1);
    if (M.trunc) h += '<p class="hz7-fineprint">문장이 아주 많은 부분은 앞쪽 문장까지만 표시합니다. 작성률은 전체로 계산했습니다.</p>';
    return h;
  }
  function shortMsg() { return '<p class="hz9-none n">' + ico('info') + '<span>글이 짧아 판단하지 않았습니다. ' + J.SHORT + '자 이상 넣어 다시 검사해 주세요.</span></p>'; }
  function sideList(M) {
    if (M.band.key === 'short') return shortMsg();
    var items = [], tot = nAi(M);
    M.sentences.forEach(function (s, i) {
      if (S.edits[i] != null || lvOf(s) < 1) return;
      var cats = []; s.sig.forEach(function (g) { if (g.catKo && cats.indexOf(g.catKo) < 0) cats.push(g.catKo); });
      items.push('<button type="button" class="hz9-item" data-i="' + i + '"><span class="no">' + (i + 1) + '</span><span class="t">' + esc(s.t) + '</span><span class="m"><em class="hz9-ai">AI 검출</em>' + cats.slice(0, 2).map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</span></button>');
    });
    if (!M.full) { var gh = Math.max(0, Math.min(6, tot - M.shown)); for (var g = 0; g < gh; g++) items.push('<div class="hz9-item ghost" aria-hidden="true"><span class="no">00</span><span class="t">결제하면 볼 수 있는 검출 문장입니다. 결제하면 볼 수 있는 검출 문장입니다.</span><span class="m"><em class="hz9-ai">AI 검출</em></span></div>'); }
    if (!items.length) return '<p class="hz9-none">' + ico('check') + '<span>' + (Object.keys(S.edits).length ? '남은 AI 검출 문장이 없습니다. 고친 글을 다시 검사해 확인하세요.' : 'AI 검출 문장이 없습니다.') + '</span></p>';
    return '<p class="hz7-sideh">' + (M.full ? '누르면 그 문장을 고쳐 쓸 수 있습니다' : '미리 보기 ' + M.shown + '개 · 나머지 ' + Math.max(0, tot - M.shown) + '개는 토큰으로') + '</p>' + items.join('');
  }
  function sidePat(M) {
    if (M.band.key === 'short') return shortMsg();
    var cats = Object.keys(M.cats).map(function (k) { return M.cats[k]; }).filter(function (c) { return c.n; }).sort(function (a, b) { return b.n - a.n; });
    var h = cats.length ? '<div class="hz9-cats">' + cats.map(function (c) { return '<div class="hz9-cat"><b>' + esc(c.name) + '</b><em>' + c.n + '곳</em>' + (M.full && c.ex.length ? '<small>' + c.ex.map(function (x) { return '“' + esc(x) + '”'; }).join(' · ') + '</small>' : '') + '</div>'; }).join('') + '</div>' : '<p class="hz9-none">' + ico('check') + '<span>눈에 띄는 AI식 표현이 없습니다. 작성률은 문장 짜임과 말투 전체를 보고 계산합니다.</span></p>';
    if (!M.full && M.samples.length) h += '<p class="hz7-sideh">예시</p><div class="hz9-cats">' + M.samples.map(function (g) { return '<div class="hz9-cat"><b>' + esc(g.catKo) + '</b><small>“' + esc(g.t) + '” · ' + esc(whyOnly(g.why)) + '</small></div>'; }).join('') + '</div>';
    return h;
  }
  function sideHtml(M) {
    if (M.full && S.sel >= 0) return spHtml(M, S.sel);
    var nPat = Object.keys(M.cats).reduce(function (a, k) { return a + M.cats[k].n; }, 0);
    return '<div class="hz9-tabs" role="tablist"><button type="button" role="tab" data-side="ai" aria-selected="' + (S.side === 'ai') + '">검출 문장 <b>' + nAi(M) + '</b></button><button type="button" role="tab" data-side="pat" aria-selected="' + (S.side === 'pat') + '">AI 표현 <b>' + nPat + '</b></button></div>' +
      '<div class="hz7-pane">' + (S.side === 'pat' ? sidePat(M) : sideList(M)) + '</div>';
  }
  function legendHtml() { return '<div class="hz9-legend"><span><i class="ai"></i>AI 검출 문장</span><span><i></i>표시 없음</span></div>'; }
  function legendNote(M) { return '<p class="hz9-lnote">AI 검출 문장은 AI 점수 ' + J.MID + ' 이상이거나, 앞뒤 문장과 함께 본 구간 판정에서 AI로 검출된 문장입니다.' + (M && M.full ? ' 문장을 누르면 고쳐 쓸 수 있습니다.' : '') + '</p>'; }
  function reCost(t) { return isCr() ? chkCost(chunk(t).parts.filter(function (p) { return p; })) : 0; }   // 13.30 전체 검사 화면에서 다시 검사할 때 드는 토큰(이미 본 조각 · 600자 이하는 0)
  function editsBar() {
    var n = Object.keys(S.edits).length;
    if (!n) return '';
    var rc = reCost(buildText());
    return '<div class="hz7-edits">' + ico('check') + '<span>고친 문장 <b>' + n + '</b>개 · 다시 검사해야 판정과 결과상세내역서에 반영됩니다</span><span class="sp"></span><button class="btn btn-p btn-s" type="button" data-act="recheck">고친 글 다시 검사' + (rc ? ' · ' + tkw(rc) : '') + '</button><button class="btn btn-g btn-s" type="button" data-act="undoall">모두 되돌리기</button></div>';
  }
  function paidBar() {
    var P = S.paid; if (!P) return '';
    if (P.topup) return '<div class="hz8-paid">' + ico('check') + '<div><b>' + tk(P.added) + '토큰을 충전했습니다</b><span>남은 ' + tkw(P.left) + ' · 같은 코드를 그대로 씁니다' + (P.receipt ? ' · <a href="' + esc(P.receipt) + '" target="_blank" rel="noopener">영수증</a>' : '') + '</span></div></div>';
    return '<div class="hz8-paid">' + ico('check') + '<div><b>결제가 완료되었습니다 · ' + esc(P.name) + '</b><span>토큰 코드 <code>' + esc(P.code) + '</code>' + (P.mailed ? ' · ' + esc(P.to || '메일') + '로도 보냈습니다' : '') + (P.receipt ? ' · <a href="' + esc(P.receipt) + '" target="_blank" rel="noopener">영수증</a>' : '') + '</span></div></div>';
  }
  function renderRes(foc) {
    var M = S.res; if (!M) return;
    if (!M.full) { renderFree(); return; }   // 12.1 무료 맛보기는 간단한 화면으로
    var first = !M._seen, note = M.note || 'AI 작성률과 판정은 판별 모델과 정해진 판정 기준으로 계산한 추정값이며 증명으로 쓰지 않습니다.';
    M._seen = true;
    out.innerHTML = '<div class="hz7-res hz9 hz7-full">' + paidBar() + headHtml(M) + notesHtml(M) + nextHtml(M) + anaHtml(M) + tilesHtml(M) +
      '<section class="hz9-docsec"><div class="hz9-sec-h"><h3>문장별 검출 결과</h3>' + legendHtml() + '</div>' + legendNote(M) + editsBar() +
      '<div class="hz7-body"><div class="hz7-docw"><div class="hz7-doc" id="hzDoc">' + docHtml(M) + '</div></div>' +
      '<aside class="hz7-side" id="hzSide" aria-label="검출 문장과 AI 표현">' + sideHtml(M) + '</aside></div></section>' + actsHtml(M) +
      '<p class="hz7-fineprint">' + esc(note) + (/단정하지|판단하지/.test(note) ? '' : ' 결과만으로 다른 사람을 판단하지 마세요.') + '</p></div>';
    if (first) stat('검사 끝. ' + headOf(M.band) + (M.band.key === 'short' ? '' : ', AI 작성률 ' + M.rate + '퍼센트'));
    focusOne(foc);
  }
  /* 12.1 무료 결과: 판정 → AI로 보이는 문장 → ③ 다듬기 → (펼치면) 판정 근거와 자세한 분석. 수치는 서버가 낸 실제 값 그대로 */
  function renderFree() {
    var M = S.res, b = M.band, lockDoc = nAi(M) > M.shown, first = !M._seen, note = M.note || 'AI 작성률과 판정은 판별 모델과 정해진 판정 기준으로 계산한 추정값이며 증명으로 쓰지 않습니다.';
    M._seen = true;
    var vk = vkey(M);
    var head = '<section class="hz12-verdict ' + bandCls(vk) + '" aria-label="검사 결과">' + gauge(M.rate, b, { chars: M.chars, cls: bandCls(vk), head: headM(M) }) +
      '<div class="t"><h2 class="hz9-hl">' + stIco(vk) + '<span>' + esc(headM(M)) + '</span></h2><p class="hz9-sub">' + esc(subLine(M)) + '</p>' +
      (b.key === 'short' ? '' : '<p class="hz13-all">' + ico('check') + '<span>글 전체 ' + n2(M.total || M.chars) + '자를 무료로 검사했습니다' + (nAi(M) > M.shown ? ' · 가장 뚜렷한 문장 ' + M.shown + '개만 열어 두었어요' : '') + '</span></p>') + '</div></section>';
    var doc = b.key === 'short' ? shortMsg() : '<section class="hz12-doc"><div class="hz9-sec-h"><h3>' + (nAi(M) ? 'AI로 보이는 문장' : '검사한 글') + '</h3>' + legendHtml() + '</div>' +
      '<div class="hz7-docw' + (lockDoc ? ' lkd' : '') + '"><div class="hz7-doc" id="hzDoc" tabindex="0" role="region" aria-label="검사한 글">' + docHtml(M) + '</div>' + (lockDoc ? lockHtml(M) : '') + '</div></section>';
    var more = b.key === 'short' ? '' : '<details class="hz12-more"><summary>판정 근거와 자세한 분석</summary><div class="in"><div class="meta">' + chip(b) + '<span>검사 번호 ' + esc(M.cn || '-') + '</span></div>' + whyHtml(b) + scaleFor(M) + statsHtml(M) + anaHtml(M) + tilesHtml(M) + fullHtml(M) +
      '<p class="hz9-est">' + ico('info') + '<span>AI 작성률과 판정은 판별 모델로 계산한 추정값입니다. 증명으로 쓰지 말고, 결과만으로 글쓴이를 단정하지 마세요.</span></p></div></details>';
    out.innerHTML = '<div class="hz7-res hz9 hz12-res">' + paidBar() + head + notesHtml(M) + sigHtml(M) + doc + nextHtml(M) + detHtml(M) + more +
      '<p class="hz7-fineprint">' + esc(note) + (/단정하지|판단하지/.test(note) ? '' : ' 결과만으로 다른 사람을 판단하지 마세요.') + '</p></div>';
    if (first) stat('검사 끝. ' + headM(M) + (b.key === 'short' ? '' : ', AI 작성률 ' + M.rate + '퍼센트'));
    if (lockDoc) { var d0 = $('#hzDoc'), s0 = d0 && d0.querySelector('.hz-s.ai:not(.lk)'); if (s0) d0.scrollTop = Math.max(0, s0.offsetTop - d0.offsetTop - 48); }
  }
  function packFor(need) {   // 13.13 기본은 추천 칸(프로). 이 글에 모자라면 그 글을 덮는 칸, 그래도 모자라면 가장 큰 칸(작은 충전으로 이끌지 않음)
    var L = prods().slice().sort(function (a, b) { return a.cr - b.cr; }), best = L.filter(function (p) { return p.best; })[0] || L[Math.min(2, L.length - 1)] || PRODS[2];
    if (!(need > 0)) return best;   // 13.39(11.24) AIMarker 13.35 와 같게: 이 글에 드는 토큰을 알면 그 양 × 1.15 를 덮는 가장 작은 칸(짧은 글에 프로 39,900원이 먼저 뜨지 않게). 예전: best.cr >= need 면 늘 프로
    for (var i = 0; i < L.length; i++) if (L[i].cr >= need * 1.15) return L[i];
    return L[L.length - 1] || best;
  }
  function srcText() { return (S.res && S.res.src) || cur(); }
  function freeTaste(t) {   // 12.1 무료 맛보기로 보낼 글: 첫 문단. 한 문단짜리 글은 글 전체가 무료가 되지 않게 앞 두세 문장(400자까지)
    t = String(t || '');
    var ps = t.split(/\n{2,}/), p0 = ps[0] || '';
    if (ps.length > 1 && p0.length <= t.length * 0.5) return { text: t.slice(0, HUM_MAX), part: '첫 문단' };
    var ss = p0.match(/[^.!?。…]+[.!?。…]+["'”’)\]]*\s*|[^.!?。…]+$/g) || [p0], o = '';
    for (var i = 0; i < ss.length; i++) { if (o && (o + ss[i]).length > 400) break; o += ss[i]; if (o.length >= Math.min(400, p0.length * 0.4)) break; }
    o = o.trim();
    return o.length < p0.length ? { text: o, part: '앞부분' } : { text: t.slice(0, HUM_MAX), part: '첫 문단' };
  }
  function keepFile() { return !!(S.src && S.src.hasDoc && srcLike(cur())); }
  function outKind(t) {   // 13.23 내려받을 형식: 올린 확장자 그대로(.hwp · .hwpx · .docx 는 원본 위에, .pdf · .txt · .md 는 같은 형식의 새 파일), 붙여 넣은 글은 워드
    var s = S.src; if (!s || !srcLike(t)) return 'docx';
    return s.hasDoc ? s.kind : /^(pdf|txt|md)$/.test(s.kind) ? s.kind : 'docx';
  }
  function srcLike(t) {   // 이 글이 올린 파일에서 나온 글인지(고치거나 다듬었어도 문단을 맞출 만큼 비슷하면)
    var s = S.src; if (!s || !t) return false;
    if (t === s.text) return true;
    if (S.sl && S.sl.s === s && S.sl.t === t) return S.sl.v;   // 같은 글이면 다시 세지 않음
    var f = window.AMTextIn && AMTextIn.sim, v = !!(f && f(t, s.text) >= 0.6);
    S.sl = { s: s, t: t, v: v }; return v;
  }
  /* 13.2b 안전 판정인데 AI처럼 읽히는 표현(문체 신호)이 있으면: 판별 모델 결과 옆에 그 표현을 보여 줌(있는 신호만, 조작 없음) */
  function whyOnly(w) { var t = q2(w); var i = t.search(/[.!?]\s+/); return i > 0 ? t.slice(0, i + 1) : t; }   // 13.3 무료: 첫 문장(문제)만, 고칠 말은 토큰 결과에서
  function sigHtml(M) {
    if (M.band.key !== 'safe' || !M.sigN || M.full) return '';
    var cats = Object.keys(M.cats).map(function (k) { return M.cats[k]; }).filter(function (c) { return c.n > 0; }).sort(function (a, b) { return b.n - a.n; });
    var lv = M.style && M.style.levelKo ? 'AI식 문체 신호 ' + M.style.levelKo + (M.style.score != null ? '(' + M.style.score + ')' : '') : '';
    var ex = (M.samples || []).slice(0, 2).map(function (g) { return '<li><b>“' + esc(g.t) + '”</b><span>' + esc(whyOnly(g.why)) + '</span></li>'; }).join('');
    return '<section class="hz13-sig" aria-labelledby="hzSigT"><div class="h"><h3 id="hzSigT">AI처럼 읽히는 표현 <em>' + n2(M.sigN) + '곳</em></h3>' + (lv ? '<span class="lv">' + esc(lv) + '</span>' : '') + '</div>' +
      (cats.length ? '<p class="cats">' + cats.map(function (c) { return '<span>' + esc(c.name) + ' <b>' + n2(c.n) + '</b></span>'; }).join('') + '</p>' : '') +
      (ex ? '<ul class="ex">' + ex + '</ul>' : '') +
      '<p class="why">판별 모델은 AI 작성 패턴을 찾지 못했지만, 읽는 사람과 다른 검사기는 기준이 달라 이런 표현을 AI 글의 흔적으로 봅니다. 사람이 쓴 글이라도 마찬가지입니다.' + (M.sigN > 2 ? ' 나머지 ' + n2(M.sigN - Math.min(2, (M.samples || []).length)) + '곳의 위치와 바꿀 말은 휴머나이징 결과에서 열립니다.' : ' 바꿀 말은 휴머나이징 결과에서 열립니다.') + '</p></section>';
  }
  /* 12.1 ③ 자연스럽게 다듬기: 이 글에 드는 토큰과, 토큰이 없으면 모자라지 않는 가장 작은 충전 */
  function nextHtml(M) {
    var k = M.band.key; if (k === 'short') return '';
    var t = M.src || cur(), cost = humCost(chunk(t).parts), pk = packFor(cost), hot = k !== 'safe', n = nAi(M);
    var li = ['원문의 의미와 핵심 내용 유지', '개선 전후 AI 작성률 비교', '반복 개선으로 추가 감소 가능'];   // 2026.12.03 20:11 대표 표: 간결하게(예전 네 줄: 말투는 원문에 맞춰 … / 다듬기 전후 … / 반복 변환할수록 … / 여러 번 변환하여 …)   // 2026.11.22 대표: 셋째 줄(받는 파일 꼴)을 반복 변환 안내로, 한 줄 더
    var sig = !hot && M.sigN > 0;   // 13.2b 안전인데 AI처럼 읽히는 표현이 있을 때
    var title = hot ? '원문은 유지하고, AI 작성률은 낮추세요.' : sig ? 'AI처럼 읽히는 표현 ' + n2(M.sigN) + '곳을 자연스럽게 다듬어 드려요' : '지금은 손볼 곳이 거의 없어요';
    var sub = hot ? (n ? 'AI로 검출된 ' + n2(n) + '개 문장을 포함하여 ' : '') + '문서 전체의 AI 패턴을 개선합니다.' : sig ? '번역투, 빈말, 틀에 박힌 연결어를 사람 말투에 가깝게 바꾸고, 바꾸기 전후를 같은 기준으로 비교합니다. 사람이 쓴 글도 이런 표현 때문에 의심받을 수 있습니다.' : 'AI 작성 패턴도, AI처럼 읽히는 표현도 찾지 못했습니다. 그래도 말투와 흐름을 더 다듬고 싶다면 글 전체 휴머나이징을 할 수 있습니다.';
    var price;
    if (isCr()) price = crLeft() >= cost ? '남은 ' + tkw(crLeft()) + '에서 ' + tk(cost) + '토큰이 빠집니다.' : '남은 ' + tkw(crLeft()) + '으로는 모자라요. ' + (oldRate() ? '새로 충전한 토큰은 새 코드로 메일로 오고, 그 코드로 이어서 다듬습니다.' : '같은 코드에 충전하면 이어서 다듬습니다.');
    else if (S.pass) price = '이용권의 휴머나이징 횟수로 셉니다.';
    else price = '이 글 전체는 <b>' + tk(cost) + '토큰</b>이에요. ' + esc(pk.name) + ' ' + tk(pk.cr) + '토큰(' + n2(pk.price) + '원)' + (pk.cr >= cost ? '이면 다듬고 <b>' + tk(pk.cr - cost) + '토큰</b>이 남아 다음 글에도 씁니다.' : '에 모자라는 만큼은 같은 코드에 충전해 이어서 다듬습니다.') + ' 결제하면 바로 메일로 토큰 코드가 오고, 이 글은 이어서 다듬어 드립니다.';
    return '<section class="hz12-next ' + bandCls(k) + (hot ? ' hot' : sig ? ' sig' : ' calm') + '" aria-labelledby="hzNextT"><div class="l"><h3 id="hzNextT">' + (hot ? esc(title).replace('AI 작성률은 낮추세요.', '<span class="nb"><em>AI 작성률</em>은 낮추세요.</span>') : esc(title)) + '</h3><p class="sub">' + esc(sub) + '</p>' +
      '<ul>' + li.map(function (x) { return '<li>' + ico('check') + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul></div>' +
      (!M.full ? '<div class="r hzc">' + bothBtns(t) + '<p class="price"><span class="lead">개선된 문서는 바로 파일로 받을 수 있어요.</span>' + bothPrice(t, price) + '</p>' :   // 2026.12.03 한 번에 단추
      '<div class="r"><button class="btn btn-p btn-l" type="button" data-act="humall">' + ico('pen') + '<span>' + (S.pass ? '글 전체 휴머나이징 · ' + tk(cost) + '토큰' : '충전하고 글 전체 휴머나이징') + '</span></button><p class="price"><span class="lead">AI 작성률을 줄이고 원문의 의미는 유지합니다.</span>' + price + '</p>') +
      (S.pass ? '' : '<p class="hz44-safe">' + ico('lock') + '<span><b>성균관컨설팅 안전결제</b> · 회원가입 없이 · 카드 · 토스페이 · 계좌이체</span></p>') +   // 13.44(2026.11.26 대표 '운영사 · 안전결제는 적절한 위치에, 조잡하지 않게'): 토큰 코드가 없을 때 결제 단추 아래 한 줄
      (S.pass ? '' : '<button class="btn btn-g" type="button" data-act="humfree">' + freeTaste(t).part + ' 무료로 먼저 보기</button><button type="button" class="hz7-link" data-code data-intent="hum">토큰 코드가 있어요</button>') + (M.full ? rptHtml(M, t) : '') +
      '</div></section>';   // 2026.11.22 대표: 휴머나이징 단추 밑에 한 줄, '규정대로 밝히세요' 줄은 자리만 차지해 뺌
  }
  /* 2026.11.22 AIMarker 13.30 과 같게: 토큰 코드가 있으면 다듬기 칸 오른쪽 아래에 결과서 단추. 누르면 토큰이 빠지고 결과서(저장 창)가 바로 열림.
     메일로 보내지 않음(글을 서버에 남기지 않는 원칙). 이미 받은 결과서면 토큰 없이 다시 저장 */
  function rptHtml(M, t) {
    if (!S.pass) return '';
    /* 2026.11.22 대표: '결과서 받기'는 휴머나이징 뒤에 또 돈을 내라는 것처럼 보여 'AI 작성률 상세 진단'(선택 사항)으로. 빠지는 토큰은 그대로 적음 */
    if (M.full) return '<div class="rpt"><button class="btn btn-g btn-l" type="button" data-act="report">' + ico('file') + '<span>상세 결과서 다운로드</span></button><p class="price">이미 받은 상세 검사 결과라 토큰이 빠지지 않습니다.</p></div>';
    var rc = chkCost(chunk(t).parts.filter(function (p) { return p; }));
    return '<div class="rpt"><button class="btn btn-g btn-l" type="button" data-act="fullcheck" data-pdf>' + ico('file') + '<span>AI 작성률 상세 진단' + (isCr() && rc ? ' · ' + tk(rc) + '토큰' : '') + '</span></button>' +
      '<p class="price"><span class="lead">AI 작성 구간을 상세히 확인하세요. (선택 사항)</span>' + (isCr() ? (rc ? '남은 토큰에서 ' + tk(rc) + '토큰이 빠집니다.' : '600자 이하 글이라 토큰이 빠지지 않습니다.') : '') + '</p></div>';
  }
  function fullHtml(M) {   // 무료: 모든 문장의 위치와 이유 · 구간별 분석 · 결과상세내역서는 토큰으로(전체 검사)
    if (M.full) return '';
    var t = M.src || '', c = chkCost(chunk(t).parts.filter(function (p) { return p; }));
    if (S.pass) return '<div class="hz12-fullc">' + ico('lock') + '<p><b>모든 AI 검출 문장의 위치와 이유, 구간별 분석, 결과상세내역서(PDF)</b><span>' + (c ? '이 글 ' + RPT + '는 ' + tkw(c) + '이며, 누를 때만 남은 토큰에서 빠집니다.' : '이 글은 600자 이하라 결과서에서 토큰이 빠지지 않습니다.') + ' 이 화면에서 바로 열립니다.</span></p><button class="btn btn-g btn-s" type="button" data-act="fullcheck">' + RPT + ' 받기' + (isCr() && c ? ' · ' + tkw(c) : '') + '</button></div>';   // 13.30 토큰 코드가 있으면 단추에 토큰 숫자
    return '<div class="hz12-fullc">' + ico('lock') + '<p><b>모든 AI 검출 문장의 위치와 이유, 구간별 분석, 결과상세내역서(PDF)</b><span>' + (c ? '이 글 ' + RPT + '는 ' + tkw(c) + '입니다.' : '이 글은 600자 이하라 토큰이 남아 있으면 결과서에서 빠지지 않습니다.') + ' 토큰이 있으면 이 화면에서 바로 열립니다.</span></p><button class="btn btn-g btn-s" type="button" data-act="fullcheck">' + RPT + ' 받기</button></div>';
  }
  function focusOne(L) {   // 다시 그린 뒤 키보드 위치를 이어 줌
    [].concat(L || []).some(function (q) { var el = q && out.querySelector(q); if (!el) return false; try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } return true; });
  }
  function lockHtml(M) {
    var rest = Math.max(0, nAi(M) - M.shown), c = S.pass ? chkCost(chunk(M.src || '').parts.filter(function (p) { return p; })) : 0;
    return '<div class="hz7-lock"><span class="lk">' + ico('lock') + '</span><h3>AI로 보이는 문장이 ' + n2(rest) + '개 더 있어요</h3><p>' + (S.pass && !M.full ? '아래 ‘AI 작성률 낮추기’로 이 문장들까지 함께 개선합니다.' : '아래 ‘글 전체 휴머나이징’으로 이 문장들까지 함께 다듬어 드립니다.') + '</p>' +
      (S.pass ? '<button type="button" class="hz7-link" data-act="fullcheck">' + RPT + ' 보기' + (isCr() && c ? ' · ' + tkw(c) : '') + '</button>' : '') + '</div>';   // 13.30 토큰 코드가 있으면 전체 검사도 여기서(토큰 숫자와 함께)
  }
  function actsHtml(M) {   // 토큰 결과의 아래 단추(무료는 ③ 다듬기 칸에)
    if (!M.full) return '';
    return '<div class="hz7-acts">' + (M.band.key === 'short' ? '' : '<button class="btn btn-p" type="button" data-act="report">' + ico('file') + '<span>결과확인서 PDF 다운로드</span></button>') + '<button class="btn btn-g" type="button" data-act="hum">휴머나이징</button><button class="btn btn-g" type="button" data-act="recheck">다시 검사' + (function () { var rc = reCost(cur()); return rc ? ' · ' + tkw(rc) : ''; })() + '</button></div>';
  }
  function stamp(d) { d = d || new Date(); var p = function (x) { return ('0' + x).slice(-2); }; return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

  /* ---------- 문장 고쳐 쓰기 ---------- */
  function spHtml(M, i) {
    var s = M.sentences[i], ed = S.edits[i] != null, cur = ed ? S.edits[i] : s.t, lv = lvOf(s);
    var st = ed ? '<em class="hz9-ed">고친 문장</em>' : lv > 0 ? '<em class="hz9-ai">AI 검출</em>' : '<em class="hz9-no">표시 없음</em>';
    var why = s.sig.length ? s.sig.slice(0, 5).map(function (g) { return '<li><b>' + esc(g.catKo || 'AI 패턴') + '</b><span>“' + esc(g.t) + '” · ' + esc(q2(g.why)) + '</span></li>'; }).join('') :
      '<li><span>' + (lv >= 2 ? '눈에 띄는 표현보다 문장 짜임과 말투, 앞뒤 흐름이 AI 글과 비슷합니다. 내 경험이나 구체적인 예를 더하면 달라집니다.' : lv === 1 ? '이 문장만 보면 AI 점수가 기준(' + J.MID + ')보다 낮지만, 앞뒤 문장과 함께 본 구간 판정에서 AI로 검출되었습니다. 앞뒤 검출 문장부터 고치면 같이 내려갈 수 있습니다.' : 'AI 글 패턴이 거의 보이지 않는 문장입니다.') + '</span></li>';
    return '<div class="hz7-sp" id="hzSp"><div class="hz7-sp-top"><button type="button" class="hz9-back" data-act="back">' + ico('back') + '<span>목록으로</span></button><span class="no">' + (i + 1) + '번째 문장</span>' + st + (s.p != null ? '<span class="sc">AI 점수 <b>' + s.p + '</b></span>' : '') + '</div>' +
      '<blockquote>' + esc(cur) + '</blockquote><h4>' + (lv > 0 ? '왜 검출됐나요' : '판별 결과') + '</h4><ul class="why">' + why + '</ul>' +
      '<h4>고쳐 쓰기</h4><div class="row"><button class="btn btn-g btn-s" type="button" data-act="help">도우미 제안 받기</button>' + (S.ps && (!S.ps.credit || S.ps.cr > 0) ? '<button class="btn btn-g btn-s" type="button" data-act="alts">다시 쓴 문장 후보 2개</button>' : '') + '</div><div id="hzSug"></div>' +
      '<textarea id="hzSent" aria-label="고쳐 쓸 문장">' + esc(cur) + '</textarea>' +
      '<div class="hz7-tips"><button type="button" data-tip="[직접 겪은 일 한 줄]">+ 내 경험</button><button type="button" data-tip="[숫자 · 장소 · 날짜]">+ 구체적인 사실</button><button type="button" data-tip="[내 생각과 그 이유]">+ 내 생각</button></div>' +
      '<div class="row"><button class="btn btn-p btn-s" type="button" data-act="apply">이 문장 바꾸기</button>' + (ed ? '<button class="btn btn-g btn-s" type="button" data-act="undo">원래대로</button>' : '') + '</div>' +
      '<p class="hz7-fineprint">대괄호 [ ] 안은 내 말로 채워 넣으세요. 없는 경험이나 사실은 지어내지 마세요. 바꾼 문장은 다시 검사하면 새로 판정합니다.</p></div>';
  }
  function pick(i, far) {
    var M = S.res; if (!M || !M.full) return;
    S.sel = i; renderRes(['#hzSp .hz9-back']);
    var sp = $('#hzSp'); if (sp && window.innerWidth <= 1000) sp.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    else if (far) { var ds = $('.hz9-docsec'); if (ds) ds.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); }
    var span = $('#hzDoc [data-i="' + i + '"]'); if (span && window.innerWidth > 1000) { var d = $('#hzDoc'), top = span.offsetTop - d.offsetTop; if (top < d.scrollTop || top > d.scrollTop + d.clientHeight - 40) d.scrollTop = Math.max(0, top - 80); }
  }
  function goSeg(no) {   // 구간 타일 · 지도에서 본문 그 구간으로
    var g = $('#hzDoc [data-seg="' + no + '"]'), dd = $('#hzDoc'); if (!g || !dd) return;
    dd.scrollTop = Math.max(0, g.offsetTop - dd.offsetTop - 8); g.classList.remove('flash'); void g.offsetWidth; g.classList.add('flash'); setTimeout(function () { g.classList.remove('flash'); }, 1200);
    var ds = $('.hz9-docsec') || dd; try { var r = ds.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight * .5) ds.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (eS) { /* 그대로 */ }
  }
  function buildText() {
    var M = S.res, s0 = '', para = -1;
    M.sentences.forEach(function (s, i) { var t = S.edits[i] != null ? S.edits[i] : s.t; if (i) s0 += s.para !== para ? '\n\n' : (s.nl ? '\n' : ' '); para = s.para; s0 += t; });
    return s0;
  }
  out.addEventListener('click', function (e) {
    var M = S.res;
    var sp = e.target.closest('.hz-s[data-i]'); if (sp && M && M.full) { pick(+sp.getAttribute('data-i')); return; }
    var it = e.target.closest('.hz9-item[data-i], .hz9-go[data-i]'); if (it) { pick(+it.getAttribute('data-i'), it.classList.contains('hz9-go')); return; }
    var sd = e.target.closest('[data-side]'); if (sd) { S.side = sd.getAttribute('data-side'); $('#hzSide').innerHTML = sideHtml(M); focusOne('#hzSide [data-side="' + S.side + '"]'); return; }
    var at = e.target.closest('[data-allt]'); if (at) { S.allT = true; out.querySelectorAll('.hz9-tl .hz9-t[hidden]').forEach(function (x) { x.hidden = false; }); var nx = at.previousElementSibling && at.previousElementSibling.querySelector('.hz9-t:nth-child(9)'); at.remove(); if (nx) nx.focus(); return; }
    var tl = e.target.closest('.hz9-t[data-seg], .hz9-map [data-seg], .hz9-go[data-seg]'); if (tl) { goSeg(tl.getAttribute('data-seg')); return; }
    var tp = e.target.closest('[data-tip]'); if (tp) { var x = $('#hzSent'); if (x) { var a = x.selectionStart || x.value.length; x.value = x.value.slice(0, a) + ' ' + tp.getAttribute('data-tip') + ' ' + x.value.slice(a); x.focus(); } return; }
    var ag = e.target.closest('[data-again]'); if (ag) { if (S.retry) S.retry(true); return; }
    var rd = e.target.closest('[data-redo]'); if (rd) { var f = S.redo; S.redo = null; if (f) f(); return; }
    var cb = e.target.closest('[data-cand]'); if (cb) { var y = $('#hzSent'); if (y) { y.value = cb.getAttribute('data-cand'); y.focus(); } return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'back') { var pv = S.sel; S.sel = -1; renderRes(['#hzSide .hz9-item[data-i="' + pv + '"]', '#hzDoc [data-i="' + pv + '"]', '#hzSide [data-side]']); return; }
    if (act === 'apply') { var v = ($('#hzSent').value || '').replace(/\s+/g, ' ').trim(); if (!v) return; if (/\[[^\]]*\]/.test(v)) { sugMsg('대괄호 [ ] 안을 내 말로 채운 뒤 바꿔 주세요.'); return; } if (v === M.sentences[S.sel].t) delete S.edits[S.sel]; else S.edits[S.sel] = v; ta.value = buildText(); count(); renderRes(['[data-act="recheck"]', '#hzSp .hz9-back']); return; }
    if (act === 'undo') { delete S.edits[S.sel]; ta.value = buildText(); count(); renderRes(['#hzSent']); return; }
    if (act === 'undoall') { S.edits = {}; S.sel = -1; ta.value = M.src; count(); renderRes(['#hzSide .hz9-item', '#hzSide [data-side]']); return; }
    if (act === 'recheck') { check(Object.keys(S.edits).length ? buildText() : ta.value, { paid: !!(M && M.full) }); return; }   // 13.30 전체 검사 화면에서만 전체 검사로(단추에 토큰 숫자)
    if (act === 'help') { helper(); return; }
    if (act === 'alts') { alts(); return; }
    if (act === 'report') { pdfGet(false); return; }   // 2026.12.02 밤: 인쇄 창 대신 PDF 파일(못 받으면 인쇄 창)
    if (act === 'pick') { if (fileIn) fileIn.click(); return; }   // 13.24 빈 글 안내의 '파일 올리기'
    if (act === 'humall') { startHum(); return; }
    if (act === 'humboth') { bothStart(); return; }   // 2026.12.03 휴머나이징 + 상세 결과서 한 번에
    if (act === 'humfree') { setStep(3); pro(false, true); return; }
    if (act === 'fullcheck') { S.wantPdf = b.hasAttribute('data-pdf'); var ft = S.fullT; S.fullT = null; fullCheck(ft); return; }   // 다듬기 칸의 결과서 단추면 받은 뒤 바로 저장 창
    if (act === 'getfile') { getFile(b.getAttribute('data-kind')); return; }
    if (act === 'fix' || act === 'pro' || act === 'hum') { hum(); return; }
    if (act === 'proagain') { S.variant = (S.variant || 0) + 1; hum(true); return; }
    if (act === 'more' && S.fx) { moreFix(); return; }   // 11.23 '더 줄이기'
    if (act === 'fxcert' && S.fx) { fxCert(); return; }   // 2026.12.02 23:1x '상세 결과서 다운로드'
    if (act === 'usefix' && S.fx) { useFix(); return; }
    if (act === 'copyfix' && S.fx) { if (AM.copy) AM.copy(S.fx.text, b); else if (navigator.clipboard) navigator.clipboard.writeText(S.fx.text); return; }
    if (act === 'backres' && S.res) { if (HV.cur === 'fx' && history.state && history.state.hz === 'fx') { history.back(); return; } S.fxLast = S.fx; S.fx = null; renderRes(); setStep(2); return; }
  });
  out.addEventListener('keydown', function (e) {
    var t = e.target; if (!t || !t.matches) return;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches('.hz-s[data-i]')) { e.preventDefault(); pick(+t.getAttribute('data-i')); return; }
    if (t.getAttribute('role') === 'tab' && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {   // 탭은 화살표로
      var L = [].slice.call(t.parentNode.querySelectorAll('[role="tab"]')), i = L.indexOf(t), j = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length;
      e.preventDefault(); var nx = L[j], key = nx.hasAttribute('data-side') ? '[data-side="' + nx.getAttribute('data-side') + '"]' : '[data-fv="' + nx.getAttribute('data-fv') + '"]';
      nx.click(); focusOne(key);
    }
  });
  function sugMsg(m) { var g = $('#hzSug'); if (g) g.innerHTML = '<p class="wait">' + esc(m) + '</p>'; }
  function helper() {
    var cur = ($('#hzSent').value || '').trim(); if (!cur) return;
    if (cur.length > HELP_MAX) return sugMsg('도우미는 ' + HELP_MAX + '자까지의 문장에 씁니다.');
    sugMsg('바꿀 표현을 찾는 중…');
    call('am.style', { text: cur, mode: 'fix', tone: toneFor(), pass: S.pass }, 40000).then(function (r) {
      if (!r.text || r.text === cur) return sugMsg('이 문장에서 자동으로 바꿀 표현을 찾지 못했습니다. 아래 단추로 내 경험이나 사실, 생각을 더해 직접 고쳐 보세요.');
      var g = $('#hzSug'); if (!g) return;
      g.innerHTML = '<div class="hz7-cand"><button type="button" data-cand="' + esc(r.text) + '">' + esc(r.text) + '<small>도우미 제안 · 눌러서 넣기</small></button></div>' + ((r.applied || []).length ? '<ul>' + r.applied.slice(0, 4).map(function (a) { return '<li><b>' + esc(a.why || CAT[a.cat] || '바꾼 표현') + '</b>' + (a.from ? '<s>' + esc(a.from) + '</s> → ' : '') + esc(a.to || '(뺌)') + '</li>'; }).join('') + '</ul>' : '');
    }).catch(function (e) { sugMsg((e && e.message) || '도우미가 답하지 않았습니다. 잠시 뒤 다시 시도해 주세요.'); });
  }
  function alts() {
    var cur = ($('#hzSent').value || '').trim(); if (!cur) return;
    if (cur.length > HELP_MAX) return sugMsg('문장 후보는 ' + HELP_MAX + '자까지의 문장에 씁니다.');
    sugMsg('다시 쓰는 중…');
    call('am.humanize', { text: cur, alts: 1, tone: toneFor(), pass: S.pass }, 90000).then(function (r) {
      var g = $('#hzSug'); if (!g) return;
      if (!(r.alts || []).length) return sugMsg('이 문장에서 다르게 쓸 곳을 찾지 못했습니다. 아래 단추로 내 경험이나 사실, 생각을 더해 직접 고쳐 보세요.');
      g.innerHTML = '<div class="hz7-cand">' + (r.alts || []).map(function (a) { return '<button type="button" data-cand="' + esc(a.text) + '">' + esc(a.text) + '<small>' + (a.missing && a.missing.length ? '원문의 ' + esc(a.missing.join(', ')) + josa(a.missing[a.missing.length - 1], '이', '가') + ' 빠졌습니다. 원문과 대조하세요.' : '후보 · 눌러서 넣은 뒤 내 말로 고치세요') + '</small></button>'; }).join('') + '</div>';
    }).catch(function (e) { sugMsg((e && e.message) || '후보를 받지 못했습니다.'); });
  }

  /* ---------- 휴머나이징(기본 엔진 fix · 고급 엔진 pro, 화면에는 하나로) ---------- */
  function bandBefore(t) { return S.res && S.res.src === t && !S.res.cut && S.res.band ? S.res.band : null; }   // 같은 글을 먼저 검사했으면 그 판정
  function fix() {
    var t = Object.keys(S.edits).length && S.res ? buildText() : cur();
    if (!need(t) || S.busy) return;
    var full = !!S.pass;
    if (full && t.length > PAID_MAX) { out.innerHTML = '<div class="hz7-err">한 번에 20만 자까지 바꿉니다.</div>'; return; }
    var C0 = chunk(t), C = full ? C0 : { parts: [C0.parts[0]], seps: [] }, JF = full ? jobFor('f', t, 0) : null;   // 13.42
    if (full && isCr() && !JF.cont) { var needF = C.parts.reduce(function (a, p) { return a + (p.length <= HELP_MAX ? 0 : costOf('unit', p.length)); }, 0); if (needF > crLeft()) { out.innerHTML = lowHtml('AI 휴머나이징', t.length, needF, ''); return; } }
    else if (full && S.ps && C.parts.length > S.ps.left) { out.innerHTML = '<div class="hz7-err"><b>남은 횟수가 모자라요</b><span>' + (C.parts.length > 1 ? '이 글은 6,000자씩 ' + C.parts.length + '번으로 나눠 바꿔 이용권 ' + C.parts.length + '회가 필요합니다.' : '이 글을 바꾸려면 이용권 1회가 필요합니다.') + ' 지금 남은 횟수는 ' + S.ps.left + '회입니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="best">토큰 충전</button></div></div>'; return; }
    setBusy(true); prog(HUM_L, 0, C.parts.length, HUM_SUB, '언어적 특성과 문맥 구조를 기반으로 정밀 최적화를 수행하고 있습니다.'); runShow('fx');
    var tn = (JF && JF.tn) || tone(), doneF = JF ? Object.keys(JF.done).length : 0;
    par(C.parts, function (part, i) {
      if (JF && JF.done[i]) return Promise.resolve(JF.done[i]);   // 13.42 이미 받은 조각
      return call('am.style', { text: part, mode: 'fix', tone: tn, pass: full ? S.pass : '' }, 120000, JF ? JF.id + '.' + i : '').then(function (r) { if (r.toneUsed && tn === 'auto') { tn = r.toneUsed; S.toneUsed = r.toneUsed; if (JF) JF.tn = r.toneUsed; } if (JF) JF.done[i] = r; prog(HUM_L, ++doneF, C.parts.length); return r; });
    }, function () { return tn !== 'auto'; })
      .then(function (rs) {
        if (JF) JF.ok = true;
        if (!rs.every(function (r) { return r.full; })) { S.fx = { free: true, changes: rs[0].changes || 0, samples: rs[0].fixSamples || [], cut: C0.parts.length > 1, total: t.length }; renderFixFree(); toOut(); return; }
        var text = rs.map(function (r, i) { return (i ? C.seps[i - 1] : '') + r.text; }).join(''), applied = [], left = [], miss = [], tot = 0;
        rs.forEach(function (r) { applied = applied.concat(r.applied || []); left = left.concat(r.left || []); if (r.facts) { tot += r.facts.total || 0; (r.facts.missing || []).forEach(function (x) { if (miss.indexOf(x) < 0) miss.push(x); }); } });
        var before = { chars: 0, ai: 0 }; rs.forEach(function (r) { if (r.ai) { before.chars += r.ai.chars || 0; before.ai += r.ai.aiChars || 0; } });
        return merge(rs.map(function (r) { return { aiAfter: r.aiAfter, left: r.left }; }), true, text).then(function (A) {
          var tnote = ''; rs.forEach(function (r) { if (r.toneNote && !tnote) tnote = r.toneNote; });
          A.src = text; S.fx = { kind: 'fix', fallback: S.fallback || false, src: t, text: text, applied: applied, left: left, facts: { total: tot, missing: miss }, beforeRate: before.chars ? Math.round(before.ai / before.chars * 100) : 0, beforeBand: bandBefore(t), after: A, toneNote: tnote };
          try { if (window.AMKeep) AMKeep.save(S.fx, S.src); } catch (eK) { /* 그대로 */ } renderFix(); toOut(); autoFile(); bothDone();
        });
      }).catch(function (e) { if (JF) { JF.fail = true; S.contN = Object.keys(JF.done).length; } fail(e, null, fix); }).then(function () { setBusy(false); });
  }
  function pro(again, free) {
    if (!S.proReady) return;
    var t = Object.keys(S.edits).length && S.res ? buildText() : cur();
    if (!need(t) || S.busy) return;
    if (again !== true) S.variant = 0;
    if (!S.pass || free) {   // 무료 맛보기: 첫 문단만(토큰이 모자랄 때도 고를 수 있음)
      var FT = freeTaste(t);
      setBusy(true); prog(FT.part + '의 AI 작성률을 낮추는 중입니다.', 0, 1, HUM_SUB); runShow('fx');
      call('am.humanize', { text: FT.text, tone: tone() }, 60000).then(function (r) { S.fx = { kind: 'proFree', part: FT.part, src: r.src, text: r.text, total: t.length, shown: r.shown, changes: r.changes, samples: r.samples || [], tone: r.tone, toneNote: r.toneNote || '', taste: r.taste || null }; renderProFree(); toOut(); })
        .catch(function (e) { fail(e, null, function () { pro(); }); }).then(function () { setBusy(false); });
      return;
    }
    if (t.length > PAID_MAX) { out.innerHTML = '<div class="hz7-err">한 번에 20만 자까지 휴머나이징합니다.</div>'; return; }
    var st = S.moreT != null && t === S.moreT;   // 2026.12.04 '더 줄이기'로 넣은 글을 고치지 않고 돌릴 때만
    var C = chunk(t), J = jobFor('h', t, S.variant), todo = C.parts.filter(function (p, i) { return !J.done[i]; });   // 13.42 실패한 작업을 이어서 하면 끝난 조각은 그대로(서버도 같은 조각은 한 번만 뺌)
    if (isCr()) { if (!J.cont && humCost(todo) > crLeft()) { out.innerHTML = lowHtml('AI 휴머나이징', t.length, humCost(todo), '첫 문단 무료로 보기'); S.retry = function () { pro(false, true); }; return; } }
    else if (S.ps && todo.length > S.ps.proLeft) { out.innerHTML = '<div class="hz7-err"><b>휴머나이징 횟수가 모자라요</b><span>' + (C.parts.length > 1 ? '이 글은 6,000자씩 ' + C.parts.length + '번으로 나눠 바꿔 휴머나이징 ' + C.parts.length + '회가 필요합니다.' : '이 글을 바꾸려면 휴머나이징 1회가 필요합니다.') + ' 남은 휴머나이징은 ' + S.ps.proLeft + '회입니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="best">토큰 충전</button></div></div>'; return; }
    setBusy(true); prog(HUM_L, C.parts.length - todo.length, C.parts.length, HUM_SUB, '언어적 특성과 문맥 구조를 기반으로 정밀 최적화를 수행하고 있습니다.'); runShow('fx');
    var tn = J.tn || tone(), doneH = C.parts.length - todo.length; if (J.tn) S.toneUsed = J.tn;
    par(C.parts, function (part, i) {
      if (J.done[i]) return Promise.resolve(J.done[i]);   // 13.42 이미 받은 조각
      var dq = { text: part, tone: tn, variant: S.variant, pass: S.pass }; if (st) dq.strong = 1;
      return call('am.humanize', dq, 150000, J.id + '.' + i).then(function (r) { if (tn === 'auto' && r.tone) { tn = r.tone; S.toneUsed = r.tone; J.tn = r.tone; } J.done[i] = r; prog(HUM_L, ++doneH, C.parts.length); return r; });
    }, function () { return tn !== 'auto'; })
      .then(function (rs) {
        J.ok = true;
        var text = rs.map(function (r, i) { return (i ? C.seps[i - 1] : '') + r.text; }).join(''), applied = [], miss = [], tot = 0, bc = 0, ba = 0, tmiss = 0, tnote = '';
        rs.forEach(function (r) { applied = applied.concat(r.applied || []); if (r.facts) { tot += r.facts.total || 0; (r.facts.missing || []).forEach(function (x) { if (miss.indexOf(x) < 0) miss.push(x); }); } if (r.ai) { bc += r.ai.chars || 0; ba += r.ai.aiChars || 0; } if (r.stats && r.stats.toneMiss) tmiss += r.stats.toneMiss; if (r.toneNote && !tnote) tnote = r.toneNote; });
        return merge(rs.map(function (r) { return { aiAfter: r.aiAfter }; }), true, text).then(function (A) {
          A.src = text; S.fx = { kind: 'pro', src: t, text: text, applied: applied, left: [], facts: { total: tot, missing: miss }, beforeRate: bc ? Math.round(ba / bc * 100) : 0, beforeBand: bandBefore(t), after: A, tone: tn, variant: S.variant, toneMiss: tmiss, toneNote: tnote };
          try { if (window.AMKeep) AMKeep.save(S.fx, S.src); } catch (eK) { /* 그대로 */ } renderFix(); toOut(); autoFile(); bothDone();
        });
      }).catch(function (e) { S.both = 0; J.fail = true; S.contN = Object.keys(J.done).length; fail(e, null, function () { pro(true); }); }).then(function () { setBusy(false); });
  }
  /* 12.1 ③ 글 전체 휴머나이징: 토큰이 있으면 바로, 없으면 이 글에 맞는 충전 창(코드를 넣거나 결제하고 오면 이어서) */
  function startHum() {
    var t = Object.keys(S.edits).length && S.res ? buildText() : cur();
    if (!need(t) || S.busy) return;
    setStep(3);
    if (S.pass) { S.intent = ''; hum(); return; }
    var cost = humCost(chunk(t).parts);
    S.intent = 'hum'; ssset('am_hz_intent', { act: 'hum', at: Date.now() }); jobSave('hum', t);
    openBuy(packFor(cost).id, null, { need: cost, len: t.length, what: 'AI 휴머나이징' });
  }
  function fullCheck(t0, fresh) {   // 13.30 토큰 코드가 있으면 전체 검사(토큰)를 바로, 없으면 충전 창(결제하고 오면 이어서 전체 검사)
    var t = t0 || srcText();
    if (!need(t) || S.busy) return;
    if (S.pass) { S.intent = ''; check(t, { paid: true, fresh: !!fresh, fix: fresh === 'fix' }); return; }   // 2026.12.03 fresh: 개선한 글의 상세 결과서(저장해 둔 판정 대신 토큰으로 새로)
    var c = chkCost(chunk(t).parts, fresh);
    S.intent = 'check'; ssset('am_hz_intent', { act: 'check', at: Date.now() }); jobSave('check', t);
    openBuy(packFor(c + humCost(chunk(t).parts)).id, null, { need: c, len: t.length, what: RPT });
  }
  /* 13.13 하던 일 맡겨 두기: 충전하러 가는 동안 글(20만 자까지)과 올린 파일을 이 브라우저에만 24시간 보관(서버로 보내지 않음).
     코드가 들어오면(메일 단추로 연 새 창 ?pass= 또는 이 창의 코드 넣기) 한 창에서만 이어서 함. 끝나거나 24시간이 지나면 지움 */
  var JOB = 'am_hz_job', JOB_RUN = 'am_hz_job_run', JOB_TTL = 864e5;
  function lget(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lset(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function idb(mode, fn) {
    return new Promise(function (ok) {
      try {
        var rq = indexedDB.open('am_hz', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('f'); };
        rq.onerror = function () { ok(null); };
        rq.onsuccess = function () { try { var db = rq.result, tx = db.transaction('f', mode), st = tx.objectStore('f'), r = fn(st); tx.oncomplete = function () { db.close(); ok(r && 'result' in r ? r.result : true); }; tx.onerror = function () { db.close(); ok(null); }; } catch (e2) { ok(null); } };
      } catch (e) { ok(null); }
    });
  }
  function jobSave(act, t) {
    var s = S.src && srcLike(t) ? S.src : null;
    var j = { id: 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), act: act, at: Date.now(), text: String(t || '').slice(0, PAID_MAX),
      src: s ? { name: s.name, kind: s.kind, kindKo: s.kindKo, chars: s.chars, cut: s.cut, cutAt: s.cutAt, hasDoc: s.hasDoc, pdf: !!s.pdf, text: s.text, file: !!s.file } : null };
    S.job = j;
    if (!lset(JOB, j)) { j.text = ''; lset(JOB, Object.assign({}, j, { src: null })); }   // 저장 칸이 모자라면 할 일만(글은 이 창에)
    if (s && s.file) idb('readwrite', function (st) { return st.put(s.file, 'job'); });
    else idb('readwrite', function (st) { return st.delete('job'); });
    return j;
  }
  function jobGet() { var j = lget(JOB); if (j && j.id && Date.now() - (j.at || 0) < JOB_TTL) return j; if (j) jobDrop(); return null; }
  function jobDrop() { lset(JOB, null); S.job = null; idb('readwrite', function (st) { return st.delete('job'); }); }
  function jobClaim(j) {   // 두 창이 같이 돌려 토큰이 두 번 빠지지 않게: 먼저 잡은 창만(10분 안)
    var c = lget(JOB_RUN), now = Date.now();
    if (c && c.id === j.id && c.tab !== TAB && now - (c.at || 0) < 6e5) return false;
    lset(JOB_RUN, { id: j.id, tab: TAB, at: now });
    c = lget(JOB_RUN); return !c || c.tab === TAB;
  }
  function jobLoad(j) {   // 이 창에 그 글이 없으면 맡겨 둔 글과 파일을 다시 놓음
    var have = cur();
    if (j.text && have !== j.text && !(S.src && S.src.text === j.text)) {
      collapse(false); ta.value = j.text; S.res = null; S.fx = null; S.edits = {}; out.innerHTML = '';
      S.src = j.src ? { name: j.src.name, kind: j.src.kind, kindKo: j.src.kindKo, chars: j.src.chars, cut: j.src.cut, cutAt: j.src.cutAt, hasDoc: j.src.hasDoc, pdf: j.src.pdf, text: j.src.text, file: null, edited: false } : null;
      if (S.src) S.docName = S.src.name;
      renderChip(); count();
    }
    if (S.src && j.src && j.src.file && !S.src.file) return idb('readonly', function (st) { return st.get('job'); }).then(function (f) { if (f && S.src) S.src.file = f; else if (S.src) S.src.hasDoc = false; });
    return Promise.resolve();
  }
  function resumeJob() {   // 코드가 들어온 창에서: 맡겨 둔 일이 있으면 이어서
    var j = jobGet(); if (!j || !S.pass) return false;
    var mine = !!(S.job && S.job.id === j.id), here = cur();
    if (!mine && here.replace(/\s+/g, '') && here !== j.text) return false;   // 이 창에 다른 글이 있으면 그 글이 먼저(맡겨 둔 일은 그대로 둠)
    if (!jobClaim(j)) { stat('다른 창에서 이어서 하고 있습니다'); return false; }
    S.intent = ''; ssset('am_hz_intent', null);
    jobLoad(j).then(function () {
      if (!cur().replace(/\s+/g, '')) { jobDrop(); return; }
      var go = function () { jobDrop(); if (j.act === 'hum') { setStep(3); S.okHum = true; try { hum(); } finally { S.okHum = false; } } else if (j.act === 'both') bothResume(cur()); else check(cur(), { ok: true, paid: true }); };
      if (S.ps || !S.psP) go(); else S.psP.then(go, go);
    });
    return true;
  }
  window.addEventListener('storage', function (e) {   // 다른 창(메일 단추로 연 창 · 코드 넣기)에서 코드가 들어오면 이 창도 같은 코드로
    if (e.key !== 'am_pass' || !e.newValue || e.newValue === S.pass) return;
    S.pass = e.newValue; S.ps = null; S.cache = {}; S.passMsg = '';
    S.psP = call('am.pass', { pass: S.pass }, 20000).then(function (r) { S.ps = r.pass; renderPass(); count(); }).catch(function () { renderPass(); });
    renderPass(); count();
    setTimeout(function () {   // 그 창이 하던 일을 잡지 않았으면(메일이 아니라 다른 창에서 코드만 넣은 경우) 이 창에서 이어서
      var c = lget(JOB_RUN), j = jobGet();
      if (j && !(c && c.id === j.id) && document.visibilityState !== 'hidden') { resumeJob(); return; }
      if (c && c.tab !== TAB && S.job && c.id === S.job.id) { dlgClose(buyDlg); out.innerHTML = '<div class="hz8-paid">' + ico('check') + '<div><b>토큰 코드가 들어왔습니다</b><span>새로 열린 창에서 하던 일을 이어서 하고 있어요. 이 창에서도 같은 코드로 바로 씁니다.</span></div></div>'; S.job = null; }
    }, 1200);
  });
  function resume() {   // 코드를 넣거나 결제하고 왔을 때: 하려던 일을 이어서
    if (resumeJob()) return true;   // 13.13 맡겨 둔 일(이 창 · 다른 창)
    var act = S.intent || ((ssget('am_hz_intent') || {}).act) || '';
    S.intent = ''; ssset('am_hz_intent', null);
    if (!cur().replace(/\s+/g, '')) return false;
    if (act === 'hum') { setStep(3); S.okHum = true; try { hum(); } finally { S.okHum = false; } return true; }   // 토큰이 적힌 단추를 이미 눌렀으므로 다시 묻지 않음
    if (act === 'check') { check(S.res ? S.res.src : cur(), { ok: true, paid: true }); return true; }
    if (act === 'both') { bothResume(S.res ? S.res.src : cur()); return true; }   // 2026.12.04 한 번에 단추를 누르고 충전하러 갔던 경우   // '전체 검사 결과 보기'를 누르고 충전하러 갔던 경우만 전체 검사
    if (S.res && !S.res.full && !S.fx) { renderRes(); return true; }   // 13.30 코드만 넣었으면 무료 결과는 그대로(토큰이 빠지지 않음), 단추만 토큰 코드 화면으로
    return false;
  }
  /* 11.0 휴머나이징 하나로: 서버 요청과 이용권 횟수 규칙은 그대로 두고 화면에서만 고름
     - 무료: am.humanize 첫 문단 맛보기
     - 이용권: 휴머나이징(고급) 횟수가 남으면 am.humanize, 다 썼으면 남은 검사 횟수로 am.style fix(기본 엔진)
     - 둘 다 모자라면 안내 */
  function hum(again) {
    if (S.busy) return;
    S.fallback = false;
    if (S.pass && !S.ps && S.psP) { S.psP.then(function () { hum(again); }); return; }   // 이용권 확인(am.pass)이 끝나기 전이면 남은 횟수를 받은 뒤 고름(첫 화면에서 넘어온 글 등)
    if (!S.pass) return S.proReady ? pro(again) : fix();   // 인간화 엔진이 꺼져 있으면(proReady false) 기본 엔진 무료 미리 보기
    var t = Object.keys(S.edits).length && S.res ? buildText() : cur();
    if (!need(t) || S.busy) return;
    if (isCr()) {   // 12.0 토큰: 이 글의 휴머나이징 토큰을 보고 모자라면 충전, 100 이상이면 한 번 묻기
      if (!S.proReady) return fix();
      var Pc = chunk(t).parts, Jc = contJob('h', t, again === true ? S.variant : 0), needH = humCost(Jc ? Pc.filter(function (p, i) { return !Jc.done[i]; }) : Pc);   // 13.42
      if (!Jc && needH > crLeft()) { out.innerHTML = lowHtml('AI 휴머나이징', t.length, needH, '첫 문단 무료로 보기'); S.retry = function () { pro(false, true); }; stat('토큰이 모자랍니다'); return; }
      if (!Jc && needH >= ASK && !S.okHum) { ask('AI 휴머나이징', t.length, needH, function () { S.okHum = true; try { hum(again); } finally { S.okHum = false; } }); return; }
      return pro(again);
    }
    var n = chunk(t).parts.length;
    if (S.proReady && (!S.ps || S.ps.proLeft >= n || again === true)) return pro(again);
    if (!S.ps || S.ps.left >= n) { S.fallback = S.proReady ? 'quota' : 'off'; return fix(); }
    out.innerHTML = '<div class="hz7-err"><b>휴머나이징 횟수가 모자라요</b><span>' + (n > 1 ? '이 글은 6,000자씩 ' + n + '번으로 나눠 바꿔 ' + n + '회가 필요합니다.' : '이 글을 바꾸려면 1회가 필요합니다.') + ' 남은 휴머나이징은 ' + S.ps.proLeft + '회, 검사는 ' + S.ps.left + '회입니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="best">토큰 충전</button></div></div>';
  }
  function chgList(L) {   // 바꾼 곳 목록: 갈래 · 원래 표현 → 바꾼 표현 · 까닭
    return '<ul class="hz9-chg">' + L.map(function (a) {
      var body = a.t != null && a.from == null ? '<q>' + esc(a.t) + '</q>' : (a.from ? '<s>' + esc(a.from) + '</s>' : '') + (a.from ? ico('arrow') : '') + (a.to ? '<ins>' + esc(a.to) + '</ins>' : '<i class="cut">뺌</i>');
      var c = a.catKo || (a.cat != null ? CAT[a.cat] || '' : '');
      return '<li>' + (c ? '<span class="cat">' + esc(c) + '</span>' : '') + '<p>' + body + '</p>' + (a.why ? '<small>' + esc(q2(a.why)) + '</small>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function unlockHtml(h3, p, btns) {
    return '<section class="hz9-unlock"><span class="lk">' + ico('lock') + '</span><div class="l"><h3>' + esc(h3) + '</h3><p>' + esc(p) + '</p></div><div class="r">' + btns + '<button type="button" class="hz7-link" data-code data-intent="hum">토큰 코드가 있어요</button></div></section>';
  }
  function redact(t) {   // 13.3 글자 수만 남긴 가림 막대(한글 · 한자 1em, 그 밖에 0.55em). 다듬은 글 자체는 넣지 않음
    return String(t || '').split(/(\s+)/).map(function (w) {
      if (!w) return ''; if (/^\s+$/.test(w)) return /\n/.test(w) ? '<br>' : ' ';
      var em = 0; for (var i = 0; i < w.length; i++) em += /[\uAC00-\uD7A3\u3131-\u318E\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/.test(w.charAt(i)) ? 1 : 0.55;
      return '<i style="width:' + (Math.round(em * 20) / 20) + 'em"></i>';
    }).join('');
  }
  function renderProFree() {
    var F = S.fx, rest = Math.max(0, F.total - F.shown), allT = cur(), needA = humCost(allT.replace(/\s+/g, '') ? chunk(allT).parts : []);
    var TN = { plain: '한다체', polite: '해요체', formal: '습니다체', keep: '원문 그대로' }[F.tone] || '';
    var PT = F.part || '첫 문단', TQ = F.taste && F.taste.before != null && F.taste.after != null ? F.taste : null, h2 = !F.changes ? PT + '에서는 바꿀 AI 말버릇을 찾지 못했어요' : PT + '에서 AI 말버릇 ' + n2(F.changes) + '곳을 바꿨어요';
    /* 13.3 무료 맛보기: 바뀐 자리도, 바꾼 말도 보여 주지 않음(사용자 10.24: 힌트를 주면 직접 고치고 결제하지 않음). 원문은 그대로, 다듬은 글은 글자 수만 남긴 가림 막대로. 실제 다듬은 글은 화면 어디에도 넣지 않음 */
    var ba = F.changes ? '<div class="hz13-ba"><div class="b"><p class="lb">다듬기 전 · ' + esc(PT) + (TQ ? ' · AI 작성률 <b>' + TQ.before + '%</b>' : '') + '</p><div class="hz7-text">' + esc(F.src) + '</div></div>' +
      '<div class="a"><p class="lb">다듬은 뒤 · ' + n2(F.changes) + '곳 바뀜' + (TQ ? ' · AI 작성률 <b>' + TQ.after + '%</b>' : '') + '</p><div class="hz7-text rd" aria-hidden="true">' + redact(F.text) + '</div><p class="sr">다듬은 글은 글 전체 휴머나이징에서 열립니다.</p><p class="lk" aria-hidden="true">' + ico('lock') + '<span>글 전체 휴머나이징에서 열립니다</span></p></div></div>' : '';
    stat(h2); setStep(3); collapse(true); outShown();
    out.innerHTML = '<div class="hz7-res hz9"><section class="hz9-ph"><h2>' + esc(h2) + '</h2><ul class="hz9-tagl"><li class="on">휴머나이징 무료 맛보기</li><li>바꾼 곳 <b>' + n2(F.changes) + '</b></li>' + (TQ ? '<li>' + esc(PT) + ' AI 작성률 <b>' + TQ.before + '% → ' + TQ.after + '%</b></li>' : '') + '' + (TN ? '<li>말투 자동 · ' + TN + '</li>' : '') + '<li>생성 AI 없이 한국휴머나이저 인간화 엔진</li></ul></section>' +
      (F.changes ? ba + '<p class="hz13-fxn">' + ico('check') + '<span>' + n2(F.changes) + '곳을 의미와 문맥은 그대로 둔 채 사람 말투로 바꿨습니다.' + (TQ ? ' 같은 판정 기준으로 다시 재면 ' + esc(PT) + '의 AI 작성률이 ' + TQ.before + '%에서 ' + TQ.after + '%가 됩니다.' : '') + ' 숫자, 고유명사, 인용은 그대로 둡니다. 바꾼 문장과 이유는 글 전체 휴머나이징에서 열립니다.</span></p>' : '<div class="hz9-one"><p class="lb">살펴본 ' + (rest ? PT : '글') + '</p><div class="hz7-text">' + esc(F.src) + '</div></div>') +
      (F.toneNote ? '<p class="hz7-fineprint">' + esc(F.toneNote) + '</p>' : '') +
      (F.changes ? '<section class="hz9-sec"><div class="hz9-sec-h"><h3>바꾼 곳 ' + n2(F.changes) + '곳</h3><p>숫자, 고유명사, 인용은 그대로 둡니다</p></div>' + catChips(F.samples) + '</section>' : '') +
      unlockHtml(rest ? (F.changes ? '나머지 ' + n2(rest) + '자도 이렇게 다듬어 드려요' : '나머지 ' + n2(rest) + '자까지 글 전체를 다듬어 드려요') : '바꾼 이유와 다른 버전까지 보기',
        '글 전체 휴머나이징으로 바꾼 이유와 다른 버전, 다듬기 전후 AI 작성률, 숫자와 인용을 지켰는지 확인, 다듬은 파일 받기까지 열립니다.' + (needA ? ' 이 글(' + n2(allT.length) + '자)은 ' + tkw(needA) + '입니다.' : ''),
        '<button class="btn btn-p" type="button" data-act="humall">' + ico('pen') + '<span>글 전체 휴머나이징 · ' + tk(needA) + '토큰</span></button>') +
      (S.res ? '<div class="hz7-acts"><button class="btn btn-g" type="button" data-act="backres">최초 검사 결과</button></div>' : '') + '</div>';
    toOut();
  }
  btnP.addEventListener('click', function () { if (S.humWant) startHum(); else hum(); });   // 2026.11.21 '휴머나이징 하기'로 들어오면 무료 맛보기 없이 바로 글 전체(토큰 없으면 이 글 맞춤 충전 창)
  /* 2026.11.21 첫 화면 예시 '휴머나이징 하기(내 글 인간화)': 넣은 글이 있으면 바로 글 전체 휴머나이징(토큰이 없으면 이 글에 맞춘 충전 창, 결제하고 오면 이어서),
     글이 없으면 넣는 곳으로 내려가 안내하고 '휴머나이징' 단추를 꺼내 둠(글을 넣고 누르면 같은 흐름) */
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('[data-hum-go]'); if (!g) return;
    e.preventDefault();
    S.humWant = true; tags();
    var tw = document.getElementById('tool') || box;
    try { tw.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); } catch (x) { /* 그대로 */ }
    if (cur().replace(/\s+/g, '')) { startHum(); return; }
    need('');
    var nb = out.querySelector('.hz20-need b'), ns = out.querySelector('.hz20-need span');
    if (nb) nb.textContent = '휴머나이징할 글을 먼저 넣어 주세요';
    if (ns) ns.textContent = '한글, 워드, PDF 파일을 올리거나 글을 붙여 넣은 뒤 휴머나이징을 누르세요. 결제하면 바로 이어서 다듬습니다.';
    stat('휴머나이징할 글을 먼저 넣어 주세요');
  });
  function tokens(s) { return String(s).match(/\s+|[^\s]+/g) || []; }
  function diff(a, b) {
    var A = tokens(a), B = tokens(b), n = A.length, m = B.length, ops = [];
    if (n * m > 6000000) return [['-', a], ['+', b]];
    var W = m + 1, dp = new Uint16Array((n + 1) * W), i, j;
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i * W + j] = A[i] === B[j] ? dp[(i + 1) * W + j + 1] + 1 : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
    var push = function (k, t) { var l = ops[ops.length - 1]; if (l && l[0] === k) l[1] += t; else ops.push([k, t]); };
    i = 0; j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { push('=', A[i]); i++; j++; } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) { push('-', A[i]); i++; } else { push('+', B[j]); j++; } }
    while (i < n) push('-', A[i++]); while (j < m) push('+', B[j++]);
    return ops;
  }
  function catChips(list) {   // 12.1 무료: 무엇을 무엇으로 바꿨는지 대신 갈래만
    var seen = {}, out = [];
    (list || []).forEach(function (a) { var c = a.catKo || (a.cat != null ? CAT[a.cat] || '' : ''); if (c && !seen[c]) { seen[c] = 1; out.push(c); } });
    return '<div class="hz9-cchips">' + (out.length ? out : ['AI 말버릇']).map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '<span class="lk">' + ico('lock') + '바꾼 이유는 토큰 결과에서</span></div>';
  }
  function renderFixFree() {
    var F = S.fx, d1 = packFor(0), rest = Math.max(0, F.changes - F.samples.length);
    stat(F.changes ? '바꿀 표현 ' + F.changes + '곳을 찾았습니다' : '자동으로 바꿀 표현을 찾지 못했습니다');
    out.innerHTML = '<div class="hz7-res hz9"><section class="hz9-ph"><h2>' + (F.changes ? '바꿀 표현 ' + n2(F.changes) + '곳을 찾았습니다' : '자동으로 바꿀 표현을 찾지 못했습니다') + '</h2><ul class="hz9-tagl"><li class="on">휴머나이징 무료 미리 보기</li><li>번역투, 상투적 연결어, 빈말과 과장 수식, 대화창 흔적</li><li>숫자, 인용, 고유명사는 그대로</li></ul></section>' +
      (F.samples.length ? '<section class="hz9-sec"><div class="hz9-sec-h"><h3>찾은 표현 ' + n2(F.changes) + '곳</h3><p>어떤 갈래인지만 먼저 보여 드려요</p></div>' + catChips(F.samples) + '</section>' : warn('cut', 'AI 작성률 검사로 어느 문장이 AI처럼 읽히는지 먼저 확인해 보세요. AI 검출 문장을 내 경험과 생각으로 고쳐 쓰면 가장 확실합니다.')) +
      (F.changes ? unlockHtml('바꾼 글 전체와 바꾼 이유는 토큰으로', '바꾼 곳마다 이유, 직접 손볼 곳, 바꾸기 전후 AI 작성률, 숫자와 인용을 지켰는지 확인까지 보여 드립니다.', '<button class="btn btn-p" type="button" data-buy="' + d1.id + '">' + esc(d1.name) + ' ' + tk(d1.cr) + '토큰 충전</button>') : '') + '</div>';
  }
  function clump(ops) {   // 빈칸만 사이에 둔 바뀜은 한 덩어리로(지운 말 전체 → 넣은 말 전체)
    var R = [], del = '', ins = '', open = false;
    var flush = function () { if (del) R.push(['-', del]); if (ins) R.push(['+', ins]); del = ins = ''; open = false; };
    ops.forEach(function (o, k) {
      if (o[0] === '=') { var nx = ops[k + 1]; if (open && !o[1].trim() && nx && nx[0] !== '=') { del += o[1]; ins += o[1]; return; } flush(); R.push(o); return; }
      open = true; if (o[0] === '-') del += o[1]; else ins += o[1];
    });
    flush(); return R;
  }
  function hunks(ops) {   // 바뀐 곳 수: 붙어 있는 바뀜(빼고 넣기)은 한 곳으로
    var n = 0, open = false;
    ops.forEach(function (o) { if (o[0] === '=') { if (o[1].trim()) open = false; } else if (o[1].trim() && !open) { n++; open = true; } });
    return n;
  }
  function cmpSide(lb, rate, band, cls) {
    var k = band ? bandCls(band.key) : 'is-n';
    return '<div class="sd ' + cls + ' ' + k + '"><p class="lb">' + lb + '</p><p class="num"><b>' + rate + '</b><span>%</span></p>' +
      (band ? '<p class="hz9-hl xs">' + stIco(band.key) + '<span>' + esc(headOf(band)) + '</span></p>' + chip(band) : '<p class="hz9-mute">AI 작성률</p>') +
      '<i class="hz9-bar" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, rate)) + '%"></i></i></div>';
  }
  /* 13.23 다듬은 글을 파일로: 올린 확장자 그대로. .hwp · .hwpx · .docx 는 원본에서 바뀐 문단만 갈아 끼우고, .pdf 는 새로 조판, .txt · .md 는 같은 텍스트. 붙여 넣은 글은 새 워드 파일 */
  var OUT_LBL = { hwp: '한글 파일로 받기(.hwp)', hwpx: '한글 파일로 받기(.hwpx)', docx: '워드 파일로 받기(.docx)', pdf: 'PDF 파일로 받기(.pdf)', txt: '텍스트 파일로 받기(.txt)', md: '텍스트 파일로 받기(.md)' };
  function fileBar(F) {
    if (!F || !F.text || !window.AMTextIn) return '';
    var s = S.src, k = outKind(F.src), same = !!(s && s.hasDoc && k === s.kind && srcLike(F.src)), mine = !!(s && k === s.kind && srcLike(F.src));
    var cutN = mine && s.cut ? ' 앞 ' + n2(s.cutAt) + '자까지 다듬었고, 뒤쪽은 원래 글 그대로입니다.' : '';
    var note = same ? '올린 “' + s.name + '”의 서식, 표, 그림, 각주는 그대로 두고 바뀐 문단의 글만 바꿨습니다.' + cutN :
      k === 'pdf' ? 'PDF는 글자 자리가 고정된 형식이라 그림과 표 배치는 옮기지 못합니다. 다듬은 글을 새로 조판한 PDF로 드립니다. 서식까지 그대로 받으려면 원본 한글이나 워드 파일을 올려 주세요.' + cutN :
      k === 'txt' || k === 'md' ? '올린 파일과 같은 텍스트 형식(.' + k + ')으로 드립니다.' + cutN :
      s && s.hasDoc ? '글이 많이 바뀌어 올린 파일과 문단을 맞출 수 없어 새 워드 파일로 드립니다.' : '';
    var more = k === 'txt' || k === 'md' ? '<button class="btn btn-g btn-s" type="button" data-act="getfile" data-kind="docx">워드(.docx)</button>' :
      (k === 'pdf' ? '<button class="btn btn-g btn-s" type="button" data-act="getfile" data-kind="docx">워드(.docx)</button>' : '') + '<button class="btn btn-g btn-s" type="button" data-act="getfile" data-kind="txt">텍스트(.txt)</button>';
    return '<div class="hz12-files">' + ico('download') + '<div class="t"><b>결과물 다운로드</b>' + (note ? '<span>' + esc(note) + '</span>' : '') + '</div><div class="b"><button class="btn btn-p btn-s" type="button" data-act="getfile" data-kind="' + k + '">' + esc(OUT_LBL[k] || OUT_LBL.docx) + '</button>' + more + '</div></div>';
  }
  function dlTop(F) {   // 11.23 대표: 결과 칸 오른쪽 위에 'AI 작성률 낮춘 파일 다운로드'(파란 단추, 아래 '다듬은 글 받기'의 첫 단추와 같은 파일) · '더 줄이기'(흰 단추, 바꾼 글로 한 번 더 휴머나이징). 19:53 대표 '그게 메인이니까 … 파란색, 더 줄이기는 흰색'
    var b = '';   // 11.23 19:53 대표 '새글 넣기는 … 저기서는 지워도되고': 이 칸에서는 뺌(넣은 글 위 줄의 '새 글'은 그대로)
    if (F && F.text && window.AMTextIn) { var k = outKind(F.src), lb = OUT_LBL[k] || OUT_LBL.docx; b += '<button class="btn btn-p btn-s hz9-dl" type="button" data-act="getfile" data-kind="' + k + '" title="' + esc(lb) + '" aria-label="AI 작성률 낮춘 파일 다운로드(' + esc(lb) + ')">' + ico('download') + '<span>AI 작성률 낮춘 파일 다운로드</span></button>'; }
    if (F && F.text && F.after && !(F.after.band && F.after.band.key === 'short')) {   // 2026.12.02 23:1x 대표 '상세 결과서도 여기서 다운로드': 휴머나이징 때 받은 바꾼 글 상세 판정으로 결과확인서 PDF(토큰 더 안 빠짐). 상세 판정이 없으면 상세 검사(토큰) 뒤 PDF
      var cc = chkCost(chunk(F.text).parts.filter(function (p) { return p; }), true);   // 2026.12.03 12:41 대표 '휴머나이징 했는데 상세 결과서 다운로드는 다시 토큰을 써서 돌려서 다운로드 받게': 개선한 글을 토큰으로 새로 상세 검사한 뒤 PDF
      b += '<button class="btn btn-g btn-s hz9-cert" type="button" data-act="fxcert" title="개선한 글을 상세 검사(토큰)한 뒤 AI 작성률 상세 결과서(PDF)를 내려받습니다" aria-label="개선한 글 상세 결과서 받기(토큰으로 상세 검사한 뒤 PDF)">' + ico('file') + '<span>상세 결과서 받기' + ((!S.pass || isCr()) ? ' · ' + tkF(cc) : '') + '</span></button>';
    }
    if (F && F.kind === 'pro' && F.text && S.pass) b += '<button class="btn btn-g btn-s hz9-less" type="button" data-act="more" title="바꾼 글로 한 번 더 휴머나이징합니다"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg><span>AI 작성률 더 낮추기' + (isCr() ? ' · ' + tk(humCost(chunk(F.text).parts)) + '토큰' : '') + '</span></button>';
    return b ? '<div class="hz9-cmp-act">' + b + '</div>' : '';
  }
  function baseName() { var n = (S.src && (!S.src.edited || srcLike(cur())) && S.src.name) || '한국휴머나이저'; return n.replace(/\.[^.]+$/, '').slice(0, 60) || '한국휴머나이저'; }
  function getFile(kind) {
    var F = S.fx; if (!F || !F.text || !window.AMTextIn) return;
    var name = baseName() + '_개선본', s = S.src, mine = !!(s && srcLike(F.src));
    var tell = function (m) { var t0 = out.querySelector('.hz12-files .t'); if (!t0) return; var o = t0.querySelector('.more'); if (!o) { o = document.createElement('span'); o.className = 'more'; t0.appendChild(o); } o.textContent = m; };
    var fail = function (e) { stat('파일을 만들지 못했습니다'); tell(''); var m = out.querySelector('.hz12-files .t'); if (m) m.insertAdjacentHTML('beforeend', '<span class="bad">' + esc((e && e.code && e.message) || '파일을 만들지 못했어요. 텍스트로 받거나 복사해 쓰세요.') + '</span>'); };
    var KO = { hwp: '한글', hwpx: '한글', docx: '워드', pdf: 'PDF', txt: '텍스트', md: '텍스트' };
    var done = function (blob, ext) { if (saveAs(blob, name + '.' + ext, 'AI 작성률 낮춘 파일')) stat((KO[ext] || '') + ' 파일을 내려받았습니다'); };
    // 20만 자에서 잘라 넣은 파일이면 뒤쪽 원래 글을 이어 붙임(.txt · .md · .pdf. 한글 · 워드는 exportSame 이 원본 위에서 처리)
    var whole = function () { return mine && s.cut && s.file && s.kind === kind ? AMTextIn.read(s.file).then(function (r) { return F.text + r.text.slice(s.cutAt); }, function () { return F.text; }) : Promise.resolve(F.text); };
    if (kind === 'txt' || kind === 'md') { whole().then(function (t) { done(new Blob([t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }), kind); }).catch(fail); return; }
    if (kind === 'pdf') {
      tell('PDF를 만드는 중입니다. 글꼴을 처음 받을 때는 조금 걸립니다.');
      whole().then(function (t) { return AMTextIn.newPdf(t, baseName()); }).then(function (b) { tell(''); done(b, 'pdf'); }).catch(fail);
      return;
    }
    var same = !!(mine && s.hasDoc && s.file) && kind === s.kind && (kind === 'hwpx' || kind === 'docx' || kind === 'hwp');
    var p = same ? AMTextIn.read(s.file).then(function (src) { return AMTextIn.exportSame(src, F.text, { cutAt: s.cut ? s.cutAt : 0 }); }).catch(function () { return null; }) : Promise.resolve(null);   // 원본을 새로 읽어 그 위에(여러 번 받아도 같은 결과)
    p.then(function (r) {
      if (r) { if (r.kept) tell('각주나 링크, 인용 필드의 글이 바뀐 문단 ' + n2(r.kept) + '개는 원래 글 그대로 두었어요. 그 문단은 화면의 바꾼 글을 보고 직접 고쳐 주세요.'); return r; }
      if (same) tell('올린 파일과 문단을 맞추지 못해 새 워드 파일로 드렸어요.');
      return AMTextIn.newDocx(F.text, baseName()).then(function (b) { return { blob: b, ext: 'docx' }; });
    })
      .then(function (r) { done(r.blob, r.ext); })
      .catch(fail);
  }
  function renderFix() {
    setStep(3, true); collapse(true); outShown();
    var F = S.fx, A = F.after, ops = clump(diff(F.src, F.text)), changes = hunks(ops);
    var clean = ops.map(function (o) { return o[0] === '=' ? esc(o[1]) : o[0] === '+' ? (o[1].trim() ? '<mark>' + esc(o[1]) + '</mark>' : esc(o[1])) : ''; }).join('');
    var dv = ops.map(function (o) { return o[0] === '=' ? esc(o[1]) : o[0] === '+' ? '<ins>' + esc(o[1]) + '</ins>' : '<del>' + esc(o[1]) + '</del>'; }).join('');
    var pro = F.kind === 'pro', lbl = '바꾼 글', btnL = '결과 확인', tabs = [['text', lbl], ['diff', '바뀐 곳']];
    if (F.applied.length) tabs.push(['why', '바꾼 이유 ' + F.applied.length]);
    if (!pro && F.left.length) tabs.push(['left', '직접 손볼 곳 ' + F.left.length]);
    var d = A.rate - F.beforeRate, TN = { plain: '한다체', polite: '해요체', formal: '습니다체' }[F.tone] || '', ab = A.band;
    var h2 = d < 0 ? 'AI 작성률 ' + (-d) + '%p 감소' : d > 0 ? 'AI 작성률 ' + d + '%p 증가' : changes ? '개선한 문서를 카피킬러에서 확인해 보세요' : '바꿀 곳이 거의 없었습니다';   // 2026.12.03 대표 표 · 2026.12.18 대표: '변화 없음' 대신 카피킬러에서 확인해 보라는 말(바꾼 곳 수 · 안전 구간은 말하지 않음)
    var rs = ab ? (ab.why || []).map(whyMain).join(', ') : '';
    var seg = A.segN ? 'AI 검출 구간 ' + n2(A.segAi || 0) + '/' + n2(A.segN) : '';   // 2026.12.03 대표: 'AI 검출 구간 19/110 · 추가 개선 가능'
    var sub = !d && changes ? '검사기마다 AI 문장을 판단하는 기준이 달라, 결과가 다르게 나올 수 있어요.' : !ab || ab.key === 'short' ? '' : (seg ? seg + ' · ' : '') + (ab.key === 'safe' ? 'AI 작성률 ' + J.RISK_RATE + '% 미만' : '추가 개선 가능');   // 2026.12.18 숫자가 그대로면 이 한 줄만
    var tip = ab && ab.key === 'unfit' ? (pro ? '아직 AI 패턴이 남아 있습니다. ' + (S.pass ? '“AI 작성률 더 낮추기”로 한 번 더 변환하거나, ' : '') + '“' + btnL + '”에서 검출 문장에 내 경험이나 생각, 구체적인 예를 더해 고쳐 쓰세요.' : '글의 짜임과 흐름에 AI 패턴이 남아 있으면 판정이 바로 바뀌지 않습니다. 검출 문장을 눌러 내 경험이나 생각, 구체적인 예를 더해 고쳐 쓰세요.')
      : ab && ab.key === 'risk' ? (pro && S.pass ? '“AI 작성률 더 낮추기”로 한 번 더 변환하면 AI 작성률이 더 내려갑니다. ' : '') + '남은 검출 문장은 “' + btnL + '”에서 보고, 눌러서 직접 고쳐 쓸 수 있습니다.' : '';
    var tags = '<li class="on">휴머나이징</li>' + (pro ? '<li>말투 자동 · ' + (TN || '원문 그대로') + '</li>' : '') + (F.variant ? '<li>버전 ' + (F.variant + 1) + '</li>' : '') + (d < 0 ? '<li>바꾼 곳 <b>' + changes + '</b></li>' : '');   // 2026.12.18 숫자가 내려가지 않으면 바꾼 곳 수는 보이지 않음
    var f = F.facts, facts = '<div class="hz7-facts2' + (f.missing.length ? ' bad' : '') + '">' + ico(f.missing.length ? 'alert' : 'check') + '<span>' + (f.missing.length ? '원문의 숫자와 인용 가운데 ' + lbl + '에서 찾지 못한 것: ' + esc(f.missing.join(', ')) + '. 꼭 대조해 주세요.' : f.total ? '원문의 숫자, 인용, 고유명사 ' + f.total + '개를 그대로 지켰습니다.' : '바꾸면 안 되는 숫자나 인용이 없는 글입니다.') + '</span></div>';
    var arrow = '<span class="arr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12h15"/><path d="m13 6 6 6-6 6"/></svg>' + (d ? '<b class="' + (d < 0 ? 'dn' : 'up') + '">' + (d < 0 ? '−' : '+') + Math.abs(d) + '%p</b>' : '') + '</span>';
    out.innerHTML = '<div class="hz7-res hz9">' + paidBar() + '<section class="hz9-cmp ' + (ab ? bandCls(ab.key) : 'is-n') + '"><div class="hz9-cmp-h"><ul class="hz9-tagl">' + tags + '</ul><h2>' + h2 + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + dlTop(F) + '</div>' +
      '<div class="hz9-ba">' + cmpSide('개선 전', F.beforeRate, F.beforeBand || null, 'from') + arrow + cmpSide('개선 후', A.rate, ab || null, 'to') + '</div>' +
      (tip ? '<div class="hz9-tip">' + ico('info') + '<span>' + esc(tip) + '</span></div>' : '') + '</section>' +
      '<div class="hz7-vt" role="tablist">' + tabs.map(function (t, k) { return '<button type="button" role="tab" data-fv="' + t[0] + '" aria-selected="' + (k ? 'false' : 'true') + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div data-fp="text"><div class="hz7-text" tabindex="0" role="region" aria-label="바꾼 글">' + clean + '</div></div><div data-fp="diff" hidden><div class="hz7-text" tabindex="0" role="region" aria-label="바뀐 곳">' + dv + '</div></div>' +
      (F.applied.length ? '<div data-fp="why" hidden>' + chgList(F.applied) + '</div>' : '') + (!pro && F.left.length ? '<div data-fp="left" hidden>' + chgList(F.left.map(function (a) { return { t: a.t || '', why: a.why, catKo: a.catKo }; })) + '</div>' : '') +
      facts + (!pro && F.fallback ? '<p class="hz7-fineprint">' + (F.fallback === 'off' ? '지금은 말투까지 바꾸는 엔진을 쓸 수 없어 남은 검사 횟수로 기본 엔진(표현 고치기)으로 바꿨습니다. 말투와 문장 흐름까지 바꾸려면 잠시 뒤 다시 휴머나이징해 주세요.' : '휴머나이징 횟수를 다 써서 남은 검사 횟수로 기본 엔진(표현 고치기)으로 바꿨습니다. 말투와 문장 흐름까지 바꾸려면 휴머나이징 횟수가 필요합니다.') + '</p>' : '') + (changes === 0 ? '<p class="hz7-fineprint">AI 말버릇으로 볼 만한 곳이 거의 없어 원문을 그대로 두었습니다.</p>' : '') + (F.toneNote ? '<p class="hz7-fineprint">' + esc(F.toneNote) + '</p>' : F.toneMiss ? '<p class="hz7-fineprint">말투를 바꾸지 못한 문장 ' + n2(F.toneMiss) + '개는 원래 말투로 두었습니다(인용, 물음, 뜻이 갈리는 끝맺음). 바뀐 곳 탭에서 확인해 주세요.</p>' : '') +
      fileBar(F) +
      '<div class="hz7-acts"><button class="btn btn-g" type="button" data-act="usefix">' + btnL + '</button><button class="btn btn-g" type="button" data-act="copyfix">텍스트 복사</button>' + (pro ? '<button class="btn btn-g" type="button" data-act="proagain">AI 작성률 더 낮추기' + (isCr() ? ' · ' + tk(humCost(chunk(F.src).parts)) + '토큰' : '(휴머나이징 1회)') + '</button>' : '') + (S.res ? '<button class="btn btn-g" type="button" data-act="backres">최초 검사 결과</button>' : '') + '</div>' +
      '<p class="hz7-fineprint">“' + btnL + '”은 개선한 글의 판정 결과를 그대로 보여 주므로 ' + (isCr() ? '토큰이 더 빠지지 않습니다' : '이용권 횟수를 더 쓰지 않습니다') + '. AI 작성률과 판정은 추정값입니다.</p></div>';
    stat(h2 + '. ' + (sub || ''));
  }
  out.addEventListener('click', function (e) {
    var t = e.target.closest('[data-fv]'); if (!t) return;
    var v = t.getAttribute('data-fv');
    out.querySelectorAll('[data-fv]').forEach(function (b) { b.setAttribute('aria-selected', b === t ? 'true' : 'false'); });
    out.querySelectorAll('[data-fp]').forEach(function (p) { p.hidden = p.getAttribute('data-fp') !== v; });
  });
  function useFix() { var F = S.fx; ta.value = F.text; if (S.src) S.src.applied = true; count(); S.res = F.after; S.res.at = new Date(); S.edits = {}; S.sel = -1; S.fx = null; renderRes(); toOut(); histSet('res'); }
  function moreFix() {   // 11.23 대표: '더 줄이기' 바꾼 글을 글 칸에 넣고 바로 한 번 더 휴머나이징(반복 변환, 토큰은 그 글만큼. 모자라면 평소처럼 충전 안내)
    var F = S.fx; if (!F || S.busy) return;
    ta.value = F.text; if (S.src) S.src.applied = true; count();
    S.res = F.after; S.res.at = new Date(); S.edits = {}; S.sel = -1; S.fxLast = F; S.fx = null; histSet('res');
    S.moreT = cur();   // 2026.12.04 '더 줄이기'로 넣은 이 글(그대로)만 서버에 strong:1(HUM 2.6 강하게 줄이기). 처음 1회는 그대로
    hum();
  }
  /* 2026.12.02 23:1x 대표('휴머나이징 끝난 화면 오른쪽 아래에 AI 작성률 상세 결과서도 다운로드 · 형제 다', '사용하는데 편해야'):
     다듬은 결과 칸 '상세 결과서 다운로드'. 휴머나이징(토큰)할 때 바꾼 글을 상세 판정까지 함께 받아 오므로(F.after, 그 토큰에 포함)
     그 판정으로 결과확인서 PDF 를 바로 만듦(화면은 그대로, 토큰 더 안 빠짐. '바꾼 글 검사 결과 보기' 안의 결과서와 같은 문서).
     상세 판정이 없거나 토큰 코드가 없으면 '바꾼 글 검사 결과 보기'로 옮긴 뒤 상세 검사(토큰) → 끝나면 PDF 저절로 */
  function fxCert() {
    var F = S.fx; if (!F || !F.text || !F.after || S.busy) return;
    useFix(); S.wantPdf = true; fullCheck(F.text, 'fix');   // 2026.12.03 12:41 대표: 휴머나이징 때 받은 판정으로 공짜 PDF 를 만들지 않고, 개선한 글을 토큰으로 새로 상세 검사한 뒤 PDF 저절로
  }

  /* ---------- 결과상세내역서(인쇄 · PDF 저장, 결제 뒤에만) ---------- */
  /* ---------- 2026.12.02 새 결과상세내역서(인쇄 · PDF 저장) ----------
     대표 11:58 · 12:25 · 12:31 · 12:43('결과확인서 디자인 개선 · 브랜드 · 카피킬러처럼 깔끔하게 · 그대로 제출할 수 있게 · 형제 다 마찬가지'):
     카피휴먼과 같은 문서(assets/cert.js, AMCert): AI 작성률 검사 결과확인서. 1쪽 요약(브랜드 · 검사 정보 · 분석 정보 · 분석 의견 · 패턴 감지 수준 기준 · 확인란),
     2쪽부터 AI 패턴 문장 표시 · AI 생성 패턴 분석. 휴머나이징 · 고치기 권고 같은 말은 넣지 않음. cert.js 를 못 불러오면 아래 예전 내역서 그대로 */
  var CERT_B = {"ko": "한국휴머나이저", "en": "HUMANIZER", "domain": "humanizer.co.kr", "op": "성균관컨설팅", "color": "#0b3d91", "soft": "#e9eff9", "logo": "/assets/img/logo-k.png", "wm": "HUMANIZER", "engine": "한국휴머나이저 판별 엔진", "crit": "한국휴머나이저 판정 기준 1.6"}, CERT_ST = 0;   // 0 아직, 1 불러오는 중, 2 있음, -1 못 불러옴
  /* 2026.12.02 밤 대표 19:58('같이 다운로드 받게 해야지 왜 2개는 안되는거야?' · 'AIMarker · 한국휴머나이저 · 한국휴머나이징 토큰 화면에 같은 상세 검사 결과서 줄'):
     카피휴먼과 같은 '상세 검사 결과서 PDF 다운로드' 줄(무료 결과의 휴머나이징 칸 아래) · '상세 검사 결과 불러오는 중' 진행 화면 ·
     결과확인서를 인쇄 창 대신 PDF 파일로 바로 내려받기. 결과확인서 HTML(cert.js AMCert.doc, 그림은 data: 로 바꿔 넣음)을 AIMarker 서버 '카피클린' 배포의
     am.certpdf(메일 첨부와 같은 변환 · 저장하지 않음)가 PDF 로 바꿔 돌려줌. 토큰 코드가 있어야 하고 토큰은 빠지지 않음. 못 받으면 예전처럼 인쇄 창.
     휴머나이징이 끝나면 개선본 파일도 저절로 내려받음(내려받기 단추는 그대로) */
  var PDF_API = 'https://script.google.com/macros/s/AKfycbyxjGaM4T0uijCQtR6RHHfxTvkzdex1aYvqaq3pRy_Xlc2NvPojXdsgoAmrw-3GkURYnw/exec';
  var LOAD_T = '상세 검사 결과 불러오는 중', LOAD_NOTE = '기존 검사 결과를 기반으로 문장별 상세 분석 정보를 제공합니다.';
  var PDFS = {}, PDF_RUN = null, IMGS = {};
  /* 2026.12.03 19:29 대표 '우리 자동화로 돌아가는거 2개 동시에 하는거 버튼 … 지금은 따로따로 해야하잖아 · 배치가 중요해서' → 20:00 '반영 해줘':
     토큰 코드가 있고 아직 상세 결과서를 받지 않은 결과 화면의 휴머나이징 칸 오른쪽(주 단추 자리)에 '휴머나이징 + 상세 결과서'(두 토큰을 더한 값, 할인 없음),
     아래 '휴머나이징만'. 아래 결과서 줄은 '상세 결과서만 받기'. 누르면 상세 검사(토큰) → 결과서 PDF 저절로 → 이어서 휴머나이징(토큰) → 개선본 저절로.
     토큰이 빠지는 두 일은 차례대로(겹치지 않게), 결과서 PDF 변환(토큰 안 빠짐)은 휴머나이징과 함께 돌아도 됨. 진행 창 위에 두 단계 줄.
     어느 단계든 실패하면 거기서 멈추고 예전처럼 안내. 결과서 PDF 를 못 받으면 인쇄 창 대신 진행 창 줄 · 알림만(결과 화면 단추로 다시 받기) */
  function bothCost(t) { var P = chunk(t).parts; return { h: humCost(P), c: chkCost(P.filter(function (p) { return p; }), true) }; }   // 2026.12.04 14시 대표: 결과서는 낮춘 뒤 개선한 글을 새로 검사(저장한 판정을 쓰지 않음, 600자 이하는 0)
  function tkF(c) { return c ? tk(c) + '토큰' : (S.pass ? '무료' : '0토큰'); }   // 2026.12.04 14시 대표 '상세결과서 받기는 왜 토큰이 안써있는거지?': 0(600자 이하)이면 비우지 않고 무료(코드가 없으면 0토큰)
  function bothNote(k) { return '낮추기 ' + tk(k.h) + (k.c ? ' + 결과서 ' + tk(k.c) + '토큰' : '토큰 + 결과서 ' + (S.pass ? '무료' : '0토큰') + '(600자 이하)'); }   // 합계를 이루는 두 값
  function bothBtns(t) {
    var k = bothCost(t), cr = !S.pass || isCr();   // 2026.12.04 코드가 없을 때도 드는 토큰을 보임(위 줄 · 상세 결과서 단추와 같게)
    return '<button class="btn btn-p btn-l hzc-go" type="button" data-act="humboth">' + ico('files') + '<span class="tx"><b>AI 작성률 낮추기 + 상세 결과서</b><small>개선 문서와 그 상세 결과서 PDF' + (cr ? ' · ' + esc(bothNote(k)) : '') + '</small></span>' + (cr ? '<span class="tk">' + tk(k.h + k.c) + '토큰</span>' : '') + '</button>' +
      '<button class="btn btn-g hzc-one" type="button" data-act="humall">' + ico('pen') + '<span>AI 작성률만 낮추기' + (cr ? ' · ' + tk(k.h) + '토큰' : '') + '</span></button>';
  }
  function bothPrice(t, price) {
    if (!isCr()) return price;
    var k = bothCost(t), sum = k.h + k.c, left = crLeft();
    if (left >= sum) return '선택한 서비스의 토큰만 차감됩니다.';
    if (left >= k.h) return '남은 ' + tkw(left) + '으로는 AI 작성률만 낮출 수 있어요. 한 번에 받으려면 ' + tkw(sum - left) + '이 더 필요해요.';
    return price;
  }
  function bothStart() {   // 2026.12.04 토큰 코드가 없으면(무료 검사 뒤) 충전 창: 이 글의 휴머나이징 + 상세 결과서 토큰. 결제 · 코드가 들어오면 이어서
    if (S.pass) { both(); return; }
    var t = S.fullT || srcText();
    if (!need(t) || S.busy) return;
    var k = bothCost(t);
    S.intent = 'both'; ssset('am_hz_intent', { act: 'both', at: Date.now() }); jobSave('both', t);
    openBuy(packFor(k.h + k.c).id, null, { need: k.h + k.c, len: t.length, what: 'AI 작성률 낮추기 + 상세 결과서' });
  }
  function bothResume(t) {   // 결제하고 돌아오거나 코드를 넣은 뒤: 2026.12.04 14시 대표 순서 바꿈(낮추기 → 개선한 글 상세 결과서)
    if (S.busy || !S.pass) return;
    if (t && cur() !== TI.canon(t)) { ta.value = t; count(); }
    both();
  }
  function both() {   // 2026.12.04 14시 대표 '둘 다 했을 때 이용자 편의': ① AI 작성률 낮추기(토큰) → 개선 문서 저절로 ② 개선한 글을 새로 상세 검사(토큰) → 결과서 PDF 저절로.
    //  예전(12.03)에는 지금 글을 먼저 상세 검사해 낮추기 전 결과서가 나왔음(제출용으로 쓸 수 없음). 단추에 합계를 보였으니 중간에 다시 묻지 않음
    if (S.busy || !S.pass) return;
    var t = Object.keys(S.edits).length && S.res ? buildText() : cur(), k = bothCost(t), sum = k.h + k.c;
    if (isCr() && sum > crLeft()) { out.innerHTML = lowHtml('AI 작성률 낮추기 + 상세 결과서', t.length, sum, '무료 검사 결과로 보기'); S.retry = function () { check(t, { free: true }); }; stat('토큰이 모자랍니다'); return; }
    S.both = 1; S.bothPdf = ''; S.wantPdf = false; S.fullT = null; S.okHum = true;
    try { startHum(); } finally { S.okHum = false; }
    if (!S.busy) S.both = 0;   // 낮추기가 시작되지 않았으면 한 번에 흐름도 멈춤
  }
  function bothGo() {   // 2026.12.04 14시 대표: 낮추기가 끝나고 개선 문서를 받은 뒤 개선한 글을 새로 상세 검사(덮개 위에 새 진행 창) → PDF 저절로
    var F = S.fx;
    if (S.both !== 1 || !F || !F.text || !F.after || S.busy) { S.both = 0; bothCover(); return; }
    S.both = 2; S.bothPdf = 'chk';
    try { useFix(); S.wantPdf = true; check(F.text, { paid: true, fresh: true, fix: true, ok: true }); } catch (e) { S.both = 0; }
    setTimeout(function () { if (!stageEl) { if (!S.busy) S.both = 0; bothCover(); } }, 400);
  }
  function bothCover() {
    var cv = stageCover; stageCover = null; if (!cv) return;
    cv.classList.remove('in'); cv.classList.add('out');
    setTimeout(function () { if (cv.parentNode) cv.parentNode.removeChild(cv); if (!stageEl) document.documentElement.classList.remove('hz42-on'); }, RM ? 0 : 320);
  }
  function bothPdfT() { return S.bothPdf === 'chk' ? '진행 중' : S.bothPdf === 'ok' ? 'PDF 저장 완료' : S.bothPdf === 'ready' ? 'PDF 준비 완료' : S.bothPdf === 'fail' ? 'PDF는 끝난 뒤 단추로' : 'PDF 저장 중'; }
  function bothTrk() {
    if (!S.both) return '';
    var p2 = S.both === 2;
    return '<ol class="hzc-trk" aria-label="진행 순서"><li class="' + (p2 ? 'ok' : 'on') + '"><i>' + (p2 ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' : '1') + '</i><span><b>AI 작성률 낮추기</b><small>' + (p2 ? '개선 문서 저장' : '진행 중') + '</small></span></li><li class="ln" aria-hidden="true"></li>' +
      '<li class="' + (p2 ? 'on' : 'wait') + '"><i>2</i><span><b>상세 결과서</b><small data-hzc-a>' + (p2 ? bothPdfT() : '대기') + '</small></span></li></ol>';
  }
  function bothMark() { var el = stageEl || stageCover, a = el ? el.querySelector('[data-hzc-a]') : null; if (a && S.both === 2) a.textContent = bothPdfT(); }
  function bothDone() {   // 2026.12.04 14시 대표: 개선한 글 상세 결과서까지 끝났을 때만(낮추기 뒤에는 S.both 1 이라 그냥 지나감). 결과서 PDF 가 정해질 때까지(최대 20초) 기다렸다가 한 줄
    if (S.both !== 2) return;
    S.both = 0;
    var w0 = Date.now();
    (function wait() { if (S.bothPdf === 'run' && Date.now() - w0 < 20000) { setTimeout(wait, 500); return; } setTimeout(function () {   // 두 번째 파일이 '준비 완료 · 다운로드' 줄로 떴으면(크롬 여러 파일 막기) 그 줄이 안내를 맡음
      if (document.getElementById('hzDlReady')) return;
      var p = S.bothPdf;
      toast(p === 'ok' ? '개선 문서와 그 상세 결과서 PDF, 파일 두 개를 내려받았어요. 다운로드 폴더를 확인해 주세요.' : p === 'run' ? '개선 문서를 내려받았어요. 상세 결과서 PDF도 곧 준비돼요.' : p === 'fail' ? '개선 문서를 내려받았어요. 상세 결과서 PDF는 결과 화면의 결과서 단추로 받아 주세요.' : '개선 문서를 내려받았어요. 다운로드 폴더를 확인해 주세요.');
    }, 600); })();
  }
  (function () {
    if (document.getElementById('hzc-css')) return;
    var st = document.createElement('style'); st.id = 'hzc-css';
    st.textContent = '.hz12-next .r.hzc{gap:10px}' +
      '.hz12-next .hzc-go{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"i t t" "i s k";column-gap:14px;row-gap:5px;align-items:center;justify-content:stretch;text-align:left;white-space:normal;min-height:68px;padding:13px 16px 13px 18px}' +
      '.hz12-next .hzc-go>.ico{grid-area:i;width:22px;height:22px}' +
      '.hz12-next .hzc-go .tx{display:contents}' +
      '.hz12-next .hzc-go .tx b{grid-area:t;font-size:17px;font-weight:700;line-height:1.25;letter-spacing:-.01em;word-break:keep-all}' +
      '.hz12-next .hzc-go .tx small{grid-area:s;font-size:13px;font-weight:500;line-height:1.3;opacity:.85;word-break:keep-all}' +
      '.hz12-next .hzc-go .tk{grid-area:k;justify-self:end;font-size:14px;font-weight:700;padding:4px 9px;border-radius:7px;background:rgba(255,255,255,.16);white-space:nowrap}' +
      '.hz12-next.calm .hzc-go .tk{background:rgba(15,23,42,.06)}' +
      '.hz12-next .hzc-one{min-height:50px;padding:10px 18px;font-size:15.5px;font-weight:650;border-radius:10px;justify-content:center;white-space:normal}' +
      '.hz12-next .hzc-one .ico{width:17px;height:17px}' +
      '@media (max-width:560px){.hz12-next .hzc-go{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"t t" "s k";column-gap:10px;row-gap:4px;padding:13px 14px 13px 16px}' +
      '.hz12-next .hzc-go>.ico{display:none}.hz12-next .hzc-go .tx b{font-size:16px}.hz12-next .hzc-go .tx small{font-size:12.5px}.hz12-next .hzc-go .tk{font-size:13.5px;padding:4px 8px}}' +
      '.hzc-trk{display:flex;align-items:center;justify-content:center;gap:12px;margin:16px auto 2px;padding:0;list-style:none;flex-wrap:nowrap}' +
      '.hzc-trk li{display:flex;align-items:center;gap:9px;margin:0;padding:0}' +
      '.hzc-trk li i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:700;flex:0 0 auto;background:#e2e8f0;color:#475569}' +
      '.hzc-trk li i svg{width:15px;height:15px;stroke:#fff;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}' +
      '.hzc-trk li.ok i{background:#16a34a;color:#fff}' +
      '.hzc-trk li.on i{background:var(--brand,#1e40af);color:#fff;box-shadow:0 0 0 5px rgba(37,99,235,.14)}' +
      '.hzc-trk li span{display:grid;text-align:left;line-height:1.3}' +
      '.hzc-trk li b{font-size:14px;font-weight:700;color:#0f172a;white-space:nowrap}' +
      '.hzc-trk li small{font-size:12.5px;color:#64748b;white-space:nowrap}' +
      '.hzc-trk li.ok small{color:#15803d;font-weight:600}' +
      '.hzc-trk li.wait b{color:#64748b}' +
      '.hzc-trk li.ln{width:44px;height:2px;border-radius:2px;background:linear-gradient(90deg,#16a34a,var(--brand,#1e40af))}' +
      '@media (max-width:560px){.hzc-trk{gap:8px}.hzc-trk li.ln{width:18px}.hzc-trk li b{font-size:13px}.hzc-trk li small{font-size:12px}}';
    document.head.appendChild(st);
  })();
  (function () {
    if (document.getElementById('hz-det-css')) return;
    var st = document.createElement('style'); st.id = 'hz-det-css';
    st.textContent = '.hz-det{display:flex;align-items:center;justify-content:space-between;gap:14px 24px;flex-wrap:wrap;margin:0;padding:20px 24px;border:1px solid var(--ds-line,#e3e8f0);border-radius:var(--r4,16px);background:#fff}' +
      '.hz-det .t{display:grid;gap:4px;min-width:0;flex:1 1 320px}.hz-det h3{margin:0;font-size:17px;line-height:1.45;font-weight:700;letter-spacing:-.02em;color:var(--ds-ink,#0f172a);word-break:keep-all}' +
      '.hz-det p{margin:0;font-size:14px;line-height:1.6;color:var(--ds-slate,#5f6b85);word-break:keep-all}' +
      '.hz-det .hz-det-go{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;height:auto;padding:10px 20px 10px 22px;font-size:15.5px;font-weight:700;white-space:normal;text-align:center;line-height:1.35}' +
      '.hz-det .hz-det-go .ico{width:18px;height:18px;flex:none;transition:transform .2s}.hz-det .hz-det-go:hover .ico{transform:translateX(2px)}' +
      '@media (max-width:760px){.hz-det{padding:16px 18px}.hz-det .hz-det-go{width:100%}}' +
      '.hz42.hz38-load .hz42-st li{animation:none}.hz42.hz38-load .hz42-st li.dn{color:#0e8a5f;border-color:#bfe3d0;background:#effaf4}' +
      '.hz42.hz38-load .hz42-st li.dn span{background:#0e8a5f;color:#fff}.hz42.hz38-load .hz42-st li.dn span svg{width:11px;height:11px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}' +
      '.hz42.hz38-load .hz42-st li.go{color:var(--ds-blue-600,#2563eb);border-color:var(--ds-blue-600,#2563eb);background:var(--ds-blue-50,#eef4ff);animation:hzdetnow 1.6s ease-in-out infinite}' +
      '@keyframes hzdetnow{0%,100%{box-shadow:0 0 0 0 rgba(37,99,235,.2)}50%{box-shadow:0 0 0 4px rgba(37,99,235,.12)}}@media (prefers-reduced-motion:reduce){.hz42.hz38-load .hz42-st li.go{animation:none}}' +
      '.hz9-cmp-act .hz9-cert .ico{width:16px;height:16px}' +
      '@media (max-width:520px){.hz12-sum .nm{flex:1 1 0}.hz12-sum .sp{display:none}.hz12-sum .hz37-hum{flex:1 1 100%;justify-content:center}}' +   // 휴대폰 위 줄: 이름 · 뒤로 · 새 문서 한 줄, AI 작성률 낮추기는 아래 줄 폭 전체
      // 2026.12.03 09:0x 대표('글씨가 겹치고 숫자 쓰인 곳 비율이 안 맞음, 전체 점검'): ① AI 작성률 막대(.mt)에 사이트의 다른 .mt(실측 칸) 여백 · 배경이 붙어
      // 색 막대가 사라지고 아래 구간 글과 어긋나던 것(한국휴머나이징 · AIHuman) 막음 ② 휴머나이징 안내 칸의 한 줄 설명(.lead)에 사이트 첫 화면 글 크기가 붙던 것 맞춤
      // ③ 휴대폰 위 줄: 글 이름이 단추에 눌려 '붙...'처럼 잘리고 글자 수가 단추와 겹치던 것 → 이름 한 줄, 그 아래 뒤로 · 새 문서 반반, 맨 아래 AI 작성률 낮추기
      '.hz9-g .mt{padding:0;border:0;border-radius:0;background:none;box-shadow:none;text-align:left}' +
      '.hz12-next .price .lead{font-size:15.5px;line-height:1.55;margin:0 0 2px;max-width:none;letter-spacing:normal}' +
      '.hz12-sum .nm small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      // 2026.12.03 09:30 대표('뒤로 · 새 문서는 작게, AI 작성률 낮추기가 메인', '돌릴 때 1 · 2 · 3 · 4 비율이 안 맞아 안 예쁨'):
      // 위 줄 뒤로 · 새 문서는 작은 보조 단추(이름 줄 오른쪽), AI 작성률 낮추기는 크고 굵은 주 단추(휴대폰은 아래 한 줄 전체).
      // 진행 화면 단계 칩은 3 + 1 로 갈라지던 것을 2 × 2 같은 폭으로(상세 결과 불러오기 세 줄은 한 줄씩 같은 폭)
      '.hz12-sum .hz37-back,.hz12-sum .hz37-new{flex:none;height:32px;padding:0 11px;gap:5px;font-size:13px;font-weight:600;box-shadow:none}' +
      '.hz12-sum .hz37-back .ico,.hz12-sum .hz37-new .ico{width:14px;height:14px}' +
      '.hz12-sum .hz37-hum{height:44px;padding:0 20px;gap:8px;font-size:15px;font-weight:700;border-radius:12px}' +
      '.hz12-sum .hz37-hum .ico{width:18px;height:18px}' +
      '@media (max-width:520px){.hz12-sum{column-gap:8px}.hz12-sum .hz37-back,.hz12-sum .hz37-new{height:30px;padding:0 9px;font-size:12.5px}.hz12-sum .hz37-hum{height:48px;font-size:15.5px}}' +
      '@media (max-width:350px){.hz12-sum .ic{display:none}.hz12-sum .hz37-back,.hz12-sum .hz37-new{padding:0 8px}}' +
      '.hz42 .hz42-st{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;width:100%;max-width:400px;margin-left:auto;margin-right:auto}' +
      '.hz42 .hz42-st li{min-width:0;justify-content:center;text-align:center;white-space:normal}' +
      '.hz42 .hz42-st li span{flex:none}' +
      '.hz42.hz38-load .hz42-st{grid-template-columns:minmax(0,1fr);max-width:340px}' +
      '.hz42.hz38-load .hz42-st li{justify-content:flex-start;text-align:left;border-radius:12px;padding:7px 12px 7px 8px}' +
      // 2026.12.03 대표 '저 박스 크기 자체를 좀 키워줘': 오른쪽 단추 묶음을 왼쪽 글(꼬리표 · 제목 · 설명) 높이만큼 크게. PC 는 머리를 두 칸 격자로(단추 묶음이 글 높이를 채움)
      '.hz9-cmp-act .btn{height:46px;min-height:46px;padding:0 20px;gap:8px;font-size:15px;font-weight:600;border-radius:12px;letter-spacing:-.01em}' +
      '.hz9-cmp-act .ico,.hz9-cmp-act .hz9-cert .ico{width:18px;height:18px}' +
      '@media (min-width:1001px){.hz7-res.hz9 .hz9-cmp-h:has(.hz9-cmp-act){grid-template-columns:minmax(0,1fr) auto;column-gap:28px;align-items:start}' +
      '.hz7-res.hz9 .hz9-cmp-h:has(.hz9-cmp-act) > :not(.hz9-cmp-act){grid-column:1}' +
      '.hz7-res.hz9 .hz9-cmp-h:has(.hz9-cmp-act) .hz9-tagl,.hz7-res.hz9 .hz9-cmp-h:has(.hz9-cmp-act) > h2,.hz7-res.hz9 .hz9-cmp-h:has(.hz9-cmp-act) > p{padding-right:0}' +
      '.hz7-res.hz9 .hz9-cmp-h .hz9-cmp-act{position:static;grid-column:2;grid-row:1 / span 3;align-self:stretch;justify-self:end;display:grid;grid-template-columns:auto;grid-auto-rows:minmax(46px,1fr);gap:10px;margin:0}' +
      '.hz7-res.hz9 .hz9-cmp-h .hz9-cmp-act:has(.hz9-cert):has(.hz9-less){grid-template-columns:auto auto}' +
      '.hz7-res.hz9 .hz9-cmp-h .hz9-cmp-act:has(> .btn:only-child){align-self:start}' +
      '.hz7-res.hz9 .hz9-cmp-h .hz9-cmp-act .btn{height:auto}}' +
      '@media (min-width:1001px) and (max-width:1180px){.hz9-cmp-act .btn{padding:0 16px;font-size:14.5px}}' +
      '@media (max-width:520px){.hz9-cmp-act .btn{height:auto;min-height:46px;padding:8px 16px;font-size:15px}}' +
      // 2026.12.03 2단계 위 줄: 둘째 줄 왼쪽 'AI 작성률 낮추기'(주) · 오른쪽 '상세 결과서'(흰 단추, 같은 높이)
      '.hz12-sum:has(.hz37-br){row-gap:0}' +
      '.hz12-sum .hz37-br{flex:0 0 100%;height:0}' +
      '.hz12-sum .hz37-br ~ .hz37-hum,.hz12-sum .hz37-br ~ .hz37-cert{margin-top:10px}' +
      '.hz12-sum .hz37-gap{flex:1 1 0;min-width:0}' +
      // 2026.12.04 대표 '버튼 좀 가시성좋게': 위 줄 세 단추. 한 번에(파란 큰 단추, 두 줄 글 · 토큰) · 만 낮추기 · 상세 결과서만(옅은 파랑 바탕 · 파란 테두리 · 굵은 글)
      '.hz12-sum .hz37-tri{flex:1 1 100%;display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:12px}' +
      '.hz12-sum .hz37-tri .k-btn{height:auto;min-height:60px;border-radius:14px;white-space:normal;word-break:keep-all;line-height:1.3;letter-spacing:-.01em}' +
      '.hz12-sum .hz37-both{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"i t k" "i s k";column-gap:12px;row-gap:2px;align-items:center;justify-content:stretch;text-align:left;padding:10px 14px 10px 16px;box-shadow:0 12px 26px -14px rgba(21,94,239,.75)}' +
      '.hz12-sum .hz37-both>.ico{grid-area:i;width:22px;height:22px}' +
      '.hz12-sum .hz37-both .tx{display:contents}' +
      '.hz12-sum .hz37-both .tx b{grid-area:t;font-size:16.5px;font-weight:800;line-height:1.25}' +
      '.hz12-sum .hz37-both .tx small{grid-area:s;font-size:12.5px;font-weight:500;line-height:1.3;opacity:.9}' +
      '.hz12-sum .hz37-both .tk{grid-area:k;font-size:14px;font-weight:800;padding:5px 10px;border-radius:8px;background:rgba(255,255,255,.2);white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.hz12-sum .hz37-one,.hz12-sum .hz37-rep{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:9px 14px;font-size:15px;font-weight:700;color:#1d4ed8;background:#eef4ff;border:1.5px solid #9db8f5;box-shadow:none;text-align:center}' +
      '.hz12-sum .hz37-one:hover,.hz12-sum .hz37-rep:hover{background:#e0eaff;border-color:#2563eb;color:#1e40af}' +
      '.hz12-sum .hz37-one .ico,.hz12-sum .hz37-rep .ico{width:18px;height:18px;flex:none}' +
      '.hz12-sum .hz37-tri .tkn{font-size:inherit;font-weight:inherit;white-space:nowrap}.hz12-sum .hz37-tri .tkn i{font-style:normal}' +
      '@media (max-width:900px){.hz12-sum .hz37-tri{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.hz12-sum .hz37-both{grid-column:1 / -1}}' +
      '@media (max-width:520px){.hz12-sum .hz37-tri{gap:8px;margin-top:10px}.hz12-sum .hz37-both{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"t k" "s k";min-height:62px;padding:11px 12px 11px 14px}.hz12-sum .hz37-both>.ico{display:none}.hz12-sum .hz37-both .tx b{font-size:15.5px}.hz12-sum .hz37-both .tx small{font-size:12px}.hz12-sum .hz37-one,.hz12-sum .hz37-rep{min-height:54px;padding:8px 8px;font-size:14px;gap:6px}.hz12-sum .hz37-one .ico,.hz12-sum .hz37-rep .ico{width:16px;height:16px}.hz12-sum .hz37-one .tx,.hz12-sum .hz37-rep .tx{display:flex;flex-direction:column;align-items:center;line-height:1.25}.hz12-sum .hz37-tri .tkn{font-size:13px;opacity:.85}.hz12-sum .hz37-tri .tkn i{display:none}}' +
      '.hz12-sum .hz37-cert{flex:none;height:44px;padding:0 18px;gap:7px;font-size:14.5px;font-weight:600;border-radius:12px;box-shadow:none}' +
      '.hz12-sum .hz37-cert .ico{width:17px;height:17px}' +
      '@media (max-width:520px){.hz12-sum .hz37-gap{display:none}.hz12-sum .hz37-cert{flex:1 1 100%;justify-content:center;height:44px}}' +
      '@media (min-width:1001px){.hz9-cmp-act:has(.hz9-cert):has(.hz9-less){display:grid;grid-template-columns:auto auto;align-items:stretch}.hz9-cmp-act:has(.hz9-less) .hz9-cert{order:3;grid-column:1 / -1}.hz9-cmp-act:has(.hz9-cert) .hz9-less{order:2}.hz9-cmp-h:has(.hz9-cert):has(.hz9-less) > h2{padding-right:420px}}' +
      '@media (min-width:521px) and (max-width:1000px){.hz9-cmp-act:has(.hz9-cert):has(.hz9-less){grid-template-columns:1fr 1fr}.hz9-cmp-act:has(.hz9-less) .hz9-cert{order:3;grid-column:1 / -1}.hz9-cmp-act:has(.hz9-cert) .hz9-less{order:2}}' +
      '.hz-dlr{position:fixed;left:50%;bottom:24px;z-index:2147483002;transform:translateX(-50%);display:flex;align-items:center;gap:12px;width:max-content;max-width:calc(100% - 24px);padding:9px 9px 9px 18px;border-radius:14px;background:#0f172a;color:#fff;font-size:14.5px;line-height:1.4;box-shadow:0 16px 40px -12px rgba(15,23,42,.55);word-break:keep-all}' +
      '.hz-dlr .t{display:inline-flex;align-items:center;gap:9px;min-width:0}.hz-dlr .t .ico{width:18px;height:18px;flex:none;color:#93c5fd}.hz-dlr .t b{font-weight:700}' +
      '.hz-dlr .btn{height:38px;min-height:38px;padding:0 16px;gap:6px;border-radius:10px;font-size:14px;font-weight:600;white-space:nowrap}.hz-dlr .btn .ico{width:16px;height:16px}' +
      '.hz-dlr .x{flex:none;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:#94a3b8;font-size:22px;line-height:1;cursor:pointer}.hz-dlr .x:hover{color:#fff;background:rgba(255,255,255,.1)}' +
      '@media (max-width:520px){.hz-dlr{left:12px;right:12px;bottom:14px;transform:none;width:auto;padding-left:14px;gap:8px}.hz-dlr .t{flex:1 1 auto;font-size:14px}}' +
      '.hz-toast{position:fixed;left:50%;bottom:24px;z-index:2147483001;transform:translateX(-50%);width:max-content;max-width:min(520px,calc(100% - 32px));padding:12px 18px;border-radius:12px;background:rgba(15,23,42,.92);color:#fff;font-size:14px;line-height:1.5;box-shadow:0 12px 30px -10px rgba(0,0,0,.4);word-break:keep-all;text-align:center}';
    (document.head || document.documentElement).appendChild(st);
  })();
  function toast(m) {
    var o = document.querySelector('.hz-toast'); if (o && o.parentNode) o.parentNode.removeChild(o);
    var t = document.createElement('div'); t.className = 'hz-toast'; t.setAttribute('role', 'status'); t.textContent = m;
    document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4200);
  }
  function detHtml(M) {   // 무료 결과: 휴머나이징 칸 아래 '상세 검사 결과서 PDF 다운로드'(누르면 토큰 검사 → 끝나면 PDF 저절로)
    if (M.full || M.band.key === 'short') return '';
    var c = chkCost(chunk(M.src || '').parts.filter(function (p) { return p; })), n = nAi(M), show = !S.pass || isCr();
    return '<section class="hz-det" aria-labelledby="hzDetT"><div class="t"><h3 id="hzDetT">AI 작성률 상세 결과서</h3><p>' + (n ? 'AI 검출 문장 ' + n2(n) + '개 상세 분석' : '문장별 AI 점수와 검출 위치까지 세부 분석 결과를 확인하세요.') + '</p></div>' +
      '<button class="btn btn-g btn-l hz-det-go" type="button" data-act="fullcheck" data-pdf><span>상세 결과서' + (S.pass ? '만' : '') + ' 받기' + (show ? ' · ' + tkF(c) : '') + '</span>' + ico('arrow') + '</button></section>';
  }
  function autoFile() {   // 휴머나이징(토큰)이 끝나면 개선본 파일을 저절로 내려받음
    var F = S.fx; if (!F || !F.text || !window.AMTextIn || F.dl) return; F.dl = 1;
    setTimeout(function () { if (S.fx === F) { try { getFile(outKind(F.src)); } catch (e) { /* 단추로 받음 */ } } }, 600);
    /* 2026.12.03 12:41 대표 '휴머나이징 했는데 상세 결과서 다운로드는 다시 토큰을 써서 돌려서 다운로드 받게': 개선한 글의 결과서 PDF 는 여기서 저절로 받지 않음
       ('상세 결과서 받기 · N토큰' 단추로 새로 상세 검사한 뒤 받음). 개선본 다음에 PDF 를 잇달아 받으면 크롬이 두 번째 파일을 '여러 파일 다운로드'로 막기도 했음 */
  }
  function b64Blob(b, type) { var bin = atob(b), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Blob([u8], { type: type }); }
  /* 2026.12.03 12:39 대표 '여전히 상세 결과서 PDF 자동 다운로드 안된다': 서버는 PDF 를 만들어 돌려줬는데(12:38 · 12:40 · 12:42) 파일이 안 생김.
     크롬은 손님이 누르지 않은 채 두 번째 파일을 받으려 하면 '여러 파일 다운로드'로 묻거나 막고, 그 뒤로는 그 탭의 다운로드를 모두 막기도 함.
     그래서 마지막으로 누른 뒤 이미 한 파일을 받았으면 바로 받지 않고 '준비 완료 · 다운로드' 줄을 띄워 한 번 눌러 받게 함 */
  var DLG = { ui: 0, at: 0 };
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { DLG.ui = Date.now(); }, true); });
  function saveRaw(blob, name) {
    DLG.at = Date.now();
    try { if (window.AMTextIn && typeof AMTextIn.save === 'function') { AMTextIn.save(blob, name); return; } } catch (e) { /* 아래로 */ }
    var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 4000);
  }
  function saveAs(blob, name, what) {   // 바로 받았으면 true, '준비 완료' 줄을 띄웠으면 false
    if (DLG.at && DLG.at >= DLG.ui) { dlReady(blob, name, what); return false; }
    saveRaw(blob, name); return true;
  }
  function dlReady(blob, name, what) {
    var o = document.getElementById('hzDlReady'); if (o && o.parentNode) o.parentNode.removeChild(o);
    var t0 = document.querySelector('.hz-toast'); if (t0 && t0.parentNode) t0.parentNode.removeChild(t0);
    var d = document.createElement('div'); d.id = 'hzDlReady'; d.className = 'hz-dlr'; d.setAttribute('role', 'status');
    d.innerHTML = '<span class="t">' + ico('file') + '<span><b>' + esc(what || '파일') + '</b> 준비 완료</span></span><button type="button" class="btn btn-p btn-s" data-dlr="go">' + ico('download') + '<span>다운로드</span></button><button type="button" class="x" data-dlr="x" aria-label="닫기">&times;</button>';
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-dlr]'); if (!b) return; if (b.getAttribute('data-dlr') === 'go') { saveRaw(blob, name); toast('내려받았어요. 다운로드 폴더를 확인해 주세요.'); } if (d.parentNode) d.parentNode.removeChild(d); });
    document.body.appendChild(d);
  }
  function certLib() {
    if (window.AMCert && AMCert.doc) return Promise.resolve(window.AMCert);
    return new Promise(function (ok, no) {
      var sc = document.createElement('script'); sc.src = '/assets/cert.js?v=20261203a';
      sc.onload = function () { if (window.AMCert && AMCert.doc) { CERT_ST = 2; ok(window.AMCert); } else no(new Error('cert')); };
      sc.onerror = function () { no(new Error('cert')); };
      document.head.appendChild(sc);
    });
  }
  function certData(M, by) {   // certGo 의 결과확인서 자료와 같음(madeBy 만 더함)
    var b = M.band, n = nAi(M), segN = M.segs.length || M.segN, now = new Date(), lvl = { hi: 0, mid: 0, low: 0 };
    var sents = (M.sentences || []).map(function (s) { var g = lvOf(s); if (g >= 3) lvl.hi++; else if (g === 2) lvl.mid++; else if (g === 1) lvl.low++; return { t: s.t, para: s.para, p: s.p, ai: g > 0 ? 1 : 0, g: g > 0 ? g : 0, lock: s.lock && !M.full }; });
    return {
      no: M.cn || AMCert.makeNo('AM', sents.map(function (x) { return x.t || ''; }).join(' '), now), doc: (S.docName || '업로드 글'), user: { code: S.pass || '', email: '' },
      chars: M.chars, noSp: 1, n: M.n, rate: M.rate, band: { key: b.key }, stats: { aiN: n, hi: lvl.hi, mid: lvl.mid, low: lvl.low, segN: segN, segAi: M.segAi },
      checkedAt: stamp(M.at ? new Date(M.at) : now), issuedAt: stamp(now), engine: 'DET ' + ((String(M.v || '').match(/^\d+\.\d+/) || ['1.4'])[0]), critName: CERT_B.crit,
      thr: { risk: J.RISK_RATE, unfit: J.UNFIT_RATE, mid: J.MID }, opinion: M.opinion || [], sentences: sents, feat: M.feat || [], madeBy: by || ''
    };
  }
  function imgData(u) {   // 결과확인서 그림을 data: 로(서버는 바깥 주소를 읽지 않음). SVG 는 PDF 변환기가 못 그릴 수 있어 PNG(높이 120px)로
    if (IMGS[u]) return Promise.resolve(IMGS[u]);
    return fetch(u, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('img'); return r.blob(); }).then(function (bl) {
      if (!bl || !bl.size || bl.size > 800 * 1024) throw new Error('img');
      if (!/svg/i.test(bl.type || '') && !/\.svg(\?|$)/i.test(u)) return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { var d = String(fr.result || ''); if (/^data:image\/(png|jpe?g|gif|webp)/i.test(d)) ok(d); else no(new Error('img')); }; fr.onerror = function () { no(fr.error); }; fr.readAsDataURL(bl); });
      return bl.text().then(function (t) {
        var m = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(t), H = 120, W = Math.max(1, Math.round((m ? +m[1] : 400) / (m ? +m[2] : 100) * H));
        t = t.replace(/<svg\b([^>]*)>/, function (a, at) { return '<svg' + at.replace(/\s(width|height)="[^"]*"/g, '') + ' width="' + W + '" height="' + H + '">'; });
        var url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
        return new Promise(function (ok, no) {
          var im = new Image();
          im.onload = function () { try { var c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(im, 0, 0, W, H); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); } catch (e) { no(e); } };
          im.onerror = function () { URL.revokeObjectURL(url); no(new Error('img')); };
          im.src = url;
        });
      });
    }).then(function (d) { IMGS[u] = d; return d; });
  }
  function inlineImgs(h) {
    var L = [], re = /\ssrc="([^"]+)"/g, m;
    while ((m = re.exec(h))) if (!/^(data:|#)/i.test(m[1]) && L.indexOf(m[1]) < 0) L.push(m[1]);
    return Promise.all(L.map(function (u) { return imgData(u.replace(/&amp;/g, '&')).then(function (d) { return [u, d]; }, function () { return [u, '']; }); })).then(function (R) {
      R.forEach(function (x) { h = x[1] ? h.split(' src="' + x[0] + '"').join(' src="' + x[1] + '"') : h.replace(new RegExp('<img[^>]*\\ssrc="' + x[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>', 'g'), ''); });
      return h;
    });
  }
  function pdfPost(body, ms) {
    var ctl = window.AbortController ? new AbortController() : null, tm = ctl ? setTimeout(function () { ctl.abort(); }, ms || 120000) : 0;
    return fetch(PDF_API, { method: 'POST', body: JSON.stringify(body), redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(tm); return j; }, function (e) { clearTimeout(tm); throw e; });
  }
  function pdfName(M) { var b = String(S.docName || '').replace(/\.[a-z0-9]+$/i, '').replace(/_개선본$/, '').trim().slice(0, 60) || CERT_B.ko; return b + ((M && M.fix) || (S.src && S.src.applied) ? '_개선본' : '') + '_AI작성률검사_결과확인서.pdf'; }   // 2026.12.03 개선한 글을 새로 상세 검사한 결과서는 이름에 '_개선본'
  function pdfGet(auto, M0) {   // 결과확인서 PDF 파일 내려받기. 못 받으면 예전 인쇄 창(report). M0: 다듬은 결과 칸의 바꾼 글 판정(2026.12.02 23:1x)
    var M = M0 || S.res; if (!M || !M.full) return;
    var fb = function () { if (S.bothPdf === 'run' && !M0) { S.bothPdf = 'fail'; bothMark(); return; } if (auto && M0) { toast('상세 결과서 PDF를 저절로 받지 못했어요. 상세 결과서 다운로드 단추를 눌러 주세요.'); return; } if (M0 && S.fx && S.fx.after === M0) useFix(); if (S.res === M) report(); else toast('결과확인서 PDF를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.'); };   // 저절로 받기(개선한 글)가 안 되면 화면은 그대로 두고 알림만   // 못 받으면 예전처럼 인쇄 창(다듬은 결과면 바꾼 글 결과로 옮긴 뒤)
    var key = (M.cn || '') + '|' + (M.chars || 0), name = M0 ? pdfName().replace(/(_개선본)?_AI작성률검사_결과확인서\.pdf$/, '_개선본_AI작성률검사_결과확인서.pdf') : pdfName(M);   // 2026.12.03 개선한 글의 결과서는 이름에 '_개선본'
    if (PDFS[key]) { if (saveAs(PDFS[key], name, '상세 결과서 PDF')) toast('결과확인서 PDF를 내려받았어요. 다운로드 폴더를 확인해 주세요.'); return; }
    if (!S.pass || !window.fetch || !window.Blob || !window.Promise) { fb(); return; }
    if (PDF_RUN) return;
    var busy = function (on) { [].forEach.call(out.querySelectorAll('[data-act="report"], [data-act="fxcert"]'), function (x) { x.disabled = on; }); };
    busy(true); toast(auto ? '상세 검사 결과서 PDF를 준비하고 있어요. 잠시 뒤 저절로 내려받아집니다.' : '결과확인서 PDF를 만드는 중이에요.');
    PDF_RUN = certLib().then(function (AM) { return inlineImgs(AM.doc(certData(M, 'dl'), CERT_B)); })
      .then(function (h) {
        if (!h || h.length > 3800000) throw new Error('cert');
        return pdfPost({ action: 'am.certpdf', _o: location.hostname, cid: cid(), pass: S.pass, cert: { name: name, html: h } }, 120000);
      })
      .then(function (r) {
        if (!r || !r.ok || !r.b64) throw r || new Error('pdf');
        PDFS[key] = b64Blob(r.b64, 'application/pdf');
        var sv = saveAs(PDFS[key], name, '상세 결과서 PDF'); if (S.bothPdf === 'run' && !M0) { S.bothPdf = sv ? 'ok' : 'ready'; bothMark(); }   // 2026.12.03 한 번에: 진행 창 줄
        if (sv) { toast('결과확인서 PDF를 내려받았어요. 다운로드 폴더를 확인해 주세요.'); stat('결과확인서 PDF를 내려받았습니다'); } else stat('결과확인서 PDF가 준비됐습니다. 다운로드 단추를 눌러 받아 주세요');
      })
      .catch(function () { var o = document.querySelector('.hz-toast'); if (o && o.parentNode) o.parentNode.removeChild(o); fb(); })
      .then(function () { PDF_RUN = null; busy(false); });
  }
  function certGo(M) {
    if (CERT_ST < 0) return false;
    if (!window.AMCert) {
      if (CERT_ST === 1) return true;
      CERT_ST = 1;
      var sc = document.createElement('script'); sc.src = '/assets/cert.js?v=20261203a';
      sc.onload = function () { CERT_ST = window.AMCert ? 2 : -1; report(); };
      sc.onerror = function () { CERT_ST = -1; report(); };
      document.head.appendChild(sc);
      return true;
    }
    var b = M.band, n = nAi(M), segN = M.segs.length || M.segN, now = new Date(), lvl = { hi: 0, mid: 0, low: 0 };
    var sents = (M.sentences || []).map(function (s) { var g = lvOf(s); if (g >= 3) lvl.hi++; else if (g === 2) lvl.mid++; else if (g === 1) lvl.low++; return { t: s.t, para: s.para, p: s.p, ai: g > 0 ? 1 : 0, g: g > 0 ? g : 0, lock: s.lock && !M.full }; });
    try {
      AMCert.print({
        no: M.cn || AMCert.makeNo('AM', sents.map(function (x) { return x.t || ''; }).join(' '), now), doc: (S.docName || '업로드 글'), user: { code: S.pass || '', email: '' },
        chars: M.chars, noSp: 1, n: M.n, rate: M.rate, band: { key: b.key }, stats: { aiN: n, hi: lvl.hi, mid: lvl.mid, low: lvl.low, segN: segN, segAi: M.segAi },
        checkedAt: stamp(M.at ? new Date(M.at) : now), issuedAt: stamp(now), engine: 'DET ' + ((String(M.v || '').match(/^\d+\.\d+/) || ['1.4'])[0]), critName: CERT_B.crit,   /* 서버 판정 기준 이름(AIMarker …) 대신 이 사이트 이름 */
        thr: { risk: J.RISK_RATE, unfit: J.UNFIT_RATE, mid: J.MID }, opinion: M.opinion || [], sentences: sents, feat: M.feat || []
      }, CERT_B, { title: CERT_B.ko + '_AI작성률검사_결과확인서_' + stamp(now).replace(/[.: ]/g, '') });
      return true;
    } catch (e) { CERT_ST = -1; return false; }
  }
  function report() {
    var M = S.res; if (!M || !M.full) return;
    var el = document.getElementById('hzReport');
    if (!el) { el = document.createElement('section'); el.id = 'hzReport'; document.body.appendChild(el); }
    var b = M.band, n = nAi(M), segN = M.segs.length || M.segN, pct = function (a, c) { return c ? Math.round(a / c * 100) : 0; };
    var rows = M.segs.filter(function (g) { return g.ai; }).map(function (g) { return '<tr><td>' + pad3(g.no) + '</td><td>' + n2(g.c) + '자</td><td>' + n2(g.a) + '자</td><td><b>' + g.share + '%</b></td><td>' + ((g.hi || 0) + (g.mid || 0) + (g.low || 0)) + '문장</td><td>' + esc((g.feat || []).map(function (c) { var f = (M.feat || []).filter(function (x) { return x.cat === c; })[0]; return f ? f.name : ''; }).filter(Boolean).join(', ') || '문장 짜임 · 말투') + '</td><td>' + (g.share >= 50 ? '수정 권고' : '확인 권고') + '</td></tr>'; }).join('');
    var featRows = (M.feat || []).map(function (f) { return '<tr><td><b>' + esc(f.name) + '</b><small>' + esc(q2(f.why || '')) + '</small></td><td>' + f.segs + '구간</td><td>' + f.share + '%</td><td>' + f.n + '건</td><td>' + (f.tags || []).map(function (t) { return '“' + esc(t) + '”'; }).join(' · ') + '</td></tr>'; }).join('');
    var keepE = S.edits, keepS = S.sel; S.edits = {}; S.sel = -1;   // 결과서는 검사한 그 글로(다시 검사하지 않은 고친 문장은 넣지 않음)
    var docH = docHtml(M).replace(/ tabindex="-?\d" role="button"/g, ''); S.edits = keepE; S.sel = keepS;
    var bars = (M.feat || []).map(function (f) { return '<div class="rb"><span>' + esc(f.name) + '</span><i><em style="width:' + Math.max(2, f.share) + '%"></em></i><b>' + f.share + '%</b></div>'; }).join('');
    var tiles = M.segs.map(function (g) { return '<span class="rt' + (g.ai ? ' ai' : '') + '"><b>' + pad3(g.no) + '</b>' + g.share + '%</span>'; }).join('');
    var docName = S.docName ? esc(S.docName) : '업로드 글';
    var secs = (tiles ? '<h2>구간별 검출 현황</h2><div class="rp8-tiles">' + tiles + '</div>' : '') +
      (featRows ? '<h2>01 · AI 문체 특성 프로파일</h2><div class="rp8-bars">' + bars + '</div><table class="rp8-t"><thead><tr><th>특성</th><th>구간 수</th><th>비중</th><th>건수</th><th>예시 표현</th></tr></thead><tbody>' + featRows + '</tbody></table>' : '') +
      '<h2>02 · 통합 원문 전문 분석</h2>' + legendHtml() + legendNote() + '<div class="rp8-doc">' + docH + '</div>' +
      (rows ? '<h2>03 · AI 검출 구간 요약</h2><table class="rp8-t"><thead><tr><th>구간</th><th>글자 수</th><th>AI 글자</th><th>비중</th><th>AI 검출 문장</th><th>주요 특성</th><th>권고</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '<h2>04 · 문장 판정 분포</h2><div class="rp8-dist"><div class="rd"><i class="ai" style="width:' + pct(n, M.n) + '%"></i></div><p><span><i class="ai"></i>AI 검출 문장 <b>' + n + '문장</b>(' + pct(n, M.n) + '%)</span><span><i></i>표시 없음 <b>' + Math.max(0, M.n - n) + '문장</b></span></p></div>' +
      '<h2>05 · 판정 기준(' + esc(M.critName || '한국휴머나이저 판정 기준 1.6') + ')</h2><ul class="rp8-crit"><li><b>AI 검출 문장</b> 판별 모델이 앞뒤 문장과 함께 보고 매긴 AI 점수가 ' + J.MID + ' 이상인 문장, 또는 ' + J.MID + ' 미만이어도 앞뒤 문맥까지 본 구간 판정에서 AI로 검출된 문장. 결과에는 한 가지 표시(AI 검출)로 나타냄</li><li><b>AI 작성률</b> 문장마다 AI 점수에 따른 AI 가능성(7~92%)을 글자 수(공백 제외)만큼 반영해 더한 값</li>' + (M.ck ? '<li><b>논문 · 연구 글</b> 다른 AI 검사기의 실제 결과확인서와 대조해 맞춘 엄격 기준으로 문장 점수를 매김. 본문 문장만 세므로 목차 · 표 · 참고문헌까지 넣어 나누는 검사기의 수치보다 높게 나올 수 있음</li>' : '') + '<li><b>구간</b> 문단 단위(30자 미만은 다음 문단과 합치고 1,000자를 넘으면 문장 경계에서 나눔). 구간 글자의 ' + J.SEG_AI + '% 이상이 AI 검출 문장이면 검출 구간</li><li><b>부적합(AI 검출됨)</b> 작성률 ' + J.UNFIT_RATE + '% 이상, 또는 검출 구간이 전체의 절반 이상(2구간 이상일 때), 또는 AI 대화창 흔적 1곳 이상</li><li><b>고위험(AI 일부 검출)</b> 작성률 ' + J.RISK_RATE + '% 이상, 또는 검출 구간 1곳 이상, 또는 AI 점수 ' + J.MID + ' 이상 문장 1개 이상</li><li><b>안전(AI 검출 안 됨)</b> 위에 해당하지 않음 · ' + J.SHORT + '자 미만은 판단 보류</li></ul>' +
      '<footer class="rp8-note">본 결과상세내역서는 참고용 분석 자료이며, 최종 판단은 제출처의 기준과 심사자의 판단에 따릅니다. AI 작성률과 판정은 판별 모델과 정해진 판정 기준으로 계산한 추정값이며 증명이 아니고, 법률 자문이 아닙니다. AI를 사용하지 않았다는 증명서가 아닙니다. 사람이 쓴 글도 높게, AI가 쓴 글도 낮게 나올 수 있으며 다른 검사기와 결과가 다를 수 있습니다. 같은 글을 다시 넣으면 같은 검사 번호와 같은 결과가 나옵니다. 결과만으로 다른 사람을 판단하지 마세요. 글은 저장하지 않으며 이 결과상세내역서는 이용자의 브라우저에서 만들어졌습니다. 한국휴머나이저(humanizer.co.kr) · 운영 성균관컨설팅</footer>';
    if (certGo(M)) return;   // 2026.12.02 새 결과확인서(cert.js). 못 불러오면 아래 예전 내역서
    el.innerHTML = '<div class="rp8"><header class="rp8-top"><div><small>한국휴머나이저 · humanizer.co.kr</small><h1>AI 작성률 검사 결과상세내역서</h1></div><dl><div><dt>검사 번호</dt><dd>' + esc(M.cn) + '</dd></div><div><dt>발행일</dt><dd>' + esc(stamp(new Date())) + '</dd></div><div><dt>판정 기준</dt><dd>' + esc(M.critName || '한국휴머나이저 판정 기준 1.6') + '</dd></div><div><dt>판별 모델</dt><dd>' + esc(M.model || 'det') + '</dd></div></dl></header>' +
      '<section class="rp8-sum ' + bandCls(b.key) + '"><div class="g">' + gauge(M.rate, b, { chars: M.chars }) + '</div><div class="j"><p class="hz9-hl">' + stIco(b.key) + '<span>' + esc(headOf(b)) + '</span></p><p class="sub">' + esc(subLine(M)) + '</p><div class="hz9-row"><span class="hz9-lbl">판정</span>' + chip(b) + '</div>' + scaleFor(M) + whyHtml(b) + '</div></section>' +
      '<table class="rp8-kv"><tr><th>검사한 글</th><td>' + docName + ' · ' + n2(M.chars) + '자(공백 제외) · ' + n2(M.n) + '문장</td><th>' + (isCr() ? '토큰 코드' : '이용권') + '</th><td>' + esc(S.ps ? (S.ps.credit ? (S.ps.biz ? '기업 토큰' : '토큰') : S.ps.name) : '토큰') + '</td></tr><tr><th>AI 검출 글자 수</th><td>' + n2(fChars(M)) + ' / ' + n2(M.chars) + '자(본문의 ' + (M.chars ? Math.round(fChars(M) / M.chars * 100) : 0) + '%, AI 작성률 ' + M.rate + '%)</td><th>AI 검출 구간 수</th><td>' + M.segAi + ' / ' + segN + '구간(' + pct(M.segAi, segN) + '%)</td></tr><tr><th>AI 검출 문장 수</th><td>' + n + ' / ' + n2(M.n) + '문장(' + pct(n, M.n) + '%)</td><th>AI 대화창 흔적</th><td>' + (M.chat ? M.chatList.map(function (c) { return esc(c.name) + ' ' + c.n + '곳'; }).join(', ') : '없음') + '</td></tr></table>' +
      '<h2>종합 분석 의견</h2><ul class="rp8-op">' + M.opinion.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="rp8-adv ' + bandCls(b.key) + '"><b>' + ({ unfit: '개선 필요', risk: '수정 권고' }[b.key] || '참고') + '</b>' + esc(ADV[b.key] || ADV.short) + '</p>' + (M.opDetail.length ? '<ul class="rp8-fix">' + M.opDetail.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + secs + '</div>';
    var done = function () { document.body.classList.remove('hz7-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    document.body.classList.add('hz7-printing');
    setTimeout(function () { try { window.print(); } catch (e) { done(); } }, 60);
  }

  /* ---------- 구매 · 결제 · 코드 창 ---------- */
  function say(el, text, kind) { if (!el) return; el.textContent = text || ''; el.className = 'msg' + (text ? ' on ' + (kind || 'err') : ''); }
  function dlgOpen(d) { if (!d) return; if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function dlgClose(d) { if (d && d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } } }
  var buyDlg = $('#hzBuy'), buyBody = $('#hzBuyBody'), buyTpl = buyBody ? buyBody.innerHTML : '', t0 = 0;
  var STRIKE = true;   // 2026.11.24 23:09 대표 '취소선 가격 삭제'로 껐다가 23:38 대표 '프로랑 맥스는 취소선 … 기존처럼 60,000 120,000'으로 다시 켬(save 가 있는 프로 · 맥스만)
  var BUY_ORD = { lt: 0, pl: 1, pr: 2, mx: 3 };   // 13.39(2026.11.24 22:07 대표 '프로가 먼저 나오면 가격이 높아서 결제 이탈 · 똑같은 박스에 라이트 플러스 프로 맥스 순서로'): 값 순서, 네 칸 같은 크기. 예전(11.23 22:34) 순서 { pr: 0, mx: 1, lt: 2, pl: 3 }   // 13.34(2026.11.23 22:13 대표 '9,900원짜리만 사고 싶게 생겼다 · 밸런스'): 큰 칸(프로 · 맥스)을 위 줄에 크게, 작은 칸(라이트 · 플러스)은 아래 줄에 작게(2 × 2)
  function prodsHtml(sel, noBest, need) {   // 13.17 칸: 배지 · 이름 · 토큰 · 가격(토큰당) · 절약, 이 글이 있으면 '이 글 N번'
    var L = prods().slice().sort(function (a, b) { var x = BUY_ORD[a.id], y = BUY_ORD[b.id]; return (x == null ? 9 : x) - (y == null ? 9 : y); });
    return L.map(function (p) {
      var best = p.best && !noBest, k = need > 0 ? Math.floor(r1(p.cr / need) + 1e-9) : 0;
      var sm = need > 0 && chkBuy() ? (k ? '이 글 ' + (k >= 1000 ? '1,000번 넘게' : '약 ' + n2(k) + '번') : '이 글에는 모자라요') : need > 0 && !k ? '이 글의 AI 작성률을 낮추기엔 부족해요' : (p.who || p.desc || '');   // 13.34 카피휴먼 21:24 문구(라이트 '가볍게' · 플러스 '합리적으로' · 프로 '더 강력하게' · 맥스 '넉넉한 토큰으로 반복'). 결과서 충전은 그대로
      var cls = (best ? 'best ' : p.top ? 'top ' : '') + 'big';   // 13.39 네 칸 같은 크기(예전: p.save ? 'big' : 'sm')
      return '<label class="' + cls + '"><input type="radio" name="product" value="' + esc(p.id) + '"' + (p.id === sel ? ' checked' : '') + '><span>' +
        (best ? '<i class="tg">' + esc(p.badge || '추천 요금제') + '</i>' : p.top ? '<i class="tg top">' + esc(p.badge || '최대 할인 혜택') + '</i>' : '') +
        '<b class="nm">' + esc(p.name) + '</b><b class="tk">' + tk(p.cr) + '<small>토큰</small>' + (p.bonus ? '<i class="bn">+' + tk(p.bonus) + '</i>' : '') + '</b>' +
        (p.list && SHOW_LIST ? '<i class="hz-lp"><s>정가 ' + n2(p.list) + '원</s><b>50%</b></i>' : '') + (p.price ? '<b class="pr">' + n2(p.price) + '원' + (p.save && STRIKE ? (function () { var pl = PRODS.filter(function (x) { return x.id === 'pl'; })[0]; return pl ? ' <s title="정가" style="font-size:.8em;font-weight:600;color:#8A94A6;text-decoration-thickness:1.5px;font-variant-numeric:tabular-nums">' + n2(({ pr: 60000, mx: 120000 })[p.id] || Math.round(p.cr * pl.price / pl.cr)) + '원</s>' : ''; })() : '') + (p.per ? '<small>토큰당 ' + esc(p.per) + '</small>' : '') + '</b>' : '') +   // 11.22 대표: 프로 · 맥스는 요금 칸처럼 줄 그은 금액 · 11.23 22:23 대표: 정가 60,000원 · 120,000원
        (p.save ? '<i class="hz17-sv">플러스 대비 이용 단가 ' + (p.saveTx || p.save + '%') + ' 절감</i>' : '') +
        (sm ? '<small class="ds">' + esc(sm) + '</small>' : '') + '</span></label>';
    }).join('') + '<p class="hz20-pg">한 번의 변환으로 부족하다면 다시 변환해 보세요. 여러 문서의 AI 작성률을 낮추거나 추가 변환을 원하시는 분께는 프로와 맥스 요금제를 추천합니다.</p>';   // 2026.11.25 대표 'AIMarker 처럼'(AIMarker 13.40 문구). 예전: 반복할수록 AI 작성률을 극한까지 낮출 수 있습니다.   // 13.34 카피휴먼 21:24 문구
  }
  function stepsHtml() {   // 바로 결제도, 결제 페이지도 없을 때(주문 → 결제 안내 메일): 결제 순서를 미리
    return '<ol class="hz13-steps" aria-label="결제 순서"><li><b>1</b><span>지금 주문<small>이메일만 적으면 됩니다</small></span></li><li><b>2</b><span>메일로 온 안내대로 카드 · 계좌이체 결제<small>결제 안내 메일은 영업일 하루 안에</small></span></li><li><b>3</b><span>메일로 받은 코드를 넣으면 바로 이어서<small>코드는 결제 확인 뒤 영업일 하루 안에</small></span></li></ol>';
  }
  function shopName(p) { return '한국휴머나이저 ' + p.name + ' · AI 글 인간화 작업 ' + tk(p.cr) + '토큰'; }   // 13.6 성균관컨설팅 결제 페이지의 상품 이름(아임웹 상품 34~37)
  function gateHtml(p, tu, sh) {   // 13.34(2026.11.23, 카피휴먼 21:24 대표 문구와 같게): 긴 설명 대신 결제 단추 아래 두 줄(안전결제 · 결제하면 자동 충전)
    return '<p class="hz19-safe">' + ico('lock') + '<b>성균관컨설팅 안전결제</b><span>회원가입 없이 · 카드 · 토스페이 · 계좌이체</span></p>' +
      '<p class="hz19-auto">' + ico('check') + '<span>' + (tu ? '결제 완료 후 지금 코드에 ' + tk(p.cr) + '토큰이 자동 충전됩니다. 코드를 받았던 이메일로 결제해 주세요.' : '결제 완료 후 입력하신 이메일로 16자리 토큰 코드가 자동 발송됩니다. 발급받은 코드를 등록하면 바로 AI 작성률 낮추기 서비스를 이용할 수 있습니다.') + '</span></p>';   // 2026.11.25 AIMarker 와 같게(예전: 결제 완료 후 토큰이 자동 충전되어 바로 이용할 수 있습니다.)
  }
  function shopLink(pid) {   // 12.1 공식 결제처 성균관컨설팅 결제 페이지(서버 AM_BUY_LINKS 또는 사이트 SHOP_IDX 에 상품 번호가 있을 때)
    var p = prod(pid); if (p && p.link) return p.link;
    var A = window.AMP || {}, ix = A.idx && A.idx[pid];
    if (ix && /^https?:\/\//.test(String(ix))) return String(ix);   // 13.3 상품 번호 대신 결제 페이지 주소 전체를 적어도 됨
    return ix && A.shop ? String(A.shop).replace('%s', encodeURIComponent(ix)) : '';
  }
  function utmLink(u, pid) {   // 13.45(2026.11.26 대표 20:28 '세기 · 모니터링'): 결제 페이지 주소 끝에 utm 만 붙임. 이미 있으면 그대로
    u = String(u || ''); if (!u || /[?&]utm_source=/.test(u)) return u;
    var q = 'utm_source=' + encodeURIComponent(location.hostname.replace(/^www\./, '')) + '&utm_medium=buy_modal&utm_campaign=' + encodeURIComponent(pid || '') + (S.intent ? '&utm_content=' + encodeURIComponent(S.intent) : '');
    var h = u.indexOf('#'), b = h < 0 ? u : u.slice(0, h);
    return b + (b.indexOf('?') < 0 ? '?' : '&') + q + (h < 0 ? '' : u.slice(h));
  }
  function topupOn() { var f = $('#hzBuyForm'), r = f && f.querySelector('input[name="to"]:checked'); return !!(r && r.value === 'this' && isCr()); }
  function buyBtnLabel() {   // 13.6 결제 페이지가 있으면(지금은 상품 34~37 모두) KAIEC 식 안내 + 단추 하나. 이메일 칸은 바로 결제(토스)나 결제 페이지가 없을 때만
    var f = $('#hzBuyForm'); if (!f) return;
    var id = (f.querySelector('input[name="product"]:checked') || {}).value || 'pr', p = prod(id) || PRODS[2], b = f.querySelector('button[type="submit"]'), tu = topupOn();
    var sh = !payReady() && shopLink(id), gate = $('#hzBuyPay'), fb = $('#hzBuyFb');
    needLine(p, tu);
    if (gate) { gate.innerHTML = sh ? gateHtml(p, tu, sh) : ''; gate.hidden = !sh; }
    if (fb) { fb.hidden = !!sh; var ml = fb.querySelector('label[for="hzBuyMail"]'); if (ml) ml.innerHTML = (payReady() ? '영수증을 받을 이메일' : tu ? '결제 안내를 받을 이메일' : '토큰 코드와 결제 안내를 받을 이메일') + ' <em>필수</em>'; }
    if (b) b.innerHTML = payReady() ? ico('card') + '<span>' + n2(p.price) + '원 결제하기</span>' : sh ? '<span>토큰 충전하기 · ' + esc(p.name) + ' ' + n2(p.price) + '원</span>' + ico('arrow') : '<span>' + n2(p.price) + '원 주문하기</span>';
    var am = $('#hzBuyAmt'); if (am) am.textContent = tk(p.cr) + '토큰 ' + n2(p.price) + '원(부가세 포함) · ';
    var n = $('#hzBuyNote'); if (n) n.innerHTML = sh ? '' : payReady() ? (tu ? '카드나 간편결제로 바로 결제합니다. 승인되면 지금 코드에 ' + tk(p.cr) + '토큰이 바로 더해집니다.' : '카드나 간편결제로 바로 결제합니다. 승인되면 이 화면에서 바로 토큰이 열리고, 코드는 메일로도 보내 드립니다.') : stepsHtml() + '<span class="hz19-nt">' + (tu ? '주문하면 성균관컨설팅 결제 안내를 메일로 드리고, 결제가 확인되면 지금 코드에 ' + tk(p.cr) + '토큰을 더해 드립니다.' : '주문하면 성균관컨설팅 결제 안내를 메일로 드리고, 결제가 확인되면 토큰 코드를 메일로 보내 드립니다.') + '</span>';
  }
  function chkBuy() { return S.intent === 'check' || !!(S.buyNeed && S.buyNeed.what === RPT); }   // 11.22 결과서를 받으려고 연 충전 창(코드가 있어 '충전하기'로 열면 S.intent 가 비어 있음)
  function needLine(p, tu) {   // 13.2 이 글 값(원 · 토큰)과, 고른 충전으로 하고 남는 토큰
    var nd = $('#hzBuyNeed'), N = S.buyNeed; if (!nd) return;
    if (!p || (!N && !oldRate())) { nd.hidden = true; nd.innerHTML = ''; return; }
    if (!N) { nd.innerHTML = '새로 충전한 토큰은 새 코드로 메일로 옵니다. 지금 코드에 남은 <b>' + tkw(crLeft()) + '</b>은 그대로 쓸 수 있습니다.'; nd.hidden = false; return; }   // 13.26 예전 값 코드로 그냥 연 충전 창
    var chk = chkBuy(), doW = chk ? '결과서를 받아' : '다듬어', have = r1((tu ? crLeft() : 0) + p.cr), left = r1(have - N.need);
    nd.innerHTML = '<span class="t">이 글(' + n2(N.len) + '자) ' + esc(N.what) + (N.old ? ' · 새 코드로' : '') + '</span><b class="v">' + tk(N.need) + '토큰</b>' +
      (N.old ? '<span class="r">지금 코드에 남은 토큰 <b>' + tk(N.old.left) + '</b> · 지금 코드로는 이 글에 <b>' + tkw(N.old.need) + '</b>이 듭니다. 새로 충전한 토큰은 새 코드로 메일로 오고, 새 코드로는 이 글에 <b>' + tkw(N.need) + '</b>이 듭니다.</span>' : '') +
      '<span class="r">' + (left >= 0 ? tk(p.cr) + '토큰 충전이면 ' + (chk ? '검사하고' : '다듬고') + ' <b>' + tkw(left) + '</b>이 남아요.' : tk(p.cr) + '토큰 충전으로는 ' + tk(-left) + '토큰이 모자라요. 더 큰 충전을 골라 주세요.') +
      (chk ? (!S.intent ? '' : payReady() ? ' 결제하면 이 화면에서 바로 이어서 ' + doW + ' 드립니다.' : ' 메일의 단추를 누르거나 코드를 넣으면 이 글을 바로 이어서 ' + doW + ' 드립니다.') : S.intent && payReady() ? ' 결제하면 이 화면에서 바로 이어서 ' + doW + ' 드립니다.' : ' 넉넉하게 충전하고 반복 변환할수록 AI 작성률을 더욱 강력하게 낮출 수 있습니다.') + '</span>';
    nd.hidden = false;
  }
  function openBuy(pid, why, opt) {
    if (!buyDlg) return;
    if (document.documentElement.classList.contains('is-twa')) { openCode(); if (window.AMTwaNote) window.AMTwaNote(); return; }   // 13.11 플레이 스토어 앱: 충전 창 대신 토큰 코드 넣기(앱 안에서는 결제하지 않음)
    opt = opt || {};
    var old = oldRate(), rm0 = rateMul();   // 13.26 예전 값 코드: 새로 충전한 토큰은 새 코드(새 값)로 오므로, 이 글에 드는 토큰도 새 값으로 셈(opt.need 는 지금 코드의 값으로 센 것)
    var needL = opt.need > 0 ? r1(old ? opt.need / rm0 : opt.need) : 0;
    var wantTop = !old && (pid === 'topup' || (isCr() && pid !== 'new'));
    if (pid && OLD_ID[pid]) pid = OLD_ID[pid];
    if (!prod(pid)) pid = packFor(needL > 0 ? Math.max(0, needL - (wantTop ? crLeft() : 0)) : 0).id;   // 13.13 그냥 열거나 이 글에 맞춰 열면 추천 칸(프로), 모자라면 큰 칸
    buyBody.innerHTML = buyTpl;
    S.buyNeed = needL > 0 ? { need: needL, len: opt.len || 0, what: opt.what || 'AI 휴머나이징', old: old ? { need: r1(opt.need), left: crLeft() } : null } : null;
    var fs = buyBody.querySelector('.hz7-prod'); if (fs) fs.innerHTML = '<legend class="sr">충전할 토큰</legend>' + prodsHtml(pid, false, needL);
    var bh = $('#hzBuyT', buyBody); if (bh) bh.innerHTML = opt.need > 0 ? (chkBuy() ? '충전하고 전체 결과를 바로 보세요' : '지금 충전하고 <span style="white-space:nowrap">AI 작성률을 낮추세요</span>') : 'AI 작성률 낮추기 · 토큰 충전';   // 11.22 대표 문구(휴대폰에서는 '지금 충전하고 / AI 작성률을 낮추세요' 로 끊김)
    var tw = buyBody.querySelector('.hz7-to');
    if (tw) { if (isCr() && !old) { tw.hidden = false; tw.innerHTML = '<legend class="sr">어디에 충전할까요</legend><label><input type="radio" name="to" value="this"' + (wantTop ? ' checked' : '') + '><span><b>지금 코드에 충전</b><small>' + esc(S.pass.replace(/^(.{4}).*(.{4})$/, '$1-····-····-$2')) + ' · 남은 ' + tk(crLeft()) + '토큰</small></span></label><label><input type="radio" name="to" value="new"' + (wantTop ? '' : ' checked') + '><span><b>새 코드로 받기</b><small>다른 사람에게 줄 때</small></span></label>'; } else { tw.hidden = true; tw.innerHTML = ''; } }
    var m = sget('am_buy_mail'); if (m) { var mi = $('#hzBuyMail'); if (mi) mi.value = m; }
    buyBtnLabel();   // 13.2 이 글에 드는 값과 고른 칸으로 남는 토큰(needLine) · 13.6 결제 페이지 안내
    if (why) say(buyBody.querySelector('.msg'), why, 'ok');
    t0 = Date.now(); dlgOpen(buyDlg);
    infoP.then(buyBtnLabel);
    var touch = window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches;
    if (!touch) setTimeout(function () { var i = $('#hzBuyMail'), fb = $('#hzBuyFb'); if (i && fb && !fb.hidden && !i.value) i.focus(); }, 60);
  }
  document.addEventListener('change', function (e) { if (e.target && (e.target.name === 'product' || e.target.name === 'to') && e.target.closest('#hzBuyForm')) buyBtnLabel(); });
  document.addEventListener('click', function (e) { var l = e.target.closest && e.target.closest('[data-later]'); if (l && buyDlg && buyDlg.contains(l)) { e.preventDefault(); dlgClose(buyDlg); } });   // 13.6 '조금 더 둘러볼게요'
  function tossSdk() {
    if (window.TossPayments) return Promise.resolve(window.TossPayments);
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'https://js.tosspayments.com/v2/standard'; s.onload = function () { window.TossPayments ? ok(window.TossPayments) : no(new Error('결제 창을 불러오지 못했습니다.')); }; s.onerror = function () { no(new Error('결제 창을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.')); }; document.head.appendChild(s); });
  }
  function payUrls() { var base = location.origin + location.pathname; return { successUrl: base + '?pay=ok', failUrl: base + '?pay=fail' }; }
  function startPay(r, mail, msg, btn) {
    var p = r.pay, mode = S.info.pay.mode, U = payUrls();
    ssset('am_hz_pay', { text: cur().slice(0, PAID_MAX), tone: tone(), doc: S.docName || '', act: S.intent || '', oid: p.payOrderId, id: r.id, prod: r.product, topup: !!r.topup, at: Date.now() });
    sset('am_buy_mail', mail);
    say(msg, '결제 창을 여는 중…', 'ok');
    return tossSdk().then(function (TP) {
      var tp = TP(S.info.pay.clientKey);
      var req = { orderId: p.payOrderId, orderName: p.orderName, successUrl: U.successUrl, failUrl: U.failUrl, customerEmail: mail };
      if (mode === 'widget') {
        var w = tp.widgets({ customerKey: TP.ANONYMOUS });
        buyBody.innerHTML = '<h2>결제 수단 고르기</h2><p class="hz7-dlg-n">' + esc(r.name) + ' · ' + n2(p.amount) + '원(부가세 포함) · 주문 번호 ' + esc(r.id) + '</p><div id="hzPayMethods"></div><div id="hzPayAgree"></div><button class="btn btn-p btn-l" type="button" id="hzPayGo">' + ico('card') + '<span>' + n2(p.amount) + '원 결제하기</span></button><p class="msg" role="status"></p><p class="hz7-dlg-n">결제는 토스페이먼츠 결제 화면에서 이루어지며, 한국휴머나이저는 카드 번호 등 결제 수단 정보를 받지 않습니다.</p>';
        return w.setAmount({ currency: 'KRW', value: p.amount }).then(function () { return Promise.all([w.renderPaymentMethods({ selector: '#hzPayMethods', variantKey: 'DEFAULT' }), w.renderAgreement({ selector: '#hzPayAgree', variantKey: 'AGREEMENT' })]); }).then(function () {
          var go = $('#hzPayGo'), m2 = buyBody.querySelector('.msg');
          go.addEventListener('click', function () { go.disabled = true; say(m2, '결제 창으로 이동합니다…', 'ok'); Promise.resolve(w.requestPayment(req)).catch(function (e) { go.disabled = false; say(m2, payErr(e)); }); });
        });
      }
      var pm = tp.payment({ customerKey: 'am_' + cid().replace(/[^A-Za-z0-9]/g, '').slice(0, 30) });
      return Promise.resolve(pm.requestPayment(Object.assign({ method: 'CARD', amount: { currency: 'KRW', value: p.amount }, card: { useEscrow: false, flowMode: 'DEFAULT', useCardPoint: false, useAppCardOnly: false } }, req)));
    }).catch(function (e) { if (btn) btn.disabled = false; say(msg, payErr(e)); });
  }
  function tkHash() {   // 2026.12.05 대표 11:20: 하던 일(맡겨 둔 글)이 있을 때만, 결제 페이지 '이어서 낮출 문서' 칸에 보일 이름 · 글자 수 · 종류 · 검사한 AI 작성률(글은 보내지 않음. 공통 코드가 그 탭에만 두고 주소에서 바로 지움)
    try {
      var t = cur(); if (!S.job || !t.replace(/\s+/g, '')) return '';
      var s = S.src && srcLike(t) ? S.src : null, m = s ? /\.([a-z0-9]{2,5})$/i.exec(String(s.name || '')) : null, ext = m ? m[1].toLowerCase() : (s ? String(s.kind || '').toLowerCase() : '');
      var o = { v: 1, b: '한국휴머나이저', n: s ? String(s.name || '').slice(0, 80) : '', c: t.length, k: ext, f: s ? 1 : 0, p: s ? 0 : 1, r: S.res && typeof S.res.rate === 'number' ? S.res.rate : -1, u: location.origin + '/' };
      return '#tkdoc=' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (e) { return ''; }
  }
  function payErr(e) { var c = e && e.code; if (c === 'USER_CANCEL' || c === 'PAY_PROCESS_CANCELED') return '결제를 취소했습니다. 결제는 되지 않았습니다.'; return (e && e.message) || '결제 창을 열지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; }
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.id === 'hzBuyForm') {
      e.preventDefault();
      var msg = f.querySelector('.msg'), mail = (f.querySelector('[name="contact"]') || {}).value, pid = (f.querySelector('input[name="product"]:checked') || {}).value || 'pr', btn = f.querySelector('button[type="submit"]'), to = topupOn() ? S.pass : '';
      mail = String(mail || '').trim();
      var shop = !payReady() && shopLink(pid), pk = prod(pid);
      if (shop) shop = utmLink(shop, pid);   // 13.45 아임웹 유입 통계에서 어느 사이트 · 어느 창에서 왔는지 보이게(결제 · 상품은 그대로)
      if (shop && shop.indexOf('#') < 0) shop += tkHash();   // 2026.12.05 결제 페이지 '이어서 낮출 문서' 칸(글은 보내지 않음)
      if (shop && pk) {   // 13.6 결제 페이지가 있으면 KAIEC 처럼 바로: 묻는 것 없이 새 창으로 성균관컨설팅 결제 페이지(이름 · 이메일 · 동의는 그곳 주문서에서). 사이트 쪽 주문 기록은 남기지 않음(결제 내역이 기준)
        btn.disabled = true;
        var win = true; try { window.open(shop, '_blank', 'noopener'); } catch (eW) { win = false; }
        if (AM.payWatch) AM.payWatch();   // 13.18 결제 뒤 바로 확인(돌아오면 서버가 그 자리에서 주문을 보고 코드 메일)   // noopener 면 창 객체가 안 돌아오므로 열었다고 보고, 막혔을 때를 위해 '다시 열기' 단추를 둠
        var tail = to ? String(S.pass).replace(/[^0-9A-Za-z]/g, '').slice(-4) : '';
        buyBody.innerHTML = '<h2 id="hzBuyT" tabindex="-1">' + (win ? '성균관컨설팅 결제 페이지를 새 창으로 열었습니다' : '성균관컨설팅 결제 페이지에서 결제해 주세요') + '</h2><div class="hz7-done hz18-go">' +
          '<p class="sum"><b>' + esc(pk.name) + ' · ' + tk(pk.cr) + '토큰' + (pk.bonus ? ' <i>+' + tk(pk.bonus) + ' 포함</i>' : '') + '</b><span>' + n2(pk.price) + '원 · 부가세 포함' + (to ? ' · 지금 코드(끝 ' + esc(tail) + ')에 충전' : '') + '</span></p>' +
          '<p class="hz7-dlg-n">' + (to ? '코드를 받았던 이메일로 결제해 주세요. 결제가 확인되면 지금 코드에 ' + tk(pk.cr) + '토큰이 더해집니다.' : '회원가입 없이 결제하면 바로(보통 1분 안), 결제할 때 적은 이메일로 보내는 사람 ‘한국휴머나이저’ 메일에 16자리 토큰 코드가 담겨 갑니다. ' + (S.job ? '메일의 ‘AI 휴머나이징 바로 쓰기’를 누르거나 이 창에 코드를 넣으면 하던 일을 이어서 합니다(글은 이 브라우저에만 잠시 보관). ' : '') + '메일이 안 보이면 스팸함을 확인하고, 그래도 없으면 token@humanizer.co.kr 로 주문 번호를 보내 주세요.') + '</p>' +
          '<a class="btn btn-p btn-l" href="' + esc(shop) + '" target="_blank" rel="noopener">' + ico('open') + '<span>' + (win ? '결제 페이지가 안 보이면 다시 열기' : '결제 페이지 열기') + '</span></a>' +
          (to ? '' : '<button class="btn btn-g" type="button" data-code>코드를 받았어요 · 토큰 코드 등록</button>') + '</div>';
        var hL = $('#hzBuyT'); if (hL) { try { hL.focus({ preventScroll: true }); } catch (eF2) { hL.focus(); } }
        if (window.gtag) try { window.gtag('event', 'begin_checkout', { items: [{ item_id: pid, item_name: pk.name, price: pk.price }] }); } catch (eG2) { /* 무시 */ }
        return;
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { say(msg, '토큰 코드와 결제 안내를 받을 이메일 주소를 확인해 주세요.'); var mi0 = $('#hzBuyMail'); if (mi0) mi0.focus(); return; }
      btn.disabled = true; say(msg, payReady() ? '결제를 준비하는 중…' : '주문을 보내는 중…', 'ok');
      var hold = Math.max(0, 2700 - (Date.now() - t0));   // 너무 빨리 낸 주문은 서버가 사람이 아닌 것으로 보므로, 그만큼만 기다렸다 보냄
      new Promise(function (ok) { setTimeout(ok, hold); }).then(function () { return AM.call('am.buy', { product: pid, to: to, contact: mail, agree: 1, pay: payReady() ? 1 : 0, hp: f.querySelector('[name="hp"]').value, ms: Date.now() - t0, src: location.pathname, cid: cid() }, 30000); }).then(function (r) {
        if (!r || !r.ok) throw r || {};
        if (r.pay && payReady()) return startPay(r, mail, msg, btn);
        sset('am_buy_mail', mail);
        var link = r.link || shopLink(pid), when = r.topup ? '지금 코드에 토큰을 더해 드립니다.' : '적어 주신 메일(' + mail + ')로 토큰 코드를 보내 드립니다.';
        var guide = link ? '아래 단추를 누르면 공식 결제처 성균관컨설팅 결제 페이지가 새 창으로 열립니다. 회원가입 없이 결제하고, 주문자 이메일은 적어 주신 메일(' + mail + ')로 해 주세요. 결제가 확인되면 영업일 하루 안에 ' + (r.topup ? when : '같은 메일로 토큰 코드를 보내 드립니다.') : (r.payGuide || ('담당자가 주문을 확인하고 영업일 하루 안에 적어 주신 메일(' + mail + ')로 성균관컨설팅 결제 방법(카드 · 계좌이체)을 안내해 드립니다. 결제가 확인되면 영업일 하루 안에 ' + (r.topup ? when : '같은 메일로 토큰 코드를 보내 드립니다.') + ' 메일이 오지 않으면 스팸함을 확인하거나 token@humanizer.co.kr로 주문 번호를 보내 주세요.'));
        var pk2 = prod(pid), crOld = !!(S.info && S.info.credit && S.info.credit.crWon && S.info.credit.crWon !== TW && !/^1\.[3-9]|^[2-9]/.test(String(S.info.v || '')));
        buyBody.innerHTML = '<h2 id="hzBuyT" tabindex="-1">주문이 접수되었습니다</h2><div class="hz7-done"><p class="no">주문 번호<b>' + esc(r.id) + '</b></p><p>' + (r.name ? esc(r.name) : pk2 ? tk(pk2.cr) + '토큰' : '토큰') + (r.topup ? ' 충전' : '') + ' · ' + n2(r.price) + '원(부가세 포함)</p><div class="guide">' + esc(guide) + '</div>' +
          (crOld && pk2 ? '<p class="hz7-dlg-n">메일에는 예전 단위(크레딧)로 ' + n2(Math.round(pk2.cr * TW / S.info.credit.crWon)) + '크레딧이라고 적혀 갈 수 있어요. ' + n2(Math.round(TW / S.info.credit.crWon)) + '크레딧이 1토큰이라 ' + tk(pk2.cr) + '토큰과 같습니다.</p>' : '') +
          (link ? '<a class="btn btn-p btn-l" href="' + esc(link) + '" target="_blank" rel="noopener">성균관컨설팅에서 결제하기</a>' : '') +
          (r.topup ? '<p class="hz7-dlg-n">충전되면 메일로 알려 드립니다. 코드는 그대로 쓰면 됩니다.</p>' : '<p class="hz7-dlg-n">이 창을 열어 두면 코드를 받은 뒤 ‘코드 넣기’로 바로 이어서 할 수 있어요. 창을 닫았다면 메일의 단추로 이 페이지를 열고 글을 다시 넣어 주세요.</p><button class="btn btn-g" type="button" data-code>코드를 받았어요 · 코드 넣기</button>') + '<p class="msg on ok" role="status">주문이 접수되었습니다. 주문 번호 ' + esc(r.id) + '</p></div>';
        var hT = $('#hzBuyT'); if (hT) { try { hT.focus({ preventScroll: true }); } catch (eF) { hT.focus(); } }
      }).catch(function (e2) { btn.disabled = false; say(msg, (e2 && e2.message) || '주문을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); });
      return;
    }
    if (f.id === 'hzCodeForm') {
      e.preventDefault();
      var m2 = f.querySelector('.msg'), c = norm(f.querySelector('[name="code"]').value), b2 = f.querySelector('button[type="submit"]');
      if (!/^[2-9A-HJ-NP-Z]{16}$/.test(c)) { say(m2, '메일로 받은 16자리 코드를 확인해 주세요(예: K7Q4-F9XD-2MTA-8PLW).'); return; }
      b2.disabled = true; say(m2, '확인하는 중…', 'ok');
      call('am.pass', { pass: fmtCode(c) }, 20000).then(function (r) {
        setPass(c); S.ps = r.pass; S.passMsg = ''; renderPass(); S.cache = {};
        say(m2, r.pass && r.pass.credit ? '토큰 코드를 넣었습니다. 남은 ' + tkw(r.pass.cr) : '코드를 넣었습니다.', 'ok'); setTimeout(function () { dlgClose($('#hzCode')); }, 500);
        resume();   // 12.1 하려던 일(휴머나이징 · 전체 검사)을 바로 이어서
      }).catch(function (e3) { say(m2, (e3 && e3.message) || '코드를 확인하지 못했습니다.'); }).then(function () { b2.disabled = false; });
    }
  });
  function openCode() { var d = $('#hzCode'); if (!d) return; dlgClose(buyDlg); var f = $('#hzCodeForm'); if (f) { f.reset(); say(f.querySelector('.msg'), ''); } dlgOpen(d); setTimeout(function () { var i = $('#hzCodeIn'); if (i) i.focus(); }, 60); }
  var ci = $('#hzCodeIn'); if (ci) ci.addEventListener('input', function () { var p = ci.selectionStart === ci.value.length, v = fmtCode(ci.value).slice(0, 19); if (v !== ci.value) { ci.value = v; if (p) ci.setSelectionRange(v.length, v.length); } });

  /* ---------- 결제에서 돌아왔을 때 ---------- */
  function cleanUrl() { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* 주소 그대로 */ } }
  function restoreDraft() { var d = ssget('am_hz_pay'); if (d && d.text && !ta.value) { ta.value = d.text; if (d.doc) S.docName = d.doc; var tn = $('#hzTone'); if (tn && d.tone) tn.value = d.tone; count(); } return d; }
  function payReturn() {
    var d = restoreDraft();
    box.scrollIntoView({ behavior: 'auto', block: 'start' });
    out.innerHTML = '<div class="hz7-prog"><b>결제를 확인하는 중입니다</b><i><em style="width:40%"></em></i><p>토스페이먼츠 승인 결과를 서버에서 확인한 뒤 토큰을 바로 열어 드립니다. 이 화면을 닫지 마세요.</p></div>';
    call('am.payok', { paymentKey: Q.paymentKey, orderId: Q.orderId, amount: Q.amount }, 60000).then(function (r) {
      cleanUrl();
      if (r.waiting) { ssset('am_hz_pay', null); out.innerHTML = '<div class="hz8-paid wait">' + ico('clock') + '<div><b>입금을 기다리고 있습니다</b><span>' + esc(r.name) + ' · ' + n2(r.price) + '원 · 계좌 ' + esc(r.account || '') + (r.due ? ' · ' + esc(r.due) + '까지' : '') + '. 입금이 확인되면 ' + (r.topup ? '지금 코드에 토큰을 더해 드립니다.' : '토큰 코드를 메일로 보내 드립니다.') + '</span></div></div>'; return; }
      if (r.topup && !r.already) {   // 12.0 충전: 코드는 그대로, 남은 토큰만 새로
        S.paid = { topup: true, name: r.name, added: r.added, left: r.left, receipt: r.receipt }; S.cache = {}; ssset('am_hz_pay', null);
        if (!S.pass) { out.innerHTML = paidBar() + '<div class="hz7-prog"><b>충전한 코드를 넣어 주세요</b><p>이 브라우저에 코드가 없어요. 메일로 받은 코드를 넣으면 이어서 씁니다. <button type="button" class="hz7-link" data-code>코드 넣기</button></p></div>'; return; }
        return call('am.pass', { pass: S.pass }, 20000).then(function (p) { S.ps = p.pass; renderPass(); }).catch(function () { renderPass(); }).then(function () {
          if (d && d.act) S.intent = d.act;
          if (resume()) return;
          if (String(ta.value || '').replace(/\s+/g, '')) { out.innerHTML = paidBar() + '<div class="hz7-prog"><b>충전한 토큰으로 이어서 하세요</b><p>AI 작성률 검사는 무료이고, 휴머나이징이나 ' + RPT + '를 누를 때 남은 토큰에서 빠집니다.</p></div>'; return; }
          out.innerHTML = paidBar();
        });
      }
      if (!r.code) { out.innerHTML = '<div class="hz8-paid">' + ico('check') + '<div><b>이미 결제가 끝난 주문입니다</b><span>' + esc(r.message || '토큰 코드는 주문할 때 적은 이메일로 보냈습니다.') + ' <button type="button" class="hz7-link" data-code>코드 넣기</button></span></div></div>'; return; }
      setPass(r.code); S.paid = { name: r.name, code: r.code, mailed: r.mailed, to: r.to, receipt: r.receipt }; S.cache = {};
      ssset('am_hz_pay', null);
      return call('am.pass', { pass: S.pass }, 20000).then(function (p) { S.ps = p.pass; renderPass(); }).catch(function () { renderPass(); }).then(function () {
        if (d && d.act) S.intent = d.act;
        if (resume()) return;
        if (String(ta.value || '').replace(/\s+/g, '')) { out.innerHTML = paidBar() + '<div class="hz7-prog"><b>토큰이 준비되었습니다</b><p>넣어 둔 글은 그대로 있습니다. 시작 단추를 누르면 시작합니다. AI 작성률 검사는 무료이고, 휴머나이징과 ' + RPT + '는 남은 토큰에서 빠집니다.</p></div>'; readyCue('pay'); return; }   // 13.42 결제 뒤에도 단추를 눌러야 시작
        out.innerHTML = paidBar() + '<div class="hz7-prog"><b>토큰이 준비되었습니다</b><p>검사할 글을 넣고 단추를 누르면 AI 작성률은 무료로 검사하고, 휴머나이징과 ' + RPT + '(모든 문장 위치 · PDF)는 남은 토큰에서 빠집니다.</p></div>';
      });
    }).catch(function (e) {
      cleanUrl();
      out.innerHTML = '<div class="hz7-err"><b>결제를 확인하지 못했어요</b><span>' + esc((e && e.message) || '잠시 뒤 다시 시도해 주세요.') + ' 결제가 되었는데 토큰이 열리지 않으면 주문 번호(' + esc(String(Q.orderId || '').slice(0, 11)) + ')와 함께 token@humanizer.co.kr로 알려 주세요.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="' + esc((d && d.topup) ? 'topup' : (d && d.prod) || 't40') + '">다시 결제하기</button><button class="btn btn-g btn-s" type="button" data-code>코드가 있어요</button></div></div>';
    });
  }
  function payFail() {
    var d = restoreDraft(); cleanUrl();
    var m = Q.code === 'PAY_PROCESS_CANCELED' || Q.code === 'USER_CANCEL' ? '결제를 취소했습니다. 결제는 되지 않았습니다.' : (Q.message || '결제를 마치지 못했습니다. 결제는 되지 않았습니다.');
    out.innerHTML = '<div class="hz7-err"><b>결제가 끝나지 않았어요</b><span>' + esc(m) + ' 넣어 둔 글은 그대로 두었습니다.</span><div class="row"><button class="btn btn-p btn-s" type="button" data-buy="' + esc((d && d.topup) ? 'topup' : (d && d.prod) || 't40') + '">다시 결제하기</button><button class="btn btn-g btn-s" type="button" data-again>무료 검사로 보기</button></div></div>';
    S.retry = function () { check(ta.value, { free: true }); };
  }
  if (Q.pay === 'ok' && Q.paymentKey && Q.orderId) payReturn();
  else if (Q.pay === 'fail') payFail();

  /* 다른 페이지에서 바로 여는 주소: #buy · #buy-lt · #buy-pl · #buy-pr · #buy-mx(예전 #buy-t10 · t40 · t80 · c3 · c10 · c30 · c50 도 새 칸으로) · #charge(지금 코드에 충전) · #code. 예전 #buy-s1 등은 토큰 창으로 */
  function hashGo() {
    var h = (location.hash || '').slice(1), m = /^buy(?:-(\w+))?$/.exec(h);
    if (m) openBuy(m[1] && prod(m[1]) ? (OLD_ID[m[1]] || m[1]) : 'best'); else if (h === 'charge') openBuy('topup'); else if (h === 'code') openCode(); else return;
    try { history.replaceState(null, '', location.pathname + location.search + '#price'); } catch (e) { /* 주소 그대로 */ }
  }
  window.addEventListener('hashchange', hashGo); hashGo();
  /* 13.12 상품 주소 ?pack=c3 · c10 · c30 · c50(구글 판매자 목록 · 제품 스니펫의 충전 칸 주소): 그 칸을 고른 충전 창을 바로 엶. 결제에서 돌아온 주소 · #buy 주소는 그대로 */
  if (Q.pack && prod(Q.pack) && !Q.pay && !(buyDlg && buyDlg.open)) openBuy(OLD_ID[Q.pack] || Q.pack);
  if (S.fromMail && !Q.pay) {   // 13.13 메일 단추로 연 창: 맡겨 둔 일을 이 창이 먼저 잡고(다른 창이 같이 돌리지 않게), 코드를 확인한 뒤 이어서
    var jm = jobGet();
    if (jm && !cur().replace(/\s+/g, '') && jobClaim(jm)) {
      out.innerHTML = '<div class="hz7-prog"><b>결제한 토큰으로 하던 일을 이어서 합니다</b><i><em style="width:30%"></em></i><p>' + esc(jm.src && jm.src.name ? jm.src.name : '맡겨 둔 글') + ' · ' + (jm.act === 'hum' ? '글 전체 휴머나이징' : RPT) + '. 토큰 코드를 확인하는 중…</p></div>'; outShown();
      var jgo = function () { if (S.ps) resumeJob(); else { lset(JOB_RUN, null); out.innerHTML = ''; } };
      (S.psP || Promise.resolve()).then(jgo, jgo);
    }
  }

  /* 9.0: 첫 화면 작업창에서 넘어온 글(이 브라우저 세션 저장소에만 잠깐 둠) → 바로 검사 또는 다듬기 */
  (function () {
    if (Q.pay) return;
    var h = ssget('am_hz_in'); if (!h || !h.text) return;
    ssset('am_hz_in', null);
    if (!String(ta.value || '').trim()) ta.value = String(h.text).slice(0, PAID_MAX);
    var tn = $('#hzTone'); if (tn && h.tone && tn.querySelector('option[value="' + h.tone + '"]')) tn.value = h.tone;
    count();
    setTimeout(function () { if (h.act === 'pro' || h.act === 'fix' || h.act === 'hum') { if (!btnP.disabled) hum(); else infoP.then(function () { hum(); }); } else check(); }, 120);
  })();

  /* AMKeep(2026.12.08 밤): 휴대폰에서 창이 새로 불려 결과가 사라졌을 때 지난 휴머나이징 결과(이 브라우저에만 3일)를 글 칸 위 한 줄로 다시 보여 줌 */
  try { if (window.AMKeep && !Q.pay) setTimeout(function () { if (String(ta.value || '').trim() || S.busy || S.fx) return; AMKeep.offer(ta, function (fx, src) { if (S.busy || !fx || !fx.text) return false; S.fx = fx; if (src) S.src = src; if (!String(ta.value || '').trim() && fx.src) { ta.value = fx.src; try { count(); } catch (eC) { /* 그대로 */ } } renderFix(); toOut(); return true; }); }, 500); } catch (eK) { /* 그대로 */ }
  count();
})();
