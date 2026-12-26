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
  onNotify,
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
        setPlan={(nextPlan) => {
          setPlan(nextPlan);
          onNotify?.(`Mission plan switched to ${nextPlan.toUpperCase()}.`);
        }}
        preset={preset}
        setPreset={(nextPreset) => {
          setPreset(nextPreset);
          onNotify?.(`Scenario preset set to ${nextPreset.replace("_", " ").toUpperCase()}.`);
        }}
        override={override}
        setOverride={(nextVal) => {
          setOverride(nextVal);
          onNotify?.(nextVal ? "Manual override engaged." : "Auto-pilot restored.");
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,500px)_1fr] gap-5 items-start">
        <div className="space-y-3">
          <TacticalCanvas
            world={world}
            mode="routes"
            visibleRoutes={visibleRoutes}
            selectedRouteId={selectedRouteId}
            selectedSpiceId={selectedSpice === "all" ? null : selectedSpice}
            onPointerClick={(hit) => {
              if (hit.type === "SPICE") {
                setSelectedSpice(hit.id);
                const firstRoute = world.routes.find(
                  (rt) => rt.spiceId === hit.id && (routeFilter === "all" || rt.cls === routeFilter)
                ) || world.routes.find((rt) => rt.spiceId === hit.id);
                if (firstRoute) {
                  setSelectedRouteId(firstRoute.id);
                }
              }
            }}
            title="100×100 · Divergent Route Planner"
          />
          <SandDustBlock dustIntensity={0.55} bleed={20}>
            <div className="sandstone-tile rounded-xl p-3.5 border-2 flex flex-wrap gap-x-4 gap-y-2 text-[10px] font-mono font-bold engraved-sub">
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#FF6B2B] inline-block" /> Greedy (direct strike)</span>
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#3EC3E3] inline-block" /> Medium (flank corridor)</span>
              <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-[#34D399] inline-block" /> Low-Risk (wide rock arc)</span>
            </div>
          </SandDustBlock>
        </div>

        {/* Route Classifier & Resource / Casualty Breakdown */}
        <SandDustBlock dustIntensity={0.6} bleed={24}>
          <div className="sandstone-tile rounded-xl p-4 border-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h2 className="text-xs font-black uppercase tracking-[0.16em] engraved-text">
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

            {/* Detailed Route Cards (compact title row; click to expand details) */}
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {listRoutes.length === 0 ? (
                <div className="bg-[#150E0A] border border-[#9B683C]/25 rounded-xl px-4 py-6 text-center text-xs text-[#B88252]">
                  No routes match the current filter. Try selecting All Classes or All Sites.
                </div>
              ) : (
                listRoutes.map((rt) => {
                const isPicked = selectedRouteId === rt.id;
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setSelectedRouteId(isPicked ? null : rt.id)}
                    aria-expanded={isPicked}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
                      isPicked
                        ? "bg-black/65 shadow-lg border-2"
                        : "bg-[#150E0A] border-[#9B683C]/25 hover:border-[#9B683C]/65"
                    }`}
                    style={{ borderColor: isPicked ? rt.color : undefined }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: rt.color, boxShadow: `0 0 8px ${rt.color}` }}
                        />
                        <span className="text-xs font-black text-[#F5E6D3] truncate">
                          HQ → {rt.spiceId}
                        </span>
                        <span
                          className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-bold shrink-0"
                          style={{ backgroundColor: `${rt.color}22`, color: rt.color }}
                        >
                          {rt.cls === "low" ? "Low-Risk" : rt.cls}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-[10px] font-mono tabular-nums text-[#DCC7B0]">
                          <b>{rt.distance} km</b> · ~{rt.etaMin} min
                        </span>
                        <span className={`text-[10px] text-[#B88252] transition-transform duration-200 ${isPicked ? "rotate-180 text-[#FFE7A3]" : ""}`}>
                          ▾
                        </span>
                      </div>
                    </div>

                    {isPicked && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] font-mono tabular-nums mt-3 pt-2.5 border-t border-[#9B683C]/25">
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Est. Water Used</span>
                          <b className="text-[#38BDF8]">{rt.waterL} L</b>
                        </div>
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Est. Fuel Used</span>
                          <b className="text-[#E07A2C]">{rt.fuelCells} cells</b>
                        </div>
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Est. Spice Yield</span>
                          <b className="text-[#F7CC4F]">{rt.spiceKg} kg</b>
                        </div>
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Est. Casualties</span>
                          <b className={rt.estDeathsAvg >= 8 ? "text-red-400" : rt.estDeathsAvg >= 4 ? "text-amber-300" : "text-emerald-400"}>
                            {rt.estDeathsMin}–{rt.estDeathsMax} deaths
                          </b>
                        </div>
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Worm / Ambush</span>
                          <b className="text-[#FF8A75]">
                            {rt.wormExposurePct}% / {rt.clanAmbushPct}%
                          </b>
                        </div>
                        <div className="bg-black/35 rounded px-2 py-1.5">
                          <span className="block text-[8px] text-[#B88252] uppercase">Survival Rate</span>
                          <b className={rt.survivalPct >= 88 ? "text-emerald-400" : rt.survivalPct >= 75 ? "text-amber-300" : "text-red-400"}>
                            {rt.survivalPct}%
                          </b>
                        </div>
                      </div>
                    )}
                  </button>
                );
              }))}
            </div>
          </div>
        </SandDustBlock>
      </div>
    </div>
  );
};

export default RoutePlannerPanel;
