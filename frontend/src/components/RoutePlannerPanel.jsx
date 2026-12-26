import React, { useState, useMemo } from "react";
import TacticalCanvas from "./TacticalCanvas";
import ControlsBar from "./ControlsBar";
import SandDustBlock from "./SandDustBlock";

const CLASS_FILTERS = [
  { id: "all", label: "All Classes", color: "#F5E6D3" },
  { id: "greedy", label: "Greedy", color: "#FF6B2B" },
  { id: "medium", label: "Medium", color: "#3EC3E3" },
  { id: "low", label: "Low-Risk", color: "#34D399" },
];

const RoutePlannerPanel = ({
  world,
  intensity,
  setIntensity,
  plan,
  setPlan,
  preset,
  setPreset,
  override,
  setOverride,
}) => {
  const [routeFilter, setRouteFilter] = useState("all");
  const [selectedSpice, setSelectedSpice] = useState(world.spicePoints[0]?.id || "all");
  const [selectedRouteId, setSelectedRouteId] = useState(null);

  const visibleRoutes = useMemo(() => {
    return world.routes.filter((rt) => {
      if (selectedRouteId && rt.id !== selectedRouteId) return false;
      if (selectedSpice !== "all" && rt.spiceId !== selectedSpice) return false;
      if (routeFilter !== "all" && rt.cls !== routeFilter) return false;
      return true;
    });
  }, [world.routes, routeFilter, selectedSpice, selectedRouteId]);

  const listRoutes = useMemo(() => {
    return world.routes.filter((rt) => {
      if (selectedSpice !== "all" && rt.spiceId !== selectedSpice) return false;
      if (routeFilter !== "all" && rt.cls !== routeFilter) return false;
      return true;
    });
  }, [world.routes, routeFilter, selectedSpice]);

  return (
    <div className="space-y-4">
      <ControlsBar
        intensity={intensity}
        setIntensity={setIntensity}
        plan={plan}
        setPlan={setPlan}
        preset={preset}
        setPreset={setPreset}
        override={override}
        setOverride={setOverride}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,500px)_1fr] gap-5 items-start">
        <div className="space-y-3">
          <TacticalCanvas
            world={world}
            mode="routes"
            visibleRoutes={visibleRoutes}
            selectedRouteId={selectedRouteId}
            selectedSpiceId={selectedSpice === "all" ? null : selectedSpice}
            title="100×100 · Divergent Route Planner"
          />
          <SandDustBlock dustIntensity={0.55} bleed={20}>
            <div className="bg-[#241812] rounded-xl p-3.5 border border-[#9B683C]/40 flex flex-wrap gap-x-4 gap-y-2 text-[10px] font-mono">
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#FF6B2B] inline-block" /> Greedy (direct strike)</span>
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#3EC3E3] inline-block" /> Medium (flank corridor)</span>
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#34D399] inline-block" /> Low-Risk (wide rock arc)</span>
            </div>
          </SandDustBlock>
        </div>

        {/* Route Classifier & Resource / Casualty Breakdown */}
        <SandDustBlock dustIntensity={0.6} bleed={24}>
          <div className="bg-[#241812] rounded-xl p-4 border border-[#9B683C]/45 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h2 className="text-xs font-black uppercase tracking-[0.16em] text-[#FFE7A3]">
                Routes · Resources &amp; Casualty Estimates ({listRoutes.length})
              </h2>
              {selectedRouteId && (
                <button
                  type="button"
                  onClick={() => setSelectedRouteId(null)}
                  className="text-[10px] font-mono text-[#3EC3E3] hover:underline cursor-pointer"
                >
                  Show All
                </button>
              )}
            </div>

            {/* Class Filter Pills */}
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {CLASS_FILTERS.map((cf) => {
                const active = routeFilter === cf.id;
                return (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => {
                      setRouteFilter(cf.id);
                      setSelectedRouteId(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                      active ? "bg-black/60" : "bg-[#150E0A] text-[#B88252] border-[#9B683C]/30"
                    }`}
                    style={{ borderColor: active ? cf.color : undefined, color: active ? cf.color : undefined }}
                  >
                    {cf.id !== "all" && "● "}
                    {cf.label}
                  </button>
                );
              })}
            </div>

            {/* Spice Site Chips */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedSpice("all");
                  setSelectedRouteId(null);
                }}
                className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border cursor-pointer ${
                  selectedSpice === "all"
                    ? "border-[#F7CC4F] text-[#F7CC4F] bg-[#F7CC4F]/15"
                    : "border-[#9B683C]/30 text-[#B88252] bg-[#150E0A]"
                }`}
              >
                All Sites
              </button>
              {world.spicePoints.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    setSelectedSpice(sp.id);
                    setSelectedRouteId(null);
                  }}
                  className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border cursor-pointer ${
                    selectedSpice === sp.id
                      ? "border-[#F7CC4F] text-[#F7CC4F] bg-[#F7CC4F]/15"
                      : "border-[#9B683C]/30 text-[#B88252] bg-[#150E0A]"
                  }`}
                >
                  ◆ {sp.id}
                </button>
              ))}
            </div>

            {/* Detailed Route Cards */}
            <div className="space-y-2.5 max-h-[410px] overflow-y-auto pr-1">
              {listRoutes.map((rt) => {
                const isPicked = selectedRouteId === rt.id;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setSelectedRouteId(isPicked ? null : rt.id)}
                    className={`w-full text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      isPicked ? "bg-black/65 shadow-lg" : "bg-[#150E0A] border-[#9B683C]/25 hover:border-[#9B683C]/65"
                    }`}
                    style={{ borderColor: isPicked ? rt.color : undefined }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: rt.color, boxShadow: `0 0 8px ${rt.color}` }}
                        />
                        <span className="text-xs font-black text-[#F5E6D3]">
                          HQ → {rt.spiceId}
                        </span>
                        <span
                          className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: `${rt.color}22`, color: rt.color }}
                        >
                          {rt.cls === "low" ? "Low-Risk" : rt.cls}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-[#F5E6D3]">
                        <b>{rt.distance} km</b> · ~{rt.etaMin} min
                      </span>
                    </div>

                    {/* Resource & Casualty Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] font-mono">
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Est. Water Used</span>
                        <b className="text-[#38BDF8]">{rt.waterL} L</b>
                      </div>
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Est. Fuel Used</span>
                        <b className="text-[#E07A2C]">{rt.fuelCells} cells</b>
                      </div>
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Est. Spice Yield</span>
                        <b className="text-[#F7CC4F]">{rt.spiceKg} kg</b>
                      </div>
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Est. Casualties</span>
                        <b className={rt.estDeathsAvg >= 8 ? "text-red-400" : rt.estDeathsAvg >= 4 ? "text-amber-300" : "text-emerald-400"}>
                          {rt.estDeathsMin}–{rt.estDeathsMax} deaths
                        </b>
                      </div>
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Worm / Ambush</span>
                        <b className="text-[#FF8A75]">
                          {rt.wormExposurePct}% / {rt.clanAmbushPct}%
                        </b>
                      </div>
                      <div className="bg-black/35 rounded px-2 py-1">
                        <span className="block text-[8px] text-[#B88252] uppercase">Survival Rate</span>
                        <b className={rt.survivalPct >= 88 ? "text-emerald-400" : rt.survivalPct >= 75 ? "text-amber-300" : "text-red-400"}>
                          {rt.survivalPct}%
                        </b>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </SandDustBlock>
      </div>
    </div>
  );
};

export default RoutePlannerPanel;
