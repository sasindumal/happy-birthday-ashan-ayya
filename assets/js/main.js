/* Happy Birthday Ashan Ayya — interactions (no libraries) */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const data = JSON.parse($("#memories-data").textContent);

  /* ---------- image helpers ---------- */
  const IMG = "assets/img/";
  const dims = (o) => (o === "p" ? { w: 1200, h: 1600, tw: 540 } : { w: 1600, h: 1200, tw: 720 });
  function imgTag(id, sizes, extra = "") {
    const p = data.photos[id];
    const d = dims(p.o);
    return `<img src="${IMG}thumb/${id}.webp" srcset="${IMG}thumb/${id}.webp ${d.tw}w, ${IMG}full/${id}.webp ${d.w}w"
      sizes="${sizes}" width="${d.w}" height="${d.h}" alt="${escapeHtml(p.caption)}" loading="lazy" decoding="async" ${extra}>`;
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- timeline ---------- */
  const giftIcon = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="20" width="32" height="20" rx="2"/><rect x="5" y="14" width="38" height="7" rx="1.5"/><path d="M24 14v26"/><path d="M24 14c-3-6-11-7-11-2 0 3 6 2 11 2Zm0 0c3-6 11-7 11-2 0 3-6 2-11 2Z"/></svg>`;
  $("#timeline").innerHTML = data.chapters
    .map((ch) => {
      const today = ch.photos.length === 0;
      const photos = today
        ? `<div class="today-gift">${giftIcon}</div>`
        : `<div class="chapter-photos ${ch.photos.length === 1 ? "single" : ""}">${ch.photos
            .map((id, i) => {
              const portrait = data.photos[id].o === "p";
              const sizes = ch.photos.length === 1 || i === 0 ? "(min-width: 900px) 480px, 90vw" : "(min-width: 900px) 240px, 45vw";
              return `<button class="ph ${portrait ? "is-portrait" : ""}" type="button" data-photo="${id}" aria-label="Open photo: ${escapeHtml(data.photos[id].caption)}">${imgTag(id, sizes)}</button>`;
            })
            .join("")}</div>`;
      return `<li class="chapter ${today ? "is-today" : ""}" data-reveal>
        <span class="chapter-dot" aria-hidden="true"></span>
        <span class="chapter-date">${escapeHtml(ch.date)}</span>
        <h3>${escapeHtml(ch.title)}</h3>
        <p>${escapeHtml(ch.text)}</p>
        ${photos}
      </li>`;
    })
    .join("");

  /* ---------- gallery ---------- */
  const gallery = data.gallery;
  $("#gallery-grid").innerHTML = gallery
    .map(
      (id, i) => `<button class="g-item" type="button" data-index="${i}" data-reveal aria-label="Open photo: ${escapeHtml(data.photos[id].caption)}">
        ${imgTag(id, "(min-width: 1120px) 300px, (min-width: 720px) 32vw, 48vw")}
        <span class="g-cap" aria-hidden="true">${escapeHtml(data.photos[id].caption)}</span>
      </button>`
    )
    .join("");

  /* ---------- reveal on scroll ---------- */
  const revealer = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            revealer.unobserve(e.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
    : null;
  $$("[data-reveal]").forEach((el, i) => {
    if (el.classList.contains("g-item")) el.style.transitionDelay = `${(i % 4) * 70}ms`;
    if (el.classList.contains("wish")) el.style.transitionDelay = `${(i % 3) * 90}ms`;
    revealer ? revealer.observe(el) : el.classList.add("is-visible");
  });

  /* ---------- hero sparkles ---------- */
  const field = $(".sparkle-field");
  if (field && !reduceMotion) {
    const n = window.innerWidth < 700 ? 12 : 22;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span");
      s.className = "sparkle";
      s.style.left = `${Math.random() * 100}%`;
      s.style.top = `${Math.random() * 100}%`;
      s.style.setProperty("--s", `${6 + Math.random() * 12}px`);
      s.style.setProperty("--d", `${3 + Math.random() * 4}s`);
      s.style.setProperty("--delay", `${-Math.random() * 6}s`);
      field.appendChild(s);
    }
  }

  /* ---------- nav ---------- */
  const nav = $("#nav");
  const navLinks = $$(".nav-links a");
  const sections = navLinks.map((a) => $(a.getAttribute("href")));
  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    nav.classList.toggle("is-shown", y > window.innerHeight * 0.6);
    let current = -1;
    sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top < window.innerHeight * 0.4) current = i; });
    navLinks.forEach((a, i) => a.classList.toggle("is-active", i === current));
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- lightbox ---------- */
  const lb = $("#lightbox");
  const lbImg = $("#lb-img");
  const lbCap = $("#lb-cap");
  const lbCount = $("#lb-count");
  let lbIndex = 0;
  let lastFocus = null;
  function showPhoto(i) {
    lbIndex = (i + gallery.length) % gallery.length;
    const id = gallery[lbIndex];
    const p = data.photos[id];
    lbImg.classList.add("is-loading");
    const next = new Image();
    next.onload = () => { lbImg.src = next.src; lbImg.alt = p.caption; lbImg.classList.remove("is-loading"); };
    next.src = `${IMG}full/${id}.webp`;
    lbCap.textContent = p.caption;
    lbCount.textContent = `${lbIndex + 1} / ${gallery.length}`;
    [lbIndex + 1, lbIndex - 1].forEach((j) => { new Image().src = `${IMG}full/${gallery[(j + gallery.length) % gallery.length]}.webp`; });
  }
  function openLightbox(i) {
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    showPhoto(i);
    requestAnimationFrame(() => lb.classList.add("is-open"));
    $("#lb-close").focus();
  }
  function closeLightbox() {
    lb.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(() => { lb.hidden = true; lbImg.removeAttribute("src"); }, 300);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  $("#gallery-grid").addEventListener("click", (e) => {
    const b = e.target.closest(".g-item");
    if (b) openLightbox(+b.dataset.index);
  });
  $("#timeline").addEventListener("click", (e) => {
    const b = e.target.closest(".ph");
    if (b) openLightbox(gallery.indexOf(b.dataset.photo));
  });
  $("#lb-close").addEventListener("click", closeLightbox);
  $("#lb-prev").addEventListener("click", () => showPhoto(lbIndex - 1));
  $("#lb-next").addEventListener("click", () => showPhoto(lbIndex + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.classList.contains("lb-figure")) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowRight") showPhoto(lbIndex + 1);
    else if (e.key === "ArrowLeft") showPhoto(lbIndex - 1);
    else if (e.key === "Tab") { // keep focus inside the viewer
      const f = [$("#lb-close"), $("#lb-prev"), $("#lb-next")];
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  let touchX = null, touchY = null;
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) showPhoto(lbIndex + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) closeLightbox();
    touchX = touchY = null;
  });

  /* ---------- wish cards ---------- */
  $$(".wish").forEach((w) =>
    w.addEventListener("click", () => {
      const on = w.classList.toggle("is-flipped");
      w.setAttribute("aria-pressed", String(on));
    })
  );

  /* ---------- candles ---------- */
  const candles = $$(".candle");
  const stage = $(".cake-stage");
  function checkCandles() {
    if (candles.every((c) => c.classList.contains("is-out"))) {
      setTimeout(() => {
        stage.classList.add("is-done");
        $("#wish-made").hidden = false;
        $("#cake-hint").textContent = "All five candles are out. Wish made!";
        confetti({ count: 240 });
        playSfx("chime", 0.9);
      }, 450);
    }
  }
  candles.forEach((c) =>
    c.addEventListener("click", () => {
      if (c.classList.contains("is-out")) return;
      c.classList.add("is-out");
      c.setAttribute("aria-label", "Candle blown out");
      checkCandles();
    })
  );
  $("#blow-all").addEventListener("click", () => {
    candles.forEach((c, i) => setTimeout(() => { c.classList.add("is-out"); if (i === candles.length - 1) checkCandles(); }, i * 140));
  });
  $("#relight").addEventListener("click", () => {
    candles.forEach((c, i) => { c.classList.remove("is-out"); c.setAttribute("aria-label", `Blow out candle ${i + 1}`); });
    stage.classList.remove("is-done");
    $("#wish-made").hidden = true;
    $("#cake-hint").textContent = "Close your eyes, make a wish, then tap each candle to blow it out.";
  });

  /* ---------- sound ----------
     Real audio files played through <audio>, like a song. (Web Audio is muted by an iPhone's
     silent switch and is very quiet on phone speakers; media playback is not.) */
  const AUDIO = "assets/audio/";
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older browsers */ }
  const musicBtn = $("#music");
  const music = new Audio(AUDIO + "music-box.mp3");
  music.loop = true;
  music.preload = "auto";
  music.volume = 0.9;
  const sfxBase = {};
  function playSfx(name, volume = 1) {
    try {
      const base = sfxBase[name] || (sfxBase[name] = new Audio(`${AUDIO}${name}.mp3`));
      const a = base.paused || base.ended ? base : base.cloneNode();
      a.volume = volume;
      a.currentTime = 0;
      const p = a.play();
      if (p) p.catch(() => {});
    } catch (e) { /* sound is a bonus */ }
  }
  ["chime", "pop"].forEach((n) => { sfxBase[n] = new Audio(`${AUDIO}${n}.mp3`); sfxBase[n].preload = "auto"; });
  function syncMusicUI() {
    const on = !music.paused;
    musicBtn.classList.toggle("is-playing", on);
    if (on) musicBtn.classList.add("is-ready"); // playing behind the envelope? let him reach the button
    musicBtn.setAttribute("aria-pressed", String(on));
    musicBtn.setAttribute("aria-label", on ? "Pause birthday music" : "Play birthday music");
  }
  // Turning the music off with the button keeps it off for the rest of this visit.
  let userMuted = false;
  try { userMuted = sessionStorage.getItem("ashan-muted") === "1"; } catch (e) { /* private mode */ }
  function setMuted(v) {
    userMuted = v;
    try { v ? sessionStorage.setItem("ashan-muted", "1") : sessionStorage.removeItem("ashan-muted"); } catch (e) { /* ignore */ }
  }
  function startMusic(force = false) {
    if (userMuted && !force) return;
    const p = music.play();
    if (p) p.catch(() => syncMusicUI());
  }
  music.addEventListener("play", syncMusicUI);
  music.addEventListener("pause", syncMusicUI);
  musicBtn.addEventListener("click", () => {
    if (music.paused) { setMuted(false); startMusic(true); }
    else { setMuted(true); music.pause(); }
  });
  // Autoplay: try the moment the page loads. Most browsers only allow sound after the visitor
  // touches the page, so until it is playing, the first tap, click or key press anywhere starts it.
  const UNLOCK_EVENTS = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
  function unlockMusic(e) {
    if (e.target && e.target.closest && e.target.closest("#music")) return; // the button decides for itself
    if (userMuted) return stopUnlocking();
    startMusic();
  }
  function stopUnlocking() { UNLOCK_EVENTS.forEach((t) => document.removeEventListener(t, unlockMusic, true)); }
  music.addEventListener("playing", stopUnlocking);
  if (!userMuted) {
    UNLOCK_EVENTS.forEach((t) => document.addEventListener(t, unlockMusic, true));
    startMusic();
  }
  let resumeOnReturn = false; // be polite: pause when the tab is hidden, resume when back
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !music.paused) { resumeOnReturn = true; music.pause(); }
    else if (!document.hidden && resumeOnReturn) { resumeOnReturn = false; startMusic(); }
  });

  /* ---------- confetti + fireworks (one canvas) ---------- */
  const canvas = $("#confetti");
  const ctx = canvas.getContext("2d");
  let pieces = [];
  let raf = null;
  const COLORS = ["#C9A04F", "#E9CF8C", "#B48A3E", "#F4DCD6", "#E8BDB5", "#FFFDF8", "#D9B66E", "#F1C9C1"];
  const FIRE = [["#C9A04F", "#E9CF8C"], ["#D27C86", "#F1B9BF"], ["#B48A3E", "#F3D58E"], ["#E0965A", "#F6C79A"], ["#A9677A", "#E4A9B8"]];
  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();
  function run() { if (!raf) raf = requestAnimationFrame(draw); }
  function confetti({ count = 160 } = {}) {
    if (reduceMotion) return;
    const w = innerWidth, h = innerHeight;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      pieces.push({
        kind: "confetti",
        x: fromLeft ? -10 : w + 10,
        y: h * (0.55 + Math.random() * 0.35),
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 7) * (w < 700 ? 0.7 : 1),
        vy: -(9 + Math.random() * 9),
        size: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        shape: Math.random() < 0.3 ? "circle" : Math.random() < 0.5 ? "star" : "rect",
        life: 0,
        tilt: Math.random() * 10,
      });
    }
    run();
  }
  function burstAt(x, y, count = 26) { // little confetti puff, e.g. from a popped balloon
    if (reduceMotion) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      pieces.push({
        kind: "confetti", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2.5,
        size: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0], shape: Math.random() < 0.5 ? "circle" : "rect",
        life: 90, tilt: Math.random() * 10,
      });
    }
    run();
  }
  function fireworks(rockets = 6) {
    if (reduceMotion) return;
    for (let r = 0; r < rockets; r++) {
      setTimeout(() => {
        const w = innerWidth, h = innerHeight;
        pieces.push({
          kind: "rocket", x: w * (0.15 + Math.random() * 0.7), y: h + 10,
          vx: (Math.random() - 0.5) * 1.6, vy: -(h * 0.0155 + Math.random() * 3.2),
          targetY: h * (0.16 + Math.random() * 0.3), palette: FIRE[(Math.random() * FIRE.length) | 0], life: 0, trail: [],
        });
        run();
      }, r * 420 + Math.random() * 260);
    }
  }
  function explode(p) {
    const n = 64 + ((Math.random() * 30) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
      const sp = 2.2 + Math.random() * 3.6;
      pieces.push({
        kind: "spark", x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        color: p.palette[i % 2], life: 0, max: 60 + Math.random() * 30, px: p.x, py: p.y,
      });
    }
    for (let i = 0; i < 14; i++) { // a few glitter flakes that drift down
      pieces.push({
        kind: "confetti", x: p.x, y: p.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.7) * 3,
        size: 3 + Math.random() * 4, rot: 0, vr: 0.2, color: p.palette[1], shape: "star", life: 60, tilt: 0,
      });
    }
  }
  function star(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? r : r * 0.38;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }
  function draw() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const born = [];
    pieces.forEach((p) => {
      p.life++;
      if (p.kind === "rocket") {
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 10) p.trail.shift();
        p.x += p.vx; p.y += p.vy; p.vy *= 0.985;
        ctx.strokeStyle = p.palette[0];
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        p.trail.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx, ty) : ctx.moveTo(tx, ty)));
        ctx.lineTo(p.x, p.y);
        ctx.globalAlpha = 0.85;
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (p.y <= p.targetY || p.vy > -1.2) { p.done = true; born.push(p); }
        return;
      }
      if (p.kind === "spark") {
        p.px = p.x; p.py = p.y;
        p.vx *= 0.955; p.vy = p.vy * 0.955 + 0.06;
        p.x += p.vx; p.y += p.vy;
        const k = 1 - p.life / p.max;
        if (k <= 0) { p.done = true; return; }
        ctx.globalAlpha = Math.min(1, k * 1.4);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4 * k + 0.6;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
        if (Math.random() < 0.08) { ctx.fillStyle = p.color; ctx.fillRect(p.x + (Math.random() - 0.5) * 6, p.y + (Math.random() - 0.5) * 6, 1.6, 1.6); }
        ctx.globalAlpha = 1;
        return;
      }
      p.vy += 0.28;
      p.vx *= 0.985;
      p.vy *= 0.99;
      p.x += p.vx + Math.sin((p.life + p.tilt) / 12) * 0.6;
      p.y += p.vy;
      p.rot += p.vr;
      const alpha = p.life > 150 ? Math.max(0, 1 - (p.life - 150) / 60) : 1;
      if (p.life >= 210 || p.y > innerHeight + 40) { p.done = true; return; }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill(); }
      else if (p.shape === "star") star(0, 0, p.size / 1.6);
      else { ctx.scale(1, Math.cos(p.life / 6)); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
      ctx.restore();
    });
    born.forEach(explode);
    pieces = pieces.filter((p) => !p.done);
    raf = pieces.length ? requestAnimationFrame(draw) : (ctx.clearRect(0, 0, innerWidth, innerHeight), null);
  }

  /* ---------- birthday mode: bunting, balloons, fireworks ---------- */
  const hero = $(".hero");
  function buildBunting() {
    const el = $("#bunting");
    if (el.dataset.built) return;
    el.dataset.built = "1";
    const letters = [..."HAPPY BIRTHDAY"];
    const small = innerWidth < 600;
    const W = 1000, top = 10, sag = small ? 22 : 34;
    const step = (W - 40) / letters.length;
    const fw = step * (small ? 0.94 : 0.8), fh = fw * 1.22, fs = fw * (small ? 0.62 : 0.5);
    const fills = ["#F4DCD6", "#F6EBD6", "#EAC6BE", "#EFDDB0"];
    const flags = letters.map((ch, i) => {
      if (ch === " ") return "";
      const x = 20 + step * (i + 0.5);
      const y = top + 4 * sag * (x / W) * (1 - x / W);
      const ang = (Math.atan((4 * sag * (1 - (2 * x) / W)) / W) * 180) / Math.PI;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(2)})"><g class="flag">
        <path d="M${-fw / 2} 0 H${fw / 2} L0 ${fh} Z" fill="${fills[i % fills.length]}" stroke="#CDAA63" stroke-width="1.2" stroke-linejoin="round"/>
        <text x="0" y="${(fh * 0.43).toFixed(1)}" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="${fs.toFixed(1)}" fill="#8E6F45">${ch}</text>
      </g></g>`;
    }).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${top + sag + fh + 8}" aria-hidden="true">
      <path d="M0 ${top} Q ${W / 2} ${top + 2 * sag} ${W} ${top}" fill="none" stroke="#B48A3E" stroke-width="1.4"/>${flags}</svg>`;
  }
  const BALLOON_COLORS = [["#F7D3CC", "#E29A92"], ["#F6E6C4", "#D3AE62"], ["#FFFDF8", "#E3D3BC"], ["#F0CFD8", "#C98D9E"], ["#EEDBB3", "#BF954A"]];
  function dressBalloon(b, first) {
    const [c1, c2] = BALLOON_COLORS[(Math.random() * BALLOON_COLORS.length) | 0];
    const small = innerWidth < 700;
    const size = (small ? 40 : 50) + Math.random() * (small ? 22 : 30);
    const dur = 10 + Math.random() * 8;
    b.style.setProperty("--x", `${3 + Math.random() * 88}%`);
    b.style.setProperty("--size", `${size.toFixed(0)}px`);
    b.style.setProperty("--dur", `${dur.toFixed(1)}s`);
    b.style.setProperty("--delay", first ? `${(-Math.random() * dur).toFixed(1)}s` : `${(Math.random() * 1.5).toFixed(1)}s`);
    b.style.setProperty("--c1", c1);
    b.style.setProperty("--c2", c2);
  }
  function setRise() { $("#balloons").style.setProperty("--rise", `${hero.offsetHeight + 260}px`); }
  function buildBalloons() {
    const box = $("#balloons");
    if (box.dataset.built || reduceMotion) return;
    box.dataset.built = "1";
    setRise();
    window.addEventListener("resize", setRise);
    const n = innerWidth < 700 ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "balloon";
      b.tabIndex = -1;
      b.setAttribute("aria-label", "Pop a balloon");
      b.innerHTML = '<span class="balloon-body"></span>';
      dressBalloon(b, true);
      b.addEventListener("click", () => {
        const r = b.getBoundingClientRect();
        burstAt(r.left + r.width / 2, r.top + r.height / 2, 30);
        playSfx("pop", 0.8);
        b.classList.add("is-popped");
        setTimeout(() => {
          b.classList.remove("is-popped");
          dressBalloon(b, false);
          b.style.animation = "none";
          void b.offsetHeight; // restart the rise from the bottom
          b.style.animation = "";
        }, 340);
      });
      box.appendChild(b);
    }
  }
  function celebrate() {
    fireworks(innerWidth < 700 ? 5 : 7);
    setTimeout(() => confetti({ count: 160 }), 900);
  }
  const midnight = $("#midnight");
  function showMidnight() {
    midnight.hidden = false;
    requestAnimationFrame(() => midnight.classList.add("is-open"));
    fireworks(8);
    setTimeout(() => fireworks(6), 3200);
    playSfx("chime", 0.9); // plays if the browser allows sound without a tap
    $("#midnight-go").focus({ preventScroll: true });
  }
  $("#midnight-go").addEventListener("click", () => {
    startMusic();
    confetti({ count: 220 });
    midnight.classList.remove("is-open");
    setTimeout(() => (midnight.hidden = true), 700);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("#celebrate-again").addEventListener("click", () => { celebrate(); playSfx("chime", 0.8); });

  /* ---------- countdown -> birthday -> after (Sri Lanka time, UTC+5:30) ----------
     Preview any state before the day:  ?preview=countdown (hits zero in 10 s),
     ?preview=birthday  or  ?preview=after                                   */
  const cd = $("#countdown");
  const pad = (n) => String(n).padStart(2, "0");
  const DAY = 24 * 3600 * 1000;
  const LK = 5.5 * 3600 * 1000;
  const preview = new URLSearchParams(location.search).get("preview");
  const fakeStart = preview === "countdown" ? Date.now() + 10500 : null;
  function birthdayStart(year) { return Date.UTC(year, 11, 11) - LK; }
  function stateAt(now) {
    const year = new Date(now + LK).getUTCFullYear();
    const start = birthdayStart(year);
    if (preview === "birthday") return { mode: "today" };
    if (preview === "after") return { mode: "after", next: birthdayStart(year + 1) };
    if (fakeStart) return now < fakeStart ? { mode: "before", target: fakeStart } : { mode: "today" };
    if (now >= start && now < start + DAY) return { mode: "today" };
    if (now >= start + DAY && now < start + 21 * DAY) return { mode: "after", next: birthdayStart(year + 1) };
    return { mode: "before", target: now < start ? start : birthdayStart(year + 1) };
  }
  let mode = null;
  let introDone = false;
  function applyMode(next, prev) {
    document.body.classList.toggle("is-birthday", next === "today");
    cd.classList.toggle("is-today", next === "today");
    cd.classList.toggle("is-after", next === "after");
    $("#celebrate").hidden = next !== "today";
    $("#cd-next").hidden = next !== "after";
    if (next === "today") {
      buildBunting();
      buildBalloons();
      if (prev === "before") showMidnight(); // the countdown just reached zero while the page was open
      else if (introDone) celebrate();
    }
    if (next === "after") $("#cd-label").textContent = "We hope your birthday was every bit as wonderful as you are.";
  }
  function tick() {
    const now = Date.now();
    const st = stateAt(now);
    if (st.mode !== mode) { const prev = mode; mode = st.mode; applyMode(mode, prev); }
    if (st.mode === "before") {
      let diff = Math.max(0, Math.ceil((st.target - now) / 1000));
      const d = Math.floor(diff / 86400); diff -= d * 86400;
      const h = Math.floor(diff / 3600); diff -= h * 3600;
      const m = Math.floor(diff / 60); const s = diff - m * 60;
      $("#cd-d").textContent = d;
      $("#cd-h").textContent = pad(h);
      $("#cd-m").textContent = pad(m);
      $("#cd-s").textContent = pad(s);
      const final = st.target - now <= 10000;
      cd.classList.toggle("is-final", final);
      $("#cd-label").textContent = final ? "here it comes..." : d === 0 ? "until your special day (almost there!)" : "until your special day";
    } else {
      cd.classList.remove("is-final");
    }
    if (st.mode === "after") {
      const days = Math.ceil((st.next - now) / DAY);
      $("#cd-next").textContent = `Next birthday in ${days} days`;
    }
  }

  /* ---------- intro envelope ---------- */
  const intro = $("#intro");
  const envelope = $("#envelope");
  function finishIntro(animate) {
    introDone = true;
    intro.classList.add("is-done");
    document.body.classList.remove("is-locked");
    musicBtn.classList.add("is-ready");
    if (animate) { if (mode === "today") celebrate(); else confetti({ count: 180 }); }
    setTimeout(() => (intro.style.display = "none"), 1000);
    try { sessionStorage.setItem("ashan-opened", "1"); } catch (e) { /* private mode */ }
  }

  /* ---------- start ---------- */
  tick();
  setInterval(tick, 1000);
  let alreadyOpened = false;
  try { alreadyOpened = sessionStorage.getItem("ashan-opened") === "1"; } catch (e) { /* ignore */ }
  if (alreadyOpened) {
    finishIntro(mode === "today");
  } else {
    let opened = false;
    envelope.addEventListener("click", () => {
      if (opened) return;
      opened = true;
      startMusic(); // the tap that opens the envelope also starts the music
      envelope.classList.add("is-open");
      intro.classList.add("is-opening");
      setTimeout(() => finishIntro(true), reduceMotion ? 200 : 3300);
    });
  }
})();
