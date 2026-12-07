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

  /* ---------- intro envelope ---------- */
  const intro = $("#intro");
  const envelope = $("#envelope");
  const musicBtn = $("#music");
  function finishIntro(withConfetti) {
    intro.classList.add("is-done");
    document.body.classList.remove("is-locked");
    musicBtn.classList.add("is-ready");
    if (withConfetti) confetti({ count: 180 });
    setTimeout(() => (intro.style.display = "none"), 1000);
    try { sessionStorage.setItem("ashan-opened", "1"); } catch (e) { /* private mode */ }
  }
  let opened = false;
  let alreadyOpened = false;
  try { alreadyOpened = sessionStorage.getItem("ashan-opened") === "1"; } catch (e) { /* ignore */ }
  if (alreadyOpened) {
    finishIntro(false);
  } else {
    envelope.addEventListener("click", () => {
      if (opened) return;
      opened = true;
      envelope.classList.add("is-open");
      intro.classList.add("is-opening");
      setTimeout(() => finishIntro(true), reduceMotion ? 200 : 3300);
    });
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

  /* ---------- countdown (Sri Lanka time, UTC+5:30) ---------- */
  const cd = $("#countdown");
  const pad = (n) => String(n).padStart(2, "0");
  function birthdayStart(year) { return Date.UTC(year, 11, 11, 0, 0, 0) - 5.5 * 3600 * 1000; }
  function tick() {
    const now = Date.now();
    const lkYear = new Date(now + 5.5 * 3600 * 1000).getUTCFullYear();
    const start = birthdayStart(lkYear);
    const end = start + 24 * 3600 * 1000;
    cd.classList.remove("is-today", "is-after");
    if (now >= start && now < end) {
      cd.classList.add("is-today");
      $("#cd-label").textContent = "Today is your day!";
      return;
    }
    if (now >= end && now < end + 21 * 24 * 3600 * 1000) {
      cd.classList.add("is-after");
      $("#cd-label").textContent = "We hope your birthday was every bit as wonderful as you are.";
      return;
    }
    const target = now < start ? start : birthdayStart(lkYear + 1);
    let diff = Math.max(0, Math.floor((target - now) / 1000));
    const d = Math.floor(diff / 86400); diff -= d * 86400;
    const h = Math.floor(diff / 3600); diff -= h * 3600;
    const m = Math.floor(diff / 60); const s = diff - m * 60;
    $("#cd-d").textContent = d;
    $("#cd-h").textContent = pad(h);
    $("#cd-m").textContent = pad(m);
    $("#cd-s").textContent = pad(s);
    $("#cd-label").textContent = d === 0 ? "until your special day (almost there!)" : "until your special day";
  }
  tick();
  setInterval(tick, 1000);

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
        playChime();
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

  /* ---------- confetti ---------- */
  const canvas = $("#confetti");
  const ctx = canvas.getContext("2d");
  let pieces = [];
  let raf = null;
  const COLORS = ["#C9A04F", "#E9CF8C", "#B48A3E", "#F4DCD6", "#E8BDB5", "#FFFDF8", "#D9B66E", "#F1C9C1"];
  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", sizeCanvas);
  sizeCanvas();
  function confetti({ count = 160 } = {}) {
    if (reduceMotion) return;
    const w = innerWidth, h = innerHeight;
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      pieces.push({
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
    if (!raf) raf = requestAnimationFrame(drawConfetti);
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
  function drawConfetti() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    pieces.forEach((p) => {
      p.life++;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.vy *= 0.99;
      p.x += p.vx + Math.sin((p.life + p.tilt) / 12) * 0.6;
      p.y += p.vy;
      p.rot += p.vr;
      const alpha = p.life > 150 ? Math.max(0, 1 - (p.life - 150) / 60) : 1;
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
    pieces = pieces.filter((p) => p.life < 210 && p.y < innerHeight + 40);
    raf = pieces.length ? requestAnimationFrame(drawConfetti) : (ctx.clearRect(0, 0, innerWidth, innerHeight), null);
  }

  /* ---------- music: Web Audio music-box "Happy Birthday" (public domain melody) ---------- */
  let audio = null;
  let playing = false;
  let loopTimer = null;
  const NOTE = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, C4: 261.63, F4: 349.23, G3: 196, C3: 130.81, F3: 174.61 };
  const MELODY = [
    ["G4", .75], ["G4", .25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2],
    ["G4", .75], ["G4", .25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2],
    ["G4", .75], ["G4", .25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 2],
    ["F5", .75], ["F5", .25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 3],
  ];
  const BASS = [["C3", 0], ["G3", 3], ["G3", 6], ["C3", 9], ["C3", 12], ["F3", 15], ["C3", 18], ["G3", 20], ["C3", 22]];
  const BEAT = 0.44;
  function ensureAudio() {
    if (audio) return audio;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio = { ac: new AC(), master: null, delay: null };
    return audio;
  }
  function buildChain() { // fresh output chain, so notes queued before a pause never leak into the next play
    const { ac } = audio;
    const master = ac.createGain();
    master.gain.value = 0.32;
    const delay = ac.createDelay();
    delay.delayTime.value = 0.23;
    const fb = ac.createGain();
    fb.gain.value = 0.28;
    const wet = ac.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    master.connect(ac.destination);
    audio.master = master;
    audio.delay = delay;
  }
  function pluck(freq, t, dur, vol = 0.5) {
    const { ac, master, delay } = audio;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1.1, dur * 1.6));
    g.connect(master); g.connect(delay);
    [[1, 1], [2, 0.32], [3, 0.12], [4.2, 0.05]].forEach(([mult, amp]) => {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = "sine";
      o.frequency.value = freq * mult;
      og.gain.value = amp;
      o.connect(og); og.connect(g);
      o.start(t);
      o.stop(t + Math.max(1.2, dur * 1.7));
    });
  }
  function playTune() {
    if (!playing) return;
    const t0 = audio.ac.currentTime + 0.08;
    let t = t0;
    let beats = 0;
    MELODY.forEach(([n, b]) => { pluck(NOTE[n], t, b * BEAT, 0.42); t += b * BEAT; beats += b; });
    BASS.forEach(([n, at]) => pluck(NOTE[n], t0 + at * BEAT, 2 * BEAT, 0.16));
    loopTimer = setTimeout(playTune, (beats * BEAT + 2.2) * 1000);
  }
  function playChime() {
    if (!ensureAudio()) return;
    if (audio.ac.state === "suspended") audio.ac.resume();
    if (!audio.master) buildChain();
    const t = audio.ac.currentTime + 0.05;
    ["C5", "E5", "G5"].forEach((n, i) => pluck(NOTE[n], t + i * 0.11, 0.6, 0.3));
  }
  musicBtn.addEventListener("click", () => {
    if (!ensureAudio()) return;
    playing = !playing;
    musicBtn.classList.toggle("is-playing", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.setAttribute("aria-label", playing ? "Pause birthday music" : "Play birthday music");
    if (playing) {
      audio.ac.resume();
      buildChain();
      playTune();
    } else {
      clearTimeout(loopTimer);
      const old = audio.master;
      audio.master = null;
      old.gain.setTargetAtTime(0.0001, audio.ac.currentTime, 0.12);
      setTimeout(() => old.disconnect(), 700);
    }
  });
})();
