import React, { useState } from "react";
import TacticalCanvas from "./TacticalCanvas";
import SandDustBlock from "./SandDustBlock";

const SEV_STYLE = {
  CRITICAL: "bg-red-950/75 text-red-300 border-red-500/60",
  WARNING: "bg-amber-950/75 text-amber-300 border-amber-500/60",
  WATCH: "bg-emerald-950/75 text-emerald-300 border-emerald-500/60",
};

const WormAlertsPanel = ({ world }) => {
  const [selectedWormId, setSelectedWormId] = useState(null);

  const sortedWorms = [...world.worms].sort((a, b) => b.val - a.val);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,500px)_1fr] gap-5 items-start">
      <div className="space-y-3">
        <TacticalCanvas
          world={world}
          mode="worms"
          selectedWormId={selectedWormId}
          onPointerClick={(hit) => {
            if (hit.type === "WORM") {
              setSelectedWormId(hit.id);
            }
          }}
          title="100×100 · Worm Alert & Movement Zone"
        />
        <SandDustBlock dustIntensity={0.55} bleed={20}>
          <div className="sandstone-tile rounded-xl p-3.5 border-2 flex flex-wrap gap-x-4 gap-y-2 text-[10px] font-mono font-bold engraved-sub">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#4A331F]" /> Safe</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#925B28]" /> Caution</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#E57327]" /> High Risk</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#C93221]" /> Breach Core</span>
            <span className="text-[#FF8A75]">➜ Predicted path</span>
          </div>
        </SandDustBlock>
      </div>

      {/* Live Predicted Movement Alerts */}
      <div className="space-y-3">
        <SandDustBlock dustIntensity={0.6} bleed={22}>
          <div className="sandstone-tile rounded-xl p-4 border-2 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black uppercase tracking-[0.14em] engraved-text">
                Live Seismic Alert Feed
              </h2>
              <p className="text-xs font-semibold engraved-sub mt-0.5">
                {sortedWorms.filter((w) => w.severity === "CRITICAL").length} critical breaches active ·{" "}
                {world.summary.dangerPct}% of total sector grid under elevated worm danger.
              </p>
            </div>
            <span className="relative flex h-3.5 w-3.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500" />
            </span>
          </div>
        </SandDustBlock>

        {sortedWorms.map((w) => {
          const isFocus = selectedWormId === w.id;
          return (
            <SandDustBlock key={w.id} dustIntensity={0.65} bleed={24}>
              <button
                type="button"
                onClick={() => setSelectedWormId(isFocus ? null : w.id)}
                aria-expanded={isFocus}
                className={`w-full text-left sandstone-tile rounded-xl px-4 py-3 border-2 transition-all cursor-pointer ${
                  isFocus
                    ? "shadow-[0_0_24px_rgba(239,68,68,0.28)]"
                    : "hover:brightness-105"
                }`}
                style={{ borderColor: isFocus ? "#EF4444" : undefined }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-red-400 text-sm leading-none shrink-0">▲</span>
                    <span className="text-sm font-black engraved-text truncate">{w.id} — {w.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border ${SEV_STYLE[w.severity]}`}>
                      {w.severity}
                    </span>
                    <span className={`text-xs text-[#B88252] transition-transform duration-200 ${isFocus ? "rotate-180 text-[#FFE7A3]" : ""}`}>
                      ▾
                    </span>
                  </div>
                </div>

                {isFocus && (
                  <div className="mt-3 pt-3 border-t border-[#9B683C]/25">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#150E0A] p-2.5 rounded-lg border border-[#9B683C]/20 text-[10px] font-mono tabular-nums mb-2">
                      <div>
                        <span className="block text-[8px] text-[#B88252] uppercase">Est. Length</span>
                        <b className="text-[#F5E6D3]">{w.lengthM} m</b>
                      </div>
                      <div>
                        <span className="block text-[8px] text-[#B88252] uppercase">Heading</span>
                        <b className="text-[#FF8A75]">{w.heading} · {w.speedKmh} km/h</b>
                      </div>
                      <div>
                        <span className="block text-[8px] text-[#B88252] uppercase">Intensity</span>
                        <b className="text-[#E57327]">{Math.round(w.val * 100)}%</b>
                      </div>
                      <div>
                        <span className="block text-[8px] text-[#B88252] uppercase">HQ ETA</span>
                        <b className="text-[#F7CC4F]">~{w.etaMin} min</b>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-[#B88252]">
                        Move: ({w.x}, {w.y}) → ({w.tx}, {w.ty}) · {w.distToHq} km from HQ
                      </span>
                      <span className="text-[#FFE7A3] font-bold">Action: {w.action}</span>
                    </div>
                  </div>
                )}
              </button>
            </SandDustBlock>
          );
        })}
      </div>
    </div>
  );
};

export default WormAlertsPanel;
