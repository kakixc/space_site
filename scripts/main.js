/* ============================================================
   main.js: вход, появление секций, рейл планет,
   шкала скорости света, калькулятор возраста, меню.
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var root = document.documentElement;
  var body = document.body;

  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function plural(n, forms) {
    var a = Math.abs(n) % 100;
    var b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function hhmmss(totalSeconds) {
    var s = Math.max(0, Math.round(totalSeconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    var pad = function (x) { return x < 10 ? '0' + x : String(x); };
    return h + ':' + pad(m) + ':' + pad(sec);
  }

  /* ------------------------------------------------------------
     Экран входа
     ------------------------------------------------------------ */

  var gate = $('#gate');
  var enterBtn = $('#enter');
  var entered = false;

  function enterSite() {
    if (entered) return;
    entered = true;

    if (gate) {
      gate.classList.add('is-out');
      window.setTimeout(function () {
        gate.hidden = true;
      }, reduce.matches ? 320 : 1040);
    }

    root.classList.remove('gate-open');
    body.classList.add('is-entered');

    if (window.SolarScene) window.SolarScene.start();

    if (location.hash) {
      var target = document.querySelector(location.hash);
      if (target) {
        window.setTimeout(function () {
          target.scrollIntoView({ block: 'start' });
        }, reduce.matches ? 40 : 260);
      }
    }
  }

  if (enterBtn) enterBtn.addEventListener('click', enterSite);

  if (gate) {
    // загрузка: мягкое появление содержимого
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { gate.classList.add('is-ready'); });
    });

    // Enter на экране входа
    document.addEventListener('keydown', function (e) {
      if (!entered && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) {
        if (document.activeElement === body || document.activeElement === gate) {
          e.preventDefault();
          enterSite();
        }
      }
    });

    // зашли по ссылке с якорем: экран входа не нужен
    if (location.hash) {
      gate.hidden = true;
      root.classList.remove('gate-open');
      body.classList.add('is-entered');
      entered = true;
      if (window.SolarScene) window.SolarScene.start();
    } else {
      // наклон схемы по курсору
      window.addEventListener('pointermove', function (e) {
        var mx = (e.clientX / window.innerWidth) * 2 - 1;
        var my = (e.clientY / window.innerHeight) * 2 - 1;
        gate.style.setProperty('--mx', mx.toFixed(3));
        gate.style.setProperty('--my', my.toFixed(3));
        gate.style.setProperty('--gx', e.clientX + 'px');
        gate.style.setProperty('--gy', e.clientY + 'px');
      }, { passive: true });
    }
  } else {
    body.classList.add('is-entered');
    root.classList.remove('gate-open');
  }

  /* ------------------------------------------------------------
     Появление секций
     ------------------------------------------------------------ */

  var revealables = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    revealables.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  }

  var chart = $('.chart');
  if (chart && 'IntersectionObserver' in window) {
    var chartObserver = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        chart.classList.add('is-in');
        chartObserver.disconnect();
      }
    }, { threshold: 0.25 });
    chartObserver.observe(chart);
  } else if (chart) {
    chart.classList.add('is-in');
  }

  /* ------------------------------------------------------------
     Рейл планет
     ------------------------------------------------------------ */

  (function rail() {
    var el = $('#rail');
    if (!el) return;
    var bar = $('#railBar');
    var prev = $('#railPrev');
    var next = $('#railNext');
    var cards = $$('.card', el);

    function step() {
      var card = el.querySelector('.card');
      var gap = parseFloat(getComputedStyle(el).columnGap || '18');
      return card ? card.getBoundingClientRect().width + gap : 320;
    }

    function maxScroll() {
      return Math.max(0, el.scrollWidth - el.clientWidth);
    }

    function update() {
      var max = maxScroll();
      var left = el.scrollLeft;
      if (bar) {
        var trackRatio = el.scrollWidth ? el.clientWidth / el.scrollWidth : 1;
        var pos = el.scrollWidth ? left / el.scrollWidth : 0;
        bar.style.width = (Math.max(0.08, trackRatio) * 100).toFixed(2) + '%';
        bar.style.left = (clamp(pos, 0, 1) * 100).toFixed(2) + '%';
      }
      if (prev) prev.disabled = left <= 2;
      if (next) next.disabled = left >= max - 2;
    }

    if (prev) prev.addEventListener('click', function () {
      el.scrollBy({ left: -step(), behavior: reduce.matches ? 'auto' : 'smooth' });
    });
    if (next) next.addEventListener('click', function () {
      el.scrollBy({ left: step(), behavior: reduce.matches ? 'auto' : 'smooth' });
    });

    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); el.scrollBy({ left: step(), behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); el.scrollBy({ left: -step(), behavior: 'smooth' }); }
    });

    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // клик по миниатюре планеты: прокрутить к карточке
    el.addEventListener('orrery:select', function () {});

    cards.forEach(function (card) {
      card.addEventListener('pointerenter', function () {
        if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      });
    });
  })();

  // выбор планеты в оррери -> горизонтальная прокрутка к её карточке
  (function linkOrreryToRail() {
    var rail = $('#rail');
    if (!rail) return;
    document.addEventListener('orrery:select', function (e) {
      var key = e.detail;
      var card = rail.querySelector('.card[data-planet="' + key + '"]');
      if (!card) return;
      rail.scrollTo({
        left: card.offsetLeft - rail.offsetLeft - 0,
        behavior: reduce.matches ? 'auto' : 'smooth'
      });
      var title = card.querySelector('h3');
      if (title) {
        title.style.transition = 'color 400ms cubic-bezier(0.23,1,0.32,1)';
        title.style.color = 'var(--amber)';
        window.setTimeout(function () { title.style.color = ''; }, 900);
      }
    });
  })();

  /* ------------------------------------------------------------
     Шкала скорости света
     ------------------------------------------------------------ */

  (function light() {
    var section = $('#light');
    if (!section) return;
    var track = $('#lightTrack');
    var inner = track ? track.querySelector('.light__inner') : null;
    var front = $('#lightFront');
    var clock = $('#lightClock');
    var target = $('#lightTarget');
    var dist = $('#lightDist');
    if (!track || !inner) return;

    var BODIES = [
      { name: 'Меркурий', au: 0.387, key: 'mercury' },
      { name: 'Венера', au: 0.723, key: 'venus' },
      { name: 'Земля', au: 1.0, key: 'earth' },
      { name: 'Марс', au: 1.524, key: 'mars' },
      { name: 'Юпитер', au: 5.204, key: 'jupiter' },
      { name: 'Сатурн', au: 9.583, key: 'saturn' },
      { name: 'Уран', au: 19.19, key: 'uranus' },
      { name: 'Нептун', au: 30.07, key: 'neptune' }
    ];

    var LC = 499.005; // секунд на астрономическую единицу
    var MAX_AU = 30.07;

    // логарифмическая шкала расстояний: внутренние планеты читаются
    function pos(au) {
      return Math.log10(1 + au / 0.25) / Math.log10(1 + MAX_AU / 0.25);
    }

    var marks = [];
    var COMPACT_HIDDEN = { mercury: 1, venus: 1, mars: 1, saturn: 1, uranus: 1 };
    BODIES.forEach(function (b, i) {
      b.seconds = b.au * LC;
      b.pos = pos(b.au);
      var el = document.createElement('div');
      el.className = 'light__mark'
        + (i % 2 === 1 ? ' is-above' : '')
        + (b.pos > 0.995 ? ' is-end' : '')
        + (COMPACT_HIDDEN[b.key] ? ' is-compact-hidden' : '');
      el.style.left = (b.pos * 100).toFixed(3) + '%';
      el.innerHTML = '<em>' + b.name + '</em><i></i><em>' + hhmmss(b.seconds) + '</em>';
      inner.appendChild(el);
      marks.push({ body: b, el: el });
    });

    var current = -1;
    var lastProgress = -1;

    function render(progress) {
      var p = clamp(progress, 0, 1);
      if (Math.abs(p - lastProgress) < 0.0004) return;
      lastProgress = p;

      var au = p * MAX_AU;
      var seconds = p * MAX_AU * LC;
      var x = pos(au) * 100;

      if (front) front.style.transform = 'translateX(' + (x / 100 * inner.clientWidth) + 'px)';
      if (clock) clock.textContent = hhmmss(seconds);
      if (dist) dist.textContent = au.toLocaleString('ru-RU', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }) + ' а.е.';

      var reachedIndex = -1;
      for (var i = 0; i < BODIES.length; i++) {
        if (seconds >= BODIES[i].seconds) reachedIndex = i;
      }

      if (target) target.textContent = reachedIndex >= 0 ? BODIES[reachedIndex].name : 'Солнце';

      if (reachedIndex !== current) {
        current = reachedIndex;
        marks.forEach(function (m, i) {
          m.el.classList.toggle('is-reached', i <= reachedIndex);
          m.el.classList.toggle('is-current', i === reachedIndex);
        });
      }
    }

    function progressNow() {
      var rect = section.getBoundingClientRect();
      var total = section.offsetHeight - window.innerHeight;
      if (total <= 0) return 0;
      return clamp(-rect.top / total, 0, 1);
    }

    var lastY = -1;
    function loop() {
      if (!document.hidden) {
        var y = window.scrollY;
        if (y !== lastY) {
          lastY = y;
          render(progressNow());
        }
      }
      requestAnimationFrame(loop);
    }

    window.addEventListener('resize', function () {
      lastY = -1;
      lastProgress = -1;
    });

    render(0);
    requestAnimationFrame(loop);
  })();

  /* ------------------------------------------------------------
     Калькулятор возраста
     ------------------------------------------------------------ */

  (function calculator() {
    var age = $('#age');
    if (!age) return;
    var out = $('#ageOut');
    var big = $('#calcBig');
    var label = $('#calcLabel');
    var note = $('#calcNote');
    var gOut = $('#calcG');
    var yearOut = $('#calcYear');
    var weightOut = $('#calcWeight');
    var chips = $$('.chip', $('#chips'));

    var DATA = {
      mercury: { name: 'Меркурий', years: 0.2408, g: 0.378, year: '88 суток', note: 'Год на Меркурии длится 88 земных суток, а сутки почти вдвое длиннее года.' },
      venus: { name: 'Венере', years: 0.6152, g: 0.907, year: '224,7 суток', note: 'Венера вращается так медленно, что сутки на ней длиннее года.' },
      earth: { name: 'Земле', years: 1, g: 1, year: '365,25 суток', note: 'Одна Земля это один год. Точка отсчёта для всех остальных.' },
      mars: { name: 'Марсе', years: 1.8808, g: 0.379, year: '687 суток', note: 'Год на Марсе почти вдвое длиннее земного, а сутки длиннее всего на 37 минут.' },
      jupiter: { name: 'Юпитере', years: 11.862, g: 2.528, year: '11,86 лет', note: 'Оборота вокруг Солнца здесь ждать почти двенадцать лет, зато сутки длятся меньше десяти часов.' },
      saturn: { name: 'Сатурне', years: 29.457, g: 1.065, year: '29,45 лет', note: 'Почти тридцать земных лет на один оборот. Кольца при этом никуда не спешат.' },
      uranus: { name: 'Уране', years: 84.017, g: 0.889, year: '84 года', note: 'Уран обходит Солнце за 84 года и вращается лёжа на боку.' },
      neptune: { name: 'Нептуне', years: 164.79, g: 1.14, year: '164,8 лет', note: 'С момента открытия Нептуна в 1846 году там прошёл всего один год.' }
    };

    var current = 'mercury';
    var MASS = 70;

    function fmtAge(v) {
      if (v >= 10) return { n: String(Math.round(v)), unit: plural(Math.round(v), ['год', 'года', 'лет']) };
      if (v >= 1) return { n: v.toFixed(1).replace('.', ','), unit: v < 5 ? 'года' : 'лет' };
      if (v >= 0.01) return { n: v.toFixed(2).replace('.', ','), unit: 'года' };
      return { n: v.toFixed(3).replace('.', ','), unit: 'года' };
    }

    function update() {
      var d = DATA[current];
      var years = Number(age.value);
      var planetAge = years / d.years;

      out.textContent = years + ' ' + plural(years, ['год', 'года', 'лет']);

      if (label) {
        label.textContent = current === 'earth'
          ? 'На Земле вам'
          : 'На ' + d.name + ' вам';
      }
      if (big) {
        var f = fmtAge(planetAge);
        big.innerHTML = '<span class="num">' + f.n + '</span> ' + f.unit;
      }
      if (note) note.textContent = d.note;
      if (gOut) gOut.textContent = d.g.toFixed(2).replace('.', ',') + ' g';
      if (yearOut) yearOut.textContent = d.year;
      if (weightOut) weightOut.textContent = (MASS * d.g).toFixed(0) + ' кг';

      var pct = ((years - age.min) / (age.max - age.min)) * 100;
      age.style.setProperty('--fill', pct.toFixed(2) + '%');
    }

    age.addEventListener('input', update);

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        current = chip.dataset.key;
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-on', on);
          c.setAttribute('aria-checked', on ? 'true' : 'false');
          c.tabIndex = on ? 0 : -1;
        });
        update();
      });
    });

    // стрелки внутри группы
    var chipsWrap = $('#chips');
    if (chipsWrap) {
      chipsWrap.addEventListener('keydown', function (e) {
        var dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
          : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        var i = chips.findIndex(function (c) { return c.classList.contains('is-on'); });
        var next = chips[(i + dir + chips.length) % chips.length];
        if (next) { next.focus(); } // eslint-disable-line no-unused-expressions
        if (next) next.click();
      });
    }

    update();
  })();

  /* ------------------------------------------------------------
     Наклон карточек планет от курсора
     ------------------------------------------------------------ */

  (function cardTilt() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (reduce.matches) return;

    $$('.card__in').forEach(function (card) {
      var frame = 0;

      card.addEventListener('pointermove', function (e) {
        var rect = card.getBoundingClientRect();
        var x = (e.clientX - rect.left) / rect.width;
        var y = (e.clientY - rect.top) / rect.height;
        if (frame) return;
        frame = requestAnimationFrame(function () {
          frame = 0;
          card.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg');
          card.style.setProperty('--rx', ((0.5 - y) * 5).toFixed(2) + 'deg');
          card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        });
      }, { passive: true });

      card.addEventListener('pointerleave', function () {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--mx', '50%');
        card.style.setProperty('--my', '50%');
      });
    });
  })();

  /* ------------------------------------------------------------
     Отрисовка планет в карточках, пролёте и модалке
     ------------------------------------------------------------ */

  var paintPlanet = window.SolarScene && window.SolarScene.paintPlanet;

  function paintAllCanvases() {
    if (!paintPlanet) return;
    $$('canvas.card__canvas').forEach(function (cv) {
      paintPlanet(cv, cv.dataset.key, { spin: 0.6 });
    });
    $$('canvas.flyby__canvas').forEach(function (cv) {
      paintPlanet(cv, cv.dataset.key, { spin: 1.1 });
    });
  }

  if (paintPlanet) {
    paintAllCanvases();
    // шрифты могли подгрузиться позже, но canvas от этого не зависит;
    // перерисовываем при смене размера, чтобы не было мыла
    var repaintTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(repaintTimer);
      repaintTimer = window.setTimeout(paintAllCanvases, 180);
    });
  }

  /* ------------------------------------------------------------
     Пролёт через систему (scroll-scrub)
     ------------------------------------------------------------ */

  (function flyby() {
    var section = $('#flyby');
    if (!section) return;
    var stage = $('#flybyStage');
    var bar = $('#flybyBar');
    var nameOut = $('#flybyName');
    var auOut = $('#flybyAu');
    var hint = $('#flybyHint');
    if (!stage) return;

    var FLY = [
      { key: 'mercury', name: 'Меркурий', au: '0,39 а.е.' },
      { key: 'venus', name: 'Венера', au: '0,72 а.е.' },
      { key: 'earth', name: 'Земля', au: '1,00 а.е.' },
      { key: 'mars', name: 'Марс', au: '1,52 а.е.' },
      { key: 'jupiter', name: 'Юпитер', au: '5,20 а.е.' },
      { key: 'saturn', name: 'Сатурн', au: '9,58 а.е.' },
      { key: 'uranus', name: 'Уран', au: '19,2 а.е.' },
      { key: 'neptune', name: 'Нептун', au: '30,05 а.е.' }
    ];

    var items = FLY.map(function (f, i) {
      var el = stage.querySelector('.flyby__planet[data-i="' + i + '"]');
      return { el: el, data: f, i: i };
    }).filter(function (it) { return it.el; });

    if (!items.length) return;

    var lastState = -1;

    function render(p) {
      var n = items.length;
      var span = 1 / n;

      for (var i = 0; i < n; i++) {
        var it = items[i];
        var local = (p - i * span) / span;
        var el = it.el;

        if (local < -0.7 || local > 1.4) {
          if (el.style.visibility !== 'hidden') {
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
          }
          continue;
        }
        el.style.visibility = 'visible';

        // подлёт: точка -> крупная планета -> уход вбок
        var approach = clamp((local + 0.6) / 0.9, 0, 1);
        var ease = 1 - Math.pow(1 - approach, 3);
        var scale = 0.10 + ease * 1.0;

        // уход: планета уезжает в сторону и вглубь
        var exit = clamp((local - 0.45) / 0.85, 0, 1);
        var exitEase = exit * exit;
        var side = i % 2 === 0 ? 1 : -1;
        var tx = exitEase * side * 58;
        var ty = -exitEase * 14;
        var shrink = 1 - exitEase * 0.45;

        var opacity = 1;
        if (local < -0.1) opacity = clamp((local + 0.6) / 0.5, 0, 1);
        if (local > 0.75) opacity = clamp(1 - (local - 0.75) / 0.55, 0, 1);

        el.style.transform =
          'translate3d(calc(-50% + ' + tx.toFixed(2) + 'vw), calc(-50% + ' + ty.toFixed(2) + 'vh), 0)' +
          ' scale(' + (scale * shrink).toFixed(3) + ')';
        el.style.opacity = opacity.toFixed(3);
      }

      if (bar) {
        bar.style.transform = 'scaleX(' + clamp(p, 0, 1).toFixed(4) + ')';
      }

      var idx = Math.min(n - 1, Math.floor(p * n));
      var current = p >= 0.999 ? n - 1 : Math.max(0, idx);
      if (current !== lastState) {
        lastState = current;
        if (nameOut) nameOut.textContent = FLY[current].name;
        if (auOut) auOut.textContent = FLY[current].au;
      }

      if (hint) {
        hint.style.opacity = p > 0.03 ? '0' : '1';
      }
    }

    function progress() {
      var rect = section.getBoundingClientRect();
      var total = section.offsetHeight - window.innerHeight;
      if (total <= 0) return 0;
      return clamp(-rect.top / total, 0, 1);
    }

    var raf = 0;
    var queued = false;

    function onScroll() {
      if (queued) return;
      queued = true;
      raf = requestAnimationFrame(function () {
        queued = false;
        render(progress());
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    if (reduce.matches) {
      // без анимации: показываем первую планету статично
      items.forEach(function (it, i) {
        it.el.style.visibility = i === 0 ? 'visible' : 'hidden';
        it.el.style.opacity = i === 0 ? '1' : '0';
        if (i === 0) it.el.style.transform = 'translate3d(-50%, -50%, 0) scale(1)';
      });
      if (bar) bar.style.transform = 'scaleX(1)';
    } else {
      render(progress());
    }
  })();

  /* ------------------------------------------------------------
     Карточка планеты
     ------------------------------------------------------------ */

  var PLANET_INFO = {
    mercury: {
      index: '01 / 08',
      type: 'Скалистая планета',
      name: 'Меркурий',
      lead: 'Самая маленькая планета системы и самая близкая к Солнцу. Атмосферы почти нет, поэтому перепад температур здесь самый резкий: от +430 до −180 °C.',
      specs: [
        ['Диаметр', '4 879 км'],
        ['Год', '88 суток'],
        ['Сутки', '58,6 земных'],
        ['Гравитация', '0,38 g'],
        ['От Солнца', '0,39 а.е.'],
        ['Температура', '−180…+430 °C']
      ],
      fact: 'Один оборот вокруг оси длится 59 земных суток, а год короче: 88 суток. Сутки здесь почти вдвое длиннее года.',
      kids: 'Если Солнце это баскетбольный мяч, Меркурий будет песчинкой в 11 метрах от него. И это самая близкая к Солнцу планета.'
    },
    venus: {
      index: '02 / 08',
      type: 'Скалистая планета',
      name: 'Венера',
      lead: 'По размеру почти двойник Земли, но под облаками серной кислоты прячется раскалённая поверхность. Давление у земли в 92 раза выше земного.',
      specs: [
        ['Диаметр', '12 104 км'],
        ['Год', '224,7 суток'],
        ['Сутки', '243 земных'],
        ['Гравитация', '0,91 g'],
        ['От Солнца', '0,72 а.е.'],
        ['Температура', '+464 °C']
      ],
      fact: 'Венера вращается в обратную сторону по сравнению с остальными планетами. Солнце там встаёт на западе.',
      kids: 'Здесь жарче, чем на самой Меркурии, хотя Венера дальше от Солнца. Всё из-за плотных облаков, которые держат тепло как одеяло.'
    },
    earth: {
      index: '03 / 08',
      type: 'Скалистая планета',
      name: 'Земля',
      lead: 'Единственное известное место с жидкой водой на поверхности и жизнью. Магнитное поле защищает атмосферу от солнечного ветра.',
      specs: [
        ['Диаметр', '12 742 км'],
        ['Год', '365,25 суток'],
        ['Сутки', '23 ч 56 мин'],
        ['Гравитация', '1,00 g'],
        ['От Солнца', '1,00 а.е.'],
        ['Температура', '+15 °C']
      ],
      fact: 'Свет идёт от Солнца до Земли 8 минут 20 секунд. Мы всегда видим Солнце немного в прошлом.',
      kids: 'Если Солнце это баскетбольный мяч, Земля будет горошиной в 26 метрах от него. Вся остальная Солнечная система поместится в пару кварталов.'
    },
    mars: {
      index: '04 / 08',
      type: 'Скалистая планета',
      name: 'Марс',
      lead: 'Ржаво-красный мир с тонкой атмосферой и самыми высокими горами в системе. Здесь находится Олимп высотой 22 км, почти три Эвереста.',
      specs: [
        ['Диаметр', '6 779 км'],
        ['Год', '687 суток'],
        ['Сутки', '24 ч 37 мин'],
        ['Гравитация', '0,38 g'],
        ['От Солнца', '1,52 а.е.'],
        ['Температура', '−65 °C']
      ],
      fact: 'Сутки на Марсе длиннее земных всего на 37 минут. Поэтому марсианские роверы живут по часам, близким к земным.',
      kids: 'Если Солнце это баскетбольный мяч, Марс будет горошиной в 40 метрах. На нём есть полярные шапки из замёрзшей воды и углекислого газа.'
    },
    jupiter: {
      index: '05 / 08',
      type: 'Газовый гигант',
      name: 'Юпитер',
      lead: 'Самая большая планета: в ней поместилось бы 1300 Земель. Большое красное пятно это шторм, который бушует минимум 190 лет.',
      specs: [
        ['Диаметр', '139 820 км'],
        ['Год', '11,86 лет'],
        ['Сутки', '9 ч 56 мин'],
        ['Гравитация', '2,53 g'],
        ['От Солнца', '5,20 а.е.'],
        ['Температура', '−110 °C']
      ],
      fact: 'Юпитер вращается быстрее всех планет: сутки длятся меньше десяти часов. Из-за этого планета заметно сплющена у полюсов.',
      kids: 'Если Солнце это баскетбольный мяч, Юпитер будет небольшим яблоком в 130 метрах от него. У него 95 известных спутников.'
    },
    saturn: {
      index: '06 / 08',
      type: 'Газовый гигант',
      name: 'Сатурн',
      lead: 'Кольца из льда и камня шириной 280 000 км, но толщиной всего около десяти метров. Плотность планеты меньше плотности воды.',
      specs: [
        ['Диаметр', '116 460 км'],
        ['Год', '29,45 лет'],
        ['Сутки', '10 ч 42 мин'],
        ['Гравитация', '1,07 g'],
        ['От Солнца', '9,58 а.е.'],
        ['Температура', '−140 °C']
      ],
      fact: 'Сатурн мог бы плавать в воде: его средняя плотность 0,69 г/см³ против 1,0 у воды. Правда, для такой ванны понадобился бы океан размером с планету.',
      kids: 'Кольца видны даже в маленький телескоп. Если Солнце это баскетбольный мяч, Сатурн будет мячиком для гольфа в 240 метрах от него.'
    },
    uranus: {
      index: '07 / 08',
      type: 'Ледяной гигант',
      name: 'Уран',
      lead: 'Вращается лёжа на боку: ось наклонена на 98 градусов. Полюс здесь может 42 года находиться на солнце, а потом 42 года в темноте.',
      specs: [
        ['Диаметр', '50 724 км'],
        ['Год', '84 года'],
        ['Сутки', '17 ч 14 мин'],
        ['Гравитация', '0,89 g'],
        ['От Солнца', '19,2 а.е.'],
        ['Температура', '−195 °C']
      ],
      fact: 'Уран открыли в 1781 году, и это была первая планета, найденная с помощью телескопа. До этого о ней не знали.',
      kids: 'Если Солнце это баскетбольный мяч, Уран будет вишенкой в 520 метрах от него. Метан в атмосфере придаёт ему голубовато-зелёный цвет.'
    },
    neptune: {
      index: '08 / 08',
      type: 'Ледяной гигант',
      name: 'Нептун',
      lead: 'Самая далёкая планета и самая ветреная: скорость ветра достигает 2100 км/ч. С момента открытия в 1846 году там прошёл всего один год.',
      specs: [
        ['Диаметр', '49 244 км'],
        ['Год', '164,8 лет'],
        ['Сутки', '16 ч 6 мин'],
        ['Гравитация', '1,14 g'],
        ['От Солнца', '30,05 а.е.'],
        ['Температура', '−200 °C']
      ],
      fact: 'Нептун нашли расчётом, а не наблюдением: сначала предсказали положение по возмущениям Урана, а потом увидели в телескоп.',
      kids: 'Если Солнце это баскетбольный мяч, Нептун будет горошиной в 780 метрах от него. Свет летит туда больше четырёх часов.'
    }
  };

  (function planetModal() {
    var modal = $('#planetModal');
    var panel = modal ? modal.querySelector('.planet-modal__panel') : null;
    if (!modal || !panel) return;

    var scrim = $('#modalScrim');
    var closeBtn = $('#pmClose');
    var canvas = $('#pmCanvas');
    var els = {
      index: $('#pmIndex'),
      type: $('#pmType'),
      name: $('#pmTitle'),
      lead: $('#pmLead'),
      specs: $('#pmSpecs'),
      fact: $('#pmFact'),
      kids: $('#pmKids')
    };
    var lastFocus = null;

    function open(key) {
      var d = PLANET_INFO[key];
      if (!d) return;

      lastFocus = document.activeElement;
      els.index.textContent = d.index;
      els.type.textContent = d.type;
      els.name.textContent = d.name;
      els.lead.textContent = d.lead;
      els.fact.textContent = d.fact;
      els.kids.textContent = d.kids;

      els.specs.innerHTML = d.specs.map(function (s) {
        return '<div><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>';
      }).join('');

      modal.hidden = false;
      body.style.overflow = 'hidden';

      // канвас в скрытой карточке имеет нулевую ширину,
      // поэтому рисуем после того, как она стала видимой
      if (canvas && paintPlanet) {
        requestAnimationFrame(function () {
          paintPlanet(canvas, key, { spin: 2.2 });
        });
      }

      requestAnimationFrame(function () {
        requestAnimationFrame(function () { modal.classList.add('is-open'); });
      });
      closeBtn.focus({ preventScroll: true });
    }

    function close() {
      if (modal.hidden) return;
      modal.classList.remove('is-open');
      body.style.overflow = '';
      window.setTimeout(function () {
        modal.hidden = true;
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }, reduce.matches ? 10 : 400);
    }

    closeBtn.addEventListener('click', close);
    scrim.addEventListener('click', close);

    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
      if (e.key === 'Tab') {
        var focusables = panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!focusables.length) return;
        var first = focusables[0];
        var lastEl = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    document.addEventListener('orrery:select', function (e) {
      open(e.detail);
    });

    window.PlanetModal = { open: open, close: close };
  })();

  /* ------------------------------------------------------------
     Кнопки зума в сцене
     ------------------------------------------------------------ */

  (function zoomControls() {
    var val = $('#zoomVal');
    var inBtn = $('#zoomIn');
    var outBtn = $('#zoomOut');
    if (!val) return;

    function sync(z) {
      val.textContent = Math.round(z * 100) + '%';
      if (outBtn) outBtn.disabled = z <= 1.01;
      if (inBtn) inBtn.disabled = z >= 5.99;
    }

    document.addEventListener('orrery:zoom', function (e) {
      sync(e.detail.zoom);
    });

    if (inBtn) inBtn.addEventListener('click', function () {
      var api = window.SolarScene && window.SolarScene.orrery();
      if (api) api.zoomTo(api.getZoom() * 1.5);
    });
    if (outBtn) outBtn.addEventListener('click', function () {
      var api = window.SolarScene && window.SolarScene.orrery();
      if (api) api.zoomTo(api.getZoom() / 1.5);
    });

    sync(1);
  })();

  /* ------------------------------------------------------------
     Меню на телефоне
     ------------------------------------------------------------ */

  (function menu() {
    var burger = $('#burger');
    var panel = $('#menu');
    if (!burger || !panel) return;

    function setOpen(open) {
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      if (open) {
        panel.hidden = false;
        requestAnimationFrame(function () { panel.classList.add('is-open'); });
        body.style.overflow = 'hidden';
      } else {
        panel.classList.remove('is-open');
        body.style.overflow = '';
        window.setTimeout(function () { panel.hidden = true; }, 320);
      }
    }

    burger.addEventListener('click', function () {
      setOpen(burger.getAttribute('aria-expanded') !== 'true');
    });

    $$('a', panel).forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') setOpen(false);
    });
  })();

  /* ------------------------------------------------------------
     Плавные якоря с учётом фиксированной навигации
     ------------------------------------------------------------ */

  $$('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = link.getAttribute('href');
      if (!id || id === '#') return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
      if (history.replaceState) history.replaceState(null, '', id);
    });
  });
})();
