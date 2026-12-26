import React, { useState, useEffect } from "react";
import { getWaterForecast } from "../api";
import SandDustBlock from "./SandDustBlock";

const WaterPanel = () => {
  const [forecast, setForecast] = useState(null);

  useEffect(() => {
    getWaterForecast({ cistern_liters: 1200, burn_rate: 180 })
      .then(res => setForecast(res.data))
      .catch(console.error);
  }, []);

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
    <div className="bg-espresso rounded-xl p-6 shadow-sm border border-sandstone flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-bold text-ochre uppercase tracking-wider">Water Cistern Forecast</h3>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusColor(forecast.status)}`}>
            {forecast.status}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-4">
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Cistern</span>
              <span className="text-lg font-black text-cream font-mono">{forecast.cistern_liters} <span className="text-xs font-normal text-ochre">L</span></span>
            </div>
          </SandDustBlock>
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Burn Rate</span>
              <span className="text-lg font-black text-cream font-mono">{forecast.burn_rate} <span className="text-xs font-normal text-ochre">L/d</span></span>
            </div>
          </SandDustBlock>
          <SandDustBlock dustIntensity={0.75} bleed={26}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/40">
              <span className="block text-[10px] font-bold text-ochre uppercase">Reserves</span>
              <span className="text-lg font-black text-amber-600 font-mono">{forecast.days_left} <span className="text-xs font-normal text-ochre">Days</span></span>
            </div>
          </SandDustBlock>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-[10px] font-bold text-ochre mb-1">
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
