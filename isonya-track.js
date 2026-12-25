/* いそにゃTools 共通の操作計測 (GA4: G-PEQD1X40NW)。
   原本は RO_Tools/tools/analytics/isonya-track.js。直したら各サイトへ配り直す (deploy_track.py)。
   使い方: <script src="/isonya-track.js" data-page="enchantdb" defer></script>
   送るもの: クリック / 選択の変更 / 検索欄の検索語 / スクロール深度 / 説明ポップアップの表示。
   送らないもの: 検索欄以外の入力値、利用者が付けた名前(キャラ名・自作MD名・ワールド名・グループ名)。
   イベントの意味は RO_Tools/GA計測メモ.md。 */
(function () {
  'use strict';
  if (window.__isonyaTrack) return;
  var me = document.currentScript;
  var PAGE = (me && me.getAttribute('data-page')) || location.hostname;
  var GA_ID = 'G-PEQD1X40NW';

  /* サイトごとの設定。
     search: 検索語を送る入力欄 / popup: 説明ポップアップ / hover: ポップアップの元になる要素 / preview: 乗せるだけで詳しい表示が切り替わる要素
     safe: これを指定したサイトは、ここに当たる要素だけ文字を送る(他は id / class のみ)
     hide: この中の文字は送らない / selects: safe のサイトで、選んだ値を送ってよい select */
  var CONF = {
    portal: {}, 'ro-module': {}, events_index: {}, privacy: {},
    ro24th: { search: '#qi,#fc-q' },
    enchantdb: { search: '#iq,[data-pq]', popup: '#tip', hover: '[data-item],[data-pick],[data-skd],[data-xid],[data-sk]', preview: '[data-item]' },
    priceboard: { search: '#q', popup: '.fpop:not(.stip)', hover: '.row,.ghead,[data-v],td,th,span,a,button', hide: '.ghead,input.rn' },
    mdmanager: {
      safe: '#tabs button,#btnDoneEdit,#btnCharEdit,#btnText,#btnImg,#btnWipe,#btnAddStd,#btnAddMd,#btnAddGoal,#btnAddWorld,footer a,.guide a',
      selects: '#stdSel'
    },
    buildfinder: {
      search: '.dropdown-input,.ts-control input,#F_CONDITION,#OBJID_INPUT_ITEM_SEARCH,#OBJID_INPUT_MAP_SEARCH',
      popup: '.bf-tip', hover: '.bf-res-line,.bf-res-line *,.bf-chip,label,span',
      hide: '#OBJID_SAVE_BLOCK_MIG' /* セーブ名は利用者が付ける */
    }
  };
  var C = CONF[PAGE] || {};

  try {
    if (!window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(s);
      window.gtag('js', new Date());
      window.gtag('config', GA_ID);
    }
  } catch (e) { /* 計測できなくても動作に影響させない */ }

  function cut(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 100); }
  /* 検索語などに、メールアドレスや電話番号のような文字列が混じったら伏せる */
  function scrub(v) { return cut(String(v == null ? '' : v).normalize('NFKC')).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '(伏せ)').replace(/\d[\d\-. ]{8,}\d/g, '(伏せ)'); }
  function send(name, p) {
    try {
      p = p || {};
      p.page = PAGE;
      for (var k in p) if (p[k] === '' || p[k] == null) delete p[k];
      window.gtag('event', name, p);
    } catch (e) { /* 何もしない */ }
  }
  function match(el, sel) { try { return !!(sel && el && el.closest && el.closest(sel)); } catch (e) { return false; } }
  function ident(el) {
    if (el.id) return '#' + el.id;
    var c = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + (c ? '.' + c : '');
  }
  function textAllowed(el) {
    if (C.safe && !match(el, C.safe)) return false;
    return !match(el, C.hide);
  }
  /* 要素の呼び名。data-* → aria-label → title → 画面の文字 → 画像の説明 → id/class の順 */
  function label(el) {
    if (!textAllowed(el)) return ident(el);
    var d = el.dataset || {};
    var v = d.tool || d.item || d.name || d.sk || d.slot || el.getAttribute('aria-label');
    var nm = !v && el.querySelector && el.querySelector(':scope > .nm'); /* 一覧の行は名前の部分だけ */
    if (nm) v = cut(nm.textContent, 60);
    if (!v && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !el.isContentEditable) {
      var short = cut(el.textContent, 200); /* 画面の文字を優先。記号だけ(✕など)なら title を使う */
      if (short.length >= 2 && short.length <= 80) v = short;
    }
    v = v || el.getAttribute('title');
    if (!v && el.tagName === 'INPUT') {
      if (/^(button|submit)$/.test(el.type)) v = el.value;
      else if (el.labels && el.labels[0]) v = el.labels[0].textContent;
    }
    if (!v) { var img = el.querySelector && el.querySelector('img[alt]'); if (img) v = img.alt; }
    return v ? scrub(String(v).replace(/^[a-z]§/, '')) : ident(el);
  }
  function area(el) {
    for (var n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      if (/^(HEADER|FOOTER|NAV|ASIDE)$/.test(n.tagName)) return n.tagName.toLowerCase();
      if (n.id) return '#' + n.id;
    }
    return 'body';
  }
  function href(a) {
    var raw = a.getAttribute('href') || '';
    try {
      var u = new URL(raw, document.baseURI);
      if (!/^https?:$/.test(u.protocol)) return u.protocol;
      if (u.origin === location.origin) return cut(u.pathname + u.hash);
      return cut(u.origin + u.pathname + (u.hash.length < 40 ? u.hash : ''));
    } catch (e) { return ''; }
  }

  /* ---- クリック ---- */
  var HIT = 'a[href],button,summary,input[type=checkbox],input[type=radio],input[type=button],input[type=submit],label,th,' +
    'input,select,textarea,[role=button],[role=tab],[role=option],[data-tool],[data-item],[data-slot],[data-sk],[data-pick],[data-unpick],[data-clear],[data-unitem],.row,.ghead,.option';
  var lastKey = '', lastAt = 0;
  function onClick(e) {
    try {
      var t = e.target;
      if (!t || !t.closest || !e.isTrusted) return;
      var el = t.closest(HIT), kind;
      if (!el) {
        /* ボタンらしい見た目(指カーソル)の要素。それ以外の地の部分は場所だけ送る */
        for (var n = t; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
          if (getComputedStyle(n).cursor === 'pointer') el = n; else if (el) break;
        }
        if (!el) { kind = 'blank'; el = t.nodeType === 1 ? t : document.body; }
      }
      if (el.tagName === 'LABEL' && el.control) return; /* label を押すと中の入力欄のクリックも起きる */
      if (!kind) kind = el.tagName === 'A' ? 'link' : el.tagName === 'INPUT' ? (el.type || 'text') : el.tagName === 'BUTTON' ? 'button' : el.tagName.toLowerCase();
      /* 入力欄・選択欄は欄の名前だけ(中身は送らない) */
      var field = kind === 'blank' || /^(SELECT|TEXTAREA)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(button|submit|checkbox|radio)$/.test(el.type));
      var p = { kind: kind, name: field ? (el.getAttribute('aria-label') || ident(el)) : label(el), area: area(el) };
      if (el.tagName === 'A') p.target = href(el);
      var key = p.kind + p.name + p.area, now = Date.now();
      if (key === lastKey && now - lastAt < 400) return;
      lastKey = key; lastAt = now;
      send('ui_click', p);
    } catch (x) { /* 何もしない */ }
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', function (e) { if (e.button === 1) onClick(e); }, true);

  /* ---- 選択の変更(select / チェック / スライダー) ---- */
  document.addEventListener('change', function (e) {
    try {
      var el = e.target, v;
      if (!e.isTrusted && !el.tomselect) return;
      if (el.tagName === 'SELECT') {
        var o = el.options[el.selectedIndex];
        v = !o ? '' : (C.safe && !match(el, C.selects)) || match(el, C.hide) ? '(伏せ)' : scrub(o.textContent);
      } else if (el.type === 'checkbox' || el.type === 'radio') v = el.checked ? 'on' : 'off';
      else if (el.type === 'range') v = el.value;
      else return; /* 文字・数値の入力欄は送らない */
      var nm = el.getAttribute('aria-label') || (textAllowed(el) && el.labels && el.labels[0] && el.tagName !== 'SELECT' && cut(el.labels[0].textContent, 60)) || el.id || el.name || ident(el);
      send('ui_change', { name: scrub(nm), value: v, area: area(el) });
    } catch (x) { /* 何もしない */ }
  }, true);

  /* ---- 検索語(入力が止まって1.5秒後、または欄を離れたとき) ---- */
  if (C.search) {
    var timer = new Map(), last = new WeakMap();
    var flush = function (el) {
      clearTimeout(timer.get(el)); timer.delete(el);
      var v = scrub(el.value).slice(0, 60);
      if (!v || last.get(el) === v) return;
      last.set(el, v);
      var key = (el.dataset && el.dataset.pq) ? 'enchant_' + el.dataset.pq : el.id || el.getAttribute('aria-label') || area(el);
      send('search', { search_term: v, name: key });
    };
    var isSearch = function (el) { try { return el.matches && el.matches(C.search) && !match(el, C.hide); } catch (e) { return false; } };
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!isSearch(el) || e.isComposing) return;
      clearTimeout(timer.get(el));
      timer.set(el, setTimeout(function () { flush(el); }, 1500));
    }, true);
    document.addEventListener('compositionend', function (e) {
      var el = e.target;
      if (!isSearch(el)) return;
      clearTimeout(timer.get(el));
      timer.set(el, setTimeout(function () { flush(el); }, 1500));
    }, true);
    document.addEventListener('focusout', function (e) { if (isSearch(e.target) && timer.has(e.target)) flush(e.target); }, true);
    /* 候補を押して欄が消える前に送る */
    document.addEventListener('pointerdown', function () { timer.forEach(function (_, el) { flush(el); }); }, true);
  }

  /* ---- スクロール深度(25 / 50 / 75 / 100%。ページ全体と、大きいスクロール枠ごと) ---- */
  var depth = {}, pending = false, scrolled = new Set();
  function checkScroll() {
    pending = false;
    scrolled.forEach(function (t) {
      var el = t === document ? document.scrollingElement : t;
      if (!el || el.clientHeight < 200 || el.scrollHeight < el.clientHeight * 1.3) return;
      var pct = (el.scrollTop + el.clientHeight) / el.scrollHeight * 100;
      var nm = t === document ? 'page' : ident(el);
      [25, 50, 75, 100].forEach(function (m) {
        if (pct >= m - 1 && !depth[nm + m]) { depth[nm + m] = 1; send('scroll_depth', { name: nm, value: String(m) }); }
      });
    });
    scrolled.clear();
  }
  document.addEventListener('scroll', function (e) {
    scrolled.add(e.target);
    if (!pending) { pending = true; setTimeout(checkScroll, 500); }
  }, true);

  /* ---- 説明ポップアップ(0.8秒以上出ていたら、同じ名前は1回だけ) ---- */
  if (C.popup) {
    var seen = {}, seenN = 0, ht = null;
    document.addEventListener('mouseover', function (e) {
      clearTimeout(ht);
      var el = e.target && e.target.closest && e.target.closest(C.hover);
      if (!el || seenN >= 200) return;
      ht = setTimeout(function () {
        try {
          var shown = Array.prototype.some.call(document.querySelectorAll(C.popup), function (p) {
            var st = getComputedStyle(p);
            return st.display !== 'none' && st.visibility !== 'hidden' && +st.opacity > 0 && p.textContent.trim();
          });
          if (!shown && !match(el, C.preview)) return;
          var n = label(el);
          if (!seen[n]) { seen[n] = 1; seenN++; send('popup_show', { name: n }); }
        } catch (x) { /* 何もしない */ }
      }, 800);
    }, true);
  }

  /* 各サイトから追加のイベントを送る入口(お気に入りなど) */
  window.__isonyaTrack = function (name, params) {
    var p = {};
    for (var k in params) p[k] = typeof params[k] === 'string' ? scrub(params[k]) : params[k];
    send(name, p);
  };
})();
