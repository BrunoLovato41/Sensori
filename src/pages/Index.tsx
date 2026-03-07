import { useEffect, useRef, useState, useCallback } from "react";
import { useThemeContext, Theme } from "../ThemeContext";

// ─────────────────────────────────────────────────────────────────────────────
// THEME HOOK (standalone – funciona com ou sem ThemeProvider)
// ─────────────────────────────────────────────────────────────────────────────
const usePageTheme = () => {
  const ctx = useThemeContext();

  const [localTheme, setLocalTheme] = useState<Theme>(() => {
    try { return (localStorage.getItem("sensoriai-theme") as Theme) || "dark"; }
    catch { return "dark"; }
  });

  const localToggle = () => {
    const next: Theme = localTheme === "dark" ? "light" : "dark";
    setLocalTheme(next);
    try { localStorage.setItem("sensoriai-theme", next); }
    catch {}
    document.documentElement.setAttribute("data-theme", next);
  };

  // Sync html attr on mount when no provider
  useEffect(() => {
    if (!ctx) document.documentElement.setAttribute("data-theme", localTheme);
  }, []);

  if (ctx) return ctx;
  return { theme: localTheme, toggleTheme: localToggle };
};

// ─────────────────────────────────────────────────────────────────────────────
// NEURAL NETWORK CANVAS BACKGROUND
// ─────────────────────────────────────────────────────────────────────────────
const NeuralCanvas = ({ isLight }: { isLight: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nodesRef  = useRef<any[]>([]);
  const rafRef    = useRef<number>(0);
  const mouseRef  = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;

    const resize = () => {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const onMouse = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("mousemove", onMouse);

    const spawn = () => {
      const count = Math.min(Math.floor((canvas.width * canvas.height) / 14000), 90);
      nodesRef.current = Array.from({ length: count }, () => ({
        x:  Math.random() * canvas.width,
        y:  Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r:  Math.random() * 2 + 1,
        hue: Math.random() * 60 + 200,
        phase: Math.random() * Math.PI * 2,
      }));
    };
    spawn();

    let t = 0;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      t += 0.008;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // ── Background orbs ── (lighter in light mode)
      const orbAlphaScale = isLight ? 0.35 : 1;
      [
        { x: 0.15, y: 0.2,  r: 0.30, h: 220, a: 0.07 * orbAlphaScale },
        { x: 0.82, y: 0.25, r: 0.28, h: 250, a: 0.06 * orbAlphaScale },
        { x: 0.50, y: 0.65, r: 0.26, h: 270, a: 0.05 * orbAlphaScale },
        { x: 0.10, y: 0.75, r: 0.22, h: 200, a: 0.055 * orbAlphaScale },
        { x: 0.90, y: 0.80, r: 0.24, h: 240, a: 0.06 * orbAlphaScale },
      ].forEach(o => {
        const cx = o.x * canvas.width  + Math.sin(t * 0.7 + o.y * 5) * 35;
        const cy = o.y * canvas.height + Math.cos(t * 0.5 + o.x * 5) * 28;
        const rad = o.r * Math.min(canvas.width, canvas.height) * (1 + 0.05 * Math.sin(t + o.h));
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0,   `hsla(${o.h},80%,65%,${o.a})`);
        g.addColorStop(0.5, `hsla(${o.h},70%,55%,${o.a * 0.35})`);
        g.addColorStop(1,   "transparent");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      });

      // ── Update + draw nodes ──
      const nodes = nodesRef.current;
      const mouse = mouseRef.current;
      const MAX_CONN = 130;
      // In light mode, draw nodes darker so they're visible
      const nodeLightness = isLight ? 40 : 75;
      const nodeSaturation = isLight ? 80 : 85;
      const lineAlphaScale = isLight ? 0.45 : 1;

      nodes.forEach(n => {
        const dx = n.x - mouse.x;
        const dy = n.y - mouse.y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 120 && d > 0) {
          const force = (120 - d) / 120 * 0.3;
          n.vx += (dx / d) * force;
          n.vy += (dy / d) * force;
        }
        n.vx *= 0.98; n.vy *= 0.98;
        n.x  += n.vx; n.y  += n.vy;
        if (n.x < 0 || n.x > canvas.width)  n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        n.x = Math.max(0, Math.min(canvas.width,  n.x));
        n.y = Math.max(0, Math.min(canvas.height, n.y));
        n.phase += 0.02;

        const alpha = (isLight ? 0.4 : 0.5) + 0.3 * Math.sin(n.phase);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${n.hue},${nodeSaturation}%,${nodeLightness}%,${alpha})`;
        ctx.fill();
      });

      // ── Connection lines ──
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx   = nodes[i].x - nodes[j].x;
          const dy   = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < MAX_CONN) {
            const a   = (1 - dist / MAX_CONN) * 0.22 * lineAlphaScale;
            const hue = (nodes[i].hue + nodes[j].hue) / 2;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `hsla(${hue},80%,${isLight ? 35 : 70}%,${a})`;
            ctx.lineWidth   = 0.7;
            ctx.stroke();
          }
        }
      }

      // ── Floating data glyphs ──
      const glyphs = ["01","10","AI",">>","{}","//","λ","∑","∞","→"];
      ctx.font = "10px 'DM Mono', monospace";
      ctx.fillStyle = isLight ? "rgba(37,99,235,0.07)" : "rgba(79,142,255,0.07)";
      glyphs.forEach((g, i) => {
        const x = (canvas.width  * (0.08 + i * 0.085)) + Math.sin(t * 0.3 + i) * 20;
        const y = (canvas.height * 0.15) + Math.sin(t * 0.4 + i * 1.2) * canvas.height * 0.6;
        ctx.fillText(g, x, y);
      });
    };

    draw();
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouse);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLight]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed", top: 0, left: 0,
        width: "100%", height: "100%",
        pointerEvents: "none", zIndex: 0,
      }}
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// ANIMATED COUNTER
// ─────────────────────────────────────────────────────────────────────────────
const Counter = ({ target, suffix = "", duration = 1800 }: { target: number; suffix?: string; duration?: number }) => {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min((now - start) / duration, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          setVal(Math.floor(ease * target));
          if (p < 1) requestAnimationFrame(tick);
          else setVal(target);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, duration]);

  return <span ref={ref}>{val}{suffix}</span>;
};

// ─────────────────────────────────────────────────────────────────────────────
// GLOBAL STYLES
// ─────────────────────────────────────────────────────────────────────────────
const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    /* ── DARK THEME (padrão) ── */
    :root {
      --black:  #07090f; --deep:   #0b0e18; --surface: #0f1420;
      --card:   #131929; --border: #1c2438;
      --blue:   #4f8eff; --blue2:  #2563eb; --violet: #a78bfa;
      --cyan:   #22d3ee; --amber:  #f59e0b;
      --text:   #e8eaf2; --muted:  rgba(232,234,242,0.65); --subtle: #1e2a40;
      --glass-bg: rgba(7,9,15,0.6);
      --nav-scrolled-bg: rgba(7,9,15,0.88);
      --card-bg: rgba(15,20,32,0.85);
      --card-hover-bg: rgba(19,25,41,0.98);
      --card-special-bg: linear-gradient(135deg,rgba(79,142,255,0.06),rgba(167,139,250,0.06));
      --footer-bg: rgba(7,9,15,0.7);
      --float-btn-bg: rgba(15,20,32,0.92);
      --cta-bg: rgba(15,20,32,0.85);
      --hero-metric-bg: rgba(11,14,24,0.82);
      --chat-widget-bg: rgba(11,14,24,0.88);
      --chat-user-bg: rgba(37,99,235,0.14);
      --chat-user-border: rgba(37,99,235,0.28);
      --chat-user-color: #c8d0e8;
      --chat-ai-color: #d0d8f0;
      --chat-typing-bg: rgba(79,142,255,0.08);
      --chat-typing-border: rgba(79,142,255,0.15);
    }

    /* ── LIGHT THEME ── */
    html[data-theme="light"] {
      --black:  #f0f4ff; --deep:   #e4ecff; --surface: #ffffff;
      --card:   #ffffff; --border: #c5d2f0;
      --blue:   #2563eb; --blue2:  #1d4ed8; --violet: #7c3aed;
      --cyan:   #0891b2; --amber:  #b45309;
      --text:   #0f172a; --muted:  rgba(15,23,42,0.58); --subtle: #dce9ff;
      --glass-bg: rgba(240,244,255,0.75);
      --nav-scrolled-bg: rgba(240,244,255,0.92);
      --card-bg: rgba(255,255,255,0.9);
      --card-hover-bg: rgba(255,255,255,1);
      --card-special-bg: linear-gradient(135deg,rgba(37,99,235,0.06),rgba(124,58,237,0.06));
      --footer-bg: rgba(228,236,255,0.85);
      --float-btn-bg: rgba(255,255,255,0.95);
      --cta-bg: rgba(255,255,255,0.9);
      --hero-metric-bg: rgba(255,255,255,0.88);
      --chat-widget-bg: rgba(255,255,255,0.95);
      --chat-user-bg: rgba(37,99,235,0.1);
      --chat-user-border: rgba(37,99,235,0.25);
      --chat-user-color: #1e3a8a;
      --chat-ai-color: #1e293b;
      --chat-typing-bg: rgba(37,99,235,0.06);
      --chat-typing-border: rgba(37,99,235,0.18);
    }

    html { scroll-behavior: smooth; }
    body { background: var(--black); color: var(--text); font-family: 'Outfit', sans-serif; overflow-x: hidden; font-size: 17px; transition: background 0.35s, color 0.35s; }
    ::-webkit-scrollbar { width: 3px; }
    ::-webkit-scrollbar-track { background: var(--black); }
    ::-webkit-scrollbar-thumb { background: linear-gradient(var(--blue), var(--violet)); border-radius: 2px; }

    /* ── z-index stack ── */
    #page { position: relative; z-index: 1; }

    /* ── SCROLL PROGRESS ── */
    .progress-bar {
      position: fixed; top: 0; left: 0; height: 2px; z-index: 500;
      background: linear-gradient(90deg, var(--blue), var(--violet), var(--cyan));
      transition: width 0.08s linear;
      box-shadow: 0 0 8px rgba(79,142,255,0.6);
    }

    /* ── THEME TOGGLE ── */
    .theme-toggle {
      background: transparent;
      border: 1px solid var(--border);
      border-radius: 6px;
      color: var(--muted);
      cursor: pointer;
      font-size: 1rem;
      padding: 0.38rem 0.55rem;
      line-height: 1;
      transition: border-color 0.2s, color 0.2s, background 0.2s;
      display: flex; align-items: center;
    }
    .theme-toggle:hover { border-color: var(--blue); color: var(--blue); background: rgba(79,142,255,0.06); }

    /* ── NAV ── */
    nav {
      position: fixed; top: 0; left: 0; right: 0; z-index: 200;
      display: flex; align-items: center; justify-content: space-between;
      padding: 1.25rem 3rem;
      transition: background 0.4s, border-color 0.4s, backdrop-filter 0.4s;
      border-bottom: 1px solid transparent;
    }
    nav.scrolled {
      background: var(--nav-scrolled-bg);
      backdrop-filter: blur(20px) saturate(180%);
      border-color: var(--border);
    }
    .nav-logo {
      display: flex; align-items: center; gap: 0.6rem;
      font-family: 'Bebas Neue', sans-serif; font-size: 1.5rem; letter-spacing: 0.06em;
      color: var(--text); text-decoration: none;
    }
    .logo-icon {
      width: 28px; height: 28px; border-radius: 6px;
      background: linear-gradient(135deg, var(--blue), var(--violet));
      display: flex; align-items: center; justify-content: center; font-size: 0.9rem;
      box-shadow: 0 0 18px rgba(79,142,255,0.5);
      animation: logoGlow 3s ease-in-out infinite;
    }
    @keyframes logoGlow {
      0%,100% { box-shadow: 0 0 14px rgba(79,142,255,0.4); }
      50%      { box-shadow: 0 0 28px rgba(167,139,250,0.7); }
    }
    .nav-links { display: flex; gap: 2rem; }
    .nav-links a {
      font-size: 0.78rem; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--muted); text-decoration: none; transition: color 0.2s;
    }
    .nav-links a:hover { color: var(--blue); }
    .nav-right { display: flex; align-items: center; gap: 0.75rem; }
    .nav-contact {
      font-family: 'DM Mono', monospace; font-size: 0.73rem;
      letter-spacing: 0.1em; text-transform: uppercase;
      color: var(--blue); text-decoration: none;
      border: 1px solid rgba(79,142,255,0.3);
      padding: 0.5rem 1.1rem; border-radius: 4px;
      transition: all 0.2s;
    }
    .nav-contact:hover { border-color: var(--blue); background: rgba(79,142,255,0.08); color: var(--text); }

    /* ── HERO ── */
    .hero {
      min-height: 100vh; display: flex; align-items: center;
      padding: 7rem 3rem 5rem;
    }
    .hero-inner {
      max-width: 1200px; margin: 0 auto; width: 100%;
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 5rem; align-items: center;
    }
    @media (max-width: 900px) {
      .hero-inner { grid-template-columns: 1fr; gap: 3rem; }
      .hero-chat-col { display: none; }
    }

    /* ── CHAT WIDGET ── */
    @keyframes chatBlink { 0%,100%{opacity:1} 50%{opacity:0.3} }
    @keyframes typingDot {
      0%,80%,100% { transform: scale(0.7); opacity: 0.4; }
      40% { transform: scale(1.1); opacity: 1; }
    }

    .hero-eyebrow {
      display: inline-flex; align-items: center; gap: 0.5rem;
      font-family: 'DM Mono', monospace; font-size: 0.68rem;
      letter-spacing: 0.15em; text-transform: uppercase; color: var(--cyan);
      background: rgba(34,211,238,0.06); border: 1px solid rgba(34,211,238,0.2);
      padding: 0.35rem 0.85rem; border-radius: 20px; margin-bottom: 1.5rem;
      animation: fadeUp 0.8s 0.2s both;
    }
    html[data-theme="light"] .hero-eyebrow {
      background: rgba(8,145,178,0.07);
      border-color: rgba(8,145,178,0.25);
    }
    .blink-dot {
      width: 6px; height: 6px; background: var(--cyan); border-radius: 50%;
      animation: blink 1.8s ease-in-out infinite;
    }
    @keyframes blink { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.3;transform:scale(0.7)} }

    .hero-title {
      font-family: 'Bebas Neue', sans-serif;
      font-size: clamp(3.8rem, 7.5vw, 8rem);
      line-height: 0.92; letter-spacing: 0.01em; color: var(--text); margin-bottom: 1.5rem;
      animation: fadeUp 0.8s 0.35s both;
    }
    .hero-title .grad {
      background: linear-gradient(90deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-size: 200% auto; animation: gradShift 4s ease infinite;
    }
    @keyframes gradShift { 0%,100%{background-position:0%} 50%{background-position:100%} }
    .hero-title .dim { color: var(--muted); }

    .hero-title .hl {
      background: linear-gradient(90deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-size: 200% auto;
      animation: gradShift 4s ease infinite;
    }

    /* Pulsing CTA button */
    .btn-pulse {
      background: linear-gradient(135deg, var(--blue2), var(--violet));
      color: #fff; font-family: 'DM Mono', monospace; font-size: 0.78rem;
      letter-spacing: 0.08em; text-transform: uppercase;
      padding: 0.9rem 2rem; border: none; border-radius: 4px;
      cursor: pointer; position: relative; overflow: hidden;
      animation: softPulse 3.5s ease-in-out infinite;
      transition: transform 0.25s, box-shadow 0.25s;
    }
    .btn-pulse::before {
      content: '';
      position: absolute; inset: -3px; border-radius: 6px;
      background: linear-gradient(135deg, var(--blue), var(--violet));
      z-index: -1; opacity: 0;
      animation: ringPulse 3.5s ease-in-out infinite;
    }
    @keyframes softPulse {
      0%,100% { box-shadow: 0 0 0 0 rgba(79,142,255,0); }
      40%     { box-shadow: 0 0 0 6px rgba(79,142,255,0.18), 0 0 24px rgba(79,142,255,0.2); }
      70%     { box-shadow: 0 0 0 12px rgba(79,142,255,0); }
    }
    @keyframes ringPulse {
      0%,100% { opacity: 0; transform: scale(1); }
      40%     { opacity: 0.5; transform: scale(1.04); }
      70%     { opacity: 0; transform: scale(1.08); }
    }
    .btn-pulse:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(79,142,255,0.45) !important; animation-play-state: paused; }

    /* Floating contact button */
    .float-contact {
      position: fixed; right: 2rem; z-index: 300;
      display: flex; align-items: center; gap: 0.6rem;
      background: var(--float-btn-bg);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(79,142,255,0.25);
      border-radius: 50px;
      padding: 0.65rem 1.25rem 0.65rem 0.9rem;
      font-family: 'DM Mono', monospace; font-size: 0.72rem;
      letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--text); text-decoration: none;
      box-shadow: 0 8px 32px rgba(0,0,0,0.15), 0 0 0 1px rgba(79,142,255,0.1);
      transition: box-shadow 0.3s, border-color 0.3s, transform 0.3s, bottom 0.15s linear;
      cursor: pointer;
      animation: floatIn 0.8s 1.2s both;
    }
    .float-contact:hover {
      border-color: var(--blue);
      box-shadow: 0 12px 40px rgba(79,142,255,0.25), 0 0 0 1px rgba(79,142,255,0.3);
      transform: translateY(-2px);
    }
    .float-icon {
      width: 28px; height: 28px; border-radius: 50%;
      background: linear-gradient(135deg, var(--blue2), var(--violet));
      display: flex; align-items: center; justify-content: center;
      font-size: 0.85rem; flex-shrink: 0;
      box-shadow: 0 0 10px rgba(79,142,255,0.4);
      animation: iconGlow 2.5s ease-in-out infinite;
    }
    @keyframes iconGlow {
      0%,100% { box-shadow: 0 0 8px rgba(79,142,255,0.35); }
      50%     { box-shadow: 0 0 18px rgba(167,139,250,0.6); }
    }
    @keyframes floatIn {
      from { opacity: 0; transform: translateY(20px) scale(0.9); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .hero-desc {
      font-size: 1.12rem; line-height: 1.8; color: var(--muted); max-width: 520px;
      margin-bottom: 2.5rem; animation: fadeUp 0.8s 0.5s both;
    }
    .hero-actions {
      display: flex; gap: 1rem; flex-wrap: wrap;
      animation: fadeUp 0.8s 0.65s both;
    }
    .hero-stats {
      display: flex; gap: 2.5rem; margin-top: 3rem;
      padding-top: 2rem; border-top: 1px solid var(--border);
      animation: fadeUp 0.8s 0.8s both;
    }
    .stat-num {
      font-family: 'Bebas Neue', sans-serif; font-size: 2.4rem;
      letter-spacing: 0.02em; line-height: 1; color: var(--text);
    }
    .stat-num span { color: var(--blue); }
    .stat-label { font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin-top: 0.3rem; }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(30px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    /* ── BUTTONS ── */
    .btn-primary {
      background: linear-gradient(135deg, var(--blue2), var(--violet));
      color: #fff; font-family: 'DM Mono', monospace; font-size: 0.78rem;
      letter-spacing: 0.08em; text-transform: uppercase;
      padding: 0.9rem 2rem; border: none; border-radius: 4px;
      cursor: pointer; transition: all 0.25s; position: relative; overflow: hidden;
    }
    .btn-primary::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.15), transparent);
      opacity: 0; transition: opacity 0.25s;
    }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(79,142,255,0.4); }
    .btn-primary:hover::after { opacity: 1; }
    .btn-ghost {
      background: transparent; color: var(--muted);
      font-family: 'DM Mono', monospace; font-size: 0.78rem;
      letter-spacing: 0.08em; text-transform: uppercase;
      padding: 0.9rem 2rem; border: 1px solid var(--border); border-radius: 4px;
      cursor: pointer; transition: all 0.25s;
    }
    .btn-ghost:hover { border-color: var(--blue); color: var(--blue); transform: translateY(-2px); }

    /* ── SECTION COMMONS ── */
    .container { max-width: 1200px; margin: 0 auto; }
    .section-label {
      display: inline-flex; align-items: center; gap: 0.5rem;
      font-family: 'DM Mono', monospace; font-size: 0.68rem;
      letter-spacing: 0.15em; text-transform: uppercase; color: var(--blue); margin-bottom: 1rem;
    }
    .section-label::before { content: ''; display: block; width: 20px; height: 1px; background: var(--blue); }
    h2.section-title {
      font-family: 'Bebas Neue', sans-serif;
      font-size: clamp(2.8rem, 4.5vw, 5rem);
      line-height: 0.95; letter-spacing: 0.01em; color: var(--text); margin-bottom: 1.5rem;
    }
    h2.section-title .dim { color: var(--muted); }
    h2.section-title .grad {
      background: linear-gradient(90deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .glass {
      background: var(--glass-bg);
      backdrop-filter: blur(12px) saturate(160%);
    }

    /* ── HOW ── */
    .how {
      padding: 8rem 3rem;
      border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);
    }
    .how-header {
      display: grid; grid-template-columns: 1fr 1fr; gap: 4rem;
      align-items: end; margin-bottom: 4rem;
    }
    .how-desc { font-size: 1rem; line-height: 1.8; color: var(--text); }
    .how-steps {
      display: grid; grid-template-columns: repeat(4, 1fr);
      gap: 1.5px; background: var(--border); border-radius: 6px; overflow: hidden;
    }
    .how-step {
      background: var(--card-bg); backdrop-filter: blur(8px);
      padding: 2.25rem 1.75rem; transition: background 0.25s;
    }
    .how-step:hover { background: var(--card-hover-bg); }
    .how-step-num {
      font-family: 'Bebas Neue', sans-serif; font-size: 3rem; line-height: 1;
      background: linear-gradient(90deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      background-size: 200% auto;
      filter: drop-shadow(0 0 8px rgba(79,142,255,0.55));
      margin-bottom: 1rem; transition: filter 0.25s;
    }
    .how-step:hover .how-step-num { filter: drop-shadow(0 0 14px rgba(79,142,255,0.9)); }
    .how-step-title { font-size: 0.95rem; font-weight: 600; color: var(--text); margin-bottom: 0.6rem; }
    .how-step-desc  { font-size: 0.82rem; color: var(--text); line-height: 1.7; opacity: 0.75; }

    /* ── AGENTS ── */
    .agents-section { padding: 8rem 3rem; }
    .agents-header { text-align: center; margin-bottom: 4rem; }
    .agents-header .section-label { justify-content: center; }
    .agents-header .section-label::before { display: none; }
    .agents-header p { font-size: 1.05rem; color: var(--muted); max-width: 500px; margin: 0 auto; line-height: 1.75; }
    .agents-grid {
      display: grid; grid-template-columns: repeat(3, 1fr);
      gap: 1.5px; background: var(--border); border-radius: 8px; overflow: hidden;
    }
    .agent-card {
      background: var(--card-bg); backdrop-filter: blur(8px);
      padding: 2.5rem; position: relative; overflow: hidden; transition: background 0.25s;
    }
    .agent-card:hover { background: var(--card-hover-bg); }
    .agent-card::after {
      content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 2px;
      transform: scaleX(0); transform-origin: left; transition: transform 0.35s ease;
    }
    .agent-card:hover::after { transform: scaleX(1); }
    .ac-blue::after   { background: var(--blue); }
    .ac-violet::after { background: var(--violet); }
    .ac-cyan::after   { background: var(--cyan); }
    .ac-amber::after  { background: var(--amber); }
    .agent-icon {
      width: 52px; height: 52px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.4rem; margin-bottom: 1.5rem;
    }
    .icon-blue   { background: rgba(79,142,255,0.1); border: 1px solid rgba(79,142,255,0.2); }
    .icon-violet { background: rgba(167,139,250,0.1); border: 1px solid rgba(167,139,250,0.2); }
    .icon-cyan   { background: rgba(34,211,238,0.1); border: 1px solid rgba(34,211,238,0.2); }
    .icon-amber  { background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.2); }
    html[data-theme="light"] .icon-blue   { background: rgba(37,99,235,0.08); border-color: rgba(37,99,235,0.2); }
    html[data-theme="light"] .icon-violet { background: rgba(124,58,237,0.08); border-color: rgba(124,58,237,0.2); }
    html[data-theme="light"] .icon-cyan   { background: rgba(8,145,178,0.08); border-color: rgba(8,145,178,0.2); }
    html[data-theme="light"] .icon-amber  { background: rgba(180,83,9,0.08); border-color: rgba(180,83,9,0.2); }
    .agent-tag { font-family: 'DM Mono', monospace; font-size: 0.6rem; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.6rem; }
    .tag-blue{color:var(--blue)} .tag-violet{color:var(--violet)} .tag-cyan{color:var(--cyan)} .tag-amber{color:var(--amber)}
    .agent-title { font-family: 'DM Serif Display', serif; font-size: 1.5rem; color: var(--text); margin-bottom: 0.75rem; line-height: 1.2; }
    .agent-desc  { font-size: 0.92rem; color: var(--muted); line-height: 1.75; margin-bottom: 1.5rem; }
    .agent-features { display: flex; flex-direction: column; gap: 0.4rem; }
    .agent-feat { display: flex; align-items: center; gap: 0.5rem; font-size: 0.84rem; color: var(--muted); }
    .agent-feat::before { content: '→'; font-size: 0.7rem; color: var(--blue); }
    .agent-card.special {
      background: var(--card-special-bg);
      display: flex; flex-direction: column; justify-content: center;
      align-items: center; text-align: center;
      grid-column: 1 / -1; padding: 3.5rem;
    }
    .special-plus {
      font-family: 'Bebas Neue', sans-serif; font-size: 5rem; line-height: 1;
      background: linear-gradient(135deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent; margin-bottom: 0.5rem;
    }
    .special-title { font-size: 1rem; font-weight: 600; color: var(--text); margin-bottom: 0.5rem; }
    .special-desc  { font-size: 0.9rem; color: var(--muted); line-height: 1.65; max-width: 520px; margin: 0 auto; }

    /* ── WHY US ── */
    .whyus { padding: 8rem 3rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
    .whyus-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5rem; align-items: start; }
    .feature-list { display: flex; flex-direction: column; }
    .feature-item {
      background: var(--card-bg); backdrop-filter: blur(6px);
      padding: 1.5rem 1.75rem; display: flex; align-items: flex-start; gap: 1rem;
      border: 1px solid var(--border); margin-bottom: -1px;
      transition: background 0.2s, border-color 0.2s; position: relative;
    }
    .feature-item:first-child { border-radius: 6px 6px 0 0; }
    .feature-item:last-child  { border-radius: 0 0 6px 6px; }
    .feature-item:hover { background: var(--card-hover-bg); border-color: var(--blue); z-index: 1; }
    .feat-icon  { font-size: 1.2rem; margin-top: 0.1rem; }
    .feat-title { font-size: 0.9rem; font-weight: 600; color: var(--text); margin-bottom: 0.2rem; }
    .feat-desc  { font-size: 0.88rem; color: var(--muted); line-height: 1.65; }
    .whyus-right { display: flex; flex-direction: column; gap: 2rem; }
    .numbers-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 1.5px;
      background: var(--border); border-radius: 6px; overflow: hidden;
    }
    .number-cell {
      background: var(--card-bg); backdrop-filter: blur(8px);
      padding: 2rem; transition: background 0.2s;
    }
    .number-cell:hover { background: var(--card-hover-bg); }
    .number-val {
      font-family: 'Bebas Neue', sans-serif; font-size: 3rem; line-height: 1;
      background: linear-gradient(135deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .number-label { font-size: 0.72rem; color: var(--muted); margin-top: 0.35rem; letter-spacing: 0.06em; }
    .quote-card {
      background: var(--card-bg); backdrop-filter: blur(8px);
      border: 1px solid var(--border); border-radius: 6px; padding: 2rem;
    }
    .stars { display: flex; gap: 3px; margin-bottom: 1rem; }
    .star  { color: var(--amber); font-size: 0.85rem; }
    .quote-text {
      font-family: 'DM Serif Display', serif; font-size: 1.15rem;
      line-height: 1.55; color: var(--text); font-style: italic; margin-bottom: 1.25rem;
    }
    .quote-text em { color: var(--blue); font-style: normal; }
    .quote-person { display: flex; align-items: center; gap: 0.85rem; }
    .quote-avatar {
      width: 38px; height: 38px; border-radius: 50%;
      background: var(--subtle); border: 1.5px solid var(--border);
      display: flex; align-items: center; justify-content: center;
      font-size: 0.75rem; font-weight: 700; color: var(--blue);
    }
    .quote-name { font-size: 0.85rem; font-weight: 600; color: var(--text); }
    .quote-role { font-size: 0.72rem; color: var(--muted); }

    /* ── CTA ── */
    .cta-wrap { padding: 5rem 3rem; }
    .cta-inner {
      max-width: 1200px; margin: 0 auto;
      background: var(--cta-bg); backdrop-filter: blur(12px);
      border: 1px solid var(--border); border-radius: 10px;
      display: grid; grid-template-columns: 1fr auto; gap: 4rem;
      align-items: center; padding: 5rem; position: relative; overflow: hidden;
    }
    .cta-inner::before {
      content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1.5px;
      background: linear-gradient(90deg, transparent, var(--blue), var(--violet), transparent);
    }
    .cta-glow {
      position: absolute; top: -80px; right: 80px; width: 350px; height: 350px;
      background: radial-gradient(circle, rgba(79,142,255,0.09) 0%, transparent 70%);
      pointer-events: none; animation: orbFloat 6s ease-in-out infinite;
    }
    @keyframes orbFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-20px)} }
    .cta-title {
      font-family: 'Bebas Neue', sans-serif;
      font-size: clamp(2.8rem, 4vw, 4.5rem); line-height: 0.95; color: var(--text); margin-bottom: 1rem;
    }
    .cta-title .grad {
      background: linear-gradient(90deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .cta-desc { font-size: 1.08rem; color: var(--muted); line-height: 1.75; max-width: 460px; }
    .cta-actions { display: flex; flex-direction: column; gap: 0.9rem; min-width: 210px; }
    .cta-note { font-size: 0.68rem; color: var(--muted); text-align: center; letter-spacing: 0.04em; }

    /* ── FOOTER ── */
    footer {
      border-top: 1px solid var(--border); padding: 2.5rem 3rem;
      display: flex; align-items: center; justify-content: space-between;
      background: var(--footer-bg); backdrop-filter: blur(8px);
    }
    .footer-logo { font-family: 'Bebas Neue', sans-serif; font-size: 1.1rem; letter-spacing: 0.06em; color: var(--muted); }
    .footer-copy { font-size: 0.7rem; color: var(--muted); letter-spacing: 0.06em; }
    .footer-links { display: flex; gap: 1.5rem; }
    .footer-links a { font-size: 0.7rem; color: var(--muted); text-decoration: none; letter-spacing: 0.08em; text-transform: uppercase; transition: color 0.2s; }
    .footer-links a:hover { color: var(--blue); }

    /* ── SCROLL REVEAL ANIMATIONS ── */
    .reveal {
      opacity: 0; transform: translateY(40px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    .reveal-left {
      opacity: 0; transform: translateX(-50px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    .reveal-right {
      opacity: 0; transform: translateX(50px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    .reveal-scale {
      opacity: 0; transform: scale(0.88);
      transition: opacity 0.7s cubic-bezier(.16,1,.3,1), transform 0.7s cubic-bezier(.16,1,.3,1);
    }
    .reveal.in, .reveal-left.in, .reveal-right.in, .reveal-scale.in {
      opacity: 1; transform: none;
    }
    .d1{transition-delay:0.1s} .d2{transition-delay:0.18s} .d3{transition-delay:0.26s}
    .d4{transition-delay:0.34s} .d5{transition-delay:0.42s} .d6{transition-delay:0.5s}

    /* ── FAQ ── */
    .faq-section {
      padding: 8rem 3rem;
      border-top: 1px solid var(--border);
    }
    .faq-inner {
      max-width: 1200px; margin: 0 auto;
      display: grid; grid-template-columns: 1fr 1.6fr; gap: 6rem; align-items: start;
    }
    .faq-left { position: sticky; top: 8rem; }
    .faq-left p { font-size: 1.05rem; line-height: 1.8; color: var(--muted); margin-top: 1rem; }
    .faq-contact-hint {
      margin-top: 2rem;
      display: flex; align-items: center; gap: 0.75rem;
      font-size: 0.82rem; color: var(--muted);
      background: rgba(79,142,255,0.05);
      border: 1px solid rgba(79,142,255,0.15);
      border-radius: 8px; padding: 1rem 1.25rem;
    }
    html[data-theme="light"] .faq-contact-hint {
      background: rgba(37,99,235,0.05);
      border-color: rgba(37,99,235,0.2);
    }
    .faq-contact-hint span { color: var(--blue); font-weight: 600; }

    .faq-list { display: flex; flex-direction: column; gap: 0; }

    .faq-item {
      border-bottom: 1px solid var(--border);
      overflow: hidden;
      opacity: 1 !important;
      transform: none !important;
    }
    .faq-item:first-child { border-top: 1px solid var(--border); }

    .faq-question {
      width: 100%; background: transparent; border: none; cursor: pointer;
      display: flex; align-items: center; justify-content: space-between; gap: 1.5rem;
      padding: 1.6rem 0; text-align: left;
      transition: color 0.2s;
    }
    .faq-question:hover .faq-q-text { color: var(--blue); }
    .faq-q-text {
      font-size: 0.98rem; font-weight: 600; color: var(--text);
      line-height: 1.4; transition: color 0.2s;
    }
    .faq-icon {
      width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0;
      border: 1px solid var(--border);
      display: flex; align-items: center; justify-content: center;
      font-size: 1.1rem; color: var(--muted);
      transition: all 0.3s cubic-bezier(.16,1,.3,1);
      background: transparent;
    }
    .faq-item.open .faq-icon {
      background: linear-gradient(135deg, var(--blue2), var(--violet));
      border-color: transparent; color: #fff; transform: rotate(45deg);
    }
    .faq-item.open .faq-q-text { color: var(--blue); }

    .faq-answer {
      display: grid; grid-template-rows: 0fr;
      transition: grid-template-rows 0.4s cubic-bezier(.16,1,.3,1);
    }
    .faq-item.open .faq-answer { grid-template-rows: 1fr; }
    .faq-answer-inner { overflow: hidden; }
    .faq-answer-content {
      padding: 0 0 1.6rem 0;
      font-size: 0.96rem; color: var(--muted); line-height: 1.8;
    }
    .faq-answer-content strong { color: var(--text); }
    .faq-answer-content a { color: var(--blue); text-decoration: none; }
    .faq-answer-content a:hover { text-decoration: underline; }

    /* ── RESPONSIVE ── */
    @media (max-width: 900px) {
      nav { padding: 1rem 1.5rem; }
      .nav-links { display: none; }
      .hero { padding: 5.5rem 1.5rem 3.5rem; }
      .how-header, .whyus-grid { grid-template-columns: 1fr; gap: 2.5rem; }
      .how-steps { grid-template-columns: 1fr 1fr; }
      .agents-grid { grid-template-columns: 1fr; }
      .how, .agents-section, .whyus, .cta-wrap { padding: 5rem 1.5rem; }
      .cta-inner { grid-template-columns: 1fr; padding: 3rem 2rem; }
      .faq-inner { grid-template-columns: 1fr; gap: 3rem; }
      .faq-left { position: static; }
      .faq-section { padding: 5rem 1.5rem; }
      .numbers-grid { grid-template-columns: 1fr 1fr; }
    }
  `}</style>
);

