import React, { useState, useEffect, useCallback } from "react";
import { getWaterForecast } from "../api";
import SandDustBlock from "./SandDustBlock";

const WaterPanel = () => {
  const [forecast, setForecast] = useState(null);
  const [isFallback, setIsFallback] = useState(false);
  const [error, setError] = useState(null);

  const loadForecast = useCallback(() => {
    setError(null);
    getWaterForecast({ cistern_liters: 1200, burn_rate: 180 })
      .then((res) => {
        if (res?.data && typeof res.data === "object" && typeof res.data.days_left === "number") {
          setForecast(res.data);
          setIsFallback(!!res.fallback);
        } else {
          setError("Invalid forecast response received.");
        }
      })
      .catch(() => setError("Unable to reach water telemetry service."));
  }, []);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  if (error) {
    return (
      <div className="bg-espresso rounded-xl p-6 shadow-sm border border-red-500/40 flex flex-col items-start gap-3">
        <h3 className="text-xs font-bold text-red-300 uppercase tracking-wider">Water Cistern Forecast</h3>
        <p className="text-xs text-[#DCC7B0]">{error}</p>
        <button
          type="button"
          onClick={loadForecast}
          className="px-3 py-1.5 rounded-lg bg-[#150E0A] border border-sandstone/50 hover:border-amber-600 text-xs font-mono text-[#FFE7A3] cursor-pointer"
        >
          ↻ Retry
        </button>
      </div>
    );
  }

  if (!forecast) {
    return <div className="bg-espresso rounded-xl p-6 shadow-sm border border-sandstone animate-pulse h-48" />;
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'critical': return 'bg-red-600 text-white';
      case 'warning': return 'bg-amber-600 text-white';
      default: return 'bg-emerald-600 text-white';
    }
  };

  return (
    <SandDustBlock dustIntensity={0.95} bleed={42} className="w-full">
    <div className="sandstone-tile rounded-xl p-6 border-2 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-black engraved-text uppercase tracking-wider">Water Cistern Forecast</h3>
            {isFallback && (
              <span className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase border border-amber-500/40 text-amber-300 bg-amber-950/60">
                Demo Data
              </span>
            )}
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusColor(forecast.status)}`}>
            {forecast.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4">
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Cistern</span>
              <span className="text-lg font-black text-cream font-mono tabular-nums">{forecast.cistern_liters} <span className="text-xs font-normal text-ochre">L</span></span>
            </div>
          </SandDustBlock>
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Burn Rate</span>
              <span className="text-lg font-black text-cream font-mono tabular-nums">{forecast.burn_rate} <span className="text-xs font-normal text-ochre">L/d</span></span>
            </div>
          </SandDustBlock>
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Reserves</span>
              <span className="text-lg font-black text-amber-600 font-mono tabular-nums">{forecast.days_left} <span className="text-xs font-normal text-ochre">Days</span></span>
            </div>
          </SandDustBlock>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-[10px] font-bold engraved-sub mb-1 tabular-nums">
          <span>0 Days</span>
          <span>Critical Threshold (3d)</span>
          <span>14 Days</span>
        </div>
        <div className="w-full bg-obsidian h-2 rounded-full overflow-hidden border border-sandstone/30">
          <div
            className={`h-full transition-all duration-500 ${
              forecast.days_left < 3 ? 'bg-red-500' : forecast.days_left < 7 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, (forecast.days_left / 14) * 100)}%` }}
          />
        </div>
      </div>
    </div>
    </SandDustBlock>
  );
};

export default WaterPanel;
