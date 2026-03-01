import { useEffect, useRef, useState, useCallback } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// NEURAL NETWORK CANVAS BACKGROUND
// ─────────────────────────────────────────────────────────────────────────────
const NeuralCanvas = () => {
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

    // Spawn nodes
    const spawn = () => {
      const count = Math.min(Math.floor((canvas.width * canvas.height) / 14000), 90);
      nodesRef.current = Array.from({ length: count }, () => ({
        x:  Math.random() * canvas.width,
        y:  Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r:  Math.random() * 2 + 1,
        // color cycling
        hue: Math.random() * 60 + 200, // 200-260: blue to violet
        phase: Math.random() * Math.PI * 2,
      }));
    };
    spawn();

    let t = 0;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      t += 0.008;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // ── Background orbs ──
      [
        { x: 0.15, y: 0.2,  r: 0.30, h: 220, a: 0.07 },
        { x: 0.82, y: 0.25, r: 0.28, h: 250, a: 0.06 },
        { x: 0.50, y: 0.65, r: 0.26, h: 270, a: 0.05 },
        { x: 0.10, y: 0.75, r: 0.22, h: 200, a: 0.055 },
        { x: 0.90, y: 0.80, r: 0.24, h: 240, a: 0.06 },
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

      nodes.forEach(n => {
        // Gentle mouse repulsion
        const dx = n.x - mouse.x;
        const dy = n.y - mouse.y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 120 && d > 0) {
          const force = (120 - d) / 120 * 0.3;
          n.vx += (dx / d) * force;
          n.vy += (dy / d) * force;
        }
        // Dampen
        n.vx *= 0.98; n.vy *= 0.98;
        n.x  += n.vx; n.y  += n.vy;
        // Bounce
        if (n.x < 0 || n.x > canvas.width)  n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        n.x = Math.max(0, Math.min(canvas.width,  n.x));
        n.y = Math.max(0, Math.min(canvas.height, n.y));
        n.phase += 0.02;

        // Draw node
        const alpha = 0.5 + 0.3 * Math.sin(n.phase);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${n.hue},85%,75%,${alpha})`;
        ctx.fill();
      });

      // ── Connection lines ──
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx   = nodes[i].x - nodes[j].x;
          const dy   = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < MAX_CONN) {
            const a   = (1 - dist / MAX_CONN) * 0.22;
            const hue = (nodes[i].hue + nodes[j].hue) / 2;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `hsla(${hue},80%,70%,${a})`;
            ctx.lineWidth   = 0.7;
            ctx.stroke();
          }
        }
      }

      // ── Floating data glyphs ──
      const glyphs = ["01","10","AI",">>","{}","//","λ","∑","∞","→"];
      if (Math.floor(t * 7.5) % 60 === 0) {
        // drawn once, not stored — just a flicker effect via ctx globalAlpha
      }
      ctx.font = "10px 'DM Mono', monospace";
      ctx.fillStyle = "rgba(79,142,255,0.07)";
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
  }, []);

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
    :root {
      --black:  #07090f; --deep:   #0b0e18; --surface: #0f1420;
      --card:   #131929; --border: #1c2438;
      --blue:   #4f8eff; --blue2:  #2563eb; --violet: #a78bfa;
      --cyan:   #22d3ee; --amber:  #f59e0b;
      --text:   #e8eaf2; --muted:  #64748b; --subtle: #1e2a40;
    }
    html { scroll-behavior: smooth; }
    body { background: var(--black); color: var(--text); font-family: 'Outfit', sans-serif; overflow-x: hidden; }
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

    /* ── NAV ── */
    nav {
      position: fixed; top: 0; left: 0; right: 0; z-index: 200;
      display: flex; align-items: center; justify-content: space-between;
      padding: 1.25rem 3rem;
      transition: background 0.4s, border-color 0.4s, backdrop-filter 0.4s;
      border-bottom: 1px solid transparent;
    }
    nav.scrolled {
      background: rgba(7,9,15,0.88);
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
    .hero-inner { max-width: 820px; margin: 0 auto; width: 100%; }

    .hero-eyebrow {
      display: inline-flex; align-items: center; gap: 0.5rem;
      font-family: 'DM Mono', monospace; font-size: 0.68rem;
      letter-spacing: 0.15em; text-transform: uppercase; color: var(--cyan);
      background: rgba(34,211,238,0.06); border: 1px solid rgba(34,211,238,0.2);
      padding: 0.35rem 0.85rem; border-radius: 20px; margin-bottom: 1.5rem;
      animation: fadeUp 0.8s 0.2s both;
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

    /* Highlighted words — gradient text */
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
      background: rgba(15,20,32,0.92);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(79,142,255,0.25);
      border-radius: 50px;
      padding: 0.65rem 1.25rem 0.65rem 0.9rem;
      font-family: 'DM Mono', monospace; font-size: 0.72rem;
      letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--text); text-decoration: none;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(79,142,255,0.1);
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
      font-size: 1.05rem; line-height: 1.8; color: var(--muted); max-width: 520px;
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
      background: rgba(7,9,15,0.6);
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
    .how-desc { font-size: 1rem; line-height: 1.8; color: var(--muted); }
    .how-steps {
      display: grid; grid-template-columns: repeat(4, 1fr);
      gap: 1.5px; background: var(--border); border-radius: 6px; overflow: hidden;
    }
    .how-step {
      background: rgba(15,20,32,0.85); backdrop-filter: blur(8px);
      padding: 2.25rem 1.75rem; transition: background 0.25s;
    }
    .how-step:hover { background: rgba(19,25,41,0.95); }
    .how-step-num {
      font-family: 'Bebas Neue', sans-serif; font-size: 3rem; line-height: 1;
      color: var(--subtle); margin-bottom: 1rem; transition: color 0.25s;
    }
    .how-step:hover .how-step-num { color: var(--blue); }
    .how-step-title { font-size: 0.95rem; font-weight: 600; color: var(--text); margin-bottom: 0.6rem; }
    .how-step-desc  { font-size: 0.82rem; color: var(--muted); line-height: 1.7; }

    /* ── AGENTS ── */
    .agents-section { padding: 8rem 3rem; }
    .agents-header { text-align: center; margin-bottom: 4rem; }
    .agents-header .section-label { justify-content: center; }
    .agents-header .section-label::before { display: none; }
    .agents-header p { font-size: 1rem; color: var(--muted); max-width: 500px; margin: 0 auto; line-height: 1.75; }
    .agents-grid {
      display: grid; grid-template-columns: repeat(3, 1fr);
      gap: 1.5px; background: var(--border); border-radius: 8px; overflow: hidden;
    }
    .agent-card {
      background: rgba(15,20,32,0.85); backdrop-filter: blur(8px);
      padding: 2.5rem; position: relative; overflow: hidden; transition: background 0.25s;
    }
    .agent-card:hover { background: rgba(19,25,41,0.98); }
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
    .agent-tag { font-family: 'DM Mono', monospace; font-size: 0.6rem; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.6rem; }
    .tag-blue{color:var(--blue)} .tag-violet{color:var(--violet)} .tag-cyan{color:var(--cyan)} .tag-amber{color:var(--amber)}
    .agent-title { font-family: 'DM Serif Display', serif; font-size: 1.5rem; color: var(--text); margin-bottom: 0.75rem; line-height: 1.2; }
    .agent-desc  { font-size: 0.85rem; color: var(--muted); line-height: 1.75; margin-bottom: 1.5rem; }
    .agent-features { display: flex; flex-direction: column; gap: 0.4rem; }
    .agent-feat { display: flex; align-items: center; gap: 0.5rem; font-size: 0.78rem; color: var(--muted); }
    .agent-feat::before { content: '→'; font-size: 0.7rem; color: var(--blue); }
    .agent-card.special {
      background: linear-gradient(135deg, rgba(79,142,255,0.06), rgba(167,139,250,0.06));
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
    .special-desc  { font-size: 0.82rem; color: var(--muted); line-height: 1.65; max-width: 520px; margin: 0 auto; }

    /* ── WHY US ── */
    .whyus { padding: 8rem 3rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
    .whyus-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5rem; align-items: start; }
    .feature-list { display: flex; flex-direction: column; }
    .feature-item {
      background: rgba(15,20,32,0.85); backdrop-filter: blur(6px);
      padding: 1.5rem 1.75rem; display: flex; align-items: flex-start; gap: 1rem;
      border: 1px solid var(--border); margin-bottom: -1px;
      transition: background 0.2s, border-color 0.2s; position: relative;
    }
    .feature-item:first-child { border-radius: 6px 6px 0 0; }
    .feature-item:last-child  { border-radius: 0 0 6px 6px; }
    .feature-item:hover { background: rgba(19,25,41,0.98); border-color: var(--blue); z-index: 1; }
    .feat-icon  { font-size: 1.2rem; margin-top: 0.1rem; }
    .feat-title { font-size: 0.9rem; font-weight: 600; color: var(--text); margin-bottom: 0.2rem; }
    .feat-desc  { font-size: 0.8rem; color: var(--muted); line-height: 1.65; }
    .whyus-right { display: flex; flex-direction: column; gap: 2rem; }
    .numbers-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 1.5px;
      background: var(--border); border-radius: 6px; overflow: hidden;
    }
    .number-cell {
      background: rgba(15,20,32,0.85); backdrop-filter: blur(8px);
      padding: 2rem; transition: background 0.2s;
    }
    .number-cell:hover { background: rgba(19,25,41,0.98); }
    .number-val {
      font-family: 'Bebas Neue', sans-serif; font-size: 3rem; line-height: 1;
      background: linear-gradient(135deg, var(--blue), var(--violet));
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .number-label { font-size: 0.72rem; color: var(--muted); margin-top: 0.35rem; letter-spacing: 0.06em; }
    .quote-card {
      background: rgba(15,20,32,0.85); backdrop-filter: blur(8px);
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
      background: rgba(15,20,32,0.85); backdrop-filter: blur(12px);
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
    .cta-desc { font-size: 1rem; color: var(--muted); line-height: 1.75; max-width: 460px; }
    .cta-actions { display: flex; flex-direction: column; gap: 0.9rem; min-width: 210px; }
    .cta-note { font-size: 0.68rem; color: var(--muted); text-align: center; letter-spacing: 0.04em; }

    /* ── FOOTER ── */
    footer {
      border-top: 1px solid var(--border); padding: 2.5rem 3rem;
      display: flex; align-items: center; justify-content: space-between;
      background: rgba(7,9,15,0.7); backdrop-filter: blur(8px);
    }
    .footer-logo { font-family: 'Bebas Neue', sans-serif; font-size: 1.1rem; letter-spacing: 0.06em; color: var(--muted); }
    .footer-copy { font-size: 0.7rem; color: var(--subtle); letter-spacing: 0.06em; }
    .footer-links { display: flex; gap: 1.5rem; }
    .footer-links a { font-size: 0.7rem; color: var(--muted); text-decoration: none; letter-spacing: 0.08em; text-transform: uppercase; transition: color 0.2s; }
    .footer-links a:hover { color: var(--blue); }

    /* ── SCROLL REVEAL ANIMATIONS ── */
    /* Fade up */
    .reveal {
      opacity: 0; transform: translateY(40px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    /* From left */
    .reveal-left {
      opacity: 0; transform: translateX(-50px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    /* From right */
    .reveal-right {
      opacity: 0; transform: translateX(50px);
      transition: opacity 0.75s cubic-bezier(.16,1,.3,1), transform 0.75s cubic-bezier(.16,1,.3,1);
    }
    /* Scale in */
    .reveal-scale {
      opacity: 0; transform: scale(0.88);
      transition: opacity 0.7s cubic-bezier(.16,1,.3,1), transform 0.7s cubic-bezier(.16,1,.3,1);
    }
    .reveal.in, .reveal-left.in, .reveal-right.in, .reveal-scale.in {
      opacity: 1; transform: none;
    }
    /* Stagger delays */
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
    .faq-left p { font-size: 1rem; line-height: 1.8; color: var(--muted); margin-top: 1rem; }
    .faq-contact-hint {
      margin-top: 2rem;
      display: flex; align-items: center; gap: 0.75rem;
      font-size: 0.82rem; color: var(--muted);
      background: rgba(79,142,255,0.05);
      border: 1px solid rgba(79,142,255,0.15);
      border-radius: 8px; padding: 1rem 1.25rem;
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
    .faq-answer-inner {
      overflow: hidden;
    }
    .faq-answer-content {
      padding: 0 0 1.6rem 0;
      font-size: 0.9rem; color: var(--muted); line-height: 1.8;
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
          <div
            className="faq-answer-content"
            dangerouslySetInnerHTML={{ __html: a }}
          />
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const Index = () => {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [floatBottom, setFloatBottom] = useState(32);

  // Scroll listener + reveal observer
  useEffect(() => {
    const GAP = 16; // px gap between button and footer
    const BTN_H = 52; // approximate button height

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
          // Push button up so it sits above the footer
          setFloatBottom(spaceBelow + GAP);
        } else {
          setFloatBottom(32);
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // IntersectionObserver for reveal classes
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

  const goToAuth = () => (window.location.href = "/auth");

  useEffect(() => {
  document.body.style.backgroundColor = '#07090f';
  return () => {
    document.body.style.backgroundColor = '';
  };
}, []);

  return (
    <>
      <GlobalStyles />

      {/* ── Animated neural net background ── */}
      <NeuralCanvas />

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
          <a href="#agents" className="nav-contact">Ver Agentes</a>
        </nav>

        {/* ── HERO ── */}
        <section className="hero">
          <div className="hero-inner">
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