// ─────────────────────────────────────────────────────────────────────────────
// AGENTS DATA
// ─────────────────────────────────────────────────────────────────────────────
const agentsData = [
  { icon:"⚖️", iconClass:"icon-blue",   cardClass:"ac-blue",   tag:"Jurídico & Fiscal",   tagClass:"tag-blue",
    title:"Reforma Tributária",
    desc:"Interpreta IBS, CBS e Imposto Seletivo em tempo real. Simula cenários de transição fiscal e mantém sua equipe sempre atualizada com as mudanças na legislação.",
    features:["Consultas sobre IBS e CBS","Simulação de alíquotas","Alertas de mudanças legais"] },
  { icon:"👥", iconClass:"icon-violet", cardClass:"ac-violet", tag:"RH & Gestão",          tagClass:"tag-violet",
    title:"Administrativo-RH",
    desc:"Automatiza triagem, onboarding, dúvidas de CLT e benefícios. Integra com seu HRIS e responde colaboradores 24/7 sem sobrecarregar o time.",
    features:["Triagem automática de candidatos","FAQ de CLT e benefícios","Onboarding guiado"] },
  { icon:"💊", iconClass:"icon-cyan",   cardClass:"ac-cyan",   tag:"Saúde & Varejo",       tagClass:"tag-cyan",
    title:"Agente Farmácia",
    desc:"Orienta sobre medicamentos, interações, dosagem e estoque. Alinhado à ANVISA, com escalada automática para farmacêutico quando necessário.",
    features:["Orientação sobre medicamentos","Verificação de interações","Integração com estoque"] },
  { icon:"🌱", iconClass:"icon-amber",  cardClass:"ac-amber",  tag:"Agronegócio",          tagClass:"tag-amber",
    title:"Agente Agro",
    desc:"Consultor agrícola inteligente para pragas, defensivos, manejo e legislação rural. Linguagem técnica e acessível para produtores e especialistas.",
    features:["Diagnóstico de pragas","Recomendações de manejo","Legislação rural"] },
  { icon:"📄", iconClass:"icon-blue",   cardClass:"ac-blue",   tag:"Documentos & Legal",   tagClass:"tag-blue",
    title:"Agente de Documentos",
    desc:"Analisa contratos, laudos, NF-e e escrituras. Detecta riscos, extrai dados e gera minutas automaticamente em segundos.",
    features:["Análise de contratos e NFs","Extração de dados estruturados","Geração de minutas"] },
  { icon:"📞", iconClass:"icon-violet", cardClass:"ac-violet", tag:"Atendimento",           tagClass:"tag-violet",
    title:"Agente CallCenter",
    desc:"Atende voz e chat com NLP avançado. Resolve nível 1 sem humano e transfere contexto completo quando necessário.",
    features:["Atendimento voz & chat 24/7","Resolução autônoma nível 1","Transferência com contexto"] },
];

