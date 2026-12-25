import { GAMES } from './games.js';

const EXPAND_DURATION = 420;
const COLLAPSE_DURATION = 340;
const EASE_OUT_EXPO = 'cubic-bezier(0.22, 1, 0.36, 1)';
const TITLE_CHAR_STAGGER = 42;
const TITLE_ANIM_TOTAL = 1150;
const LONG_PRESS_MS = 1300;
const RESPAWN_DELAY_MS = 1350;

// 0: 初期 / 1: 1回目爆発中(再表示待ち) / 2: 1度だけ再表示済み / 3: サイト全体爆発＆ロック
let explosionStage = 0;

// Canvas 爆発エンジン（衝撃波・火球・噴煙・高速火花トレイル・破片）
const fxEngine = {
  canvas: null,
  ctx: null,
  rafId: 0,
  lastTime: 0,
  particles: [],
  rings: [],
  fireballs: [],
  smokes: [],
  debris: [],
};

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function getFxLayer() {
  let layer = document.querySelector('.fx-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

function ensureFxCanvas() {
  if (!fxEngine.canvas) {
    const canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    fxEngine.canvas = canvas;
    fxEngine.ctx = canvas.getContext('2d');
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      fxEngine.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
  }
  return fxEngine.ctx;
}

function flashScreen(cx, cy, power = 1) {
  if (prefersReducedMotion()) return;
  const flash = document.createElement('div');
  flash.className = 'fx-flash';
  flash.setAttribute('aria-hidden', 'true');
  const peak = Math.min(0.92, 0.42 * power);
  flash.style.background = `radial-gradient(circle at ${cx}px ${cy}px, rgba(255,252,225,${peak}) 0%, rgba(255,150,40,${peak * 0.65}) 28%, rgba(190,30,20,${peak * 0.25}) 58%, rgba(0,0,0,0) 85%)`;
  document.body.appendChild(flash);
  const anim = flash.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.08 },
      { opacity: 0.55, offset: 0.25 },
      { opacity: 0 },
    ],
    { duration: 360 + power * 180, easing: 'ease-out', fill: 'forwards' }
  );
  anim.addEventListener('finish', () => flash.remove(), { once: true });
}

function spawnExplosion(cx, cy, power = 1) {
  if (prefersReducedMotion()) return;
  ensureFxCanvas();

  // 1. 衝撃波リング（2層）
  fxEngine.rings.push({
    x: cx,
    y: cy,
    r: 8,
    maxR: 150 * power + 70,
    lineWidth: 14 * power,
    life: 0,
    maxLife: 0.34 + 0.14 * power,
    color: power > 1.3 ? '255, 220, 140' : '255, 235, 190',
  });
  fxEngine.rings.push({
    x: cx,
    y: cy,
    r: 4,
    maxR: 220 * power + 90,
    lineWidth: 6 * power,
    life: -0.05,
    maxLife: 0.52 + 0.15 * power,
    color: '255, 120, 40',
  });

  // 2. 火球コア（白熱→橙→深紅）
  const fireCount = Math.round(14 * power);
  for (let i = 0; i < fireCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 28 * power;
    const spd = 25 + Math.random() * 140 * power;
    fxEngine.fireballs.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 30 * power,
      r: (16 + Math.random() * 26) * power,
      grow: (70 + Math.random() * 75) * power,
      life: 0,
      maxLife: 0.28 + Math.random() * 0.28,
      hueShift: Math.random(),
    });
  }

  // 3. 噴煙（上昇して広がるダークスモーク）
  const smokeCount = Math.round(18 * power);
  for (let i = 0; i < smokeCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * 34 * power;
    const spd = 18 + Math.random() * 110 * power;
    fxEngine.smokes.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (45 + Math.random() * 65) * power,
      r: (20 + Math.random() * 26) * power,
      grow: (42 + Math.random() * 48) * power,
      life: -(Math.random() * 0.08),
      maxLife: 0.95 + Math.random() * 0.75,
      shade: 38 + Math.floor(Math.random() * 38),
      alpha: 0.58 + Math.random() * 0.22,
    });
  }

  // 4. 高速火花スパーク（軌跡ライン付き）
  const sparkCount = Math.round(48 * power);
  for (let i = 0; i < sparkCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (180 + Math.random() * 520) * (0.7 + power * 0.35);
    fxEngine.particles.push({
      x: cx,
      y: cy,
      px: cx,
      py: cy,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (60 + Math.random() * 120) * power,
      drag: 0.92 + Math.random() * 0.04,
      gravity: 540 + Math.random() * 260,
      width: 1.8 + Math.random() * 2.4,
      life: 0,
      maxLife: 0.38 + Math.random() * 0.56,
      hot: Math.random() < 0.55,
    });
  }

  // 5. 焦げ破片・火花片
  const debrisCount = Math.round(24 * power);
  const colors = ['#981d30', '#ff5a1f', '#ffb703', '#2b2d31', '#141618', '#e85b66', '#3f96e8'];
  for (let i = 0; i < debrisCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = (120 + Math.random() * 400) * (0.7 + power * 0.35);
    fxEngine.debris.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - (110 + Math.random() * 180) * power,
      gravity: 780 + Math.random() * 340,
      w: 5 + Math.random() * 9 * Math.min(power, 1.35),
      h: 4 + Math.random() * 8 * Math.min(power, 1.35),
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 18,
      color: colors[i % colors.length],
      life: 0,
      maxLife: 0.75 + Math.random() * 0.7,
    });
  }

  flashScreen(cx, cy, power);

  if (!fxEngine.rafId) {
    fxEngine.lastTime = performance.now();
    fxEngine.rafId = requestAnimationFrame(stepFx);
  }
}

