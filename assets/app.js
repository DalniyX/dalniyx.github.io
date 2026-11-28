/* ============================================================
   DalniyX — поведение страниц.
   Моторика намеренно спокойная: длинные кривые, сглаженный
   скролл, никаких дёрганых эффектов.
   ============================================================ */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- данные сайта: ссылки и карточки проектов ----------
     Источник — assets/content.js, его правит Студия. */
  var DX = window.DX || {};

  function bindLinks() {
    var links = DX.links || {};
    $$('[data-link]').forEach(function (a) {
      var url = links[a.dataset.link];
      /* style.display, не атрибут hidden — у .btn/.support-item свой display
         (inline-flex/flex) с обычной специфичностью, он бы просто перебил
         [hidden]{display:none} из UA-стиля браузера (тот всегда наименее
         приоритетный, что бы ни было записано в самом правиле). */
      if (url) {
        a.setAttribute('href', url);
        a.removeAttribute('aria-hidden');
        a.style.display = '';
      } else {
        a.removeAttribute('href');       // без адреса это уже не ссылка
        a.setAttribute('aria-hidden', 'true');
        a.style.display = 'none';
      }
    });
  }
  bindLinks();

  var ICONS = {
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    board: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    spark: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z"/>'
  };
  var BADGE = { release: 'b-live', wip: 'b-wip', soon: 'b-soon', idea: 'b-idea' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function loc(v, lang) {
    if (v == null) return '';
    return typeof v === 'string' ? v : (v[lang] || v.ru || v.en || '');
  }
  function tr(key, lang) {
    var d = (DX.t && DX.t[lang]) || (DX.t && DX.t.ru) || {};
    return d[key] || '';
  }

  function num2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- имя и подпись в шапке (Студия → Заголовок) ----------
     В HTML лежит только запасной текст, настоящие значения — site.brand и
     site.brandSub. Последняя буква имени — акцентным цветом, как X у «DalniyX». */
  function applyBrand() {
    var s = DX.site || {};
    var name = String(s.brand || '').trim();
    if (name) $$('.brand-name').forEach(function (el) {
      el.innerHTML = esc(name.slice(0, -1)) + '<span class="x">' + esc(name.slice(-1)) + '</span>' +
        '<i class="cursor" aria-hidden="true"></i>';
    });
    if (s.brandSub != null) $$('.brand-sub').forEach(function (el) { el.textContent = s.brandSub; });
  }
  applyBrand();
  document.addEventListener('langchange', applyBrand);

  /* ---------- «вид карточки» (Студия → Проекты → cardStyle) ----------
     accordion (по умолчанию) — как всегда было: узкая колонка, текст
     раскрывается по наведению. feature — та же гармошка, но шире и с
     уже раскрытым содержимым, для одного акцентного проекта среди
     мелких. minimal — тоже всегда раскрыта, но без длинного абзаца:
     только заголовок, статус и кольцо прогресса — для раннего WIP,
     когда писать длинный текст ещё рано. */
  function ringHTML(progress) {
    var r = 15, c = 2 * Math.PI * r;
    var off = c * (1 - progress / 100);
    return '<span class="ring"><svg width="38" height="38" viewBox="0 0 38 38">' +
      '<circle cx="19" cy="19" r="' + r + '" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="3"/>' +
      '<circle cx="19" cy="19" r="' + r + '" fill="none" stroke="currentColor" stroke-width="3" ' +
      'stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) +
      '" transform="rotate(-90 19 19)"/></svg><b>' + progress + '%</b></span>';
  }

  /* Публично показываем только проекты без hidden:true (флаг ставится в
     Студии → Проекты → «Показывать на сайте»). Скрытые остаются в данных —
     просто не попадают ни на карточки, ни в бегущую строку, ни в фильтры. */
  function isPublic(p) { return !!p && p.hidden !== true; }

  /* Две группы для фильтров: «В релизе» — только status:release,
     «В разработке» — всё остальное (wip, soon, idea). */
  function groupOf(p) { return p.status === 'release' ? 'release' : 'wip'; }

  /* Картинка проекта с запасным вариантом — только для показа, в content.js
     фолбэк не пишется. Своя p.image (загруженная в Студии) полностью его заменяет.
     release → logo-wide.png; wip/soon/idea → wip-paw.png (та же лапа, что уже рисует
     .ac-cat-paw на WIP-карточке). */
  var FALLBACK_IMG = { release: 'assets/img/logo-wide.png', wip: 'assets/img/wip-paw.png' };
  function effectiveProjectImage(p) {
    return p.image || FALLBACK_IMG[groupOf(p)];
  }

  /* ---------- настройки карточек (Студия → Карточки → Внешний вид) ----------
     Порядок: настройки самого проекта (cardStyle, cardImageMode, cardEffects) → общие site.cardDefaults →
     прежнее поведение. Если настроек нет вовсе, карточки выглядят ровно так, как до их появления.
       cardStyle   — accordion | feature | minimal (у проекта «inherit»/пусто — берётся общий);
       imageMode   — что показывать, когда у проекта нет своей картинки: none (ничего, типографическая
                     карточка) | logo (логотип) | brand (логотип у релиза, лапа у остальных) |
                     custom (свои картинки releaseImage / wipImage из настроек, иначе как brand);
                     у проекта — none | logo | brand (cardImageMode);
       effects     — noise, glitch, noAccess (есть только у карточек в разработке), ambient («glow» —
                     цветное свечение карточки) и autoAccent («цвет из проекта»; выключен — нейтральный). */
  var CARD_STYLES = { accordion: 1, feature: 1, minimal: 1 };
  var IMAGE_MODES = { none: 1, logo: 1, brand: 1, custom: 1 };
  function globalCardDefaults() {
    var d = DX.site && DX.site.cardDefaults;
    return d && typeof d === 'object' ? d : {};
  }
  function globalImageMode(d) {
    if (IMAGE_MODES[d.imageMode]) return d.imageMode;
    var rf = d.releaseFallback, wf = d.wipFallback;      // прежние поля, из которых Студия выводила режим
    if (rf == null && wf == null) return 'brand';
    if (rf === 'none' && wf === 'none') return 'none';
    if (rf === 'logo' && wf === 'logo') return 'logo';
    if (rf === 'logo' && wf === 'paw') return 'brand';
    return 'custom';
  }
  function cardSettings(p) {
    var d = globalCardDefaults(), ge = d.effects || {}, pe = p.cardEffects || {};
    var eff = function (k) { return typeof pe[k] === 'boolean' ? pe[k] : (typeof ge[k] === 'boolean' ? ge[k] : true); };
    var own = p.cardImageMode;
    return {
      d: d,
      style: CARD_STYLES[p.cardStyle] ? p.cardStyle : (CARD_STYLES[d.cardStyle] ? d.cardStyle : 'accordion'),
      mode: own === 'none' || own === 'logo' || own === 'brand' ? own : globalImageMode(d),
      noise: eff('noise'), glitch: eff('glitch'), noAccess: eff('noAccess'), glow: eff('ambient'), accent: eff('autoAccent')
    };
  }
  /* картинка по умолчанию для проекта без своей ('' — никакой); только для показа, в content.js не пишется */
  function defaultArt(p, s) {
    var rel = groupOf(p) === 'release';
    if (s.mode === 'none') return '';
    if (s.mode === 'logo') return FALLBACK_IMG.release;
    if (s.mode === 'custom') {
      var own = safeUrl(rel ? s.d.releaseImage : s.d.wipImage, 'image');
      if (own) return own;
    }
    return FALLBACK_IMG[rel ? 'release' : 'wip'];
  }
  function cssUrl(u) { return String(u).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29'); }

  /* index — позиция проекта в DX.projects (по ней клик находит данные),
     pos — порядковый номер среди ВИДИМЫХ карточек (его и показываем) */
  function cardHTML(p, lang, index, pos) {
    var s = cardSettings(p);
    var title = esc(lang === 'en' && p.titleEn ? p.titleEn : p.title);
    var style = s.style;
    var badge = '<span class="badge ' + (BADGE[p.status] || 'b-idea') + '">' +
      (p.status === 'release' ? '<span class="dot"></span>' : '') +
      esc(tr('status.' + p.status, lang)) + '</span>';
    var icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="' +
      (p.accent === 'o' ? '#22150a' : '#0a0d11') +
      '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' +
      (ICONS[p.icon] || ICONS.spark) + '</svg>';
    var prog = p.progress == null ? '' :
      '<div class="foot"><div class="prog-head"><span>' + esc(tr('home.ready', lang)) +
      '</span><span>' + p.progress + '%</span></div><div class="prog"><i style="width:' + (+p.progress || 0) + '%"></i></div></div>';

    var body;
    if (style === 'minimal') {
      body = '<span class="ico ' + esc(p.accent) + ' sm">' + icon + '</span>' + badge +
        '<h3>' + title + '</h3>' +
        (loc(p.sub, lang) ? '<p class="sub">' + esc(loc(p.sub, lang)) + '</p>' : '') +
        (p.progress == null ? '' : ringHTML(p.progress));
    } else {
      body = '<span class="ico ' + esc(p.accent) + ' sm">' + icon + '</span>' + badge +
        '<h3>' + title + '</h3>' +
        (loc(p.sub, lang) ? '<p class="sub">' + esc(loc(p.sub, lang)) + '</p>' : '') +
        '<p class="txt">' + esc(loc(p.text, lang)) + '</p>' + prog;
    }
    var cat = groupOf(p);
    /* Картинка по умолчанию (когда своей нет) и эффекты — по настройкам карточек, см. выше.
       WIP: в покое — лапа, при наведении/раскрытии — кроссфейд на кота "no access" (см. .ac-cat-paw/
       .ac-cat-noaccess в style.css). У проекта со своей картинкой лапа остаётся прежней (кроме режима
       «без изображения»). */
    var art = p.image ? '' : defaultArt(p, s);
    var wipArt = p.image ? (s.mode === 'none' ? '' : FALLBACK_IMG.wip) : art;
    var pawStyle = wipArt && wipArt !== FALLBACK_IMG.wip ? ' style="background-image:url(\'' + cssUrl(wipArt) + '\')"' : '';
    var catArt = cat === 'wip' && (wipArt || s.noAccess)
      ? '<span class="ac-cat-art-wrap">' + (wipArt ? '<span class="ac-cat-paw"' + pawStyle + ' aria-hidden="true"></span>' : '') +
        (s.noAccess ? '<span class="ac-cat-noaccess" aria-hidden="true"></span>' : '') + '</span>'
      : '';
    var noise = cat === 'wip'
      ? catArt + (s.noise ? '<span class="ac-noise" aria-hidden="true"></span>' : '') +
        (s.glitch ? '<span class="ac-glitch-bar" aria-hidden="true"></span>' : '')
      : '';
    var img = p.image ? '<img class="ac-img" src="' + esc(p.image) + '" alt="" loading="lazy">' :
      (cat === 'release' && art ? '<img class="ac-emblem" src="' + esc(art) + '" alt="" loading="lazy">' : '');
    var inner = img +
      '<span class="ac-num">' + num2(pos + 1) + '</span>' +
      '<span class="ac-label">' + title + '</span>' +
      '<div class="ac-body">' + body + '</div>' + noise;
    var hasImg = p.image ? ' has-img' : '';
    var styleClass = style === 'accordion' ? '' : ' style-' + style;
    /* Кнопка, не ссылка — у проекта больше нет отдельной страницы, клик
       открывает модалку (см. openProjectModal() ниже); data-idx связывает
       карточку с DX.projects[idx] в обработчике клика. */
    var noOpen = (p.details && p.details.enabled) || p.href ? '' : ' no-open';
    return '<button type="button" class="ac-col rv' + hasImg + styleClass + noOpen + (s.glow ? '' : ' no-glow') + '" data-idx="' + index +
      '" data-cat="' + cat + '" data-accent="' + (s.accent ? esc(p.accent) : 'd') + '" style="--i:' + pos + '">' + inner + '</button>';
  }

  var grid = $('#grid');
  var firstRender = true;
  var currentFilter = 'all';   // выбранный фильтр переживает перерисовку (смена языка)
  function setupAccordionTouch() {
    $$('.ac-col', grid).forEach(function (col) {
      col.addEventListener('click', function (e) {
        var isTouch = matchMedia('(hover: none)').matches;
        if (isTouch && !col.classList.contains('open')) {
          e.preventDefault();
          $$('.ac-col.open', grid).forEach(function (c) { if (c !== col) c.classList.remove('open'); });
          col.classList.add('open');
          return;
        }
        var p = DX.projects[+col.dataset.idx];
        if (!p) return;
        /* окно открывается только если в Студии включено «Окно проекта по клику»
           (details.enabled); иначе клик ведёт по «Ссылке», если она задана */
        if (p.details && p.details.enabled) openProjectModal(p, document.documentElement.lang || 'ru');
        else if (p.href) location.href = p.href;
      });
    });
  }
  function renderProjects() {
    if (!grid || !DX.projects) return;
    var lang = document.documentElement.lang || 'ru';
    var visible = [];
    DX.projects.forEach(function (p, i) { if (isPublic(p)) visible.push({ p: p, i: i }); });
    grid.innerHTML = visible.map(function (e, pos) { return cardHTML(e.p, lang, e.i, pos); }).join('');
    if (!firstRender) $$('.rv', grid).forEach(function (el) { el.classList.add('in'); });
    firstRender = false;
    syncFilters(visible);
    setupAccordionTouch();
    updateAccordionNav();
  }

  /* Кнопки фильтров показываются только если у них есть что показать; когда
     видимые проекты все из одной группы, сам ряд фильтров прячется — иначе
     «В разработке» вёл бы на пустую гармошку. Выбранный фильтр применяется
     сразу после перерисовки (без анимации). */
  function syncFilters(visible) {
    var count = { release: 0, wip: 0 };
    visible.forEach(function (e) { count[groupOf(e.p)]++; });
    var btns = $$('.f-btn');
    btns.forEach(function (b) {
      var f = b.dataset.f;
      b.style.display = (f === 'all' || count[f]) ? '' : 'none';
    });
    var row = $('.filters');
    if (row) row.style.display = (count.release && count.wip) ? '' : 'none';
    if (currentFilter !== 'all' && !count[currentFilter]) currentFilter = 'all';
    btns.forEach(function (b) { b.classList.toggle('on', b.dataset.f === currentFilter); });
    $$('#grid > [data-cat]').forEach(function (card) {
      card.style.display = (currentFilter === 'all' || card.dataset.cat === currentFilter) ? '' : 'none';
    });
  }

  /* ---------- гармошка: стрелки прокрутки, если проектов много ----------
     Пока все колонки помещаются по min-width — просто делят ширину поровну
     (flex-grow), стрелки скрыты. Как только не помещаются — .accordion сам
     становится scroll-контейнером (overflow-x:auto), а эти кнопки —
     необязательное ручное управление тем же скроллом. */
  var acPrev = $('#acPrev'), acNext = $('#acNext');
  function updateAccordionNav() {
    if (!grid || !acPrev || !acNext) return;
    var overflowing = grid.scrollWidth > grid.clientWidth + 2;
    acPrev.hidden = acNext.hidden = !overflowing;
    acPrev.classList.toggle('show', overflowing);
    acNext.classList.toggle('show', overflowing);
  }
  if (acPrev && acNext && grid) {
    acPrev.addEventListener('click', function () { grid.scrollBy({ left: -240, behavior: reduce ? 'auto' : 'smooth' }); });
    acNext.addEventListener('click', function () { grid.scrollBy({ left: 240, behavior: reduce ? 'auto' : 'smooth' }); });
    addEventListener('resize', updateAccordionNav);
  }

  /* кот «no access» на раскрытой WIP-карточке чуть смещается вслед за
     курсором (--mx/--my, см. .ac-cat-noaccess в style.css) — будто смотрит */
  if (grid && matchMedia('(hover: hover)').matches) {
    var lookCol = null;
    var resetLook = function (col) { col.style.setProperty('--mx', 0); col.style.setProperty('--my', 0); };
    grid.addEventListener('mousemove', function (e) {
      var col = e.target.closest('.ac-col[data-cat="wip"]');
      if (lookCol && lookCol !== col) resetLook(lookCol);
      lookCol = col;
      if (!col) return;
      var r = col.getBoundingClientRect();
      col.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
      col.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
    });
    grid.addEventListener('mouseleave', function () { if (lookCol) resetLook(lookCol); lookCol = null; });
  }

  renderProjects();
  document.addEventListener('langchange', renderProjects);

  /* ---------- бегущая строка: только проекты в релизе ----------
     Названия повторяются, пока не наберётся MIN_ITEMS, и только затем
     набор дублируется 2× для бесшовного translateX(-50%)-цикла. Но если
     публичных релизных проектов меньше двух, строка превратилась бы в одно
     и то же слово много раз — тогда она скрыта целиком. */
  var marqueeTrack = $('#marqueeTrack');
  var marqueeBox = $('#marquee');
  var MARQUEE_MIN_ITEMS = 10;
  function renderMarquee() {
    if (!marqueeTrack) return;
    var released = (DX.projects || []).filter(function (p) { return isPublic(p) && p.status === 'release'; });
    if (released.length < 2) { if (marqueeBox) marqueeBox.hidden = true; return; }
    if (marqueeBox) marqueeBox.hidden = false;
    var lang = document.documentElement.lang || 'ru';
    var names = released.map(function (p) {
      return esc(lang === 'en' && p.titleEn ? p.titleEn : p.title);
    });
    var set = [];
    while (set.length < MARQUEE_MIN_ITEMS) set = set.concat(names);
    var itemsHTML = set.map(function (title) {
      return '<span class="marquee-item"><b>' + title + '</b><i></i></span>';
    }).join('');
    marqueeTrack.innerHTML = itemsHTML + itemsHTML;
  }
  renderMarquee();
  document.addEventListener('langchange', renderMarquee);

  /* ---------- новогодний снег (включается в Студии: Ссылки → Общее) ----------
     Лёгкий canvas на весь экран, position:fixed, кликов не перехватывает.
     Количество снежинок считается от площади экрана — на телефоне их
     меньше. Уважает prefers-reduced-motion — тогда снега просто нет.
     Необязательный диапазон дат «ДД.ММ» — переход через Новый год (например
     01.12–15.01) обрабатывается отдельно, потому что конец диапазона меньше
     начала по числу месяца. Если диапазон не задан или некорректен — снег идёт всегда,
     пока включён общий переключатель. */
  function snowInRange(from, to) {
    var parse = function (s) {
      var m = /^(\d{2})\.(\d{2})$/.exec(s || '');
      return m ? (parseInt(m[2], 10) * 100 + parseInt(m[1], 10)) : null;
    };
    var f = parse(from), t = parse(to);
    if (f == null || t == null) return true;
    var now = new Date(), n = (now.getMonth() + 1) * 100 + now.getDate();
    return f <= t ? (n >= f && n <= t) : (n >= f || n <= t);
  }

  var snowCanvas = null, snowCtx = null, flakes = [], snowFrame = 0, snowPreview = false;
  function flakeCount() { return Math.max(24, Math.min(90, Math.round(innerWidth * innerHeight / 16000))); }
  function makeFlake() {
    return {
      x: Math.random() * innerWidth, y: Math.random() * innerHeight - innerHeight,
      r: 1 + Math.random() * 2.1, speed: .35 + Math.random() * .85,
      drift: Math.random() * .7 - .35, phase: Math.random() * Math.PI * 2
    };
  }
  function resizeSnow() {
    if (!snowCanvas) return;
    snowCanvas.width = innerWidth; snowCanvas.height = innerHeight;
    var need = flakeCount();
    while (flakes.length < need) flakes.push(makeFlake());
    flakes.length = need;
  }
  function stopSnow() {
    if (snowFrame) cancelAnimationFrame(snowFrame);
    snowFrame = 0;
    if (!snowCanvas) return;
    removeEventListener('resize', resizeSnow);
    snowCanvas.remove();
    snowCanvas = snowCtx = null;
    flakes = [];
  }
  function snowLoop() {
    if (!snowCanvas) return;
    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    snowCtx.fillStyle = 'rgba(255,255,255,.8)';
    flakes.forEach(function (f) {
      f.phase += .012;
      f.x += Math.sin(f.phase) * f.drift;
      f.y += f.speed;
      if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
      if (f.x > innerWidth + 4) f.x = -4; else if (f.x < -4) f.x = innerWidth + 4;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
    });
    snowFrame = requestAnimationFrame(snowLoop);
  }
  function renderSnow(preview) {
    snowPreview = preview === true;
    var enabled = DX.site && DX.site.snow && !reduce &&
      (snowPreview || snowInRange(DX.site.snowFrom, DX.site.snowTo));
    if (!enabled) { stopSnow(); return; }
    if (snowCanvas) return;
    snowCanvas = document.createElement('canvas');
    snowCanvas.id = 'snow';
    snowCanvas.setAttribute('aria-hidden', 'true');
    snowCanvas.style.cssText = 'position:fixed;inset:0;z-index:6;pointer-events:none';
    document.body.appendChild(snowCanvas);
    snowCtx = snowCanvas.getContext('2d');
    resizeSnow();
    addEventListener('resize', resizeSnow);
    snowLoop();
  }
  renderSnow(false);

  /* ---------- магнитные кнопки ----------
     Кнопка чуть тянется к курсору внутри своих границ — только на устройствах
     с настоящим hover (мышь), не на тач-экранах, и не при reduced-motion. */
  if (!reduce && matchMedia('(hover: hover)').matches) {
    $$('.btn').forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        var r = btn.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - .5;
        var y = (e.clientY - r.top) / r.height - .5;
        btn.style.transform = 'translate(' + (x * 8).toFixed(1) + 'px,' + (y * 8).toFixed(1) + 'px)';
      });
      btn.addEventListener('mouseleave', function () { btn.style.transform = ''; });
    });
  }

  /* ---------- мягкий скролл с собственной кривой ---------- */
  var scrollAnim = null;
  function easeInOutQuint(t) {
    return t < .5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
  }
  function stopScroll() { scrollAnim = null; }
  function smoothTo(targetY, duration) {
    var maxY = document.documentElement.scrollHeight - innerHeight;
    var to = Math.max(0, Math.min(targetY, maxY));
    if (reduce) { scrollTo(0, to); return; }
    var from = scrollY, dist = to - from, start = performance.now();
    var dur = duration || Math.min(1400, Math.max(700, Math.abs(dist) * .55));
    var id = {};
    scrollAnim = id;
    (function frame(now) {
      if (scrollAnim !== id) return;
      var t = Math.min(1, (now - start) / dur);
      scrollTo(0, from + dist * easeInOutQuint(t));
      if (t < 1) requestAnimationFrame(frame); else scrollAnim = null;
    })(start);
  }
  ['wheel', 'touchstart', 'mousedown'].forEach(function (ev) {
    addEventListener(ev, stopScroll, { passive: true });
  });

  function scrollToEl(el) {
    if (!el) return;
    var top = el.getBoundingClientRect().top + scrollY;
    var isSlide = el.classList.contains('slide');
    smoothTo(isSlide ? top : top - 90);
  }

  /* якоря внутри страницы ведут себя так же плавно */
  $$('a[href^="#"]').forEach(function (a) {
    var id = a.getAttribute('href');
    if (!id || id === '#' || id.length < 2) return;
    a.addEventListener('click', function (e) {
      var el = document.getElementById(id.slice(1));
      if (!el) return;
      e.preventDefault();
      scrollToEl(el);
      history.replaceState(null, '', id);
    });
  });

  /* ---------- шапка, полоса прогресса и кнопка «наверх» ---------- */
  var hdr = $('header'), bar = $('.progress-top'), toTop = $('#toTop');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      if (hdr) hdr.classList.toggle('stuck', scrollY > 24);
      if (bar) {
        var max = document.documentElement.scrollHeight - innerHeight;
        bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%';
      }
      if (toTop) toTop.classList.toggle('show', scrollY > innerHeight * .8);
      ticking = false;
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (toTop) toTop.addEventListener('click', function () { smoothTo(0); });

  /* ---------- мобильное меню ---------- */
  var burger = $('#burger'), mobile = $('#mobile'), menuOpen = false;
  function setMenu(v) {
    if (!mobile || !burger) return;
    menuOpen = v;
    mobile.style.maxHeight = v ? mobile.scrollHeight + 'px' : '0px';
    burger.classList.toggle('on', v);
    burger.setAttribute('aria-expanded', String(v));
  }
  if (burger) burger.addEventListener('click', function () { setMenu(!menuOpen); });
  if (mobile) $$('a,button', mobile).forEach(function (el) {
    el.addEventListener('click', function () { setMenu(false); });
  });

  /* ---------- появление блоков ---------- */
  var slides = $$('.slide');
  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var items = $$('.rv, .rv-wipe', e.target);
      items.forEach(function (el, i) {
        var delay = Math.min(i, 8) * 90;
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('in');
        /* transition-delay — инлайновый стиль, значит держится на элементе
           вечно и тормозит вообще ЛЮБОЙ следующий переход на нём (hover
           карточек, раскрытие гармошки проектов) той же задержкой в 90-720мс.
           Как только появление доиграло — снимаем задержку, дальше переходы
           идут по своим правилам из CSS. */
        setTimeout(function () { el.style.transitionDelay = ''; }, delay + 1150);
      });
      revealObserver.unobserve(e.target);
    });
  }, { threshold: .06, rootMargin: '0px 0px -6% 0px' });

  if (slides.length) slides.forEach(function (s) { revealObserver.observe(s); });
  else $$('.rv, .rv-wipe').forEach(function (el) { el.classList.add('in'); });

  /* ---------- фильтры проектов ---------- */
  var fbtns = $$('.f-btn');
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      fbtns.forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      var f = b.dataset.f;
      currentFilter = f;
      $$('#grid > [data-cat]').forEach(function (card) {
        var show = f === 'all' || card.dataset.cat === f;
        if (show) {
          card.style.display = '';
          requestAnimationFrame(function () { card.style.opacity = 1; card.style.transform = ''; });
        } else {
          card.style.opacity = 0;
          card.style.transform = 'translateY(8px)';
          setTimeout(function () {
            if (!(f === 'all' || card.dataset.cat === f)) card.style.display = 'none';
          }, 500);
        }
      });
    });
  });

  /* ---------- навигация по секциям ---------- */
  var navLinks = $$('#nav a[href^="#"]');
  var deck = slides.filter(function (s) { return s.dataset.label; });
  var dotsBox = null, current = 0;

  function buildDots() {
    if (deck.length < 2 || innerWidth <= 1020 || dotsBox) return;
    dotsBox = document.createElement('div');
    dotsBox.className = 'dots';
    deck.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', s.dataset.label);
      b.innerHTML = '<span></span>';
      b.addEventListener('click', function () { goTo(i); });
      dotsBox.appendChild(b);
    });
    document.body.appendChild(dotsBox);
    syncDotLabels();
    markActive(current);
  }
  function syncDotLabels() {
    if (!dotsBox) return;
    $$('button', dotsBox).forEach(function (b, i) {
      var label = deck[i].dataset['label' + (document.documentElement.lang === 'en' ? 'En' : '')] || deck[i].dataset.label;
      b.setAttribute('aria-label', label);
      var s = $('span', b);
      if (s) s.textContent = label;
    });
  }
  function markActive(i) {
    current = i;
    if (dotsBox) $$('button', dotsBox).forEach(function (b, k) { b.classList.toggle('on', k === i); });
    var id = deck[i] && deck[i].id;
    if (id) navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + id); });
  }
  function goTo(i) {
    if (i < 0 || i >= deck.length) return;
    markActive(i);
    scrollToEl(deck[i]);
  }

  if (deck.length) {
    buildDots();
    document.addEventListener('langchange', syncDotLabels);

    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = deck.indexOf(e.target);
        if (i >= 0) markActive(i);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    deck.forEach(function (s) { spy.observe(s); });

    addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
      if ($('dialog[open]')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(current + 1); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(current - 1); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(deck.length - 1); }
    });
  }

  /* ---------- сглаженный параллакс визуалов ---------- */
  var parallax = $$('[data-parallax]').map(function (el) {
    return { el: el, k: +(el.dataset.parallax || 6), cur: 0 };
  });
  if (parallax.length && !reduce) {
    (function frame() {
      var vh = innerHeight;
      parallax.forEach(function (p) {
        var r = p.el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var center = r.top + r.height / 2;
        var target = ((center - vh / 2) / vh) * p.k * -1;
        p.cur = lerp(p.cur, target, .06);
        p.el.style.transform = 'translate3d(0,' + p.cur.toFixed(2) + 'px,0)';
      });
      requestAnimationFrame(frame);
    })();
  }

  /* ---------- прогресс-скраб секций ----------
     Приём подсмотрен у gitverse.ru: блок въезжает слегка уменьшённым
     и приглушённым, на выходе так же мягко уходит назад. Значения
     привязаны к положению секции в окне, а не к таймеру. */
  /* на телефонах эффект отключён: там он только ест батарею */
  var scrub = innerWidth > 880 ? $$('[data-scrub]') : [];
  if (scrub.length && !reduce) {
    var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
    (function frame() {
      var vh = innerHeight;
      scrub.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -300 || r.top > vh + 300) return;
        var pIn = clamp((vh * .92 - r.top) / (vh * .55), 0, 1);
        var pOut = clamp((vh * .5 - r.bottom) / (vh * .5), 0, 1);
        var t = pIn * (1 - pOut * .7);
        el.style.opacity = (.4 + .6 * t).toFixed(3);
        el.style.transform = 'translate3d(0,' + ((1 - t) * 20).toFixed(1) + 'px,0) scale(' + (.955 + .045 * t).toFixed(4) + ')';
      });
      requestAnimationFrame(frame);
    })();
  }

  /* ---------- аккордеон ---------- */
  var accItems = $$('.acc-item');
  function setAcc(item, open) {
    var a = $('.acc-a', item);
    item.classList.toggle('open', open);
    $('.acc-q', item).setAttribute('aria-expanded', String(open));
    if (a) a.style.maxHeight = open ? a.scrollHeight + 'px' : '0px';
  }
  accItems.forEach(function (item, i) {
    var q = $('.acc-q', item);
    if (!q) return;
    q.addEventListener('click', function () {
      var willOpen = !item.classList.contains('open');
      accItems.forEach(function (other) { setAcc(other, false); });
      setAcc(item, willOpen);
    });
    setAcc(item, i === 0);
  });
  if (accItems.length) document.addEventListener('langchange', function () {
    setTimeout(function () {
      accItems.forEach(function (item) {
        if (item.classList.contains('open')) setAcc(item, true);
      });
    }, 30);
  });

  /* ---------- первый экран со статичным кадром ----------
     .hero-fixed стоит position:fixed, #top — пустой распорщик той
     же высоты, что и экран. При прокрутке гаснет только подпись,
     сам кадр остаётся неподвижным. */
  var heroBg = $('#heroBg');
  var heroSpacer = $('#top');
  var heroCopy = $('#heroCopy');
  var scrollHint = $('#scrollHint');

  if (heroBg && heroSpacer && !reduce) {
    var heroH = 0;
    function measureHero() { heroH = heroSpacer.getBoundingClientRect().height || innerHeight; }
    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    /* Без rAF-троттлинга нарочно: сам 'scroll' уже достаточно редкий
       и дешёвый (несколько присваиваний style), а лишний слой через
       requestAnimationFrame в некоторых окружениях срабатывает не на
       каждый кадр — эффект залипал на первом значении. */
    function applyHeroScroll() {
      var y = clamp01(scrollY / (heroH || 1)) * heroH;

      var fadeT = clamp01(y / (heroH * 0.62 || 1));
      if (heroCopy) {
        heroCopy.style.opacity = (1 - fadeT).toFixed(3);
        heroCopy.style.transform = 'translateY(' + (-fadeT * 90).toFixed(1) + 'px)';
      }
      if (scrollHint) scrollHint.style.opacity = (1 - clamp01(y / 150)).toFixed(3);
    }

    measureHero();
    applyHeroScroll();
    addEventListener('scroll', applyHeroScroll, { passive: true });
    addEventListener('resize', function () { measureHero(); applyHeroScroll(); });
  }

  /* ---------- диалоги: общий open/close, дальше только контент ---------- */
  function wireDialog(dlg) {
    if (!dlg) return null;
    var closeTimer = null;
    var CLOSE_MS = 320;   // чуть дольше самого долгого «закрывающего» перехода в style.css (.3s)
    var open = function (e) {
      if (e) e.preventDefault();
      clearTimeout(closeTimer);                 // повторное открытие во время закрытия не должно быть закрыто «хвостом» таймера
      if (!dlg.open) {
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
      }
      requestAnimationFrame(function () { dlg.classList.add('shown'); });
    };
    var close = function () {
      dlg.classList.remove('shown');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function () { dlg.close ? dlg.close() : dlg.removeAttribute('open'); }, CLOSE_MS);
    };
    $$('[data-close]', dlg).forEach(function (b) { b.addEventListener('click', close); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    return { open: open, close: close };
  }

  /* ---------- модалка поддержки ----------
     site.showSupport=false скрывает кнопки «Поддержать» целиком (шапка, мобильное
     меню, финальный блок), даже если ссылки заполнены — общий рубильник отдельно
     от того, что уже делает bindLinks() для отдельных площадок. Кнопки также
     скрыты, если ни у одной площадки в окне нет ссылки: иначе они открывали бы
     пустое окно. */
  var hasSupportLink = $$('#support [data-link]').some(function (a) {
    return !!(DX.links || {})[a.dataset.link];
  });
  var showSupport = (!DX.site || DX.site.showSupport !== false) && hasSupportLink;
  if (!showSupport) {
    $$('[data-support]').forEach(function (b) { b.style.display = 'none'; });
  }
  var supportDialog = showSupport && wireDialog($('#support'));
  if (supportDialog) $$('[data-support]').forEach(function (b) { b.addEventListener('click', supportDialog.open); });

  /* ---------- модалка проекта ----------
     Всё наполнение — из project.details (правится в Студии → Проекты):
     layout 'cover' | 'compact', cover (иначе берётся превью карточки image),
     color (#rrggbb, иначе цвет иконки проекта), version/date/platforms/price
     (строка фактов), features, две кнопки externalUrl/secondaryUrl. */
  var projectDialog = wireDialog($('#projectModal'));
  var pmCurrent = null;
  var ACCENT_HEX = { o: '#ff9a4d', s: '#87a5b8', v: '#a894f5', g: '#66d5a0' };

  /* ---------- ambient-фон «Проектов» ----------
     Цвет свечений (--amb на #projects) — accent «текущего» проекта: карточки под
     курсором или раскрытой, иначе первой видимой (с учётом фильтра). Само
     свечение, дрейф и усиление при наведении (.amb-hot) — в style.css; пока
     секция не на экране, анимация стоит (.live ставит IntersectionObserver). */
  var projSection = $('#projects');
  var ambBox = $('#projAmbient');
  function syncAmbient() {
    if (!projSection || !grid) return;
    var cols = $$('.ac-col', grid).filter(function (c) { return currentFilter === 'all' || c.dataset.cat === currentFilter; });
    var active = $('.ac-col:hover', grid) || $('.ac-col.open', grid);
    var col = active || cols[0];
    projSection.style.setProperty('--amb', col ? (ACCENT_HEX[col.dataset.accent] || (col.dataset.accent === 'd' ? '#c9ced6' : ACCENT_HEX.o)) : ACCENT_HEX.o);
    projSection.classList.toggle('amb-hot', !!active);
  }
  if (projSection && ambBox && grid) {
    syncAmbient();
    ['mouseover', 'mouseleave', 'click', 'focusin', 'focusout'].forEach(function (ev) {
      grid.addEventListener(ev, function () { setTimeout(syncAmbient, 0); });
    });
    document.addEventListener('langchange', syncAmbient);
    $$('.f-btn').forEach(function (b) { b.addEventListener('click', function () { setTimeout(syncAmbient, 0); }); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { ambBox.classList.toggle('live', e.isIntersecting); });
      }).observe(projSection);
    } else {
      ambBox.classList.add('live');
    }
  }
  var ARROW_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  var CHECK_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

  function openProjectModal(p, lang) {
    if (!projectDialog) return;
    fillProjectModal(p, lang);
    if (!$('#projectModal').open) projectDialog.open();
  }

  function fillProjectModal(p, lang) {
    pmCurrent = p;
    var d = p.details || {};
    var box = $('#projectModal .project-modal-box');
    box.style.setProperty('--pm-acc', /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : (ACCENT_HEX[p.accent] || ACCENT_HEX.o));
    var ownCover = d.cover || p.image || '';
    var cover = d.layout === 'compact' ? '' : (d.cover || effectiveProjectImage(p));
    var coverIsFallback = !!cover && !ownCover;
    box.classList.toggle('has-cover', !!cover);
    var coverEl = $('#pmCover');
    coverEl.classList.toggle('pm-cover--fallback', coverIsFallback);
    coverEl.innerHTML = !cover ? '' : coverIsFallback
      ? '<img class="pm-emblem' + (groupOf(p) === 'release' ? '' : ' pm-emblem--paw') + '" src="' + esc(cover) + '" alt="">'
      : '<img src="' + esc(cover) + '" alt="">';
    box.scrollTop = 0;

    var icon = $('#pmIcon');
    if (icon) {
      icon.className = 'ico ' + esc(p.accent) + ' sm';
      icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="' +
        (p.accent === 'o' ? '#22150a' : '#0a0d11') + '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' +
        (ICONS[p.icon] || ICONS.spark) + '</svg>';
    }
    var statusEl = $('#pmStatus');
    if (statusEl) {
      statusEl.className = 'badge ' + (BADGE[p.status] || 'b-idea');
      statusEl.innerHTML = (p.status === 'release' ? '<span class="dot"></span>' : '') + esc(tr('status.' + p.status, lang));
    }
    var title = lang === 'en' && p.titleEn ? p.titleEn : p.title;
    if ($('#pmTitle')) $('#pmTitle').textContent = title;

    // details.hide.<поле> === true — поле выключено в Студии: текст хранится, но не показывается
    var hide = d.hide || {};

    var tagline = hide.tagline ? '' : loc(d.tagline, lang);
    var taglineEl = $('#pmTagline');
    taglineEl.innerHTML = tagline || '';
    taglineEl.style.display = tagline ? '' : 'none';

    var lead = hide.lead ? '' : (loc(d.lead, lang) || loc(p.text, lang) || '');
    var leadEl = $('#pmLead');
    leadEl.textContent = lead;
    leadEl.style.display = lead ? '' : 'none';

    var facts = hide.facts ? [] : [
      ['pm.version', d.version], ['pm.date', loc(d.date, lang)],
      ['pm.platforms', loc(d.platforms, lang)], ['pm.price', loc(d.price, lang)]
    ].filter(function (f) { return f[1]; });
    var factsEl = $('#pmFacts');
    factsEl.innerHTML = facts.map(function (f) {
      return '<div class="pm-fact"><small>' + esc(tr(f[0], lang)) + '</small><span>' + esc(f[1]) + '</span></div>';
    }).join('');
    factsEl.style.display = facts.length ? '' : 'none';

    var features = hide.features ? [] : (d.features || []).map(function (f) { return loc(f, lang); }).filter(Boolean);
    var featuresEl = $('#pmFeatures');
    featuresEl.innerHTML = features.map(function (f) { return '<li><i>' + CHECK_SVG + '</i>' + esc(f) + '</li>'; }).join('');
    featuresEl.style.display = features.length ? '' : 'none';

    var cta = '';
    if (d.externalUrl && !hide.primary) {
      cta += '<a class="btn btn-primary" href="' + esc(d.externalUrl) + '" target="_blank" rel="noopener"><span>' +
        esc(loc(d.externalLabel, lang) || tr('pm.open', lang) || 'Открыть') + '</span>' + ARROW_SVG + '</a>';
    }
    if (d.secondaryUrl && !hide.secondary) {
      cta += '<a class="btn btn-ghost" href="' + esc(d.secondaryUrl) + '" target="_blank" rel="noopener"><span>' +
        esc(loc(d.secondaryLabel, lang) || 'GitHub') + '</span>' + ARROW_SVG + '</a>';
    }
    var ctaEl = $('#pmCta');
    ctaEl.innerHTML = cta;
    ctaEl.style.display = cta ? '' : 'none';
  }

  document.addEventListener('langchange', function () {
    var dlgEl = $('#projectModal');
    if (pmCurrent && dlgEl && dlgEl.open) fillProjectModal(pmCurrent, document.documentElement.lang || 'ru');
  });

  /* ======================= НОВОСТИ =======================
     Отдельная страница news.html: полный список с фильтром и запись (news.html#<id>); главная использует
     этот же источник для короткой ленты и выделенной последней новости.
     Источник — DX.news из content.js (пишет Студия): id, type (release | update | note), date (ГГГГ-ММ-ДД),
     projectId, version, cover, hidden (черновик), title / excerpt / body {ru,en} (body — лёгкий markdown),
     cta {label, url, newTab} и secondary {label, url}. Черновики на сайт не попадают.
     Если у новости есть projectId, цвет, иконку, картинку и название она берёт у проекта — в самой новости
     они не дублируются. Без projectId (или если проект скрыт) новость самостоятельная. */
  var NEWS_TYPES = { release: 1, update: 1, note: 1 };
  var NEWS_BADGE = { release: 'b-live', update: 'b-wip', note: 'b-soon' };
  var MONTHS_SHORT = {
    ru: ['ЯНВ', 'ФЕВ', 'МАР', 'АПР', 'МАЙ', 'ИЮН', 'ИЮЛ', 'АВГ', 'СЕН', 'ОКТ', 'НОЯ', 'ДЕК'],
    en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
  };
  var MONTHS_LONG = {
    ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  };
  /* запасные тексты — на случай, если в content.js ещё нет ключей news.* (например, старая копия данных) */
  var NEWS_TEXT = {
    ru: { 'news.cta': 'Подробнее', 'news.open': 'Открыть проект', 'news.prev': 'Предыдущая', 'news.next': 'Следующая',
      'news.empty': 'Пока здесь тихо — релизы, обновления и заметки появятся позже.', 'news.untitled': 'Без названия',
      'news.type.release': 'Релиз', 'news.type.update': 'Обновление', 'news.type.note': 'Заметка',
      'news.all': 'Все новости' },
    en: { 'news.cta': 'Read more', 'news.open': 'Open project', 'news.prev': 'Previous', 'news.next': 'Next',
      'news.empty': 'Quiet here for now — releases, updates and notes will show up later.', 'news.untitled': 'Untitled',
      'news.type.release': 'Release', 'news.type.update': 'Update', 'news.type.note': 'Note',
      'news.all': 'All news' }
  };
  function tn(key, lang) { return tr(key, lang) || (NEWS_TEXT[lang] || NEWS_TEXT.ru)[key] || ''; }

  var newsFilter = 'all';             // выбранный фильтр переживает перерисовку (смена языка)
  var newsCurrentId = '';

  /* ---------- безопасные адреса ----------
     Ссылки — только http:, https: и mailto:. Картинки — http(s) или файлы своего сайта assets/…
     (так их сохраняет Студия). javascript:, data:, vbscript:, //хост и всё остальное отбрасываются. */
  function safeUrl(url, kind) {
    var u = String(url == null ? '' : url).trim();
    if (!u) return '';
    var plain = u.replace(/[\u0000- \u007f-\u009f]+/g, '');
    if (/^https?:\/\/[^\s]/i.test(plain)) return u;
    if (kind === 'image') {
      return /^assets\/[^\s"'<>\\()]+$/.test(plain) && plain.indexOf('..') < 0 ? plain : '';
    }
    return /^mailto:[^\s]/i.test(plain) ? u : '';
  }
  function unesc(s) {
    return String(s).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }

  /* ---------- текст новости: лёгкий markdown ----------
     **жирный**, *курсив*, `код`, [ссылка](url), ![картинка](url), ## и ### заголовки, списки «- » и «1. »,
     цитаты «> », блок кода ```, разделитель ---. Весь текст сначала экранируется, так что разметка из данных
     не исполняется; во внутренней разметке нет ничего, кроме тегов, которые ставит этот код. */
  function richInline(text) {
    var codes = [];
    var s = esc(text).replace(/`([^`\n]+)`/g, function (m, c) {
      codes.push('<code>' + c + '</code>');
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, url) {
      var u = safeUrl(unesc(url), 'image');
      return u ? '<img class="nr-img" src="' + esc(u) + '" alt="' + alt + '" loading="lazy" decoding="async">' : '';
    });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, url) {
      var u = safeUrl(unesc(url));
      if (!u) return label;
      return '<a href="' + esc(u) + '"' + (/^https?:/i.test(u) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>';
    });
    return s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return codes[+i]; });
  }

  function richText(src) {
    var lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
    var out = [], i = 0;
    var blockStart = /^(#{1,4}\s|```|>\s?|\s*[-*]\s+|\s*\d+\.\s+|(---+|\*\*\*+)\s*$)/;
    while (i < lines.length) {
      var line = lines[i], m;
      if (/^```/.test(line)) {
        var code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
        continue;
      }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
        var big = m[1].length <= 2;
        out.push('<' + (big ? 'h4' : 'h5') + '>' + richInline(m[2].trim()) + '</' + (big ? 'h4' : 'h5') + '>');
        i++;
        continue;
      }
      if (/^(---+|\*\*\*+)\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
      if (/^>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { quote.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push('<blockquote><p>' + richInline(quote.join(' ')) + '</p></blockquote>');
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        var ul = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { ul.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
        out.push('<ul>' + ul.map(function (t) { return '<li>' + richInline(t) + '</li>'; }).join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        var ol = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { ol.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
        out.push('<ol>' + ol.map(function (t) { return '<li>' + richInline(t) + '</li>'; }).join('') + '</ol>');
        continue;
      }
      if (/^\s*$/.test(line)) { i++; continue; }
      if (/^!\[[^\]]*\]\([^)\s]+\)\s*$/.test(line)) {          // строка из одной картинки — отдельный блок
        var fig = richInline(line.trim());
        if (fig) out.push('<figure>' + fig + '</figure>');
        i++;
        continue;
      }
      var para = [line];
      i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !blockStart.test(lines[i])) { para.push(lines[i]); i++; }
      out.push('<p>' + richInline(para.join(' ')) + '</p>');
    }
    return out.join('\n');
  }

  /* ---------- данные записи ---------- */
  function newsProjectOf(n) {
    if (!n.projectId) return null;
    var found = (DX.projects || []).filter(function (p) { return p.id === n.projectId; })[0];
    return isPublic(found) ? found : null;       // скрытый проект на сайте не светится — запись остаётся самостоятельной
  }
  function newsType(n) { return NEWS_TYPES[n.type] ? n.type : 'note'; }
  function newsDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
    if (!m || +m[2] < 1 || +m[2] > 12) return null;
    return { y: m[1], m: +m[2] - 1, d: m[3], iso: m[1] + '-' + m[2] + '-' + m[3] };
  }
  function projectAccent(p) { return p ? (ACCENT_HEX[p.accent] || ACCENT_HEX.o) : ACCENT_HEX.o; }
  function projectName(p, lang) { return lang === 'en' && p.titleEn ? p.titleEn : p.title; }
  function iconSvg(p, size) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + (p && p.accent === 'o' ? '#22150a' : '#0a0d11') +
      '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[p && p.icon] || ICONS.spark) + '</svg>';
  }

  /* публичные записи, новые сверху (при одинаковой дате — позже созданная выше) */
  function newsPublic() {
    var arr = [];
    (DX.news || []).forEach(function (n, i) {
      if (!n || typeof n !== 'object' || n.hidden === true) return;
      arr.push({ n: n, i: i, id: String(n.id || ('n' + i)), type: newsType(n), p: newsProjectOf(n), date: newsDate(n.date) });
    });
    arr.sort(function (a, b) {
      var da = a.date ? a.date.iso : '', db = b.date ? b.date.iso : '';
      return da === db ? b.i - a.i : (da < db ? 1 : -1);
    });
    return arr;
  }

  /* Картинка записи: своя обложка → картинка проекта → стандартная картинка проекта по настройкам карточек →
     иконка проекта → логотип сайта. Запасные варианты только для показа, в content.js они не пишутся. */
  function newsMedia(e) {
    var n = e.n, p = e.p;
    var own = safeUrl(n.cover, 'image');
    if (own) return { kind: 'img', src: own };
    var pic = p && safeUrl(p.image, 'image');
    if (pic) return { kind: 'img', src: pic };
    if (p) {
      var art = defaultArt(p, cardSettings(p));
      return art ? { kind: 'emblem', src: art, paw: groupOf(p) !== 'release' && art === FALLBACK_IMG.wip } : { kind: 'icon' };
    }
    return { kind: 'emblem', src: FALLBACK_IMG.release };
  }

  function thumbHTML(e) {
    var m = newsMedia(e);
    if (m.kind === 'img') return '<span class="nv-thumb"><img src="' + esc(m.src) + '" alt="" loading="lazy" decoding="async"></span>';
    if (m.kind === 'icon') return '<span class="nv-thumb nv-thumb--fb nv-thumb--ico">' + iconSvg(e.p, 26) + '</span>';
    return '<span class="nv-thumb nv-thumb--fb"><img' + (m.paw ? ' class="nv-paw"' : '') + ' src="' + esc(m.src) + '" alt="" loading="lazy" decoding="async"></span>';
  }

  function newsRowHTML(e, lang, pos) {
    var n = e.n, p = e.p;
    var title = loc(n.title, lang) || tn('news.untitled', lang);
    var excerpt = loc(n.excerpt, lang);
    var dt = e.date;
    var date = dt ? '<span class="nv-date"><b>' + dt.d + '</b><span>' + MONTHS_SHORT[lang === 'en' ? 'en' : 'ru'][dt.m] + '</span><span>' + dt.y + '</span></span>'
      : '<span class="nv-date nv-date--none"></span>';
    var meta = '<span class="nv-meta"><span class="nv-type">' + esc(tn('news.type.' + e.type, lang)) + '</span>' +
      (p ? '<i></i><span class="nv-proj">' + esc(projectName(p, lang)) + '</span>' : '') + '</span>';
    var foot = (p || n.version) ? '<span class="nv-foot">' +
      (p ? '<span class="nv-ico" style="background:' + projectAccent(p) + '">' + iconSvg(p, 12) + '</span><span>' + esc(projectName(p, lang)) + '</span>' : '') +
      (p && n.version ? '<i></i>' : '') + (n.version ? '<span>v' + esc(n.version) + '</span>' : '') + '</span>' : '';
    return '<li class="nv-item" style="--i:' + Math.min(pos, 8) + '"><a class="nv-row t-' + e.type + '" data-nid="' + esc(e.id) +
      '" href="#' + encodeURIComponent(e.id) + '" style="--np-acc:' + projectAccent(p) + '">' +
      date + thumbHTML(e) +
      '<span class="nv-main">' + meta + '<span class="nv-title">' + esc(title) + '</span>' +
      (excerpt ? '<span class="nv-excerpt">' + esc(excerpt) + '</span>' : '') + foot + '</span>' +
      '<span class="nv-arrow" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>' +
      '</a></li>';
  }

  /* ---------- страница новостей (news.html) ----------
     Список с фильтром по типу и полная запись живут на одной странице: запись открывается по адресу
     news.html#<id>, «Все новости» возвращает к списку на то же место прокрутки. Кнопка «Назад» браузера работает
     как обычно. Ссылка на новости в шапке главной показывается, только если есть публичные записи. */
  var newsPage = $('#newsPage');
  var nvList = $('#nvList'), nvFilters = $('#nvFilters');
  var newsLinks = $$('[data-news-link]');
  var newsView = 'list';              // 'list' | 'article'
  var newsListScroll = 0;             // где был список, пока открыта запись

  /* записи под текущим фильтром — именно по ним идут «Предыдущая / Следующая» */
  function newsShown() {
    var all = newsPublic();
    return newsFilter === 'all' ? all : all.filter(function (e) { return e.type === newsFilter; });
  }

  function renderNews() {
    var lang = document.documentElement.lang || 'ru';
    var all = newsPublic();
    var counts = { release: 0, update: 0, note: 0 };
    all.forEach(function (e) { counts[e.type]++; });
    var kinds = Object.keys(counts).filter(function (k) { return counts[k]; }).length;
    if (newsFilter !== 'all' && !counts[newsFilter]) newsFilter = 'all';

    /* на других страницах ссылка «Новости» нужна, только если есть что показать */
    if (!newsPage) {
      newsLinks.forEach(function (el) { el.style.display = all.length ? '' : 'none'; });
    }
    if (!nvList) return;

    /* ряд фильтров нужен, только когда есть из чего выбирать (хотя бы два типа записей) */
    if (nvFilters) {
      nvFilters.hidden = kinds < 2;
      $$('.nf-btn', nvFilters).forEach(function (b) {
        var f = b.dataset.nf, on = f === newsFilter;
        b.style.display = (f === 'all' || counts[f]) ? '' : 'none';
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }

    var rows = newsShown();
    nvList.innerHTML = rows.length
      ? rows.map(function (e, pos) { return newsRowHTML(e, lang, pos); }).join('')
      : '<li class="nv-empty">' + esc(tn('news.empty', lang)) + '</li>';
  }

  function newsLinkHTML(url, label, cls, newTab) {
    var u = safeUrl(url);
    if (!u) return '';
    var blank = newTab !== false && /^https?:/i.test(u);
    return '<a class="btn ' + cls + '" href="' + esc(u) + '"' + (blank ? ' target="_blank" rel="noopener noreferrer"' : '') +
      '><span>' + esc(label) + '</span>' + ARROW_SVG + '</a>';
  }

  var ARROW_L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var ARROW_R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function fillNewsArticle(e, lang) {
    newsCurrentId = e.id;
    var n = e.n, p = e.p;
    var acc = projectAccent(p);
    $('#nvArticleView').style.setProperty('--nm-acc', acc);

    $('#naChips').innerHTML = '<span class="badge ' + NEWS_BADGE[e.type] + '">' + esc(tn('news.type.' + e.type, lang)) + '</span>' +
      (p ? '<span class="na-proj-tag">' + esc(projectName(p, lang)) + '</span>' : '');
    var dateEl = $('#naDate'), dt = e.date;
    dateEl.textContent = dt ? (lang === 'en' ? MONTHS_LONG.en[dt.m] + ' ' + (+dt.d) + ', ' + dt.y : dt.d + ' ' + MONTHS_LONG.ru[dt.m] + ' ' + dt.y) : '';
    if (dt) dateEl.setAttribute('datetime', dt.iso); else dateEl.removeAttribute('datetime');

    var m = newsMedia(e), cover = $('#naCover');
    cover.className = 'na-cover' + (m.kind === 'img' ? '' : ' na-cover--fb');
    cover.innerHTML = m.kind === 'img' ? '<img src="' + esc(m.src) + '" alt="">'
      : m.kind === 'icon' ? '<span class="na-glyph">' + iconSvg(p, 44) + '</span>'
      : '<img class="na-emblem' + (m.paw ? ' na-emblem--paw' : '') + '" src="' + esc(m.src) + '" alt="">';

    $('#naTitle').textContent = loc(n.title, lang) || tn('news.untitled', lang);
    var lead = loc(n.excerpt, lang), leadEl = $('#naLead');
    leadEl.textContent = lead;
    leadEl.style.display = lead ? '' : 'none';

    /* компактная строка проекта: значок, название, версия записи, платформы и цена проекта, ссылка на проект */
    var projEl = $('#naProj'), chips = [];
    if (n.version) chips.push('v' + esc(n.version));
    if (p && p.details) {
      var plat = loc(p.details.platforms, lang), price = loc(p.details.price, lang);
      if (plat) chips.push(esc(plat));
      if (price) chips.push(esc(price));
    }
    var projUrl = p ? safeUrl((p.details && p.details.externalUrl) || p.href) : '';
    var projHTML = (p ? '<span class="na-proj-name"><span class="nv-ico" style="background:' + acc + '">' + iconSvg(p, 14) + '</span>' + esc(projectName(p, lang)) + '</span>' : '') +
      chips.map(function (c) { return '<span class="na-chip">' + c + '</span>'; }).join('') +
      (projUrl ? '<a class="na-open" href="' + esc(projUrl) + '"' + (/^https?:/i.test(projUrl) ? ' target="_blank" rel="noopener noreferrer"' : '') + '><span>' +
        esc(tn('news.open', lang)) + '</span>' + ARROW_SVG + '</a>' : '');
    projEl.innerHTML = projHTML;
    projEl.style.display = projHTML ? '' : 'none';

    var body = richText(loc(n.body, lang)), textEl = $('#naText');
    textEl.innerHTML = body;
    textEl.style.display = body ? '' : 'none';

    var cta = n.cta || {}, sec = n.secondary || {};
    var ctaHTML = newsLinkHTML(cta.url, loc(cta.label, lang) || tn('news.cta', lang), 'btn-primary', cta.newTab) +
      newsLinkHTML(sec.url, loc(sec.label, lang) || tn('news.cta', lang), 'btn-ghost', sec.newTab);
    var ctaEl = $('#naCta');
    ctaEl.innerHTML = ctaHTML;                     // кнопки есть только у записей с рабочим адресом
    ctaEl.style.display = ctaHTML ? '' : 'none';

    /* соседние записи — по текущему фильтру (запись открыта из списка, значит она в нём есть) */
    var list = newsShown(), idx = -1;
    list.forEach(function (x, k) { if (x.id === e.id) idx = k; });
    if (idx < 0) { list = newsPublic(); list.forEach(function (x, k) { if (x.id === e.id) idx = k; }); }
    var step = function (delta, key, arrow) {
      var t = list[idx + delta];
      if (!t) return '<span></span>';
      var head = '<small>' + (delta < 0 ? arrow + '<span>' + esc(tn(key, lang)) + '</span>' : '<span>' + esc(tn(key, lang)) + '</span>' + arrow) + '</small>';
      return '<a class="na-step na-step--' + (delta < 0 ? 'prev' : 'next') + '" href="#' + encodeURIComponent(t.id) + '">' + head +
        '<b>' + esc(loc(t.n.title, lang) || tn('news.untitled', lang)) + '</b></a>';
    };
    var navEl = $('#naNav');
    navEl.innerHTML = list.length > 1 ? step(-1, 'news.prev', ARROW_L) + step(1, 'news.next', ARROW_R) : '';
    navEl.style.display = list.length > 1 ? '' : 'none';
  }

  /* заголовок вкладки: у записи — её название, у списка — «Новости — DalniyX» из словаря */
  function setNewsTitle(e, lang) {
    if (e) document.title = (loc(e.n.title, lang) || tn('news.untitled', lang)) + ' — ' + ((DX.site && DX.site.brand) || 'DalniyX');
    else if (tr('news.title', lang)) document.title = tr('news.title', lang);
  }

  function showNewsList() {
    var lang = document.documentElement.lang || 'ru';
    var was = newsView === 'article', leftId = newsCurrentId;
    newsView = 'list';
    $('#nvArticleView').hidden = true;
    $('#nvListView').hidden = false;
    setNewsTitle(null, lang);
    if (!was) return;
    scrollTo(0, newsListScroll);                     // вернулись из записи — на то же место, фокус на её строке
    var row = $$('.nv-row', nvList).filter(function (r) { return r.dataset.nid === leftId; })[0];
    if (row) row.focus({ preventScroll: true });
  }

  function showNewsArticle(e) {
    var lang = document.documentElement.lang || 'ru';
    newsView = 'article';
    $('#nvListView').hidden = true;
    $('#nvArticleView').hidden = false;
    fillNewsArticle(e, lang);
    setNewsTitle(e, lang);
    scrollTo(0, 0);
    $('#naTitle').focus({ preventScroll: true });
  }

  function newsRoute() {
    var id = '';
    try { id = decodeURIComponent((location.hash || '').replace(/^#/, '')); } catch (err) { id = ''; }
    var e = id ? newsPublic().filter(function (x) { return x.id === id; })[0] : null;
    if (e) showNewsArticle(e); else showNewsList();
  }

  /* смена языка: перерисовать открытый вид на месте — без прокрутки и без перевода фокуса */
  function refreshNewsView() {
    var lang = document.documentElement.lang || 'ru';
    if (newsView !== 'article') { setNewsTitle(null, lang); return; }
    var e = newsPublic().filter(function (x) { return x.id === newsCurrentId; })[0];
    if (!e) { newsRoute(); return; }                // запись пропала (правка в Студии) — к списку
    fillNewsArticle(e, lang);
    setNewsTitle(e, lang);
  }

  if (newsPage) {
    addEventListener('scroll', function () { if (newsView === 'list') newsListScroll = scrollY; }, { passive: true });
    $$('.nf-btn', nvFilters).forEach(function (b) {
      b.addEventListener('click', function () { newsFilter = b.dataset.nf; renderNews(); });
    });
    $('#naBack').addEventListener('click', function (ev) {
      ev.preventDefault();
      if (location.hash) history.pushState(null, '', location.pathname + location.search);   // адрес без #, перезагрузки нет
      newsRoute();
    });
    addEventListener('hashchange', newsRoute);
    /* ← → листают записи (Escape не нужен — это не окно) */
    document.addEventListener('keydown', function (ev) {
      if (newsView !== 'article' || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      var tag = (ev.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || ev.target.isContentEditable) return;
      var a = $('.na-step--' + (ev.key === 'ArrowLeft' ? 'prev' : 'next'));
      if (a) { ev.preventDefault(); location.hash = a.getAttribute('href'); }
    });
    renderNews();
    newsRoute();
    document.addEventListener('langchange', function () { renderNews(); refreshNewsView(); });
  } else {
    renderNews();
    document.addEventListener('langchange', renderNews);
  }

  /* ---------- предпросмотр из Студии ----------
     Студия открывает сайт у себя в iframe с ?studio-preview и передаёт сюда
     свои ТЕКУЩИЕ (ещё не сохранённые) данные — так правки видно до сохранения
     и публикации. Повторный apply() i18n шлёт langchange, а на него уже
     подписаны тексты, карточки, бегущая строка, шапка и открытое окно
     проекта (оно перерисуется из pmCurrent — берём свежую версию проекта).
     На обычном сайте этого хука нет. */
  if (/[?&]studio-preview\b/.test(location.search)) {
    window.DXPreview = {
      show: function (data) {
        if (pmCurrent) pmCurrent = data.projects[DX.projects.indexOf(pmCurrent)] || null;
        DX = window.DX = data;
        renderSnow(true);
        if (window.DXi18n) {
          window.DXi18n.setDict(data.t);
          window.DXi18n.apply(document.documentElement.lang || 'ru');
        }
      }
    };
  }
})();