// ─────────────────────────────────────────────────────────────────────────────
// FAQ DATA
// ─────────────────────────────────────────────────────────────────────────────
const faqData = [
  {
    q: "Quanto tempo leva para o meu agente entrar em operação?",
    a: "Na maioria dos casos, <strong>entre 48h e 5 dias úteis</strong> — dependendo da complexidade dos fluxos e do volume de documentos a serem processados. Projetos mais simples (FAQ + canal único) ficam prontos em até 72h após o onboarding.",
  },
  {
    q: "Preciso ter equipe de TI para implantar o agente?",
    a: "Não. Todo o processo de configuração, integração e manutenção é feito pelo nosso time. Você só precisa fornecer acesso aos canais e documentos desejados. Se quiser integrar via API ao seu sistema interno, nosso time técnico cuida disso junto com o seu.",
  },
  {
    q: "Em quais canais o agente consegue atender?",
    a: "<strong>WhatsApp Business, Telegram, Slack, Microsoft Teams, chat no site, e-mail e qualquer canal com API aberta.</strong> Para soluções de voz (CallCenter), utilizamos integração com plataformas de telefonia como Twilio e similares.",
  },
  {
    q: "O agente realmente entende o contexto do meu setor?",
    a: "Sim. Diferente de chatbots genéricos, cada agente é treinado com a base de conhecimento da sua empresa — manuais, FAQs, contratos, legislação vigente e procedimentos internos. O resultado é um agente que responde com a linguagem e precisão do seu negócio.",
  },
  {
    q: "O que acontece quando o agente não sabe responder?",
    a: "O agente é configurado com gatilhos de escalamento: quando detecta que a dúvida está fora do escopo ou envolve sensibilidade alta, ele transfere o atendimento para um humano — com todo o contexto da conversa preservado, sem o cliente precisar repetir nada.",
  },
  {
    q: "Meus dados ficam seguros? Como funciona a privacidade?",
    a: "Todos os dados são tratados conforme a <strong>LGPD</strong>. Utilizamos infraestrutura hospedada no Brasil, com criptografia em trânsito e em repouso. Seus documentos e históricos de conversa não são compartilhados com terceiros nem usados para treinar modelos externos.",
  },
  {
    q: "Posso ter mais de um agente para áreas diferentes da empresa?",
    a: "Sim! Muitos clientes optam por múltiplos agentes especializados — por exemplo, um para RH, um para financeiro e um para atendimento ao cliente — cada um com base de conhecimento e permissões distintas. Consulte nossos planos corporativos.",
  },
  {
    q: "Existe um período de teste ou demonstração gratuita?",
    a: "Oferecemos uma <strong>demonstração gratuita personalizada</strong>: montamos um agente funcional com dados do seu setor e apresentamos ao vivo. Assim você vê o resultado real antes de qualquer compromisso comercial.",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// FAQ ITEM COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const FaqItem = ({ q, a, index }: { q: string; a: string; index: number }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className={`faq-item${open ? " open" : ""}`}>
      <button className="faq-question" onClick={() => setOpen(o => !o)}>
        <span className="faq-q-text">{q}</span>
        <span className="faq-icon">+</span>
      </button>
      <div className="faq-answer">
        <div className="faq-answer-inner">
          <div className="faq-answer-content" dangerouslySetInnerHTML={{ __html: a }} />
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// HERO CHAT SCENARIOS
// ─────────────────────────────────────────────────────────────────────────────
const chatScenarios = [
  {
    sector: "E-commerce", icon: "🛒", color: "#4f8eff",
    messages: [
      { from: "user", text: "Preciso verificar o status do pedido #1234 e remarcar a entrega para amanhã. É possível?" },
      { from: "ai",   text: "Pedido #1234 verificado! Entrega remarcada para amanhã (12/05) entre 14h e 18h. Você receberá o link de rastreamento atualizado via WhatsApp." },
    ],
  },
  {
    sector: "RH & Gestão", icon: "👥", color: "#a78bfa",
    messages: [
      { from: "user", text: "Quantos dias de férias ainda tenho disponíveis este ano? Preciso planejar." },
      { from: "ai",   text: "Você tem 18 dias disponíveis, com vencimento em outubro/2025. Posso abrir a solicitação agora — é só me informar as datas preferidas." },
    ],
  },
  {
    sector: "Jurídico & Fiscal", icon: "⚖️", color: "#22d3ee",
    messages: [
      { from: "user", text: "A cláusula 7.3 permite rescisão sem multa em caso de inadimplência acima de 60 dias?" },
      { from: "ai",   text: "Sim. A cláusula 7.3 prevê rescisão sem ônus após 60 dias, com notificação extrajudicial de 15 dias de antecedência. Posso gerar a minuta agora." },
    ],
  },
  {
    sector: "Farmácia & Saúde", icon: "💊", color: "#4f8eff",
    messages: [
      { from: "user", text: "Paciente usa losartana 50mg e quer iniciar ibuprofeno. Existe alguma interação relevante?" },
      { from: "ai",   text: "Atenção: ibuprofeno pode reduzir o efeito da losartana e aumentar risco renal. Recomendo paracetamol como alternativa e notificar o prescritor." },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// HERO CHAT WIDGET
// ─────────────────────────────────────────────────────────────────────────────
const HeroChatWidget = ({ isLight }: { isLight: boolean }) => {
  const [idx, setIdx]       = useState(0);
  const [visible, setVisible] = useState<string[]>([]);
  const [phase, setPhase]   = useState("idle");
  const [fading, setFading] = useState(false);
  const sc = chatScenarios[idx];

  useEffect(() => {
    setVisible([]); setPhase("idle"); setFading(false);
    const t1 = setTimeout(() => { setVisible(["user"]); setPhase("typing"); }, 500);
    const t2 = setTimeout(() => { setPhase("ai"); setVisible(["user", "ai"]); }, 2400);
    const t3 = setTimeout(() => setFading(true), 6800);
    const t4 = setTimeout(() => setIdx(i => (i + 1) % chatScenarios.length), 7500);
    return () => [t1, t2, t3, t4].forEach(clearTimeout);
  }, [idx]);

  // Theme-aware color tokens
  const widgetBg      = isLight ? "rgba(255,255,255,0.95)" : "rgba(11,14,24,0.88)";
  const headerSubBg   = isLight ? "rgba(240,244,255,0.6)" : "rgba(255,255,255,0.02)";
  const userBubbleBg  = isLight ? "rgba(37,99,235,0.08)" : "rgba(37,99,235,0.14)";
  const userBubbleBdr = isLight ? "rgba(37,99,235,0.25)" : "rgba(37,99,235,0.28)";
  const userBubbleClr = isLight ? "#1e3a8a" : "#c8d0e8";
  const aiBubbleClr   = isLight ? "#1e293b" : "#d0d8f0";

  return (
    <div style={{
      background: widgetBg,
      backdropFilter: "blur(28px) saturate(180%)",
      border: `1px solid ${sc.color}40`,
      borderRadius: 20, width: "100%", maxWidth: 420,
      boxShadow: isLight
        ? `0 0 0 1px ${sc.color}18, 0 28px 72px rgba(0,0,0,0.12), 0 0 80px ${sc.color}10`
        : `0 0 0 1px ${sc.color}18, 0 28px 72px rgba(0,0,0,0.65), 0 0 100px ${sc.color}12`,
      opacity: fading ? 0 : 1,
      transform: fading ? "translateY(10px) scale(0.97)" : "translateY(0) scale(1)",
      transition: "opacity 0.6s ease, transform 0.6s ease",
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", gap:10, padding:"16px 20px", borderBottom:`1px solid ${sc.color}20`, background: headerSubBg }}>
        <div style={{ width:38, height:38, borderRadius:11, background:"linear-gradient(135deg,#2563eb,#a78bfa)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1.05rem", boxShadow:`0 0 18px ${sc.color}50`, flexShrink:0 }}>
          {sc.icon}
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:"0.83rem", fontWeight:600, color:"var(--text)", letterSpacing:"0.02em" }}>Assistente IA</div>
          <div style={{ fontSize:"0.69rem", color:"var(--muted)", fontFamily:"monospace", letterSpacing:"0.04em" }}>{sc.sector}</div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
          <div style={{ width:7, height:7, borderRadius:"50%", background:"var(--cyan)", boxShadow:"0 0 8px var(--cyan)", animation:"chatBlink 2s ease-in-out infinite" }} />
          <span style={{ fontSize:"0.69rem", color:"var(--cyan)", fontFamily:"monospace", letterSpacing:"0.05em" }}>Online</span>
        </div>
      </div>

      {/* Messages */}
      <div style={{ padding:"20px 16px", minHeight:230, display:"flex", flexDirection:"column", gap:12 }}>
        <div style={{ display:"flex", justifyContent:"flex-end", opacity:visible.includes("user")?1:0, transform:visible.includes("user")?"translateY(0)":"translateY(14px)", transition:"opacity 0.5s ease,transform 0.5s ease" }}>
          <div style={{ background:userBubbleBg, border:`1px solid ${userBubbleBdr}`, borderRadius:"14px 14px 4px 14px", padding:"11px 15px", maxWidth:"80%", fontSize:"0.81rem", color:userBubbleClr, lineHeight:1.65 }}>
            {sc.messages[0].text}
          </div>
        </div>

        {phase === "typing" && (
          <div style={{ display:"flex", justifyContent:"flex-start" }}>
            <div style={{ background:isLight?"rgba(37,99,235,0.06)":"rgba(79,142,255,0.08)", border:`1px solid ${isLight?"rgba(37,99,235,0.18)":"rgba(79,142,255,0.15)"}`, borderRadius:"14px 14px 14px 4px", padding:"12px 18px", display:"flex", gap:5, alignItems:"center" }}>
              {[0,1,2].map(i => (
                <div key={i} style={{ width:7, height:7, borderRadius:"50%", background:sc.color, animation:"typingDot 1.2s ease-in-out infinite", animationDelay:`${i*0.2}s` }} />
              ))}
            </div>
          </div>
        )}

        <div style={{ display:"flex", justifyContent:"flex-start", opacity:visible.includes("ai")?1:0, transform:visible.includes("ai")?"translateY(0)":"translateY(14px)", transition:"opacity 0.55s ease,transform 0.55s ease" }}>
          <div style={{ background:`linear-gradient(135deg,${sc.color}16,${sc.color}07)`, border:`1px solid ${sc.color}2e`, borderRadius:"14px 14px 14px 4px", padding:"11px 15px", maxWidth:"84%", fontSize:"0.81rem", color:aiBubbleClr, lineHeight:1.68 }}>
            {sc.messages[1].text}
          </div>
        </div>
      </div>

      {/* Progress dots */}
      <div style={{ display:"flex", justifyContent:"center", gap:6, paddingBottom:18 }}>
        {chatScenarios.map((s, i) => (
          <div key={i} style={{ width:i===idx?20:6, height:6, borderRadius:3, background:i===idx?sc.color:isLight?"rgba(15,23,42,0.18)":"rgba(100,116,139,0.3)", transition:"all 0.45s ease" }} />
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const Index = () => {
  const { theme, toggleTheme } = usePageTheme();
  const isLight = theme === "light";

  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [floatBottom, setFloatBottom] = useState(32);

  useEffect(() => {
    const GAP = 16;
    const BTN_H = 52;

    const onScroll = () => {
      const s   = window.scrollY;
      const max = document.body.scrollHeight - window.innerHeight;
      setScrolled(s > 40);
      setProgress(max > 0 ? (s / max) * 100 : 0);

      const footer = document.querySelector("footer");
      if (footer) {
        const footerTop = footer.getBoundingClientRect().top;
        const spaceBelow = window.innerHeight - footerTop;
        if (spaceBelow > 0) {
          setFloatBottom(spaceBelow + GAP);
        } else {
          setFloatBottom(32);
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const revealClasses = [".reveal", ".reveal-left", ".reveal-right", ".reveal-scale"];
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("in"); }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealClasses.forEach(sel => document.querySelectorAll(sel).forEach(el => observer.observe(el)));

    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  // Sync body background color with theme
  useEffect(() => {
    document.body.style.backgroundColor = isLight ? "#f0f4ff" : "#07090f";
    return () => { document.body.style.backgroundColor = ""; };
  }, [isLight]);

  const goToAuth = () => (window.location.href = "/auth");

  // Theme-aware metric card styles
  const metricCardStyle = (accentRgb: string) => ({
    background: isLight ? "rgba(255,255,255,0.88)" : "rgba(11,14,24,0.82)",
    backdropFilter: "blur(20px)",
    border: `1px solid rgba(${accentRgb},0.22)`,
    borderRadius: 12,
    padding: "11px 18px",
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 14,
    boxShadow: isLight
      ? `0 4px 16px rgba(0,0,0,0.08), 0 0 0 1px rgba(${accentRgb},0.08)`
      : `0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(${accentRgb},0.08)`,
    transition: "border-color 0.25s, box-shadow 0.25s",
    cursor: "default" as const,
  });

  return (
    <>
      <GlobalStyles />
      <NeuralCanvas isLight={isLight} />

      {/* ── Scroll progress bar ── */}
      <div className="progress-bar" style={{ width: `${progress}%` }} />

      <div id="page">

        {/* ── NAV ── */}
        <nav className={scrolled ? "scrolled" : ""}>
          <a href="/" className="nav-logo">
            <div className="logo-icon">✦</div>
            SensoriAI
          </a>
          <div className="nav-links">
            <a href="#how">Como Funciona</a>
            <a href="#agents">Agentes</a>
            <a href="#whyus">Por Que Nós</a>
            <a href="#faq">FAQ</a>
          </div>
          <div className="nav-right">
            <button
              className="theme-toggle"
              onClick={toggleTheme}
              title={isLight ? "Mudar para tema escuro" : "Mudar para tema claro"}
              aria-label="Alternar tema"
            >
              {isLight ? "🌙" : "☀️"}
            </button>
            <a href="/auth" className="nav-contact">Teste Grátis</a>
          </div>
        </nav>

        {/* ── HERO ── */}
        <section className="hero">
          <div className="hero-inner">
            {/* LEFT — copy */}
            <div>
              <div className="hero-eyebrow">
                <span className="blink-dot" />
                Agentes de IA Personalizados
              </div>
              <h1 className="hero-title">
                IA QUE<br />
                <span className="hl">TRABALHA</span><br />
                PELO SEU<br />
                <span className="hl">NEGÓCIO</span>
              </h1>
              <p className="hero-desc">
                Criamos agentes de inteligência artificial sob medida para cada setor —
                integrados ao seu fluxo de trabalho, disponíveis 24/7, sem código nem
                infraestrutura complexa.
              </p>
              <div className="hero-actions">
                <button className="btn-pulse" onClick={goToAuth}>
                  Quero um Agente para Minha Empresa
                </button>
                <button className="btn-ghost"
                  onClick={() => document.getElementById("agents")?.scrollIntoView({ behavior: "smooth" })}>
                  Conhecer os Agentes ↓
                </button>
              </div>
              <div className="hero-stats">
                <div>
                  <div className="stat-num">7<span>+</span></div>
                  <div className="stat-label">Agentes especializados</div>
                </div>
                <div>
                  <div className="stat-num">24<span>/7</span></div>
                  <div className="stat-label">Disponibilidade total</div>
                </div>
                <div>
                  <div className="stat-num">72<span>h</span></div>
                  <div className="stat-label">Para ir ao ar</div>
                </div>
              </div>
            </div>

            {/* RIGHT — animated chat widget + metric cards */}
            <div className="hero-chat-col" style={{ display:"flex", flexDirection:"column", gap:"14px", justifyContent:"center", alignItems:"flex-start", animation:"fadeUp 0.9s 0.6s both" }}>
              <div style={{ position:"relative", width:"100%", maxWidth:420 }}>
                <div style={{ position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)", width:460, height:460, background:`radial-gradient(ellipse, rgba(79,142,255,${isLight?"0.07":"0.1"}) 0%, transparent 70%)`, borderRadius:"50%", pointerEvents:"none", zIndex:0 }} />
                <div style={{ position:"relative", zIndex:1 }}>
                  <HeroChatWidget isLight={isLight} />
                </div>
              </div>

              {/* Metric cards */}
              <div style={{ display:"flex", flexDirection:"column", gap:"10px", width:"100%", maxWidth:420, animation:"fadeUp 0.8s 1s both" }}>

                {/* Card 1 — Receita */}
                <div
                  style={metricCardStyle("79,142,255")}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor="rgba(79,142,255,0.5)"; (e.currentTarget as HTMLDivElement).style.boxShadow=`0 12px 40px rgba(79,142,255,${isLight?"0.1":"0.15"}), 0 0 0 1px rgba(79,142,255,0.2)`; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor="rgba(79,142,255,0.22)"; (e.currentTarget as HTMLDivElement).style.boxShadow=isLight?"0 4px 16px rgba(0,0,0,0.08), 0 0 0 1px rgba(79,142,255,0.08)":"0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(79,142,255,0.08)"; }}
                >
                  <div style={{ width:36, height:36, borderRadius:9, background:"rgba(79,142,255,0.12)", border:"1px solid rgba(79,142,255,0.2)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1.1rem", flexShrink:0 }}>
                    📈
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:"'DM Mono',monospace", fontSize:"0.6rem", letterSpacing:"0.12em", textTransform:"uppercase", color:"var(--muted)", marginBottom:2 }}>
                      Aumento de Receita
                    </div>
                    <div style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:"1.4rem", lineHeight:1, color:"var(--text)", letterSpacing:"0.03em" }}>
                      +25% <span style={{ fontFamily:"'Outfit',sans-serif", fontSize:"0.72rem", color:"var(--muted)", fontWeight:400, letterSpacing:0 }}>Últimos 30 dias</span>
                    </div>
                  </div>
                </div>

                {/* Card 2 — Satisfação */}
                <div
                  style={metricCardStyle("167,139,250")}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor="rgba(167,139,250,0.5)"; (e.currentTarget as HTMLDivElement).style.boxShadow=`0 12px 40px rgba(167,139,250,${isLight?"0.1":"0.15"}), 0 0 0 1px rgba(167,139,250,0.2)`; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor="rgba(167,139,250,0.22)"; (e.currentTarget as HTMLDivElement).style.boxShadow=isLight?"0 4px 16px rgba(0,0,0,0.08), 0 0 0 1px rgba(167,139,250,0.08)":"0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(167,139,250,0.08)"; }}
                >
                  <div style={{ width:36, height:36, borderRadius:9, background:"rgba(167,139,250,0.12)", border:"1px solid rgba(167,139,250,0.2)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1.1rem", flexShrink:0 }}>
                    ⭐
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:"'DM Mono',monospace", fontSize:"0.6rem", letterSpacing:"0.12em", textTransform:"uppercase", color:"var(--muted)", marginBottom:2 }}>
                      Satisfação de Clientes
                    </div>
                    <div style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:"1.4rem", lineHeight:1, color:"var(--text)", letterSpacing:"0.03em" }}>
                      98% <span style={{ fontFamily:"'Outfit',sans-serif", fontSize:"0.72rem", color:"var(--muted)", fontWeight:400, letterSpacing:0 }}>Usuários finais</span>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section className="how glass" id="how">
          <div className="container">
            <div className="how-header">
              <div>
                <div className="section-label reveal">Como Funciona</div>
                <h2 className="section-title reveal d1">
                  DO BRIEFING<br />
                  <span className="grad">AO AGENTE</span><br />
                  <span className="dim">EM DIAS</span>
                </h2>
              </div>
              <p className="how-desc reveal-right d2">
                Nosso processo é simples: entendemos a necessidade do seu negócio,
                construímos o agente com base de conhecimento personalizada, integramos
                aos seus sistemas e entregamos pronto para uso — sem equipe de TI, sem meses de espera.
              </p>
            </div>
            <div className="how-steps">
              {[
                { num: "01", title: "Diagnóstico",  desc: "Mapeamos os processos a automatizar e definimos o escopo com sua equipe." },
                { num: "02", title: "Treinamento",  desc: "Alimentamos o agente com documentos, FAQs e procedimentos da sua empresa." },
                { num: "03", title: "Integração",   desc: "Conectamos ao WhatsApp, CRM, ERP ou qualquer canal via API em dias." },
                { num: "04", title: "Ativação",     desc: "O agente entra em produção monitorado. Melhoria contínua garantida." },
              ].map((s, i) => (
                <div key={i} className={`how-step reveal d${i + 1}`}>
                  <div className="how-step-num">{s.num}</div>
                  <div className="how-step-title">{s.title}</div>
                  <div className="how-step-desc">{s.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── AGENTS ── */}
        <section className="agents-section" id="agents">
          <div className="container">
            <div className="agents-header">
              <div className="section-label reveal">Agentes Disponíveis</div>
              <h2 className="section-title reveal d1">
                UM AGENTE<br />
                <span className="grad">PARA CADA</span><br />
                <span className="dim">DESAFIO</span>
              </h2>
              <p className="reveal d2">
                Cada agente é treinado para um setor específico com linguagem,
                base de conhecimento e fluxos de decisão adequados ao seu contexto.
              </p>
            </div>
            <div className="agents-grid">
              {agentsData.map((a, i) => (
                <div key={i} className={`agent-card ${a.cardClass} reveal-scale d${(i % 3) + 1}`}>
                  <div className={`agent-icon ${a.iconClass}`}>{a.icon}</div>
                  <div className={`agent-tag ${a.tagClass}`}>{a.tag}</div>
                  <div className="agent-title">{a.title}</div>
                  <p className="agent-desc">{a.desc}</p>
                  <div className="agent-features">
                    {a.features.map((f, j) => <div key={j} className="agent-feat">{f}</div>)}
                  </div>
                </div>
              ))}
              <div className="agent-card special reveal d2">
                <div className="special-plus">+</div>
                <div className="special-title">Agente Personalizado para o Seu Negócio</div>
                <p className="special-desc">
                  Não encontrou seu setor? Construímos agentes sob medida para qualquer
                  vertical — varejo, logística, educação, saúde e mais.
                  Receba uma proposta em 24 horas.
                </p>
                <div style={{ marginTop: "1.5rem", display: "flex", justifyContent: "center" }}>
                  <button className="btn-primary" onClick={goToAuth}>
                    Solicitar Agente Customizado
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── WHY US ── */}
        <section className="whyus glass" id="whyus">
          <div className="container">
            <div className="whyus-grid">
              <div>
                <div className="section-label reveal">Por Que a SensoriAI</div>
                <h2 className="section-title reveal d1">
                  MAIS QUE<br />
                  <span className="dim">UM</span><br />
                  <span className="grad">CHATBOT</span>
                </h2>
                <div className="feature-list">
                  {[
                    { icon:"🎯", title:"Especialização setorial real",   desc:"Cada agente treinado com legislação, terminologia e processos do setor — não prompt genérico." },
                    { icon:"🔗", title:"Integração com qualquer sistema", desc:"WhatsApp, Slack, Teams, CRM, ERP — conectamos onde o time já trabalha." },
                    { icon:"🧠", title:"Aprende com o uso",               desc:"Feedback loop contínuo: o agente melhora a cada interação com seu time." },
                    { icon:"🔒", title:"Segurança e privacidade",          desc:"Dados conforme LGPD. Hosting no Brasil, sem compartilhamento com terceiros." },
                    { icon:"📊", title:"Dashboard de performance",        desc:"Volume, taxa de resolução, escalamentos e ROI em tempo real." },
                  ].map((f, i) => (
                    <div key={i} className={`feature-item reveal-left d${i + 1}`}>
                      <div className="feat-icon">{f.icon}</div>
                      <div>
                        <div className="feat-title">{f.title}</div>
                        <div className="feat-desc">{f.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="whyus-right">
                <div className="numbers-grid reveal-right d1">
                  {[
                    { target: 85, suffix:"%",  label:"Redução de atendimentos manuais" },
                    { target: 72, suffix:"h",  label:"Tempo médio para go-live" },
                    { target: 24, suffix:"/7", label:"Disponibilidade sem custo extra" },
                    { target: 98, suffix:"%",  label:"Satisfação dos usuários finais" },
                  ].map((n, i) => (
                    <div key={i} className="number-cell">
                      <div className="number-val">
                        <Counter target={n.target} suffix={n.suffix} />
                      </div>
                      <div className="number-label">{n.label}</div>
                    </div>
                  ))}
                </div>

                <div className="quote-card reveal-right d3">
                  <div className="stars">{[...Array(5)].map((_,i) => <span key={i} className="star">★</span>)}</div>
                  <blockquote className="quote-text">
                    "O agente de RH reduziu em <em>80%</em> as dúvidas repetitivas que travavam nossa equipe. Implantamos em três dias e já responde mais de 400 perguntas por semana."
                  </blockquote>
                  <div className="quote-person">
                    <div className="quote-avatar">MC</div>
                    <div>
                      <div className="quote-name">Marina Carvalho</div>
                      <div className="quote-role">Head de RH · Grupo Alvorada · 1.200 funcionários</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="faq-section glass" id="faq">
          <div className="faq-inner">
            <div className="faq-left">
              <div className="section-label reveal">FAQ</div>
              <h2 className="section-title reveal d1">
                PERGUNTAS<br />
                <span className="grad">FREQUENTES</span>
              </h2>
              <p className="reveal d2">
                Tire suas principais dúvidas sobre como funcionam nossos agentes,
                prazos, integrações e segurança dos dados.
              </p>
              <div className="faq-contact-hint reveal d3">
                💬 Não encontrou o que procura?{" "}
                <span>Fale conosco</span> — respondemos em até 24h.
              </div>
            </div>

            <div className="faq-list">
              {faqData.map((item, i) => (
                <FaqItem key={i} q={item.q} a={item.a} index={i} />
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <div className="cta-wrap">
          <div className="cta-inner reveal-scale">
            <div className="cta-glow" />
            <div>
              <h2 className="cta-title">
                SEU NEGÓCIO<br />
                <span className="grad">MERECE IA</span><br />
                QUE FUNCIONA
              </h2>
              <p className="cta-desc">
                Agende uma demonstração gratuita. Mostramos um agente rodando ao vivo
                no seu setor — sem custo e sem compromisso.
              </p>
            </div>
            <div className="cta-actions">
              <button className="btn-primary" style={{ textAlign:"center" }} onClick={goToAuth}>
                Agendar Demonstração
              </button>
              <button className="btn-ghost" style={{ textAlign:"center" }}
                onClick={() => document.getElementById("agents")?.scrollIntoView({ behavior:"smooth" })}>
                Ver Todos os Agentes
              </button>
              <p className="cta-note">Sem compromisso · Resposta em até 24h</p>
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <footer>
          <div className="footer-logo">SensoriAI · Agentes de IA</div>
          <div className="footer-copy">© 2025 SensoriAI. Todos os direitos reservados.</div>
          <div className="footer-links">
            <a href="#">Privacidade</a>
            <a href="#">Termos</a>
            <a href="#">Contato</a>
          </div>
        </footer>

        {/* ── FLOATING CONTACT ── */}
        <button
          className="float-contact"
          style={{ bottom: `${floatBottom}px` }}
          onClick={() => window.open("https://wa.me/5511999999999", "_blank")}
        >
          <span className="float-icon">💬</span>
          Fale Conosco
        </button>

      </div>
    </>
  );
};

export default Index;