function stepFx(now) {
  const ctx = fxEngine.ctx;
  if (!ctx) {
    fxEngine.rafId = 0;
    return;
  }
  const dt = Math.min(0.05, Math.max(0.001, (now - fxEngine.lastTime) / 1000));
  fxEngine.lastTime = now;

  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);

  // 噴煙（背面）
  for (let i = fxEngine.smokes.length - 1; i >= 0; i--) {
    const s = fxEngine.smokes[i];
    s.life += dt;
    if (s.life < 0) continue;
    const t = s.life / s.maxLife;
    if (t >= 1) {
      fxEngine.smokes.splice(i, 1);
      continue;
    }
    s.vx *= Math.pow(0.28, dt);
    s.vy *= Math.pow(0.35, dt);
    s.vy -= 18 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.r += s.grow * dt * (1 - t * 0.7);
    const alpha = s.alpha * Math.sin(Math.min(1, t * 4) * (Math.PI / 2)) * (1 - t) * (1 - t);
    const g = ctx.createRadialGradient(s.x, s.y, s.r * 0.12, s.x, s.y, s.r);
    g.addColorStop(0, `rgba(${s.shade},${s.shade - 2},${s.shade - 4},${alpha})`);
    g.addColorStop(1, `rgba(${s.shade},${s.shade},${s.shade},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 火球
  for (let i = fxEngine.fireballs.length - 1; i >= 0; i--) {
    const f = fxEngine.fireballs[i];
    f.life += dt;
    const t = f.life / f.maxLife;
    if (t >= 1) {
      fxEngine.fireballs.splice(i, 1);
      continue;
    }
    f.vx *= Math.pow(0.18, dt);
    f.vy *= Math.pow(0.22, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const r = f.r + f.grow * Math.pow(t, 0.55);
    const alpha = (1 - t) * (1 - t * 0.35);
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    if (t < 0.28) {
      g.addColorStop(0, `rgba(255,255,235,${alpha})`);
      g.addColorStop(0.38, `rgba(255,214,65,${alpha * 0.95})`);
      g.addColorStop(0.75, `rgba(255,98,16,${alpha * 0.75})`);
      g.addColorStop(1, 'rgba(200,30,10,0)');
    } else {
      g.addColorStop(0, `rgba(255,190,50,${alpha * 0.9})`);
      g.addColorStop(0.45, `rgba(245,76,18,${alpha * 0.75})`);
      g.addColorStop(0.82, `rgba(145,22,22,${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(80,15,15,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 衝撃波リング
  for (let i = fxEngine.rings.length - 1; i >= 0; i--) {
    const r = fxEngine.rings[i];
    r.life += dt;
    if (r.life < 0) continue;
    const t = r.life / r.maxLife;
    if (t >= 1) {
      fxEngine.rings.splice(i, 1);
      continue;
    }
    const eased = 1 - Math.pow(1 - t, 3);
    const rad = r.r + (r.maxR - r.r) * eased;
    const alpha = (1 - t) * 0.78;
    ctx.strokeStyle = `rgba(${r.color},${alpha})`;
    ctx.lineWidth = Math.max(0.8, r.lineWidth * (1 - t));
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 焦げ破片
  for (let i = fxEngine.debris.length - 1; i >= 0; i--) {
    const d = fxEngine.debris[i];
    d.life += dt;
    const t = d.life / d.maxLife;
    if (t >= 1) {
      fxEngine.debris.splice(i, 1);
      continue;
    }
    d.vy += d.gravity * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.vrot * dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t * t);
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = d.color;
    ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
  }

  // 高速火花スパーク
  for (let i = fxEngine.particles.length - 1; i >= 0; i--) {
    const p = fxEngine.particles[i];
    p.life += dt;
    const t = p.life / p.maxLife;
    if (t >= 1) {
      fxEngine.particles.splice(i, 1);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    const dragPow = Math.pow(p.drag, dt * 60);
    p.vx *= dragPow;
    p.vy = p.vy * dragPow + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const alpha = 1 - t;
    ctx.strokeStyle = p.hot
      ? `rgba(255, 240, 150, ${alpha})`
      : `rgba(255, 115, 25, ${alpha})`;
    ctx.lineWidth = Math.max(0.8, p.width * (1 - t * 0.6));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  const active =
    fxEngine.particles.length +
    fxEngine.rings.length +
    fxEngine.fireballs.length +
    fxEngine.smokes.length +
    fxEngine.debris.length;

  if (active > 0) {
    fxEngine.rafId = requestAnimationFrame(stepFx);
  } else {
    ctx.clearRect(0, 0, w, h);
    fxEngine.rafId = 0;
  }
}

function screenShake(intensity = 12, duration = 460) {
  if (prefersReducedMotion()) return;
  const targets = [
    document.querySelector('.shell'),
    document.querySelector('.fx-canvas'),
    document.querySelector('.fx-layer'),
  ].filter((el) => el && typeof el.animate === 'function');
  if (targets.length === 0) return;
  const frames = [];
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const fade = Math.pow(1 - i / steps, 1.3);
    const x = (Math.random() - 0.5) * 2 * intensity * fade;
    const y = (Math.random() - 0.5) * 2 * intensity * fade;
    const rot = (Math.random() - 0.5) * 0.6 * fade;
    frames.push({ transform: `translate(${x}px, ${y}px) rotate(${rot}deg)` });
  }
  frames.push({ transform: 'translate(0, 0) rotate(0deg)' });
  for (const t of targets) t.animate(frames, { duration, easing: 'ease-out' });
}

function explodeTitle(btn) {
  if (explosionStage !== 0) return;
  explosionStage = 1;
  btn.classList.remove('is-gaming', 'is-charging', 'is-respawning');

  const btnRect = btn.getBoundingClientRect();
  const originX = btnRect.left + btnRect.width / 2;
  const originY = btnRect.top + btnRect.height / 2;

  if (!prefersReducedMotion()) {
    const layer = getFxLayer();
    const chars = Array.from(btn.querySelectorAll('.title-char:not(.title-char--space)'));
    const textColor = getComputedStyle(btn).color;
    const font = `${getComputedStyle(btn).fontWeight} ${getComputedStyle(btn).fontSize} ${getComputedStyle(btn).fontFamily}`;

    chars.forEach((ch, idx) => {
      const r = ch.getBoundingClientRect();
      const clone = document.createElement('span');
      clone.textContent = ch.textContent;
      clone.style.position = 'fixed';
      clone.style.left = `${r.left}px`;
      clone.style.top = `${r.top}px`;
      clone.style.font = font;
      clone.style.lineHeight = '1';
      clone.style.color = ['#ff5a1f', '#ffb703', '#d62828', '#ff2e63', '#ff7b00', textColor][idx % 6];
      clone.style.textShadow = '0 0 8px rgba(255,140,30,0.65)';
      clone.style.pointerEvents = 'none';
      clone.style.transformOrigin = 'center center';
      layer.appendChild(clone);

      const dirX = r.left + r.width / 2 - originX;
      const spreadX = dirX * (2.1 + Math.random() * 1.6) + (Math.random() - 0.5) * 320;
      const upY = -(110 + Math.random() * 230);
      const dropY = 380 + Math.random() * 360;
      const rot = (Math.random() - 0.5) * 1120;
      const dur = 820 + Math.random() * 480;

      const anim = clone.animate(
        [
          { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${spreadX * 0.5}px, ${upY}px) rotate(${rot * 0.45}deg) scale(1.38)`, opacity: 1, offset: 0.28 },
          { transform: `translate(${spreadX}px, ${dropY}px) rotate(${rot}deg) scale(0.35)`, opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'forwards' }
      );
      anim.addEventListener('finish', () => clone.remove(), { once: true });
    });

    spawnExplosion(originX, originY, 1.15);
    screenShake(14, 460);
  }

  btn.classList.add('is-title-exploded');

  // 1度目の爆発の後、1度だけ Akashi Game Portal を再表示
  window.setTimeout(() => {
    if (explosionStage !== 1) return;
    btn.classList.remove('is-title-exploded');
    if (!prefersReducedMotion()) {
      void btn.offsetWidth;
      btn.classList.add('is-respawning');
      btn.addEventListener(
        'animationend',
        () => btn.classList.remove('is-respawning'),
        { once: true }
      );
    }
    explosionStage = 2;
  }, RESPAWN_DELAY_MS);
}

function explodeEntireSite() {
  if (explosionStage !== 2) return;
  explosionStage = 3;

  const lock = document.createElement('div');
  lock.className = 'void-lock';
  lock.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lock);

  const blockEvent = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  for (const type of ['click', 'dblclick', 'pointerdown', 'touchstart', 'contextmenu', 'wheel']) {
    lock.addEventListener(type, blockEvent, { passive: false });
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) return;
      e.preventDefault();
      e.stopPropagation();
    },
    { capture: true }
  );

  if (prefersReducedMotion()) {
    document.body.classList.add('is-site-exploded');
    document.querySelector('.shell')?.setAttribute('aria-hidden', 'true');
    return;
  }

  const layer = getFxLayer();
  const titleBtn = document.getElementById('site-title-btn');
  const titleR = titleBtn?.getBoundingClientRect();
  const b1x = titleR ? titleR.left + titleR.width / 2 : window.innerWidth / 2;
  const b1y = titleR ? titleR.top + titleR.height / 2 : 60;

  const firstBanner = document.querySelector('.game-banner');
  const br = firstBanner?.getBoundingClientRect();
  const b2x = br ? br.left + br.width / 2 : window.innerWidth / 2;
  const b2y = br ? br.top + br.height / 2 : window.innerHeight * 0.32;

  const cx = b2x;
  const cy = b2y;

  // タイトル＋画面上の全パーツを吹き飛ばす
  const selectors = '.site-title__btn, .game-banner, .game-banner__thumb-wrap, .game-banner__title, .game-banner__desc, .play-btn, .game-banner__credit';
  const targets = Array.from(document.querySelectorAll(selectors));
  targets.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    const clone = el.cloneNode(true);
    clone.classList.remove('is-charging', 'is-respawning', 'is-gaming');
    clone.style.position = 'fixed';
    clone.style.left = `${r.left}px`;
    clone.style.top = `${r.top}px`;
    clone.style.width = `${r.width}px`;
    clone.style.height = `${r.height}px`;
    clone.style.margin = '0';
    clone.style.background = cs.backgroundColor;
    clone.style.border = cs.border;
    clone.style.borderRadius = cs.borderRadius;
    clone.style.clipPath = cs.clipPath;
    clone.style.color = cs.color;
    clone.style.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    clone.style.pointerEvents = 'none';
    clone.style.transformOrigin = 'center center';
    layer.appendChild(clone);

    const ex = r.left + r.width / 2 - cx;
    const ey = r.top + r.height / 2 - cy;
    const dx = ex * 2.5 + (Math.random() - 0.5) * 560;
    const upY = ey * 0.7 - (160 + Math.random() * 300);
    const dropY = window.innerHeight + 320 + Math.random() * 240;
    const rot = (Math.random() - 0.5) * 1240;
    const dur = 1000 + Math.random() * 680;

    const anim = clone.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1, filter: 'brightness(1.4)' },
        { transform: `translate(${dx * 0.42}px, ${upY}px) rotate(${rot * 0.42}deg) scale(1.12)`, opacity: 1, filter: 'brightness(1)', offset: 0.28 },
        { transform: `translate(${dx}px, ${dropY}px) rotate(${rot}deg) scale(0.4)`, opacity: 0 },
      ],
      { duration: dur, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'forwards' }
    );
    anim.addEventListener('finish', () => clone.remove(), { once: true });
  });

  // 3連の連鎖大爆発＋強シェイク
  spawnExplosion(b1x, b1y, 1.55);
  screenShake(22, 720);

  window.setTimeout(() => {
    spawnExplosion(b2x, b2y, 1.9);
    screenShake(26, 760);
  }, 110);

  window.setTimeout(() => {
    const b3x = b2x + (Math.random() - 0.5) * 180;
    const b3y = b2y + 40 + (Math.random() - 0.5) * 90;
    spawnExplosion(b3x, b3y, 1.5);
  }, 240);

  document.body.classList.add('is-site-exploded');
  document.querySelector('.shell')?.setAttribute('aria-hidden', 'true');
}

function cancelAnimations(card) {
  for (const el of card.querySelectorAll('[data-anim], .game-banner__thumb, .game-banner__panel')) {
    for (const anim of el.getAnimations()) anim.cancel();
  }
  for (const anim of card.getAnimations()) anim.cancel();
}

function setBannerExpanded(card, nextOpen) {
  const titleBtn = card.querySelector('.game-banner__title-btn');
  const titleEl = card.querySelector('.game-banner__title');
  const thumbWrap = card.querySelector('.game-banner__thumb-wrap');
  const thumbImg = card.querySelector('.game-banner__thumb');
  const panel = card.querySelector('.game-banner__panel');
  if (!titleBtn || !titleEl || !thumbWrap || !thumbImg || !panel) return;

  const currentOpen = card.dataset.expanded === 'true';
  if (currentOpen === nextOpen) return;

  if (nextOpen) {
    const c1 = card.dataset.ambient1 || '86, 76, 238';
    const c2 = card.dataset.ambient2 || c1;
    document.documentElement.style.setProperty('--ambient-1', c1);
    document.documentElement.style.setProperty('--ambient-2', c2);
    document.body.classList.add('has-expanded');
  } else {
    const anyOtherOpen = Array.from(document.querySelectorAll('.game-banner[data-expanded="true"]')).some((el) => el !== card);
    if (!anyOtherOpen) {
      document.body.classList.remove('has-expanded');
    }
  }

  const targetThumb = nextOpen
    ? (thumbImg.dataset.thumbAnim || thumbImg.dataset.thumbStatic)
    : thumbImg.dataset.thumbStatic;
  if (targetThumb && thumbImg.getAttribute('src') !== targetThumb) {
    thumbImg.setAttribute('src', targetThumb);
  }

  const reduce = prefersReducedMotion();
  if (reduce || typeof card.animate !== 'function') {
    card.dataset.expanded = String(nextOpen);
    card.classList.remove('is-closing');
    titleBtn.setAttribute('aria-expanded', String(nextOpen));
    panel.hidden = !nextOpen;
    panel.style.top = '';
    return;
  }

  cancelAnimations(card);
  card.classList.remove('is-closing');

  const firstCardH = card.getBoundingClientRect().height;
  const firstTitle = titleEl.getBoundingClientRect();
  const firstTitleFs = parseFloat(getComputedStyle(titleEl).fontSize) || 17;
  const firstThumb = thumbWrap.getBoundingClientRect();
  const firstPanelTop = nextOpen ? 0 : panel.offsetTop;

  card.dataset.expanded = String(nextOpen);
  titleBtn.setAttribute('aria-expanded', String(nextOpen));

  if (nextOpen) {
    panel.hidden = false;
    panel.style.top = '';
  } else {
    card.classList.add('is-closing');
    panel.style.top = `${firstPanelTop}px`;
  }

  const lastCardH = card.getBoundingClientRect().height;
  const lastTitle = titleEl.getBoundingClientRect();
  const lastTitleFs = parseFloat(getComputedStyle(titleEl).fontSize) || 24;
  const lastThumb = thumbWrap.getBoundingClientRect();

  const duration = nextOpen ? EXPAND_DURATION : COLLAPSE_DURATION;

  card.animate(
    [{ height: `${firstCardH}px` }, { height: `${lastCardH}px` }],
    { duration, easing: EASE_OUT_EXPO }
  );

  const titleDx = firstTitle.left - lastTitle.left;
  const titleDy = firstTitle.top - lastTitle.top;
  const titleScale = firstTitleFs / Math.max(1, lastTitleFs);
  titleEl.animate(
    [
      { transform: `translate(${titleDx}px, ${titleDy}px) scale(${titleScale})` },
      { transform: 'translate(0, 0) scale(1)' },
    ],
    { duration, easing: EASE_OUT_EXPO }
  );

  const thumbDx = firstThumb.left - lastThumb.left;
  const thumbDy = firstThumb.top - lastThumb.top;
  const thumbSx = firstThumb.width / Math.max(1, lastThumb.width);
  const thumbSy = firstThumb.height / Math.max(1, lastThumb.height);
  thumbWrap.animate(
    [
      { transform: `translate(${thumbDx}px, ${thumbDy}px) scale(${thumbSx}, ${thumbSy})` },
      { transform: 'translate(0, 0) scale(1, 1)' },
    ],
    { duration, easing: EASE_OUT_EXPO }
  );

  if (nextOpen) {
    thumbImg.animate(
      [
        { transform: 'rotate(-4deg) scale(0.94)' },
        { transform: 'rotate(2deg) scale(1.04)', offset: 0.62 },
        { transform: 'rotate(0deg) scale(1)' },
      ],
      { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }

  if (nextOpen) {
    panel.animate(
      [
        { opacity: 0, transform: 'translateY(-10px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 280, delay: 95, easing: 'ease-out', fill: 'backwards' }
    );
  } else {
    const token = `${Date.now()}-${Math.random()}`;
    card.dataset.closeToken = token;
    const panelAnim = panel.animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-8px)' },
      ],
      { duration: 150, easing: 'ease-in', fill: 'forwards' }
    );
    panelAnim.addEventListener(
      'finish',
      () => {
        if (card.dataset.closeToken !== token || card.dataset.expanded !== 'false') return;
        panel.hidden = true;
        panel.style.top = '';
        card.classList.remove('is-closing');
      },
      { once: true }
    );
    panelAnim.addEventListener(
      'cancel',
      () => {
        if (card.dataset.closeToken === token) {
          panel.style.top = '';
          card.classList.remove('is-closing');
        }
      },
      { once: true }
    );
  }
}

function closeAllExcept(list, exceptCard = null) {
  for (const card of list.querySelectorAll('.game-banner[data-expanded="true"]')) {
    if (card !== exceptCard) setBannerExpanded(card, false);
  }
}

function createBanner(game, list) {
  const card = document.createElement('article');
  card.className = 'game-banner';
  card.dataset.expanded = 'false';
  if (Array.isArray(game.ambient) && game.ambient.length > 0) {
    card.dataset.ambient1 = game.ambient[0];
    card.dataset.ambient2 = game.ambient[1] || game.ambient[0];
  }

  const panelId = `panel-${game.id}`;

  const head = document.createElement('div');
  head.className = 'game-banner__head';

  const thumbLink = document.createElement('a');
  thumbLink.className = 'game-banner__thumb-wrap';
  thumbLink.href = game.url;
  thumbLink.setAttribute('aria-label', `${game.title} を遊ぶ`);
  thumbLink.setAttribute('data-anim', 'thumb');

  const img = document.createElement('img');
  img.className = 'game-banner__thumb';
  img.src = game.thumb;
  img.dataset.thumbStatic = game.thumb;
  if (game.thumbAnimated) {
    img.dataset.thumbAnim = game.thumbAnimated;
    const preload = new Image();
    preload.src = game.thumbAnimated;
  }
  img.alt = '';
  img.width = 320;
  img.height = 200;
  img.loading = 'eager';
  thumbLink.appendChild(img);

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className = 'game-banner__title-btn';
  titleBtn.setAttribute('aria-expanded', 'false');
  titleBtn.setAttribute('aria-controls', panelId);

  const title = document.createElement('span');
  title.className = 'game-banner__title';
  title.setAttribute('data-anim', 'title');
  title.textContent = game.title;
  titleBtn.appendChild(title);

  head.appendChild(thumbLink);
  head.appendChild(titleBtn);

  const panel = document.createElement('div');
  panel.className = 'game-banner__panel';
  panel.id = panelId;
  panel.hidden = true;

  if (game.description) {
    const desc = document.createElement('p');
    desc.className = 'game-banner__desc';
    desc.textContent = game.description;
    panel.appendChild(desc);
  }

  const playLink = document.createElement('a');
  playLink.className = 'play-btn';
  playLink.href = game.url;
  playLink.textContent = '遊ぶ';
  panel.appendChild(playLink);

  if (game.author) {
    const credit = document.createElement('span');
    credit.className = 'game-banner__credit';
    credit.textContent = `by ${game.author}`;
    panel.appendChild(credit);
  }

  head.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('.game-banner__thumb-wrap')) {
      return;
    }
    if (card.dataset.expanded === 'true') return;
    closeAllExcept(list, card);
    setBannerExpanded(card, true);
  });

  const inner = document.createElement('div');
  inner.className = 'game-banner__inner';
  inner.appendChild(head);
  inner.appendChild(panel);
  card.appendChild(inner);
  return card;
}

function initWaveTitle() {
  const btn = document.getElementById('site-title-btn');
  if (!btn) return;
  const text = btn.textContent || 'Akashi Game Portal';
  btn.textContent = '';

  const chars = Array.from(text);
  chars.forEach((ch, idx) => {
    const span = document.createElement('span');
    span.className = ch === ' ' ? 'title-char title-char--space' : 'title-char';
    span.style.setProperty('--i', String(idx));
    span.setAttribute('aria-hidden', 'true');
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    btn.appendChild(span);
  });

  let clearTimer = 0;
  let holdTimer = 0;
  let suppressNextClick = false;
  const totalMs = (chars.length - 1) * TITLE_CHAR_STAGGER + TITLE_ANIM_TOTAL;

  const cancelHold = () => {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    btn.classList.remove('is-charging');
  };

  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  btn.addEventListener('pointerdown', (e) => {
    if (explosionStage === 1 || explosionStage >= 3) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelHold();
    btn.classList.add('is-charging');
    holdTimer = window.setTimeout(() => {
      holdTimer = 0;
      suppressNextClick = true;
      btn.classList.remove('is-charging');
      if (explosionStage === 0) {
        explodeTitle(btn);
      } else if (explosionStage === 2) {
        explodeEntireSite();
      }
    }, LONG_PRESS_MS);
  });

  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    btn.addEventListener(ev, cancelHold);
  }

  btn.addEventListener('click', () => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    if (explosionStage === 1 || explosionStage >= 3 || prefersReducedMotion()) return;
    window.clearTimeout(clearTimer);
    btn.classList.remove('is-gaming');
    void btn.offsetWidth;
    btn.classList.add('is-gaming');
    clearTimer = window.setTimeout(() => {
      btn.classList.remove('is-gaming');
    }, totalMs);
  });
}

function initPortal() {
  if (!document.querySelector('.ambient-bg')) {
    const ambient = document.createElement('div');
    ambient.className = 'ambient-bg';
    ambient.setAttribute('aria-hidden', 'true');
    document.body.prepend(ambient);
  }

  initWaveTitle();

  const list = document.getElementById('game-list');
  if (!list) return;
  list.textContent = '';
  for (const game of GAMES) {
    list.appendChild(createBanner(game, list));
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('.game-banner')) return;
    closeAllExcept(list, null);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAllExcept(list, null);
  });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortal, { once: true });
  } else {
    initPortal();
  }
}
