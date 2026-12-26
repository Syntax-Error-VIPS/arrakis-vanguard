import React, { useState } from "react";
import GridCanvas from "./GridCanvas";
import WaterPanel from "./WaterPanel";
import DeliveriesPanel from "./DeliveriesPanel";
import SandHoverButton from "./SandHoverButton";

const HomeScreenSandwormArch = ({ gridData, routeData, viewMode, setViewMode, intensity, arrakisId }) => {
  const [activeTab, setActiveTab] = useState('grid');

  const modules = [
    { id: 'grid', title: "Grid Risk Map", sub: "Sandworms / Random Forest" },
    { id: 'route', title: "Route Planner", sub: "A* Harvester Routing" },
    { id: 'water', title: "Water Forecast", sub: "Runway & Cistern" },
    { id: 'harvest', title: "Harvest Simulator", sub: "What-if Slider" },
    { id: 'deliveries', title: "Deliveries & Audit", sub: "Sietch Isolation" },
  ];

  return (
    <div className="min-h-screen bg-[#120E0B] text-[#F5E6D3] flex flex-col relative overflow-x-hidden selection:bg-[#E07A2C] selection:text-white">
      {/* Sun in top right */}
      <div className="absolute top-12 right-16 w-24 h-24 rounded-full bg-[#E07A2C] shadow-[0_0_80px_rgba(224,122,44,0.5)] z-0 pointer-events-none" />

      {/* Header matching presentation deck style */}
      <header className="pt-12 px-16 z-20 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-black text-[#F5E6D3] tracking-tight flex items-center gap-3">
            ARRAKIS <span className="text-[#E07A2C]">VANGUARD</span>
          </h1>
          <div className="w-32 h-1.5 bg-[#E07A2C] mt-2 rounded-full" />
          <p className="text-[#B88252] text-xs font-medium italic mt-2">
            "The mystery of life isn't a problem to solve, but a reality to experience." ~ Jamis
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-[#241812] px-4 py-2 rounded-lg border border-[#9B683C]/40 text-xs font-mono text-[#B88252]">
            SECTOR: <span className="text-[#F5E6D3] font-bold">{arrakisId}</span>
          </div>
          <div className="flex bg-[#241812] p-1 rounded-lg border border-[#9B683C]/40">
            <button
              onClick={() => setViewMode('risk')}
              className={`px-3 py-1 text-xs font-bold rounded transition-all ${viewMode === 'risk' ? 'bg-[#E86321] text-white' : 'text-[#F5E6D3]'}`}
            >
              Worm Risk
            </button>
            <button
              onClick={() => setViewMode('spice')}
              className={`px-3 py-1 text-xs font-bold rounded transition-all ${viewMode === 'spice' ? 'bg-[#E86321] text-white' : 'text-[#F5E6D3]'}`}
            >
              Spice Density
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Presentation Deck Sandworm Arch & Real Sandstone Module Cards */}
      <section className="relative w-full h-[650px] flex items-center justify-center my-6">
        <svg width="100%" height="100%" viewBox="0 0 1440 650" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 pointer-events-none z-0">
          <defs>
            <linearGradient id="duneGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#3B281B" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#120E0B" />
            </linearGradient>
          </defs>

          {/* Bottom Dunes */}
          <path d="M 0 580 Q 360 530 720 590 T 1440 560 L 1440 650 L 0 650 Z" fill="url(#duneGrad)" />

          {/* Giant Ribbed Sandworm Arch (Exact from Presentation Deck #3) */}
          <g>
            <path
              d="M 160 600 C 160 60, 1280 60, 1280 600"
              fill="none"
              stroke="#B88252"
              strokeWidth="200"
              strokeLinecap="round"
            />
            {/* Ribs across the arch */}
            {[...Array(26)].map((_, i) => {
              const angle = (i / 25) * Math.PI;
              const x = 720 + Math.cos(angle - Math.PI/2) * 560;
              const y = 600 - Math.sin(angle) * 540;
              return (
                <line
                  key={i}
                  x1={x}
                  y1={y}
                  x2={x + Math.cos(angle)*18}
                  y2={y + Math.sin(angle)*18}
                  stroke="#241812"
                  strokeWidth="5"
                />
              );
            })}

            {/* Worm Head emerging at bottom right */}
            <g transform="translate(1180, 500)">
              <circle r="100" fill="#9B683C" stroke="#B88252" strokeWidth="6" />
              {[...Array(20)].map((_, i) => (
                <polygon
                  key={i}
                  points="0,0 -7,-65 7,-65"
                  fill="#120E0B"
                  transform={`rotate(${i * 18})`}
                />
              ))}
              <circle r="30" fill="#120E0B" />
            </g>
          </g>
        </svg>

        {/* Center Subtitle under Arch */}
        <div className="absolute top-12 z-10 text-center pointer-events-none">
          <p className="text-[#F5E6D3] text-lg font-medium tracking-wide">Desert Survival and Resource Intelligence System</p>
          <p className="text-[#B88252] text-xs tracking-[0.3em] uppercase mt-1 font-mono">Dunday | Track 2: Arrakis Pulse • Team: Local Minima</p>
        </div>

        {/* Real Sandstone Module Cards arranged precisely along the arch */}
        <div className="absolute inset-x-12 bottom-16 flex justify-between items-center gap-4 z-20">
          {modules.map((mod, idx) => (
            <SandHoverButton
              key={mod.id}
              onClick={() => setActiveTab(mod.id)}
              className={`w-60 h-44 rounded-xl p-5 flex flex-col justify-between text-left transition-all duration-300 transform cursor-pointer border ${
                activeTab === mod.id
                  ? 'ring-4 ring-[#E07A2C] scale-105 shadow-[0_0_30px_rgba(224,122,44,0.5)] z-30'
                  : 'hover:scale-102 hover:shadow-xl'
              }`}
              style={{
                background: "linear-gradient(135deg, #C58B58 0%, #9B683C 50%, #5A3A1E 100%)",
                boxShadow: "0 20px 40px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,255,255,0.2)",
                borderColor: activeTab === mod.id ? '#F5E6D3' : 'rgba(184,130,82,0.4)'
              }}
            >
              <div className="flex justify-between items-center relative z-10">
                <span className="text-[10px] font-mono tracking-widest text-[#F5E6D3] uppercase bg-black/40 px-2.5 py-0.5 rounded border border-[#C58B58]/30">Module 0{idx + 1}</span>
                <span className={`w-2.5 h-2.5 rounded-full ${activeTab === mod.id ? 'bg-[#F5E6D3] shadow-[0_0_10px_#F5E6D3]' : 'bg-[#E07A2C]'}`} />
              </div>

              <div className="relative z-10">
                <h3 className="text-lg font-black text-[#F5E6D3] leading-tight tracking-tight drop-shadow">{mod.title}</h3>
                <p className="text-[11px] text-[#F5E6D3]/90 mt-1 font-bold uppercase tracking-wider">{mod.sub}</p>
              </div>

              <div className="text-[10px] font-mono text-[#F5E6D3]/70 uppercase tracking-widest flex items-center gap-1">
                <span>{activeTab === mod.id ? '● ACTIVE MODULE' : 'Click to launch →'}</span>
              </div>
            </SandHoverButton>
          ))}
        </div>
      </section>

      {/* Active Module Content Workspace */}
      <main className="max-w-7xl mx-auto w-full p-6 pb-24 z-20">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {(activeTab === 'grid' || activeTab === 'route' || activeTab === 'harvest') && (
              <div className="animate-in fade-in duration-300">
                <GridCanvas gridData={gridData} routeData={routeData} mode={viewMode} />
              </div>
            )}
            {activeTab === 'water' && (
              <div className="animate-in fade-in duration-300">
                <WaterPanel />
              </div>
            )}
            {activeTab === 'deliveries' && (
              <div className="animate-in fade-in duration-300">
                <DeliveriesPanel />
              </div>
            )}
          </div>

          <div className="space-y-6 flex flex-col">
            <div className="bg-[#241812] p-5 rounded-xl border border-[#9B683C]/30 shadow-xl">
              <h3 className="text-xs font-bold text-[#B88252] uppercase mb-3 tracking-widest border-b border-[#9B683C]/10 pb-2">Command Telemetry</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#B88252]/70 font-mono">INTENSITY:</span>
                  <span className="text-[#E07A2C] font-mono font-bold">{(intensity * 100).toFixed(0)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#B88252]/70 font-mono">STATUS:</span>
                  <span className="text-emerald-500 font-mono font-bold">ONLINE</span>
                </div>
              </div>
            </div>
            {activeTab !== 'water' && <WaterPanel />}
            {activeTab !== 'deliveries' && <DeliveriesPanel />}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-8 text-center border-t border-[#241812] bg-black/40 mt-auto z-20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-[#B88252]/40 text-[10px] uppercase tracking-[0.2em]">ARRAKIS VANGUARD COMMAND CENTER • 10191 AG</p>
          <div className="flex items-center gap-2 grayscale opacity-50">
            <div className="w-8 h-8 rounded-full bg-[#9B683C] flex items-center justify-center text-[#241812] font-black">AV</div>
            <span className="text-xs font-bold text-[#9B683C]">LOCAL MINIMA</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomeScreenSandwormArch;
