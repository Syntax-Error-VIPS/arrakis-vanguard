import React, { useState } from "react";
import WaterPanel from "./WaterPanel";
import DeliveriesPanel from "./DeliveriesPanel";
import SandDustBlock from "./SandDustBlock";

const UPDATE_TONE = {
  amber: "border-amber-500/50 text-amber-300 bg-amber-950/50",
  red: "border-red-500/50 text-red-300 bg-red-950/50",
  gold: "border-yellow-500/50 text-yellow-300 bg-yellow-950/50",
  green: "border-emerald-500/50 text-emerald-300 bg-emerald-950/50",
  purple: "border-purple-500/50 text-purple-300 bg-purple-950/50",
};

const STATUS_BADGE = {
  OPTIMAL: "text-emerald-300 border-emerald-500/40 bg-emerald-950/50",
  STABLE: "text-cyan-300 border-cyan-500/40 bg-cyan-950/50",
  WARNING: "text-amber-300 border-amber-500/40 bg-amber-950/50",
  CRITICAL: "text-red-300 border-red-500/40 bg-red-950/50",
};

const ResourcesPanel = ({ world, onNotify }) => {
  const { population, inventory, insideUpdates } = world;
  const [openResId, setOpenResId] = useState(null);
  const [openUpdateIdx, setOpenUpdateIdx] = useState(null);

  return (
    <div className="space-y-5">
      {/* Population & Sietch Personnel Summary */}
      <SandDustBlock dustIntensity={0.65} bleed={26}>
        <div className="sandstone-tile rounded-2xl p-5 border-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-black uppercase tracking-[0.16em] engraved-text">
                Sietch Population &amp; Morale
              </h2>
              <p className="text-xs font-semibold engraved-sub">
                Daily water demand: <b className="engraved-text font-mono tabular-nums">{population.dailyWaterUseL.toLocaleString()} L/day</b>
              </p>
            </div>
            <div className="bg-[#150E0A] px-3 py-1.5 rounded-lg border border-[#9B683C]/35 text-xs font-mono tabular-nums">
              MORALE: <b className={population.moralePct >= 70 ? "text-emerald-400" : "text-amber-400"}>{population.moralePct}%</b>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: "Total People", val: population.total.toLocaleString(), color: "#F5E6D3" },
              { label: "Harvesters", val: population.harvesters.toLocaleString(), color: "#F7CC4F" },
              { label: "Defenders", val: population.defenders.toLocaleString(), color: "#F43F5E" },
              { label: "Engineers", val: population.engineers.toLocaleString(), color: "#3EC3E3" },
              { label: "Civilians", val: population.civilians.toLocaleString(), color: "#34D399" },
            ].map((item) => (
              <div key={item.label} className="bg-[#150E0A] p-3 rounded-xl border border-[#9B683C]/25">
                <span className="block text-[9px] font-mono uppercase text-[#B88252]">{item.label}</span>
                <span className="text-xl font-black font-mono tabular-nums" style={{ color: item.color }}>
                  {item.val}
                </span>
              </div>
            ))}
          </div>
        </div>
      </SandDustBlock>

      {/* Remaining Resources Inventory + Inside Updates Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-2.5">
          {inventory.map((res) => {
            const isOpen = openResId === res.id;
            return (
              <SandDustBlock key={res.id} dustIntensity={0.6} bleed={22}>
                <button
                  type="button"
                  onClick={() => setOpenResId(isOpen ? null : res.id)}
                  aria-expanded={isOpen}
                  className={`w-full text-left sandstone-tile rounded-xl px-4 py-3 border-2 transition-all cursor-pointer ${
                    isOpen ? "brightness-105" : "hover:brightness-105"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider engraved-text">
                      {res.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border ${STATUS_BADGE[res.status]}`}>
                        {res.status}
                      </span>
                      <span className={`text-xs text-[#B88252] transition-transform duration-200 ${isOpen ? "rotate-180 text-[#FFE7A3]" : ""}`}>
                        ▾
                      </span>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-3 pt-3 border-t border-[#9B683C]/25">
                      <div className="text-2xl font-black font-mono tabular-nums mb-2" style={{ color: res.color }}>
                        {res.qty}
                      </div>
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#B88252] mb-1">
                        <span>{res.pct}% capacity</span>
                        <span>~{res.daysLeft} days left</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#120E0B] overflow-hidden border border-[#9B683C]/25">
                        <div
                          className="h-full transition-all duration-500"
                          style={{ width: `${res.pct}%`, backgroundColor: res.color }}
                        />
                      </div>
                    </div>
                  )}
                </button>
              </SandDustBlock>
            );
          })}
        </div>

        {/* Inside Updates Bulletin (compact headline row; click to expand) */}
        <SandDustBlock dustIntensity={0.6} bleed={22}>
          <div className="sandstone-tile rounded-xl p-4 border-2">
            <h3 className="text-xs font-black uppercase tracking-[0.16em] engraved-text mb-3">
              Inside Updates &amp; Bulletins
            </h3>
            <div className="space-y-2">
              {insideUpdates.map((u, idx) => {
                const isOpen = openUpdateIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setOpenUpdateIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className={`w-full text-left bg-[#150E0A] px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                      isOpen ? "border-[#E07A2C]/60" : "border-[#9B683C]/25 hover:border-[#9B683C]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold border ${UPDATE_TONE[u.tone]}`}>
                        {u.tag}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono text-[#B88252]/80">{u.time}</span>
                        <span className={`text-[10px] text-[#B88252] transition-transform duration-200 ${isOpen ? "rotate-180 text-[#FFE7A3]" : ""}`}>
                          ▾
                        </span>
                      </div>
                    </div>
                    {isOpen && (
                      <p className="text-[11px] text-[#DCC7B0] leading-snug mt-2 pt-2 border-t border-[#9B683C]/20">
                        {u.msg}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </SandDustBlock>
      </div>

      {/* Live Cistern Forecast + Spice Delivery Audit (preserved backend modules!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <WaterPanel />
        <DeliveriesPanel onNotify={onNotify} />
      </div>
    </div>
  );
};

export default ResourcesPanel;
