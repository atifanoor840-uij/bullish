/** Motion for the landing page: plain DOM + Web Animations, started once by <LandingMotion />. */
type Curve = [number, number, number, number];
const css = (c: Curve) => `cubic-bezier(${c.join(",")})`;
const FADE: Curve = [0.25, 0.6, 0.3, 1];

/** cubic-bezier() as a function of time, solved by bisection. */
function bezier([x1, y1, x2, y2]: Curve) {
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** Height of the offers strip in px; same as --bar in every-trade.css. */
const BAR = 38;

const mod = (n: number, m: number) => ((n % m) + m) % m;

export function startLanding(root: HTMLElement): () => void {
  const html = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const all = (sel: string) => [...root.querySelectorAll<HTMLElement>(sel)];
  const one = (sel: string) => root.querySelector<HTMLElement>(sel)!;

  let alive = true;
  const undo: (() => void)[] = [];
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const on = <K extends keyof WindowEventMap>(
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ) => {
    window.addEventListener(type, fn, opts);
    undo.push(() => window.removeEventListener(type, fn, opts));
  };
  const phone = () => window.innerWidth < 821;
  /** Current size of the layout unit in px. */
  const unit = () =>
    phone()
      ? window.innerWidth / 390
      : Math.min(window.innerWidth / 1440, (window.innerHeight - BAR) / 956);

  html.classList.add("js");
  html.classList.toggle("et-show", reduced);
  html.dataset["etLive"] = "1"; // tells the inline failsafe that this script is running
  undo.push(() => {
    delete html.dataset["etLive"];
    html.classList.remove("et-show");
  });

  /* ---------- Layout that needs measuring ---------- */

  const fit = () => {
    if (!alive) return;
    const word = one(".et-word");
    word.style.letterSpacing = "0px";
    const target = (phone() ? 370 : 1384) * unit();
    word.style.letterSpacing = `${(target - word.getBoundingClientRect().width) / 6}px`;
  };
  fit();
  on("resize", fit);
  const fonts = Promise.all([
    document.fonts.load("760 40px Archivo"),
    document.fonts.load("300 40px Archivo"),
  ]).catch(() => undefined);
  void fonts.then(fit);

  const cleanup = () => {
    alive = false;
    timers.forEach((id) => window.clearTimeout(id));
    undo.forEach((fn) => fn());
  };
  if (reduced) return cleanup;

  /* ---------- Helpers ---------- */

  const fade = (sel: string, delay: number, duration: number, curve = FADE) => {
    for (const el of all(sel)) {
      const a = el.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay,
        duration,
        fill: "both",
        easing: css(curve),
      });
      a.onfinish = () => {
        el.style.opacity = "1";
        a.cancel();
      };
    }
  };

  /** Uncovers `el` through horizontal slats that grow until they meet. */
  const strips = (
    el: HTMLElement,
    duration: number,
    pitch: number,
    phase: number,
    curve: Curve,
  ) => {
    const ease = bezier(curve);
    const P = pitch * unit();
    const offset = mod(phase * unit(), P);
    const start = performance.now();
    el.style.maskSize = `100% ${P}px`;
    el.style.maskPosition = `0 ${offset}px`;
    const frame = (now: number) => {
      if (!alive) return;
      const t = (now - start) / duration;
      if (t >= 1) {
        el.style.removeProperty("mask-image");
        el.style.removeProperty("mask-size");
        el.style.removeProperty("mask-position");
        return;
      }
      const a = Math.max(0.6, ease(t) * P);
      el.style.maskImage = `linear-gradient(180deg,#000 ${a}px,transparent ${a}px)`;
      requestAnimationFrame(frame);
    };
    el.style.opacity = "1";
    frame(start);
  };

  /** Wipes a line in letter by letter; `then` runs when its last letter has finished. */
  const wipe = (line: HTMLElement, delay: number, step: number, then?: () => void) => {
    const letters = [...line.querySelectorAll<HTMLElement>(".et-ch")];
    const anims = letters.map((el, i) =>
      el.animate(
        [
          { clipPath: "inset(0 0 100% 0)", opacity: 0.35 },
          { clipPath: "inset(0 0 0 0)", opacity: 1 },
        ],
        {
          delay: delay + i * step,
          duration: 110,
          fill: "both",
          easing: "cubic-bezier(.3,.6,.4,1)",
        },
      ),
    );
    anims.at(-1)!.onfinish = () => {
      line.classList.add("et-done");
      anims.forEach((a) => a.cancel());
      then?.();
    };
  };

  /* ---------- Hero ---------- */

  const figure = one(".et-figure");
  const figureImg = figure.querySelector("img")!;
  let heroStarted = false;
  /** Backspaces TRADE! to TR, pauses, types it again. */
  const retype = () => {
    const tail = all(".et-h1 .et-stencil .et-ch").slice(2);
    let t = 150;
    for (const el of [...tail].reverse()) {
      later(t, () => (el.style.visibility = "hidden"));
      t += 45;
    }
    t += 450;
    for (const el of tail) {
      later(t, () => (el.style.visibility = ""));
      t += 50;
    }
  };
  const playHero = () => {
    if (!alive || heroStarted) return;
    heroStarted = true;
    const drop = phone() ? -150 : -236;
    const slide = figure.animate(
      [{ transform: `translateY(${drop * unit()}px)` }, { transform: "translateY(0)" }],
      { delay: 350, duration: 620, fill: "both", easing: "cubic-bezier(.3,0,.15,1)" },
    );
    slide.onfinish = () => slide.cancel();
    strips(figure, 650, phone() ? 50 : 83, phone() ? 90 : 98, [0.3, 0, 0.2, 1]);

    fade(".et-nav", 0, 550);
    fade(".et-rays", 430, 600);
    fade(".et-video", 460, 550);
    fade(".et-avatars, .et-copy", 570, 350);
    fade(".et-ctas", 500, 400);
    wipe(one(".et-h1 .et-line:nth-child(1)"), 550, 18);
    wipe(one(".et-h1 .et-line:nth-child(2)"), 580, 40, retype);
  };
  // The headline and buttons must not wait long for the photo on a slow connection.
  const cap = new Promise((done) => later(1500, () => done(undefined)));
  void Promise.race([Promise.all([figureImg.decode().catch(() => undefined), fonts]), cap]).then(
    playHero,
  );

  /* ---------- Collage and marquee ---------- */

  const collage = one(".et-collage");
  const marquee = one(".et-marquee");
  const rows = all(".et-row");
  const looks = all(".et-look");
  let collageDone = false;
  let marqueeDone = false;
  let drifting = false;
  let drift = 0;
  let look = 0;
  let nextLook = 0;

  /** True once the section has settled: its top is near the top of the screen, or all of it is visible. */
  const settled = (r: DOMRect, top: number, bottom: number) => {
    const H = window.innerHeight;
    return (r.top < H * top && r.bottom > H * bottom) || (r.top >= -1 && r.bottom <= H + 1);
  };

  const playMarquee = () => {
    fade(".et-tag", 0, 150);
    wipe(one(".et-card-title .et-line:nth-child(1)"), 150, 18);
    wipe(one(".et-card-title .et-line:nth-child(2)"), 180, 40, () =>
      later(400, () => {
        drifting = true;
        nextLook = performance.now() + 1270;
      }),
    );
  };

  const swapLook = () => {
    const prev = looks[look]!;
    look = (look + 1) % looks.length;
    const next = looks[look]!;
    prev.style.zIndex = "1";
    next.style.zIndex = "2";
    strips(next, 200, 34, 0, [0.3, 0, 0.3, 1]);
    later(230, () => (prev.style.opacity = "0"));
  };

  let last = performance.now();
  const tick = (now: number) => {
    if (!alive) return;
    const dt = Math.min(now - last, 100);
    last = now;
    const H = window.innerHeight;
    const u = unit();

    if (!collageDone && settled(collage.getBoundingClientRect(), 0.18, 0.3)) {
      collageDone = true;
      strips(one(".et-centre-photo"), 470, 40, 0, [0.3, 0, 0.2, 1]);
      fade(".et-side, .et-word, .et-para", 0, 500, [0.45, 0, 0.35, 1]);
    }

    const r = marquee.getBoundingClientRect();
    if (drifting) drift += dt * 0.05 * u;
    if (r.top < H && r.bottom > 0) {
      if (!marqueeDone && settled(r, 0.15, 0.4)) {
        marqueeDone = true;
        playMarquee();
      }
      const d = -r.top * 0.45 + drift;
      rows.forEach((row, i) => {
        const w = row.getBoundingClientRect().width / 6;
        const x = i === 0 ? mod(d, w) - w - 6 * u : -6 * u - mod(d, w);
        row.style.transform = `translate3d(${x}px,0,0)`;
      });
      if (drifting && now >= nextLook) {
        nextLook = now + 1270;
        swapLook();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  /* ---------- Existing sections fade in once ---------- */

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("et-in");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  all(".et-rest > *").forEach((el) => io.observe(el));
  undo.push(() => io.disconnect());

  /* ---------- Smooth wheel ---------- */

  let gliding = false;
  let target = 0;
  let current = 0;
  const stop = () => (gliding = false);
  let glideLast = 0;
  const glide = (now: number) => {
    if (!alive || !gliding) return;
    // Something else moved the page (scrollbar, script): let it win.
    if (Math.abs(window.scrollY - current) > 2) {
      stop();
      return;
    }
    const dt = Math.min(now - glideLast, 100);
    glideLast = now;
    current += (target - current) * (1 - 0.9 ** (dt / 16.67));
    if (Math.abs(target - current) < 0.5) {
      current = target;
      stop();
    }
    window.scrollTo({ top: current, behavior: "instant" });
    if (gliding) requestAnimationFrame(glide);
  };
  on(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY))
        return;
      for (const node of e.composedPath()) {
        if (node === document.body || node === html) break;
        if (!(node instanceof HTMLElement)) continue;
        // Anything that scrolls by itself (menus, chat window) keeps its own wheel.
        if (
          node.scrollHeight > node.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(node).overflowY)
        )
          return;
      }
      e.preventDefault();
      if (root.querySelector("dialog[open]")) return;
      const scale = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (!gliding) target = current = window.scrollY;
      const max = html.scrollHeight - window.innerHeight;
      target = Math.min(max, Math.max(0, target + e.deltaY * scale));
      if (!gliding) {
        gliding = true;
        glideLast = performance.now();
        requestAnimationFrame(glide);
      }
    },
    { passive: false },
  );
  on("pointerdown", stop, { passive: true });
  on("keydown", stop);
  on("click", stop, { capture: true });
  on("hashchange", stop);

  return cleanup;
}
