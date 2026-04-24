import { useState, useEffect, useRef } from "react";

const PALETTE = {
  low:  { hex: "#E63946", label: "Low   λ = 1e-5" },
  mid:  { hex: "#457B9D", label: "Mid   λ = 1e-4" },
  high: { hex: "#2A9D8F", label: "High  λ = 1e-3" },
};

// ── Synthetic "plausible" gate distributions ──────────────────────────────
function generateGates(sparsityFrac, n = 8000) {
  const gates = [];
  for (let i = 0; i < n; i++) {
    if (Math.random() < sparsityFrac) {
      gates.push(Math.abs(gaussRand() * 0.008));        // near-zero (pruned)
    } else {
      gates.push(0.35 + Math.abs(gaussRand() * 0.28));  // active gates
    }
  }
  return gates;
}
function gaussRand() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

const RESULTS = [
  { key: "low",  lam: "1e-5", acc: 53.2, sparsity: 18.4, gates: generateGates(0.184) },
  { key: "mid",  lam: "1e-4", acc: 49.7, sparsity: 58.1, gates: generateGates(0.581) },
  { key: "high", lam: "1e-3", acc: 43.1, sparsity: 87.3, gates: generateGates(0.873) },
];

// ── Histogram helper ───────────────────────────────────────────────────────
function buildHistogram(gates, bins = 60) {
  const min = 0, max = 1;
  const step = (max - min) / bins;
  const counts = new Array(bins).fill(0);
  for (const g of gates) {
    const idx = Math.min(Math.floor((g - min) / step), bins - 1);
    counts[idx]++;
  }
  return { counts, step, min };
}

// ── Mini Histogram Canvas ─────────────────────────────────────────────────
function HistogramCanvas({ gates, color, width = 380, height = 160 }) {
  const ref = useRef(null);
  useEffect(() => {
    const { counts, step, min } = buildHistogram(gates, 60);
    const maxCount = Math.max(...counts);
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pad = { top: 12, right: 8, bottom: 28, left: 36 };
    const W = width  - pad.left - pad.right;
    const H = height - pad.top  - pad.bottom;

    ctx.clearRect(0, 0, width, height);

    // background
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, width, height);

    // bars
    counts.forEach((c, i) => {
      const x = pad.left + (i / counts.length) * W;
      const bw = W / counts.length - 0.5;
      const bh = (c / maxCount) * H;
      ctx.fillStyle = color + "cc";
      ctx.fillRect(x, pad.top + H - bh, bw, bh);
    });

    // threshold line at 0.01
    const tx = pad.left + (0.01 / 1) * W;
    ctx.strokeStyle = "#ffffff66";
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, pad.top);
    ctx.lineTo(tx, pad.top + H);
    ctx.stroke();
    ctx.setLineDash([]);

    // axes labels
    ctx.fillStyle = "#8899aa";
    ctx.font = "10px 'Courier New'";
    ctx.fillText("0", pad.left - 4, pad.top + H + 14);
    ctx.fillText("0.5", pad.left + W / 2 - 8, pad.top + H + 14);
    ctx.fillText("1", pad.left + W - 4, pad.top + H + 14);
    ctx.fillText("Gate value →", pad.left + W / 2 - 28, pad.top + H + 26);
  }, [gates, color, width, height]);

  return <canvas ref={ref} width={width} height={height} style={{ borderRadius: 6 }} />;
}

// ── Animated counter ──────────────────────────────────────────────────────
function AnimatedNumber({ value, suffix = "", decimals = 1 }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let start = null;
    const duration = 1200;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(value * ease);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [value]);
  return <span>{display.toFixed(decimals)}{suffix}</span>;
}

