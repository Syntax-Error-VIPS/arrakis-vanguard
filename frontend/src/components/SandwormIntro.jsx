import React, { useEffect, useState } from "react";

const SandwormIntro = ({ onComplete }) => {
  const [phase, setPhase] = useState("start");
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    if (mediaQuery.matches) {
      onComplete();
      return;
    }

    const t1 = setTimeout(() => setPhase("emerging"), 400);   // Head emerges from bottom right
    const t2 = setTimeout(() => setPhase("s_curve"), 1600);    // Sweeps into S-route across viewport
    const t3 = setTimeout(() => setPhase("reveal_cards"), 4000); // Cards flip sequentially along S-curve
    const t4 = setTimeout(() => setPhase("fade_out"), 9500);     // Fade out to home screen
    const t5 = setTimeout(() => onComplete(), 10500);            // Complete

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [onComplete]);

  if (prefersReducedMotion) return null;

  const modules = [
    { title: "Grid Risk Map", sub: "Sandworms / Random Forest", pos: { bottom: "18%", right: "15%" } },
    { title: "Route Planner", sub: "A* Harvester Routing", pos: { bottom: "38%", right: "35%" } },
    { title: "Water Forecast", sub: "Runway & Cistern", pos: { top: "45%", left: "42%" } },
    { title: "Harvest Simulator", sub: "What-if Slider", pos: { top: "30%", left: "24%" } },
    { title: "Deliveries & Audit", sub: "Sietch Isolation", pos: { top: "18%", left: "8%" } },
  ];

  return (
    <div className={`fixed inset-0 z-[300] bg-[#120E0B] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-1000 ${phase === "fade_out" ? "opacity-0" : "opacity-100"}`}>
      {/* Skip button */}
      <button
        onClick={onComplete}
        className="absolute top-8 right-8 z-[310] bg-[#241812]/80 backdrop-blur-md border border-[#9B683C] text-[#F5E6D3] px-6 py-2 rounded-full text-xs font-bold hover:bg-[#E86321] transition-colors shadow-2xl tracking-widest uppercase cursor-pointer"
      >
        Skip
      </button>

      {/* Sun in top right */}
      <div className="absolute top-12 right-16 w-24 h-24 rounded-full bg-[#E07A2C] shadow-[0_0_80px_rgba(224,122,44,0.4)] z-0" />

      {/* Title */}
      <div className="absolute top-12 left-16 z-10">
        <h1 className="text-4xl font-black text-[#F5E6D3] tracking-tight">Arrakis Vanguard</h1>
        <div className="w-32 h-1.5 bg-[#E07A2C] mt-2 rounded-full" />
      </div>

      {/* Subtitle */}
      <div className="absolute bottom-12 z-10 text-center w-full">
        <p className="text-[#F5E6D3] text-sm font-medium tracking-wide">Desert Survival and Resource Intelligence System</p>
        <p className="text-[#B88252] text-[10px] tracking-[0.3em] uppercase mt-1 font-mono">Dunday | Track 2: Arrakis Pulse • Team: Local Minima</p>
      </div>

      {/* Cinematic S-Curve Sandworm Animation */}
      <div className="absolute inset-0 pointer-events-none z-10">
        <svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0">
          <defs>
            <linearGradient id="duneGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3B281B" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#120E0B" />
            </linearGradient>
          </defs>

          {/* Dunes at bottom */}
          <path d="M 0 780 Q 360 730 720 790 T 1440 760 L 1440 900 L 0 900 Z" fill="url(#duneGrad)" />

          {/* Exact S-Curve Path from Bottom Right to Top Left */}
          <path
            id="sCurvePath"
            d="M 1500 850 C 1100 850, 950 350, 720 500 S 350 150, -100 100"
            fill="none"
            stroke="transparent"
          />

          {/* Segmented Worm tracing the S-Curve */}
          <g className={`transition-opacity duration-1000 ${phase !== "start" ? "opacity-100" : "opacity-0"}`}>
            {[...Array(24)].map((_, i) => (
              <circle
                key={i}
                r={45 - i * 1.2}
                fill="#241812"
                stroke="#B88252"
                strokeWidth="3.5"
              >
                <animateMotion
                  dur="7s"
                  begin={`${i * 0.08}s`}
                  repeatCount="1"
                  rotate="auto"
                  fill="freeze"
                >
                  <mpath href="#sCurvePath" />
                </animateMotion>
              </circle>
            ))}

            {/* Worm Head facing forward with open circular jaw */}
            <g>
              <circle r="55" fill="#9B683C" stroke="#B88252" strokeWidth="5">
                <animateMotion
                  dur="7s"
                  begin="0s"
                  repeatCount="1"
                  rotate="auto"
                  fill="freeze"
                >
                  <mpath href="#sCurvePath" />
                </animateMotion>
              </circle>
              {[...Array(12)].map((_, idx) => (
                <polygon
                  key={idx}
                  points="0,0 -8,-45 8,-45"
                  fill="#120E0B"
                  transform={`rotate(${idx * 30})`}
                >
                  <animateMotion
                    dur="7s"
                    begin="0s"
                    repeatCount="1"
                    rotate="auto"
                    fill="freeze"
                  >
                    <mpath href="#sCurvePath" />
                  </animateMotion>
                </polygon>
              ))}
            </g>
          </g>
        </svg>
      </div>

      {/* Realistic Sandstone Module Cards along the S-Curve */}
      <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
        {modules.map((mod, idx) => {
          const isRevealed = phase === "reveal_cards" || phase === "fade_out";

          return (
            <div
              key={idx}
              className="absolute w-72 h-44 rounded-xl p-6 flex flex-col justify-between shadow-2xl transition-all duration-700 pointer-events-auto"
              style={{
                ...mod.pos,
                background: "linear-gradient(135deg, #C58B58 0%, #9B683C 50%, #5A3A1E 100%)",
                boxShadow: "0 25px 50px rgba(0,0,0,0.7), inset 0 2px 4px rgba(255,255,255,0.2)",
                animation: isRevealed ? `sCurveFlip 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards` : 'none',
                animationDelay: `${idx * 0.35}s`,
                opacity: isRevealed ? 1 : 0,
                transform: isRevealed ? "rotateY(0deg) scale(1)" : "rotateY(90deg) scale(0.5)",
                transformStyle: "preserve-3d"
              }}
            >
              {/* Sand dropping animation when revealed */}
              {isRevealed && (
                <div className="absolute inset-x-0 bottom-0 overflow-visible pointer-events-none">
                  {[...Array(12)].map((_, si) => (
                    <div
                      key={si}
                      className="absolute bg-[#E07A2C] rounded-full"
                      style={{
                        width: Math.random() * 3 + 1 + 'px',
                        height: Math.random() * 3 + 1 + 'px',
                        left: Math.random() * 100 + '%',
                        animation: `sandDrop 0.8s ease-in forwards`,
                        animationDelay: `${idx * 0.35 + (si * 0.02)}s`
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="flex justify-between items-center relative z-10">
                <span className="text-[10px] font-mono tracking-widest text-[#F5E6D3] uppercase bg-black/40 px-3 py-1 rounded border border-[#C58B58]/30">Module 0{idx + 1}</span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#E07A2C] shadow-[0_0_10px_#E07A2C] animate-pulse" />
              </div>

              <div className="relative z-10">
                <h3 className="text-xl font-black text-[#F5E6D3] leading-tight drop-shadow-md tracking-tight">{mod.title}</h3>
                <p className="text-xs text-[#F5E6D3]/90 mt-1 font-bold uppercase tracking-wide">{mod.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes sCurveFlip {
          0% { transform: rotateY(90deg) rotateX(15deg) scale(0.5); opacity: 0; filter: brightness(0.3); }
          50% { filter: brightness(1.3); }
          100% { transform: rotateY(0deg) rotateX(0deg) scale(1); opacity: 1; filter: brightness(1); }
        }
        @keyframes sandDrop {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(80px) scale(0); opacity: 0; }
        }
      `}} />
    </div>
  );
};

export default SandwormIntro;
