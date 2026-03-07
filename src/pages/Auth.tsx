import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { useThemeContext, Theme } from "../ThemeContext";

// ─── SCHEMAS ────────────────────────────────────────────────────────────────
const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
  company:  z.string().trim().min(2, "Empresa deve ter pelo menos 2 caracteres").max(100),
  position: z.string().trim().min(2, "Cargo deve ter pelo menos 2 caracteres").max(100),
  email:    z.string().trim().email("Email inválido").max(255),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").max(72),
});

const signInSchema = z.object({
  email:    z.string().trim().email("Email inválido").max(255),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").max(72),
});

// ─── THEME HOOK (standalone) ─────────────────────────────────────────────────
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

  useEffect(() => {
    if (!ctx) document.documentElement.setAttribute("data-theme", localTheme);
  }, []);

  if (ctx) return ctx;
  return { theme: localTheme, toggleTheme: localToggle };
};

// ─── NEURAL CANVAS ───────────────────────────────────────────────────────────
const NeuralCanvas = ({ isLight }: { isLight: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number>(0);
  const nodesRef  = useRef<any[]>([]);
  const mouseRef  = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx    = canvas.getContext("2d")!;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", e => { mouseRef.current = { x: e.clientX, y: e.clientY }; });

    const count = Math.min(Math.floor((window.innerWidth * window.innerHeight) / 14000), 80);
    nodesRef.current = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 2 + 1, hue: Math.random() * 60 + 200, phase: Math.random() * Math.PI * 2,
    }));

    const orbAlphaScale = isLight ? 0.35 : 1;
    const nodeLightness = isLight ? 40 : 75;
    const lineAlphaScale = isLight ? 0.4 : 1;

    let t = 0;
    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);
      t += 0.008;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      [
        { x: 0.2,  y: 0.2,  r: 0.32, h: 220, a: 0.07 * orbAlphaScale },
        { x: 0.78, y: 0.3,  r: 0.28, h: 250, a: 0.06 * orbAlphaScale },
        { x: 0.5,  y: 0.75, r: 0.26, h: 270, a: 0.05 * orbAlphaScale },
      ].forEach(o => {
        const cx = o.x * canvas.width  + Math.sin(t * 0.7 + o.y * 5) * 35;
        const cy = o.y * canvas.height + Math.cos(t * 0.5 + o.x * 5) * 28;
        const rad = o.r * Math.min(canvas.width, canvas.height);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `hsla(${o.h},80%,65%,${o.a})`);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      });

      const nodes = nodesRef.current;
      const mouse = mouseRef.current;
      nodes.forEach(n => {
        const dx = n.x - mouse.x, dy = n.y - mouse.y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 120 && d > 0) { const f = (120 - d) / 120 * 0.3; n.vx += (dx / d) * f; n.vy += (dy / d) * f; }
        n.vx *= 0.98; n.vy *= 0.98; n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width)  n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        n.x = Math.max(0, Math.min(canvas.width, n.x));
        n.y = Math.max(0, Math.min(canvas.height, n.y));
        n.phase += 0.02;
        const alpha = (isLight ? 0.4 : 0.5) + 0.3 * Math.sin(n.phase);
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${n.hue},85%,${nodeLightness}%,${alpha})`; ctx.fill();
      });

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 130) {
            ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `hsla(${(nodes[i].hue + nodes[j].hue) / 2},80%,${isLight?35:70}%,${(1 - dist / 130) * 0.2 * lineAlphaScale})`;
            ctx.lineWidth = 0.7; ctx.stroke();
          }
        }
      }
    };
    draw();
    return () => { cancelAnimationFrame(rafRef.current); window.removeEventListener("resize", resize); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLight]);

  return <canvas ref={canvasRef} style={{ position:"fixed", inset:0, width:"100%", height:"100%", pointerEvents:"none", zIndex:0 }} />;
};

// ─── FIELD COMPONENT ─────────────────────────────────────────────────────────
const Field = ({
  id, label, type = "text", placeholder, value, onChange, disabled, isLight,
}: {
  id:string; label:string; type?:string; placeholder:string;
  value:string; onChange:(v:string)=>void; disabled:boolean; isLight:boolean;
}) => (
  <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
    <label htmlFor={id} style={{
      fontFamily:"'DM Mono',monospace", fontSize:"0.68rem", letterSpacing:"0.12em",
      textTransform:"uppercase",
      color: isLight ? "rgba(15,23,42,0.55)" : "rgba(232,234,242,0.55)",
    }}>
      {label}
    </label>
    <input
      id={id} type={type} placeholder={placeholder} value={value}
      onChange={e => onChange(e.target.value)} disabled={disabled} required
      style={{
        background: isLight ? "rgba(37,99,235,0.04)" : "rgba(255,255,255,0.04)",
        border: isLight ? "1px solid rgba(37,99,235,0.2)" : "1px solid rgba(79,142,255,0.18)",
        borderRadius:8, padding:"11px 14px",
        color: isLight ? "#0f172a" : "#e8eaf2",
        fontFamily:"'Outfit',sans-serif", fontSize:"0.92rem",
        outline:"none", transition:"border-color 0.2s, box-shadow 0.2s",
        width:"100%",
      }}
      onFocus={e => {
        e.currentTarget.style.borderColor = isLight ? "rgba(37,99,235,0.5)" : "rgba(79,142,255,0.6)";
        e.currentTarget.style.boxShadow   = isLight ? "0 0 0 3px rgba(37,99,235,0.1)" : "0 0 0 3px rgba(79,142,255,0.12)";
      }}
      onBlur={e  => {
        e.currentTarget.style.borderColor = isLight ? "rgba(37,99,235,0.2)" : "rgba(79,142,255,0.18)";
        e.currentTarget.style.boxShadow   = "none";
      }}
    />
  </div>
);

// ─── MAIN ────────────────────────────────────────────────────────────────────
const Auth = () => {
  const navigate    = useNavigate();
  const { toast }   = useToast();
  const [loading, setLoading] = useState(false);
  const [tab, setTab]         = useState<"signin" | "signup">("signin");

  const { theme, toggleTheme } = usePageTheme();
  const isLight = theme === "light";

  const [signUpData, setSignUpData] = useState({ fullName:"", company:"", position:"", email:"", password:"" });
  const [signInData, setSignInData] = useState({ email:"", password:"" });

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) navigate("/dashboard");
    };
    checkUser();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && event === "SIGNED_IN") navigate("/dashboard");
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  // Sync body bg with theme
  useEffect(() => {
    document.body.style.backgroundColor = isLight ? "#f0f4ff" : "#07090f";
    return () => { document.body.style.backgroundColor = ""; };
  }, [isLight]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signInSchema.safeParse(signInData);
    if (!parsed.success) {
      toast({ title:"Dados inválidos", description: parsed.error.errors[0]?.message, variant:"destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: signInData.email, password: signInData.password });
      if (error) toast({ title:"Erro ao entrar", description: error.message, variant:"destructive" });
    } finally { setLoading(false); }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse(signUpData);
    if (!parsed.success) {
      toast({ title:"Dados inválidos", description: parsed.error.errors[0]?.message, variant:"destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: signUpData.email, password: signUpData.password,
        options: { data: { full_name: signUpData.fullName, company: signUpData.company, position: signUpData.position } },
      });
      if (error) toast({ title:"Erro ao cadastrar", description: error.message, variant:"destructive" });
      else toast({ title:"Cadastro realizado!", description:"Verifique seu e-mail para confirmar a conta." });
    } finally { setLoading(false); }
  };

  // ── Theme-derived tokens ──────────────────────────────────────────────────
  const cardBg       = isLight ? "rgba(255,255,255,0.95)"  : "rgba(11,14,24,0.88)";
  const cardBorder   = isLight ? "rgba(37,99,235,0.2)"     : "rgba(79,142,255,0.18)";
  const cardShadow   = isLight
    ? "0 0 0 1px rgba(37,99,235,0.08), 0 24px 60px rgba(0,0,0,0.1), 0 0 80px rgba(37,99,235,0.06)"
    : "0 0 0 1px rgba(79,142,255,0.08), 0 32px 80px rgba(0,0,0,0.7), 0 0 100px rgba(79,142,255,0.06)";
  const headerBorder = isLight ? "rgba(37,99,235,0.12)"    : "rgba(79,142,255,0.1)";
  const logoColor    = isLight ? "#0f172a"                 : "#e8eaf2";
  const titleColor   = isLight ? "#0f172a"                 : "#e8eaf2";
  const subtitleClr  = isLight ? "rgba(15,23,42,0.5)"      : "rgba(232,234,242,0.5)";
  const tabActiveBg  = isLight ? "rgba(37,99,235,0.08)"    : "rgba(79,142,255,0.1)";
  const tabActiveClr = isLight ? "#2563eb"                 : "#4f8eff";
  const tabInactiveC = isLight ? "rgba(15,23,42,0.4)"      : "rgba(232,234,242,0.4)";
  const footerClr    = isLight ? "rgba(15,23,42,0.3)"      : "rgba(232,234,242,0.3)";
  const cyanDot      = isLight ? "#0891b2"                 : "#22d3ee";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${isLight ? "#f0f4ff" : "#07090f"}; transition: background 0.35s; }

        @keyframes fadeUp { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)} }
        @keyframes gradShift { 0%,100%{background-position:0%} 50%{background-position:100%} }
        @keyframes logoGlow {
          0%,100% { box-shadow: 0 0 14px rgba(79,142,255,0.4); }
          50%      { box-shadow: 0 0 28px rgba(167,139,250,0.7); }
        }
        @keyframes softPulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(79,142,255,0); }
          40%     { box-shadow: 0 0 0 6px rgba(79,142,255,0.18), 0 0 24px rgba(79,142,255,0.2); }
          70%     { box-shadow: 0 0 0 12px rgba(79,142,255,0); }
        }

        input::placeholder { color: ${isLight ? "rgba(15,23,42,0.35)" : "rgba(100,116,139,0.7)"}; }
        input:disabled { opacity: 0.5; cursor: not-allowed; }

        .auth-theme-toggle {
          background: ${isLight ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.06)"};
          border: 1px solid ${isLight ? "rgba(37,99,235,0.25)" : "rgba(79,142,255,0.25)"};
          border-radius: 8px;
          color: ${isLight ? "rgba(15,23,42,0.6)" : "rgba(232,234,242,0.6)"};
          cursor: pointer;
          font-size: 1.05rem;
          width: 36px; height: 36px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s;
          position: absolute; top: 0; right: 0;
        }
        .auth-theme-toggle:hover {
          border-color: ${isLight ? "#2563eb" : "#4f8eff"};
          color: ${isLight ? "#2563eb" : "#4f8eff"};
          background: ${isLight ? "rgba(37,99,235,0.07)" : "rgba(79,142,255,0.1)"};
          transform: translateY(-1px);
        }
      `}</style>

      <NeuralCanvas isLight={isLight} />

      <div style={{
        minHeight:"100vh", display:"flex", flexDirection:"column",
        alignItems:"center", justifyContent:"center",
        padding:"2rem", position:"relative", zIndex:1,
        fontFamily:"'Outfit',sans-serif",
      }}>

        {/* Logo row */}
        <div style={{ position:"relative", display:"flex", alignItems:"center", gap:"0.6rem", marginBottom:"2.5rem", animation:"fadeUp 0.6s 0.1s both" }}>
          <a href="/" style={{ display:"flex", alignItems:"center", gap:"0.6rem", textDecoration:"none" }}>
            <div style={{ width:32, height:32, borderRadius:8, background:"linear-gradient(135deg,#4f8eff,#a78bfa)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1rem", animation:"logoGlow 3s ease-in-out infinite" }}>
              ✦
            </div>
            <span style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:"1.6rem", letterSpacing:"0.06em", color:logoColor }}>SensoriAI</span>
          </a>
          {/* Theme toggle — positioned absolutely to the right of logo area */}
          <button
            className="auth-theme-toggle"
            onClick={toggleTheme}
            title={isLight ? "Mudar para tema escuro" : "Mudar para tema claro"}
            aria-label="Alternar tema"
            style={{ marginLeft: "1rem", position:"relative", top:"auto", right:"auto" }}
          >
            {isLight ? "🌙" : "☀️"}
          </button>
        </div>

        {/* Card */}
        <div style={{
          width:"100%", maxWidth:460,
          background: cardBg,
          backdropFilter:"blur(28px) saturate(180%)",
          border:`1px solid ${cardBorder}`,
          borderRadius:20,
          boxShadow: cardShadow,
          overflow:"hidden", animation:"fadeUp 0.7s 0.2s both",
        }}>
          {/* Card header */}
          <div style={{ padding:"2rem 2rem 1.5rem", borderBottom:`1px solid ${headerBorder}` }}>
            <div style={{
              fontFamily:"'DM Mono',monospace", fontSize:"0.65rem", letterSpacing:"0.15em",
              textTransform:"uppercase", color:cyanDot,
              marginBottom:"0.6rem", display:"flex", alignItems:"center", gap:6,
            }}>
              <span style={{ width:6, height:6, borderRadius:"50%", background:cyanDot, boxShadow:`0 0 8px ${cyanDot}`, display:"inline-block", animation:"softPulse 2s ease-in-out infinite" }} />
              Acesso à Plataforma
            </div>
            <h1 style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:"2rem", letterSpacing:"0.04em", color:titleColor, lineHeight:1 }}>
              {tab === "signin" ? "ENTRAR NA" : "CRIAR SUA"}{" "}
              <span style={{ background:"linear-gradient(90deg,#4f8eff,#a78bfa)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", backgroundSize:"200% auto", animation:"gradShift 4s ease infinite" }}>
                CONTA
              </span>
            </h1>
            <p style={{ fontSize:"0.88rem", color:subtitleClr, marginTop:"0.4rem" }}>
              {tab === "signin" ? "Bem-vindo de volta. Insira suas credenciais abaixo." : "Preencha os dados para começar seu teste grátis."}
            </p>
          </div>

          {/* Tabs */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", borderBottom:`1px solid ${headerBorder}` }}>
            {(["signin","signup"] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                padding:"0.85rem", fontFamily:"'DM Mono',monospace", fontSize:"0.72rem",
                letterSpacing:"0.1em", textTransform:"uppercase", border:"none", cursor:"pointer",
                background: tab === t ? tabActiveBg : "transparent",
                color: tab === t ? tabActiveClr : tabInactiveC,
                borderBottom: tab === t ? `2px solid ${tabActiveClr}` : "2px solid transparent",
                transition:"all 0.2s",
              }}>
                {t === "signin" ? "Login" : "Cadastro"}
              </button>
            ))}
          </div>

          {/* Forms */}
          <div style={{ padding:"1.75rem 2rem 2rem" }}>

            {/* SIGN IN */}
            {tab === "signin" && (
              <form onSubmit={handleSignIn} style={{ display:"flex", flexDirection:"column", gap:16 }}>
                <Field id="si-email"    label="Email"  type="email"    placeholder="seu@email.com" value={signInData.email}    onChange={v => setSignInData({...signInData, email:v})}    disabled={loading} isLight={isLight} />
                <Field id="si-password" label="Senha"  type="password" placeholder="••••••••"      value={signInData.password} onChange={v => setSignInData({...signInData, password:v})} disabled={loading} isLight={isLight} />
                <button type="submit" disabled={loading} style={{
                  marginTop:4, background:"linear-gradient(135deg,#2563eb,#a78bfa)", color:"#fff",
                  fontFamily:"'DM Mono',monospace", fontSize:"0.78rem", letterSpacing:"0.1em",
                  textTransform:"uppercase", padding:"0.95rem", border:"none", borderRadius:8,
                  cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
                  display:"flex", alignItems:"center", justifyContent:"center", gap:8,
                  animation:"softPulse 3.5s ease-in-out infinite", transition:"transform 0.2s",
                }}
                  onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.transform="translateY(-2px)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform="translateY(0)"; }}
                >
                  {loading ? <><Loader2 className="animate-spin" size={14} /> Entrando...</> : "Entrar"}
                </button>
              </form>
            )}

            {/* SIGN UP */}
            {tab === "signup" && (
              <form onSubmit={handleSignUp} style={{ display:"flex", flexDirection:"column", gap:14 }}>
                <Field id="su-name"     label="Nome Completo" type="text"     placeholder="João Silva"       value={signUpData.fullName} onChange={v => setSignUpData({...signUpData, fullName:v})} disabled={loading} isLight={isLight} />
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
                  <Field id="su-company"  label="Empresa"    type="text"  placeholder="Empresa XYZ"    value={signUpData.company}  onChange={v => setSignUpData({...signUpData, company:v})}  disabled={loading} isLight={isLight} />
                  <Field id="su-position" label="Cargo"      type="text"  placeholder="CEO / Diretor"   value={signUpData.position} onChange={v => setSignUpData({...signUpData, position:v})} disabled={loading} isLight={isLight} />
                </div>
                <Field id="su-email"    label="Email"        type="email"    placeholder="seu@email.com" value={signUpData.email}    onChange={v => setSignUpData({...signUpData, email:v})}    disabled={loading} isLight={isLight} />
                <Field id="su-password" label="Senha"        type="password" placeholder="••••••••"      value={signUpData.password} onChange={v => setSignUpData({...signUpData, password:v})} disabled={loading} isLight={isLight} />
                <button type="submit" disabled={loading} style={{
                  marginTop:4, background:"linear-gradient(135deg,#2563eb,#a78bfa)", color:"#fff",
                  fontFamily:"'DM Mono',monospace", fontSize:"0.78rem", letterSpacing:"0.1em",
                  textTransform:"uppercase", padding:"0.95rem", border:"none", borderRadius:8,
                  cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
                  display:"flex", alignItems:"center", justifyContent:"center", gap:8,
                  animation:"softPulse 3.5s ease-in-out infinite", transition:"transform 0.2s",
                }}
                  onMouseEnter={e => { if (!loading) (e.currentTarget as HTMLButtonElement).style.transform="translateY(-2px)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform="translateY(0)"; }}
                >
                  {loading ? <><Loader2 className="animate-spin" size={14} /> Cadastrando...</> : "Criar Conta Grátis"}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer note */}
        <p style={{
          marginTop:"1.5rem", fontSize:"0.72rem", color:footerClr,
          fontFamily:"'DM Mono',monospace", letterSpacing:"0.06em",
          animation:"fadeUp 0.7s 0.5s both", textAlign:"center",
        }}>
          Sem cartão de crédito · Teste grátis · Dados seguros conforme LGPD
        </p>
      </div>
    </>
  );
};

export default Auth;