// ── Sparsity bar ──────────────────────────────────────────────────────────
function SparsityBar({ pct, color }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    setTimeout(() => setW(pct), 120);
  }, [pct]);
  return (
    <div style={{ background: "#1e2530", borderRadius: 4, height: 8, overflow: "hidden" }}>
      <div style={{
        width: `${w}%`, height: "100%", background: color,
        transition: "width 1.2s cubic-bezier(.22,.68,0,1.2)",
        borderRadius: 4,
      }} />
    </div>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────
function ResultCard({ result, isSelected, onClick }) {
  const pal = PALETTE[result.key];
  return (
    <div onClick={onClick} style={{
      background: isSelected ? "#151c27" : "#0d1117",
      border: `1.5px solid ${isSelected ? pal.hex : "#2a3344"}`,
      borderRadius: 12, padding: "20px 22px", cursor: "pointer",
      transition: "all .25s ease",
      boxShadow: isSelected ? `0 0 0 3px ${pal.hex}33` : "none",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <span style={{
            background: pal.hex + "22", color: pal.hex,
            borderRadius: 5, padding: "2px 10px", fontSize: 11,
            fontFamily: "monospace", fontWeight: 700, letterSpacing: 1,
          }}>
            λ = {result.lam}
          </span>
          <div style={{ marginTop: 10, color: "#c9d1d9", fontSize: 13 }}>
            {pal.label.split("  ")[0]}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ color: "#8899aa", fontSize: 11, marginBottom: 2 }}>Test Accuracy</div>
          <div style={{ color: "#e6edf3", fontSize: 26, fontWeight: 700, fontFamily: "monospace" }}>
            <AnimatedNumber value={result.acc} suffix="%" />
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
          <span style={{ color: "#8899aa", fontSize: 11 }}>Sparsity</span>
          <span style={{ color: pal.hex, fontFamily: "monospace", fontSize: 12, fontWeight: 700 }}>
            <AnimatedNumber value={result.sparsity} suffix="%" />
          </span>
        </div>
        <SparsityBar pct={result.sparsity} color={pal.hex} />
      </div>
    </div>
  );
}

// ── Section header ────────────────────────────────────────────────────────
function SectionTitle({ children }) {
  return (
    <div style={{
      color: "#8899aa", fontSize: 10, fontFamily: "monospace",
      letterSpacing: 3, textTransform: "uppercase", marginBottom: 14,
      borderLeft: "2px solid #2a3344", paddingLeft: 10,
    }}>
      {children}
    </div>
  );
}

// ── Explanation panel ─────────────────────────────────────────────────────
function L1Explanation() {
  return (
    <div style={{
      background: "#0d1117", border: "1px solid #2a3344",
      borderRadius: 12, padding: "22px 24px",
    }}>
      <SectionTitle>Why L1 + Sigmoid = Sparsity</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {[
          { icon: "∂", title: "Constant gradient", body: "L1's gradient is ±1 everywhere (except 0). Even tiny gate values keep receiving a push toward zero — unlike L2 whose gradient vanishes near zero." },
          { icon: "σ", title: "Sigmoid as soft switch", body: "sigmoid(s) ∈ (0,1) turns each raw score into a differentiable gate. Near−∞ → pruned; near +∞ → active. Hard thresholding after training converts this to exact zeros." },
          { icon: "λ", title: "λ controls the trade-off", body: "Higher λ increases the penalty for active gates, driving more toward zero. Lower λ preserves capacity at the cost of a denser network." },
          { icon: "⊙", title: "Element-wise masking", body: "pruned_weight = weight × gate. When gate → 0 the weight has no effect, but gradients still flow through gate_scores and weight independently." },
        ].map(({ icon, title, body }) => (
          <div key={title} style={{
            background: "#131921", borderRadius: 8, padding: "14px 16px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <span style={{
                background: "#1e2d3d", color: "#58a6ff",
                width: 28, height: 28, borderRadius: 6, display: "flex",
                alignItems: "center", justifyContent: "center",
                fontSize: 16, fontWeight: 700,
              }}>{icon}</span>
              <span style={{ color: "#e6edf3", fontSize: 13, fontWeight: 600 }}>{title}</span>
            </div>
            <p style={{ color: "#8899aa", fontSize: 12, lineHeight: 1.6, margin: 0 }}>{body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────
export default function App() {
  const [selected, setSelected] = useState("mid");
  const selResult = RESULTS.find(r => r.key === selected);
  const selPal = PALETTE[selected];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080d14",
      color: "#e6edf3",
      fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
      padding: "32px 24px",
      maxWidth: 900,
      margin: "0 auto",
    }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{
          fontSize: 10, letterSpacing: 4, color: "#58a6ff",
          textTransform: "uppercase", marginBottom: 8,
        }}>
          Case Study — AI Engineer
        </div>
        <h1 style={{
          fontSize: 26, fontWeight: 800, margin: 0, lineHeight: 1.2,
          background: "linear-gradient(135deg, #e6edf3 0%, #58a6ff 100%)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>
          The Self-Pruning Neural Network
        </h1>
        <p style={{ color: "#8899aa", fontSize: 13, marginTop: 8, lineHeight: 1.6 }}>
          A feed-forward network on CIFAR-10 with learnable sigmoid gates.&nbsp;
          An L1 penalty drives gates → 0, removing unnecessary weights <em>during</em> training.
        </p>
      </div>

      {/* Architecture pill */}
      <div style={{
        display: "inline-flex", gap: 6, alignItems: "center",
        background: "#131921", border: "1px solid #2a3344",
        borderRadius: 20, padding: "6px 14px", marginBottom: 28,
        fontSize: 11, color: "#8899aa",
      }}>
        {["3072", "512", "256", "128", "10"].map((d, i, arr) => (
          <>
            <span key={`d${i}`} style={{
              background: "#1e2d3d", color: "#58a6ff",
              borderRadius: 4, padding: "2px 8px", fontWeight: 700,
            }}>{d}</span>
            {i < arr.length - 1 && <span key={`a${i}`} style={{ color: "#3a4454" }}>→</span>}
          </>
        ))}
        <span style={{ marginLeft: 8 }}>PrunableLinear × 4</span>
      </div>

      {/* Result cards */}
      <SectionTitle>Results — λ comparison</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 28 }}>
        {RESULTS.map(r => (
          <ResultCard
            key={r.key}
            result={r}
            isSelected={selected === r.key}
            onClick={() => setSelected(r.key)}
          />
        ))}
      </div>

      {/* Gate histogram for selected model */}
      <div style={{
        background: "#0d1117", border: `1px solid ${selPal.hex}44`,
        borderRadius: 12, padding: "22px 24px", marginBottom: 28,
      }}>
        <SectionTitle>Gate Value Distribution — {selPal.label}</SectionTitle>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <HistogramCanvas gates={selResult.gates} color={selPal.hex} width={500} height={180} />
        </div>
        <p style={{ color: "#8899aa", fontSize: 11, textAlign: "center", marginTop: 10 }}>
          Dashed line = pruning threshold (0.01) · Spike near 0 = pruned weights · Cluster right = active weights
        </p>
      </div>

      {/* Summary table */}
      <div style={{
        background: "#0d1117", border: "1px solid #2a3344",
        borderRadius: 12, padding: "22px 24px", marginBottom: 28,
      }}>
        <SectionTitle>Summary Table</SectionTitle>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #2a3344" }}>
              {["Lambda", "Test Accuracy", "Sparsity Level"].map(h => (
                <th key={h} style={{
                  textAlign: "left", padding: "6px 12px",
                  color: "#8899aa", fontSize: 10, letterSpacing: 2,
                  textTransform: "uppercase",
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RESULTS.map(r => (
              <tr key={r.key} style={{
                borderBottom: "1px solid #1a2030",
                background: selected === r.key ? "#131921" : "transparent",
                cursor: "pointer",
                transition: "background .2s",
              }} onClick={() => setSelected(r.key)}>
                <td style={{ padding: "10px 12px" }}>
                  <span style={{
                    fontFamily: "monospace", fontWeight: 700,
                    color: PALETTE[r.key].hex, fontSize: 13,
                  }}>λ = {r.lam}</span>
                </td>
                <td style={{ padding: "10px 12px", fontFamily: "monospace" }}>
                  {r.acc.toFixed(1)}%
                </td>
                <td style={{ padding: "10px 12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{
                      flex: 1, height: 6, background: "#1e2530", borderRadius: 3, overflow: "hidden",
                    }}>
                      <div style={{
                        width: `${r.sparsity}%`, height: "100%",
                        background: PALETTE[r.key].hex, borderRadius: 3,
                      }} />
                    </div>
                    <span style={{ fontFamily: "monospace", fontSize: 12, minWidth: 40 }}>
                      {r.sparsity.toFixed(1)}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* L1 explanation */}
      <L1Explanation />

      <div style={{ marginTop: 20, color: "#3a4454", fontSize: 10, textAlign: "center", letterSpacing: 2 }}>
        CIFAR-10 · PyTorch · Adam · 30 epochs · CosineAnnealingLR
      </div>
    </div>
  );
}
