import React, { useState } from "react";
import TacticalCanvas from "./TacticalCanvas";
import SandDustBlock from "./SandDustBlock";

const STANCE_STYLE = {
  HOSTILE: "bg-red-950/70 text-red-300 border-red-500/50",
  ELEVATED: "bg-purple-950/70 text-purple-300 border-purple-500/50",
  INFILTRATING: "bg-teal-950/70 text-teal-300 border-teal-500/50",
  OPPORTUNIST: "bg-amber-950/70 text-amber-300 border-amber-500/50",
};

const ClansPanel = ({ world }) => {
  const [selectedClanId, setSelectedClanId] = useState(world.clans[0]?.id || null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,500px)_1fr] gap-5 items-start">
      <div className="space-y-3">
        <TacticalCanvas
          world={world}
          mode="clans"
          selectedClanId={selectedClanId}
          title="100×100 · Off-World Clan Radar"
        />
        <SandDustBlock dustIntensity={0.55} bleed={20}>
          <div className="bg-[#241812] rounded-xl p-3.5 border border-[#9B683C]/40 text-xs text-[#DCC7B0] leading-relaxed">
            Hexagonal markers (<span className="text-[#F43F5E] font-bold">⬟</span>) pinpoint active off-world camps.
            Animated dashed arrows show predicted troop movement vectors toward our Sietch HQ at <b className="text-[#FFE7A3]">(50, 50)</b>. Click any clan card to lock radar focus.
          </div>
        </SandDustBlock>
      </div>

      {/* Clan Dossier Cards */}
      <div className="space-y-3">
        {world.clans.map((cl) => {
          const isFocus = selectedClanId === cl.id;
          const warBarColor =
            cl.warChancePct >= 75 ? "#EF4444" : cl.warChancePct >= 50 ? "#F59E0B" : "#34D399";
          const winBarColor =
            cl.winChancePct >= 60 ? "#34D399" : cl.winChancePct >= 40 ? "#F7CC4F" : "#F43F5E";

          return (
            <SandDustBlock key={cl.id} dustIntensity={0.65} bleed={24}>
              <button
                type="button"
                onClick={() => setSelectedClanId(cl.id)}
                className={`w-full text-left bg-[#241812] rounded-xl p-4 border-2 transition-all cursor-pointer shadow-lg ${
                  isFocus ? "scale-[1.01] shadow-[0_0_24px_rgba(244,63,94,0.22)]" : "border-[#9B683C]/35 hover:border-[#9B683C]/70"
                }`}
                style={{ borderColor: isFocus ? cl.color : undefined }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm inline-block"
                        style={{ backgroundColor: cl.color, boxShadow: `0 0 8px ${cl.color}` }}
                      />
                      <h3 className="text-sm font-black uppercase tracking-wider text-[#F5E6D3]">
                        {cl.name}
                      </h3>
                      <span className="text-[10px] font-mono text-[#B88252]">({cl.origin})</span>
                    </div>
                    <p className="text-[10px] font-mono text-[#C58B58] mt-0.5">
                      Camp ({cl.x}, {cl.y}) → Vector ({cl.tx}, {cl.ty}) · ETA ~{cl.etaHours}h
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border uppercase ${
                      STANCE_STYLE[cl.stance] || STANCE_STYLE.OPPORTUNIST
                    }`}
                  >
                    {cl.stance}
                  </span>
                </div>

                {/* Army, Tech & Weapons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#150E0A] p-2.5 rounded-lg border border-[#9B683C]/20 mb-3 text-[11px]">
                  <div>
                    <span className="block text-[9px] font-mono uppercase text-[#B88252]">Est. Army Count</span>
                    <span className="font-black font-mono text-[#F5E6D3]">{cl.army.toLocaleString()} troops</span>
                  </div>
                  <div>
                    <span className="block text-[9px] font-mono uppercase text-[#B88252]">Tech Level</span>
                    <span className="font-bold text-[#FFE7A3]">{cl.techTier}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-[9px] font-mono uppercase text-[#B88252]">Weapons &amp; Hardware</span>
                    <span className="text-[#DCC7B0]">{cl.weapons}</span>
                  </div>
                </div>

                {/* Win % vs War/Attack Chance % */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                  <div>
                    <div className="flex justify-between text-[10px] font-mono mb-1">
                      <span className="text-[#B88252]">OUR WIN PROBABILITY</span>
                      <b style={{ color: winBarColor }}>{cl.winChancePct}%</b>
                    </div>
                    <div className="h-2 rounded-full bg-[#120E0B] overflow-hidden border border-[#9B683C]/25">
                      <div
                        className="h-full transition-all duration-500"
                        style={{ width: `${cl.winChancePct}%`, backgroundColor: winBarColor }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] font-mono mb-1">
                      <span className="text-[#B88252]">UPCOMING ATTACK / WAR</span>
                      <b style={{ color: warBarColor }}>{cl.warChancePct}%</b>
                    </div>
                    <div className="h-2 rounded-full bg-[#120E0B] overflow-hidden border border-[#9B683C]/25">
                      <div
                        className="h-full transition-all duration-500"
                        style={{ width: `${cl.warChancePct}%`, backgroundColor: warBarColor }}
                      />
                    </div>
                  </div>
                </div>

                <p className="text-[10px] font-mono text-[#B88252]/90 italic">
                  Intel: {cl.movementNote}
                </p>
              </button>
            </SandDustBlock>
          );
        })}
      </div>
    </div>
  );
};

export default ClansPanel;
