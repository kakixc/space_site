/* ============================================================
   scene.js: звёздное небо, 3D-оррери, отрисовка планет.
   Без библиотек, только 2D canvas с ручной 3D-проекцией.
   ============================================================ */
(function () {
  'use strict';

  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var PI2 = Math.PI * 2;

  var pointer = { tx: 0, ty: 0, x: 0, y: 0, cx: 0, cy: 0, active: false };

  window.addEventListener('pointermove', function (e) {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    pointer.cx = e.clientX;
    pointer.cy = e.clientY;
    pointer.active = true;
  }, { passive: true });

  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

  /* ------------------------------------------------------------
     Звёздное небо
     ------------------------------------------------------------ */

  (function sky() {
    var canvas = document.getElementById('sky');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var dpr = 1;
    var w = 0;
    var h = 0;
    var stars = [];
    var shoot = null;
    var nextShoot = 9000;
    var last = performance.now();
    var time = 0;
    var visible = !document.hidden;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      build();
    }

    function build() {
      var density = finePointer.matches ? 5200 : 9000;
      var count = clamp(Math.round((w * h) / density), 70, 560);
      stars = [];
      for (var i = 0; i < count; i++) {
        var depth = Math.pow(Math.random(), 1.7);
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.35 + depth * 1.15,
          a: 0.18 + Math.random() * 0.55,
          depth: depth,
          phase: Math.random() * PI2,
          speed: 0.35 + Math.random() * 1.1,
          warm: Math.random() > 0.72,
          ox: 0, oy: 0, vx: 0, vy: 0
        });
      }
    }

    function draw(dt) {
      time += dt;
      var animate = !reduceQuery.matches;
      if (animate) {
        pointer.x = lerp(pointer.x, pointer.tx, 0.045);
        pointer.y = lerp(pointer.y, pointer.ty, 0.045);
      } else {
        pointer.x = pointer.y = 0;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      var glowX = reduceQuery.matches || !pointer.active ? w * 0.68 : lerp(w * 0.5, pointer.cx, 0.28);
      var glowY = reduceQuery.matches || !pointer.active ? h * 0.28 : lerp(h * 0.5, pointer.cy, 0.28);
      var radius = Math.max(w, h) * 0.55;
      var grad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, radius);
      grad.addColorStop(0, 'rgba(233, 161, 59, 0.075)');
      grad.addColorStop(0.45, 'rgba(233, 161, 59, 0.022)');
      grad.addColorStop(1, 'rgba(233, 161, 59, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';

      var driftX = pointer.x * 18;
      var driftY = pointer.y * 13;

      var reach = clamp(Math.min(w, h) * 0.15, 110, 300);
      var reach2 = reach * reach;
      var push = finePointer.matches && animate && pointer.active;
      var k = clamp(dt / 16.667, 0.4, 2.2);
      var scale = clamp(Math.min(w, h) / 1000, 0.9, 1.7);

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var px = s.x + driftX * s.depth;
        var py = s.y + driftY * s.depth;

        if (push) {
          var dx = px + s.ox - pointer.cx;
          var dy = py + s.oy - pointer.cy;
          var d2 = dx * dx + dy * dy;

          if (d2 < reach2 && d2 > 0.5) {
            var d = Math.sqrt(d2);
            var f = 1 - d / reach;
            f = f * f;
            var force = f * (0.55 + s.depth * 0.9) * 2.1 * k;
            s.vx += (dx / d) * force;
            s.vy += (dy / d) * force;
          }
        }

        s.vx += -s.ox * 0.038 * k;
        s.vy += -s.oy * 0.038 * k;
        var damp = Math.pow(0.9, k);
        s.vx *= damp;
        s.vy *= damp;
        s.ox += s.vx * k;
        s.oy += s.vy * k;

        if (Math.abs(s.ox) < 0.01 && Math.abs(s.oy) < 0.01 && Math.abs(s.vx) < 0.01) {
          s.ox = s.oy = s.vx = s.vy = 0;
        }

        var sx = px + s.ox;
        var sy = py + s.oy;
        var twinkle = reduceQuery.matches ? 1 : 0.72 + 0.28 * Math.sin(time * 0.0008 * s.speed + s.phase);

        var near = 0;
        if (push) {
          var ndx = sx - pointer.cx;
          var ndy = sy - pointer.cy;
          var nd2 = ndx * ndx + ndy * ndy;
          if (nd2 < reach2) near = (1 - Math.sqrt(nd2) / reach) * 0.95;
        }

        var alpha = clamp(s.a * twinkle + near, 0, 1);
        var rr = s.r * scale * (1 + near * 0.6);

        if (near > 0.12) {
          ctx.beginPath();
          ctx.arc(sx, sy, rr * 3.4, 0, PI2);
          ctx.fillStyle = 'rgba(233, 161, 59, ' + (near * 0.05).toFixed(3) + ')';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, PI2);
        ctx.fillStyle = s.warm
          ? 'rgba(245, 214, 170, ' + (alpha * 0.95).toFixed(3) + ')'
          : 'rgba(226, 233, 242, ' + alpha.toFixed(3) + ')';
        ctx.fill();
      }

      if (!reduceQuery.matches) {
        nextShoot -= dt;
        if (!shoot && nextShoot <= 0) {
          shoot = {
            x: w * (0.15 + Math.random() * 0.7),
            y: h * (0.05 + Math.random() * 0.4),
            len: 130 + Math.random() * 120,
            angle: Math.PI * (0.72 + Math.random() * 0.12),
            life: 0,
            ttl: 900
          };
          nextShoot = 11000 + Math.random() * 12000;
        }
        if (shoot) {
          shoot.life += dt;
          var kk = shoot.life / shoot.ttl;
          if (kk >= 1) {
            shoot = null;
          } else {
            var e = Math.sin(kk * Math.PI);
            var ddx = Math.cos(shoot.angle);
            var ddy = Math.sin(shoot.angle);
            var hx = shoot.x + ddx * shoot.len * kk;
            var hy = shoot.y + ddy * shoot.len * kk;
            var lg = ctx.createLinearGradient(hx, hy, hx - ddx * shoot.len * 0.7, hy - ddy * shoot.len * 0.7);
            lg.addColorStop(0, 'rgba(255, 246, 232, ' + (0.85 * e).toFixed(3) + ')');
            lg.addColorStop(1, 'rgba(255, 246, 232, 0)');
            ctx.strokeStyle = lg;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx - ddx * shoot.len * 0.7, hy - ddy * shoot.len * 0.7);
            ctx.stroke();
          }
        }
      }
    }

    function frame(now) {
      var dt = Math.min(now - last, 48);
      last = now;
      if (visible) draw(dt);
      requestAnimationFrame(frame);
    }

    document.addEventListener('visibilitychange', function () {
      visible = !document.hidden;
      last = performance.now();
    });

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);
  })();

  /* ------------------------------------------------------------
     Данные планет
     ------------------------------------------------------------ */

  var PLANETS = [
    { key: 'mercury', name: 'Меркурий', au: 0.387, years: 0.2408, d: 4879, color: '#B3A99C', ink: '#5E574F' },
    { key: 'venus', name: 'Венера', au: 0.723, years: 0.6152, d: 12104, color: '#E3BE8A', ink: '#93672F' },
    { key: 'earth', name: 'Земля', au: 1.0, years: 1.0, d: 12742, color: '#4E8FC4', ink: '#173B5E' },
    { key: 'mars', name: 'Марс', au: 1.524, years: 1.8808, d: 6779, color: '#C4683E', ink: '#6E3219' },
    { key: 'jupiter', name: 'Юпитер', au: 5.204, years: 11.862, d: 139820, color: '#DCC3A0', ink: '#8B6A44' },
    { key: 'saturn', name: 'Сатурн', au: 9.583, years: 29.457, d: 116460, color: '#E0CBA3', ink: '#9C7F4F' },
    { key: 'uranus', name: 'Уран', au: 19.19, years: 84.017, d: 50724, color: '#A9DDE2', ink: '#4C858C' },
    { key: 'neptune', name: 'Нептун', au: 30.07, years: 164.79, d: 49244, color: '#4A72D0', ink: '#1E3168' }
  ];

  /* ------------------------------------------------------------
     Отрисовка планеты на canvas.
     Детали заданы через долготу и широту, поэтому планета
     реально вращается, а не просто крутится как картинка.
     ------------------------------------------------------------ */

  function projectOnSphere(lon, lat, spin, r) {
    var c = Math.cos(lon + spin);
    return {
      x: r * Math.cos(lat) * Math.sin(lon + spin),
      y: -r * Math.sin(lat),
      visible: c > 0,
      squeeze: Math.abs(c)
    };
  }

  function fillCrescent(c, x, y, rx, ry, rot, color, height) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, PI2);
    c.fillStyle = color;
    c.fill();
    c.restore();
    if (height) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      c.ellipse(-rx * 0.18, -ry * 0.18, rx * 0.8, ry * 0.8, 0, 0, PI2);
      c.fillStyle = height;
      c.fill();
      c.restore();
    }
  }

  function paintBands(c, r, list, alpha) {
    var total = 0;
    var i;
    for (i = 0; i < list.length; i++) total += list[i][1];
    var y = -r;
    for (i = 0; i < list.length; i++) {
      var hh = (list[i][1] / total) * r * 2;
      c.fillStyle = list[i][0];
      c.globalAlpha = alpha;
      c.fillRect(-r, y, r * 2, hh + 0.6);
      y += hh;
    }
    c.globalAlpha = 1;
  }

  var JUPITER_BANDS = [
    ['#F3E3CB', 0.10], ['#C39B72', 0.055], ['#EBD8BC', 0.09],
    ['#AE8158', 0.07], ['#F6E9D4', 0.115], ['#BC9469', 0.05],
    ['#EFDCC1', 0.10], ['#A67B52', 0.07], ['#E8D2B4', 0.10],
    ['#C6A177', 0.05], ['#F1DDC1', 0.08]
  ];

  var SATURN_BANDS = [
    ['#F6EAD0', 0.14], ['#D3B486', 0.06], ['#EFDDBB', 0.12],
    ['#C4A272', 0.055], ['#F8EED7', 0.14], ['#CBAA7C', 0.06],
    ['#EEDCB9', 0.11], ['#BE9C6E', 0.05]
  ];

  function paintPlanetBody(c, r, p, spin) {
    var key = p.key;

    if (key === 'saturn') paintRings(c, r, false);

    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, PI2);
    c.clip();

    if (key === 'mercury') paintMercury(c, r, spin);
    else if (key === 'venus') paintVenus(c, r, spin);
    else if (key === 'earth') paintEarth(c, r, spin);
    else if (key === 'mars') paintMars(c, r, spin);
    else if (key === 'jupiter') paintJupiter(c, r, spin);
    else if (key === 'saturn') paintSaturn(c, r, spin);
    else if (key === 'uranus') paintUranus(c, r);
    else if (key === 'neptune') paintNeptune(c, r, spin);

    paintLighting(c, r);
    c.restore();

    if (key === 'saturn') paintRings(c, r, true);

    if (r > 5) {
      var atmo = c.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.16);
      atmo.addColorStop(0, key === 'earth' ? 'rgba(130, 195, 255, 0.24)'
        : key === 'venus' ? 'rgba(255, 226, 170, 0.2)'
        : 'rgba(255, 255, 255, 0.08)');
      atmo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = atmo;
      c.beginPath();
      c.arc(0, 0, r * 1.16, 0, PI2);
      c.fill();
    }
  }

  function paintLighting(c, r) {
    var shade = c.createRadialGradient(-r * 0.42, -r * 0.44, r * 0.04, 0, 0, r * 1.12);
    shade.addColorStop(0, 'rgba(255, 252, 244, 0.26)');
    shade.addColorStop(0.28, 'rgba(255, 252, 244, 0.05)');
    shade.addColorStop(0.56, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(0.82, 'rgba(0, 0, 0, 0.42)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    c.fillStyle = shade;
    c.fillRect(-r, -r, r * 2, r * 2);

    var spec = c.createRadialGradient(-r * 0.38, -r * 0.42, 0, -r * 0.38, -r * 0.42, r * 0.5);
    spec.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = spec;
    c.fillRect(-r, -r, r * 2, r * 2);
  }

  function paintRings(c, r, front) {
    c.save();
    c.rotate(-0.36);
    c.scale(1, 0.3);

    var ring = c.createRadialGradient(0, 0, r * 1.12, 0, 0, r * 2.1);
    ring.addColorStop(0, 'rgba(226, 208, 172, 0)');
    ring.addColorStop(0.12, 'rgba(232, 216, 184, 0.55)');
    ring.addColorStop(0.2, 'rgba(198, 176, 138, 0.26)');
    ring.addColorStop(0.36, 'rgba(244, 231, 202, 0.72)');
    ring.addColorStop(0.46, 'rgba(206, 184, 148, 0.24)');
    ring.addColorStop(0.58, 'rgba(240, 226, 196, 0.62)');
    ring.addColorStop(0.7, 'rgba(212, 190, 152, 0.3)');
    ring.addColorStop(0.84, 'rgba(232, 216, 184, 0.4)');
    ring.addColorStop(1, 'rgba(226, 208, 172, 0)');

    c.beginPath();
    if (front) c.arc(0, 0, r * 2.1, 0, Math.PI);
    else c.arc(0, 0, r * 2.1, Math.PI, PI2);
    c.arc(0, 0, r * 0.96, front ? Math.PI : 0, front ? 0 : Math.PI, true);
    c.closePath();
    c.fillStyle = ring;
    c.fill();

    c.beginPath();
    if (front) c.arc(0, 0, r * 1.62, 0, Math.PI);
    else c.arc(0, 0, r * 1.62, Math.PI, PI2);
    c.strokeStyle = 'rgba(10, 12, 16, 0.5)';
    c.lineWidth = Math.max(0.6, r * 0.035);
    c.stroke();
    c.restore();
  }

  function paintMercury(c, r, spin) {
    var base = c.createLinearGradient(0, -r, 0, r);
    base.addColorStop(0, '#BDB3A6');
    base.addColorStop(0.6, '#9E9488');
    base.addColorStop(1, '#736B61');
    c.fillStyle = base;
    c.fillRect(-r, -r, r * 2, r * 2);

    var craters = [
      [0.4, 0.35, 0.16], [1.9, -0.22, 0.12], [3.1, 0.1, 0.2],
      [4.4, 0.55, 0.09], [5.6, -0.48, 0.14], [2.4, -0.62, 0.08],
      [0.9, 0.72, 0.1], [5.0, 0.28, 0.07], [3.8, -0.72, 0.11],
      [1.2, -0.1, 0.06]
    ];
    for (var i = 0; i < craters.length; i++) {
      var pt = projectOnSphere(craters[i][0], craters[i][1], spin, r);
      if (!pt.visible) continue;
      var rad = craters[i][2] * r;
      fillCrescent(c, pt.x, pt.y, rad * (0.4 + pt.squeeze * 0.6), rad, 0,
        'rgba(58, 52, 46, 0.32)', 'rgba(255, 250, 240, 0.12)');
    }
  }

  function paintVenus(c, r, spin) {
    var base = c.createLinearGradient(0, -r, 0, r);
    base.addColorStop(0, '#F4DFB8');
    base.addColorStop(0.45, '#E0B57F');
    base.addColorStop(1, '#B07E45');
    c.fillStyle = base;
    c.fillRect(-r, -r, r * 2, r * 2);

    for (var i = 0; i < 9; i++) {
      var lat = -0.8 + i * 0.2;
      var pt = projectOnSphere(i * 0.7, lat, spin * 0.6, r);
      c.save();
      c.beginPath();
      c.ellipse(pt.x * 0.5, pt.y, r * (0.85 + (i % 3) * 0.12), r * 0.075, Math.sin(i) * 0.18, 0, PI2);
      c.fillStyle = i % 2 ? 'rgba(255, 243, 218, 0.4)' : 'rgba(190, 140, 82, 0.28)';
      c.fill();
      c.restore();
    }
  }

  function paintEarth(c, r, spin) {
    var ocean = c.createLinearGradient(0, -r, 0, r);
    ocean.addColorStop(0, '#3F82BC');
    ocean.addColorStop(0.42, '#1E5B90');
    ocean.addColorStop(1, '#0C2C4C');
    c.fillStyle = ocean;
    c.fillRect(-r, -r, r * 2, r * 2);

    // материки собираем из мелких перекрывающихся пятен:
    // так береговая линия получается изрезанной, а не кружочком
    var LAND = [
      // Африка и Европа
      [0.55, 0.10, 0.30, 0.34], [0.62, -0.28, 0.18, 0.20], [0.40, 0.30, 0.20, 0.18],
      // Азия
      [1.35, 0.22, 0.34, 0.24], [1.60, -0.05, 0.24, 0.18], [1.15, 0.48, 0.22, 0.14],
      [1.85, 0.35, 0.18, 0.16],
      // Северная Америка
      [3.85, 0.18, 0.30, 0.24], [3.70, -0.15, 0.20, 0.20], [4.10, -0.32, 0.16, 0.14],
      // Южная Америка
      [4.45, -0.42, 0.16, 0.28], [4.30, -0.62, 0.12, 0.16],
      // Австралия
      [2.35, -0.52, 0.18, 0.13],
      // Гренландия и Арктика
      [3.55, 0.60, 0.20, 0.10],
      // Антарктида
      [0.0, -0.92, 0.60, 0.12], [2.0, -0.90, 0.40, 0.10], [4.5, -0.91, 0.45, 0.11]
    ];

    for (var i = 0; i < LAND.length; i++) {
      var l = LAND[i];
      // каждая суша это несколько пятен вокруг центра
      for (var k = 0; k < 5; k++) {
        var ang = k * 1.31;
        var off = k === 0 ? 0 : r * 0.09;
        var lon = l[0] + Math.cos(ang) * 0.10;
        var lat = l[1] + Math.sin(ang) * 0.08;
        var pt = projectOnSphere(lon, lat, spin, r);
        if (!pt.visible || pt.squeeze < 0.06) continue;

        var rad = (k === 0 ? 1 : 0.62);
        c.save();
        c.translate(pt.x + Math.cos(ang) * off, pt.y + Math.sin(ang) * off);
        c.beginPath();
        c.ellipse(0, 0, l[2] * rad * r * (0.32 + pt.squeeze * 0.68), l[3] * rad * r, ang * 0.3, 0, PI2);
        c.fillStyle = i % 3 === 0 ? 'rgba(120, 148, 92, 0.95)'
          : i % 3 === 1 ? 'rgba(100, 132, 80, 0.95)'
          : 'rgba(134, 152, 100, 0.93)';
        c.fill();
        c.restore();
      }
    }

    // пустыни
    var deserts = [[0.72, 0.22, 0.16, 0.10], [1.30, 0.30, 0.14, 0.09], [2.30, -0.50, 0.13, 0.08]];
    for (var d = 0; d < deserts.length; d++) {
      var dp = projectOnSphere(deserts[d][0], deserts[d][1], spin, r);
      if (!dp.visible || dp.squeeze < 0.1) continue;
      c.beginPath();
      c.ellipse(dp.x, dp.y, deserts[d][2] * r * (0.3 + dp.squeeze * 0.7), deserts[d][3] * r, 0.15, 0, PI2);
      c.fillStyle = 'rgba(204, 174, 118, 0.55)';
      c.fill();
    }

    // полярные шапки
    c.fillStyle = 'rgba(246, 251, 255, 0.92)';
    c.beginPath();
    c.ellipse(0, -r * 0.94, r * 0.52, r * 0.15, 0, 0, PI2);
    c.fill();
    c.fillStyle = 'rgba(240, 248, 255, 0.85)';
    c.beginPath();
    c.ellipse(0, r * 0.96, r * 0.44, r * 0.13, 0, 0, PI2);
    c.fill();

    // облачные волокна: мелкие вытянутые штрихи, а не круги
    for (var cl = 0; cl < 26; cl++) {
      var clon = cl * 0.41;
      var clat = Math.sin(cl * 0.9) * 0.7;
      var cp = projectOnSphere(clon, clat, spin * 1.12, r);
      if (!cp.visible || cp.squeeze < 0.08) continue;

      c.save();
      c.beginPath();
      c.ellipse(
        cp.x, cp.y,
        r * (0.10 + (cl % 4) * 0.035) * (0.25 + cp.squeeze * 0.75),
        r * 0.018,
        cl * 0.6,
        0, PI2
      );
      c.fillStyle = 'rgba(255, 255, 255, ' + (0.30 + (cl % 3) * 0.09).toFixed(2) + ')';
      c.fill();
      c.restore();
    }
  }

  function paintMars(c, r, spin) {
    var base = c.createLinearGradient(0, -r, 0, r);
    base.addColorStop(0, '#D07F4E');
    base.addColorStop(0.5, '#B5603A');
    base.addColorStop(1, '#80401F');
    c.fillStyle = base;
    c.fillRect(-r, -r, r * 2, r * 2);

    var dark = [
      [0.3, 0.15, 0.3, 0.16], [1.1, -0.25, 0.24, 0.14],
      [2.2, 0.35, 0.2, 0.12], [3.0, -0.1, 0.34, 0.15],
      [4.0, 0.25, 0.22, 0.13], [4.9, -0.3, 0.26, 0.14],
      [5.6, 0.05, 0.2, 0.12]
    ];
    for (var i = 0; i < dark.length; i++) {
      var pt = projectOnSphere(dark[i][0], dark[i][1], spin, r);
      if (!pt.visible || pt.squeeze < 0.08) continue;
      c.save();
      c.beginPath();
      c.ellipse(pt.x, pt.y, dark[i][2] * r * (0.3 + pt.squeeze * 0.7), dark[i][3] * r, 0.2, 0, PI2);
      c.fillStyle = 'rgba(74, 34, 16, 0.45)';
      c.fill();
      c.restore();
    }

    c.fillStyle = 'rgba(248, 244, 238, 0.88)';
    c.beginPath();
    c.ellipse(0, -r * 0.93, r * 0.34, r * 0.13, 0, 0, PI2);
    c.fill();
    c.fillStyle = 'rgba(248, 244, 238, 0.6)';
    c.beginPath();
    c.ellipse(0, r * 0.96, r * 0.26, r * 0.1, 0, 0, PI2);
    c.fill();

    c.beginPath();
    c.ellipse(r * 0.05, r * 0.12, r * 0.36, r * 0.035, 0.35, 0, PI2);
    c.fillStyle = 'rgba(50, 22, 10, 0.3)';
    c.fill();
  }

  function paintJupiter(c, r, spin) {
    paintBands(c, r, JUPITER_BANDS, 0.75);

    for (var i = 0; i < 14; i++) {
      var lat = -0.85 + (i / 14) * 1.7;
      var pt = projectOnSphere(i * 0.9, lat, spin, r);
      if (!pt.visible) continue;
      c.beginPath();
      c.ellipse(pt.x, pt.y, r * 0.13 * (0.4 + pt.squeeze * 0.6), r * 0.045, 0, 0, PI2);
      c.fillStyle = i % 2 ? 'rgba(255, 246, 228, 0.22)' : 'rgba(150, 108, 74, 0.22)';
      c.fill();
    }

    var spot = projectOnSphere(1.1, -0.3, spin, r);
    if (spot.visible && spot.squeeze > 0.05) {
      c.save();
      c.translate(spot.x, spot.y);
      c.rotate(-0.1);
      var g = c.createRadialGradient(0, 0, r * 0.02, 0, 0, r * 0.26);
      g.addColorStop(0, 'rgba(206, 96, 60, 0.95)');
      g.addColorStop(0.55, 'rgba(176, 78, 48, 0.72)');
      g.addColorStop(1, 'rgba(176, 78, 48, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, r * 0.26 * (0.35 + spot.squeeze * 0.65), r * 0.14, 0, 0, PI2);
      c.fill();
      c.restore();
    }
  }

  function paintSaturn(c, r, spin) {
    paintBands(c, r, SATURN_BANDS, 0.7);
    for (var i = 0; i < 7; i++) {
      var lat = -0.6 + (i / 7) * 1.2;
      var pt = projectOnSphere(i * 1.1, lat, spin, r);
      if (!pt.visible) continue;
      c.beginPath();
      c.ellipse(pt.x, pt.y, r * 0.16 * (0.4 + pt.squeeze * 0.6), r * 0.03, 0, 0, PI2);
      c.fillStyle = 'rgba(255, 246, 226, 0.16)';
      c.fill();
    }
  }

  function paintUranus(c, r) {
    var g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#D6F2F4');
    g.addColorStop(0.4, '#A6DCE1');
    g.addColorStop(0.75, '#78B2BA');
    g.addColorStop(1, '#548C93');
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);

    c.globalAlpha = 0.18;
    for (var i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#FFFFFF' : '#3E7078';
      c.fillRect(-r, -r + (i / 6) * r * 2, r * 2, r * 0.11);
    }
    c.globalAlpha = 1;
  }

  function paintNeptune(c, r, spin) {
    var g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#7BA4EE');
    g.addColorStop(0.4, '#3F67C8');
    g.addColorStop(0.75, '#2A3F8C');
    g.addColorStop(1, '#182552');
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);

    c.globalAlpha = 0.16;
    for (var i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#DCE9FF' : '#101C48';
      c.fillRect(-r, -r + (i / 5) * r * 2, r * 2, r * 0.1);
    }
    c.globalAlpha = 1;

    var spot = projectOnSphere(0.8, -0.28, spin, r);
    if (spot.visible && spot.squeeze > 0.05) {
      c.beginPath();
      c.ellipse(spot.x, spot.y, r * 0.22 * (0.3 + spot.squeeze * 0.7), r * 0.1, 0.15, 0, PI2);
      c.fillStyle = 'rgba(12, 22, 60, 0.6)';
      c.fill();
    }

    for (var cl = 0; cl < 5; cl++) {
      var cp = projectOnSphere(cl * 1.4, 0.45 - cl * 0.1, spin * 1.1, r);
      if (!cp.visible) continue;
      c.beginPath();
      c.ellipse(cp.x, cp.y, r * 0.24 * cp.squeeze, r * 0.03, 0, 0, PI2);
      c.fillStyle = 'rgba(230, 240, 255, 0.4)';
      c.fill();
    }
  }

  function paintPlanetInto(canvas, key, opts) {
    var p = null;
    for (var i = 0; i < PLANETS.length; i++) if (PLANETS[i].key === key) p = PLANETS[i];
    if (!p || !canvas) return;

    opts = opts || {};
    var size = opts.size || canvas.clientWidth || 240;
    var dpr = opts.dpr || Math.min(window.devicePixelRatio || 1, 2);
    var px = Math.floor(size * dpr);

    if (canvas.width !== px) {
      canvas.width = px;
      canvas.height = px;
    }

    var c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);
    c.translate(size / 2, size / 2);

    // у Сатурна кольца уходят до 2.1 радиуса тела,
    // поэтому тело уменьшаем, иначе кольца обрежет край канваса.
    // Остальным оставляем запас под атмосферный ореол (1.16 r).
    var r = key === 'saturn' ? size * 0.49 / 2.1 : size * 0.42;
    paintPlanetBody(c, r, p, opts.spin || 0);
  }

  /* ------------------------------------------------------------
     3D-оррери
     ------------------------------------------------------------ */

  var GOLDEN = Math.PI * (3 - Math.sqrt(5));
  var WORLD = 300;   // радиус орбиты Нептуна в мировых единицах
  var CAM_DIST = 1500;

  function createOrrery(canvas) {
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');
    var w = 0, h = 0, dpr = 1;
    var time = 0;
    var intro = 0;
    var started = false;
    var visible = false;
    var last = performance.now();
    var hover = null;
    var hits = [];

    // камера: yaw вокруг Солнца, pitch наклон, zoom приближение
    var cam = { yaw: -0.5, pitch: 0.62, yawT: -0.5, pitchT: 0.62 };
    var view = { zoom: 1, zoomT: 1 };

    var dragging = false;
    var dragStart = null;
    var moved = 0;

    PLANETS.forEach(function (p, i) {
      p.angle = i * GOLDEN + 0.4;
      p.speed = PI2 / (28 * p.years);
      p.spin = i * 0.7;
    });

    function resize() {
      var rect = canvas.getBoundingClientRect();
      w = Math.max(rect.width, 1);
      h = Math.max(rect.height, 1);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      render();
    }

    function fitScale() {
      return Math.min(w * 0.40, h * 0.42) / WORLD * (0.72 + 0.28 * intro);
    }

    function orbitWorldR(au) {
      return WORLD * Math.pow(au / 30.07, 0.44);
    }

    // перспективная проекция: поворот вокруг Y, затем наклон, затем деление на глубину
    function project3(x, y, z) {
      var cy = Math.cos(cam.yaw);
      var sy = Math.sin(cam.yaw);
      var X1 = x * cy + z * sy;
      var Z1 = -x * sy + z * cy;

      var cp = Math.cos(cam.pitch);
      var sp = Math.sin(cam.pitch);
      var Y2 = y * cp - Z1 * sp;
      var Z2 = y * sp + Z1 * cp;

      var per = CAM_DIST / (CAM_DIST + Z2);
      var s = fitScale() * view.zoom;

      return {
        x: w / 2 + X1 * per * s,
        y: h / 2 + Y2 * per * s,
        depth: Z2,
        per: per,
        s: s
      };
    }

    function planetWorldR(p) {
      return 2.0 + 11 * Math.pow(p.d / 139820, 0.40);
    }

    function drawOrbits() {
      var boost = 0.4 + view.zoom * 0.5;
      for (var i = 0; i < PLANETS.length; i++) {
        var p = PLANETS[i];
        var R = orbitWorldR(p.au);

        ctx.beginPath();
        for (var a = 0; a <= 96; a++) {
          var ang = (a / 96) * PI2;
          var pt = project3(Math.cos(ang) * R, 0, Math.sin(ang) * R);
          if (a === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = p.key === 'earth'
          ? 'rgba(233, 161, 59, ' + (0.34 * boost).toFixed(3) + ')'
          : 'rgba(237, 231, 220, ' + (0.13 * boost).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function drawSun() {
      var sp = project3(0, 0, 0);
      var r = Math.max(10, 40 * sp.per * sp.s);
      var pulse = reduceQuery.matches ? 0 : Math.sin(time * 0.0011) * 0.5 + 0.5;

      // мягкий ореол
      var halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r * 7);
      halo.addColorStop(0, 'rgba(245, 197, 131, ' + (0.30 + pulse * 0.04).toFixed(3) + ')');
      halo.addColorStop(0.26, 'rgba(233, 161, 59, 0.10)');
      halo.addColorStop(1, 'rgba(233, 161, 59, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r * 7, 0, PI2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      paintSunDisc(ctx, sp.x, sp.y, r);
    }

    // простое детерминированное "случайное" число: текстура не мерцает между кадрами
    function hash(n) {
      var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }

    function paintSunDisc(c, cx, cy, r) {
      // вращение пятен и гранул привязано к камере:
      // крутишь систему — видно, как поворачивается само Солнце
      var spin = cam.yaw * 1.35 + (reduceQuery.matches ? 0.7 : time * 0.000035);

      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, PI2);
      c.clip();

      // основа: раскалённая плазма
      var base = c.createRadialGradient(cx - r * 0.2, cy - r * 0.24, r * 0.05, cx, cy, r);
      base.addColorStop(0, '#FFF8E8');
      base.addColorStop(0.42, '#FFD98F');
      base.addColorStop(0.76, '#F2A93F');
      base.addColorStop(1, '#C9721B');
      c.fillStyle = base;
      c.fillRect(cx - r, cy - r, r * 2, r * 2);

      // грануляция: ячейки конвекции, медленно плывут по диску
      var count = clamp(Math.round(r * 2.4), 60, 260);
      for (var i = 0; i < count; i++) {
        var a = hash(i * 1.7) * PI2 + spin;
        var dist = Math.sqrt(hash(i * 3.1)) * r * 0.96;
        var gx = cx + Math.cos(a) * dist;
        var gy = cy + Math.sin(a) * dist;
        var gr = r * (0.025 + hash(i * 5.3) * 0.075);
        var bright = hash(i * 7.9);

        c.beginPath();
        c.arc(gx, gy, gr, 0, PI2);
        c.fillStyle = bright > 0.55
          ? 'rgba(255, 246, 214, ' + (0.05 + bright * 0.16).toFixed(3) + ')'
          : 'rgba(206, 112, 28, ' + (0.04 + (1 - bright) * 0.14).toFixed(3) + ')';
        c.fill();
      }

      // пятна: тень + полутень, тоже вращаются с диском
      var spots = [
        { lon: 1.1, lat: -0.26, size: 0.13 },
        { lon: 2.6, lat: 0.34, size: 0.08 },
        { lon: 4.3, lat: -0.5, size: 0.055 }
      ];
      for (var s = 0; s < spots.length; s++) {
        var sp = spots[s];
        var lon = sp.lon + spin;
        var vis = Math.cos(lon);
        if (vis <= 0.04) continue;
        var px = cx + r * Math.cos(sp.lat) * Math.sin(lon);
        var py = cy - r * Math.sin(sp.lat);
        var pr = r * sp.size * (0.4 + vis * 0.6);

        c.beginPath();
        c.ellipse(px, py, pr * 1.7, pr * 1.35, 0, 0, PI2);
        c.fillStyle = 'rgba(196, 116, 34, 0.32)';
        c.fill();

        c.beginPath();
        c.ellipse(px, py, pr, pr * 0.8, 0, 0, PI2);
        c.fillStyle = 'rgba(92, 44, 12, 0.55)';
        c.fill();
      }

      // потемнение к краю: диск читается как шар, а не как круг
      var limb = c.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
      limb.addColorStop(0, 'rgba(0, 0, 0, 0)');
      limb.addColorStop(0.7, 'rgba(150, 66, 8, 0.16)');
      limb.addColorStop(1, 'rgba(96, 38, 4, 0.5)');
      c.fillStyle = limb;
      c.fillRect(cx - r, cy - r, r * 2, r * 2);

      c.restore();

      // тонкая кайма, чтобы солнце читалось на любом фоне
      c.beginPath();
      c.arc(cx, cy, r, 0, PI2);
      c.strokeStyle = 'rgba(255, 236, 198, 0.5)';
      c.lineWidth = 1;
      c.stroke();

      // короткая подпись под диском, только как ориентир
      c.font = '600 ' + clamp(r * 0.26, 8.5, 13).toFixed(1) + 'px "JetBrains Mono", monospace';
      c.fillStyle = 'rgba(233, 161, 59, 0.8)';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText('СОЛНЦЕ', cx, cy + r + 9);
      c.textBaseline = 'alphabetic';
    }

    function drawPlanet(p, pt, showLabel) {
      var rWorld = planetWorldR(p);
      var r = Math.max(1.6, rWorld * pt.per * pt.s);

      ctx.save();
      ctx.translate(pt.x, pt.y);

      if (r > 5.5) {
        paintPlanetBody(ctx, r, p, p.spin);
      } else {
        var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
        g.addColorStop(0, p.color);
        g.addColorStop(0.65, p.color);
        g.addColorStop(1, p.ink);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, PI2);
        ctx.fill();
      }

      var isHot = hover === p.key;
      if (isHot) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 7, 0, PI2);
        ctx.strokeStyle = 'rgba(233, 161, 59, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();

      if (showLabel) {
        var dx = pt.x - w / 2;
        var dy = pt.y - h / 2;
        var len = Math.hypot(dx, dy) || 1;
        var lx = pt.x + (dx / len) * (r + 13);
        var ly = pt.y + (dy / len) * (r + 13);
        var right = dx >= 0;

        ctx.font = (isHot ? '600 ' : '500 ') + '10px "JetBrains Mono", monospace';
        ctx.fillStyle = isHot ? '#E9A13B' : 'rgba(237, 231, 220, 0.55)';
        ctx.textAlign = right ? 'left' : 'right';
        ctx.fillText(p.name.toUpperCase(), lx, ly + 3);

        if (isHot) {
          ctx.fillStyle = 'rgba(237, 231, 220, 0.65)';
          ctx.font = '400 9px "JetBrains Mono", monospace';
          ctx.fillText(p.au.toFixed(2).replace('.', ',') + ' а.е.', lx, ly + 16);
        }
      }
    }

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!w || !h) return;

      var showLabels = w > 420;

      drawOrbits();

      // собираем всё с глубиной и рисуем от дальнего к ближнему
      var items = [];
      for (var i = 0; i < PLANETS.length; i++) {
        var p = PLANETS[i];
        var R = orbitWorldR(p.au);
        var pt = project3(Math.cos(p.angle) * R, 0, Math.sin(p.angle) * R);
        items.push({ p: p, pt: pt });
      }
      items.sort(function (a, b) { return b.pt.depth - a.pt.depth; });

      var sunPt = project3(0, 0, 0);
      var sunDrawn = false;
      hits = [];

      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        hits.push({
          key: item.p.key,
          x: item.pt.x,
          y: item.pt.y,
          r: Math.max(1.6, planetWorldR(item.p) * item.pt.per * item.pt.s) + 15
        });

        // Солнце рисуем, когда дошли до планет перед ним
        if (!sunDrawn && item.pt.depth >= 0) {
          drawSun();
          sunDrawn = true;
        }
        drawPlanet(item.p, item.pt, showLabels);
      }
      if (!sunDrawn) drawSun();

      if (hover) {
        var target = null;
        for (var k = 0; k < hits.length; k++) if (hits[k].key === hover) target = hits[k];
        if (target) {
          ctx.beginPath();
          ctx.setLineDash([2, 4]);
          ctx.strokeStyle = 'rgba(237, 231, 220, 0.22)';
          ctx.lineWidth = 1;
          ctx.moveTo(target.x, target.y);
          ctx.lineTo(target.x + 30, target.y - 30);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    function tick(now) {
      var dt = Math.min(now - last, 48);
      last = now;
      if (!started) { requestAnimationFrame(tick); return; }

      if (!reduceQuery.matches) {
        time += dt;
        if (intro < 1) intro = Math.min(1, intro + dt / 1400);
        cam.yaw = lerp(cam.yaw, cam.yawT, 0.08);
        cam.pitch = lerp(cam.pitch, cam.pitchT, 0.08);

        if (!finePointer.matches && !dragging) {
          // на сенсорных экранах камера медленно облетает Солнце сама
          cam.yawT += dt * 0.000045;
        }
      }
      view.zoom = lerp(view.zoom, view.zoomT, 0.12);

      if (visible && !document.hidden) {
        if (!reduceQuery.matches) {
          PLANETS.forEach(function (p) {
            p.angle -= (dt / 1000) * p.speed;
            p.spin += (dt / 1000) * 0.35;
          });
        }
        render();
      }
      requestAnimationFrame(tick);
    }

    function pick(e) {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var found = null;
      var best = Infinity;
      for (var i = 0; i < hits.length; i++) {
        var d = Math.hypot(hits[i].x - x, hits[i].y - y);
        if (d < hits[i].r && d < best) { best = d; found = hits[i].key; }
      }
      return found;
    }

    function setZoom(next) {
      view.zoomT = clamp(next, 1, 6);
      canvas.dispatchEvent(new CustomEvent('orrery:zoom', {
        detail: { zoom: view.zoomT },
        bubbles: true
      }));
    }

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      setZoom(view.zoomT * Math.exp(-e.deltaY * 0.0016));
    }, { passive: false });

    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      moved = 0;
      dragStart = { x: e.clientX, y: e.clientY, yaw: cam.yawT, pitch: cam.pitchT };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });

    canvas.addEventListener('pointermove', function (e) {
      if (dragging && dragStart) {
        var dx = e.clientX - dragStart.x;
        var dy = e.clientY - dragStart.y;
        moved = Math.max(moved, Math.hypot(dx, dy));
        if (moved > 5) {
          cam.yawT = dragStart.yaw + dx * 0.006;
          cam.pitchT = clamp(dragStart.pitch + dy * 0.005, 0.06, 1.45);
        }
        return;
      }

      if (!finePointer.matches) return;
      var found = pick(e);
      if (found !== hover) {
        hover = found;
        canvas.style.cursor = found ? 'pointer' : 'grab';
      }
    }, { passive: true });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      canvas.style.cursor = hover ? 'pointer' : 'grab';
      var wasClick = moved <= 5;
      dragStart = null;
      if (!wasClick) return;
      var key = pick(e);
      if (key) {
        canvas.dispatchEvent(new CustomEvent('orrery:select', { detail: key, bubbles: true }));
      }
    }

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', function () {
      dragging = false;
      dragStart = null;
    });

    canvas.addEventListener('pointerleave', function () {
      hover = null;
      if (!dragging) canvas.style.cursor = 'grab';
    });

    canvas.addEventListener('dblclick', function (e) {
      e.preventDefault();
      cam.yawT = -0.5;
      cam.pitchT = 0.62;
      setZoom(1);
    });

    var pinchStart = null;
    canvas.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        var a = e.touches[0];
        var b = e.touches[1];
        pinchStart = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom: view.zoomT };
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinchStart) {
        var a = e.touches[0];
        var b = e.touches[1];
        var dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        setZoom(pinchStart.zoom * (dist / pinchStart.dist));
        e.preventDefault();
      }
    }, { passive: false });

    canvas.addEventListener('touchend', function () { pinchStart = null; }, { passive: true });

    canvas.style.cursor = 'grab';

    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0.05 }).observe(canvas);
    } else {
      visible = true;
    }

    resize();

    return {
      start: function () {
        if (started) return;
        started = true;
        last = performance.now();
        if (reduceQuery.matches) {
          intro = 1;
          render();
        } else {
          requestAnimationFrame(tick);
        }
      },
      zoomTo: function (next) { setZoom(next); },
      reset: function () {
        cam.yawT = -0.5;
        cam.pitchT = 0.62;
        setZoom(1);
      },
      getZoom: function () { return view.zoomT; }
    };
  }

  var orreryInstance = null;

  function init() {
    var canvas = document.getElementById('orrery');
    orreryInstance = createOrrery(canvas);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.SolarScene = {
    start: function () {
      if (orreryInstance) orreryInstance.start();
    },
    orrery: function () { return orreryInstance; },
    paintPlanet: paintPlanetInto,
    planets: PLANETS
  };
})();
