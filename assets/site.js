/* =====================================================
   site.js — 導覽選單 + Three.js 首頁舞台
   ===================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 導覽選單與年份 ---------- */
  var btn = document.getElementById('menuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'CLOSE' : 'MENU';
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        links.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = 'MENU';
      });
    });
  }
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  var header = document.querySelector('.side');
  if (header) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 40); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ==================================================
     Three.js 首頁舞台：透射玻璃球 + 金色線框 + 軌道環 + 粒子
     ================================================== */
  function stage() {
    var canvas = document.getElementById('fluid');
    if (!canvas || typeof THREE === 'undefined') { if (canvas) canvas.remove(); return; }
    var panel = canvas.parentElement;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) { canvas.remove(); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 9);

    var GOLD = new THREE.Color(0xb88d4c);
    var GOLD_L = new THREE.Color(0xe6cf9c);

    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    var key = new THREE.DirectionalLight(0xfff3dc, 2.2);
    key.position.set(4, 5, 6);
    scene.add(key);
    var rimGold = new THREE.PointLight(GOLD, 30, 24);
    rimGold.position.set(-4, -2, 3);
    scene.add(rimGold);
    var rimCool = new THREE.PointLight(0x7090c4, 18, 24);
    rimCool.position.set(4, 3, -2);
    scene.add(rimCool);

    var group = new THREE.Group();
    scene.add(group);

    // 透射玻璃核心
    var glass = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.9, 6),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.05,
        transmission: 1,
        thickness: 2.2,
        ior: 1.5,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        attenuationColor: GOLD,
        attenuationDistance: 2.5
      })
    );
    group.add(glass);

    // 外層金色線框
    var wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.3, 2),
      new THREE.MeshBasicMaterial({ color: GOLD, wireframe: true, transparent: true, opacity: 0.2 })
    );
    group.add(wire);

    // 三條軌道環
    var rings = [];
    for (var i = 0; i < 3; i++) {
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.9 + i * 0.5, 0.006, 8, 300),
        new THREE.MeshBasicMaterial({ color: i === 1 ? GOLD_L : GOLD, transparent: true, opacity: 0.55 - i * 0.12 })
      );
      ring.rotation.set(1.15 + i * 0.4, 0.3 * i, 0.5 * i);
      group.add(ring);
      rings.push(ring);
    }

    // 粒子殼層
    var N = 1400;
    var pos = new Float32Array(N * 3);
    for (var k = 0; k < N; k++) {
      var u = Math.random() * 2 - 1;
      var th = Math.random() * Math.PI * 2;
      var rr = 3.4 + Math.random() * 2.6;
      var s = Math.sqrt(1 - u * u);
      pos[k * 3] = rr * s * Math.cos(th);
      pos[k * 3 + 1] = rr * u;
      pos[k * 3 + 2] = rr * s * Math.sin(th);
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var points = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: GOLD_L, size: 0.03, transparent: true, opacity: 0.75, depthWrite: false
    }));
    group.add(points);

    // 位置：桌機在右側，手機在中央上方
    function layout(w, h) {
      var aspect = w / h;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      if (aspect > 1.1) {
        group.position.set(2.2, 0, 0);
        group.scale.setScalar(1);
      } else {
        group.position.set(0, 1.4, 0);
        group.scale.setScalar(0.72);
      }
    }

    function resize() {
      var w = panel.clientWidth, h = panel.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      layout(w, h);
    }

    var tx = 0, ty = 0, mx = 0, my = 0;
    panel.addEventListener('pointermove', function (e) {
      var b = panel.getBoundingClientRect();
      tx = (e.clientX - b.left) / b.width - 0.5;
      ty = (e.clientY - b.top) / b.height - 0.5;
    });
    panel.addEventListener('pointerleave', function () { tx = 0; ty = 0; });

    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(panel);
    }

    var t0 = performance.now();
    function render(now) {
      var t = (now - t0) / 1000;
      mx += (tx - mx) * 0.05;
      my += (ty - my) * 0.05;
      group.rotation.y = t * 0.15 + mx * 0.8;
      group.rotation.x = my * 0.4;
      wire.rotation.y = -t * 0.1;
      wire.rotation.x = t * 0.06;
      rings.forEach(function (r, idx) { r.rotation.z += 0.0015 * (idx + 1); });
      points.rotation.y = t * 0.03;
      renderer.render(scene, camera);
    }

    var raf = 0;
    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (visible) render(now);
    }

    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(panel);
    resize();

    if (reduceMotion.matches) {
      render(t0 + 1000);
    } else {
      raf = requestAnimationFrame(loop);
    }
  }

  stage();
})();
