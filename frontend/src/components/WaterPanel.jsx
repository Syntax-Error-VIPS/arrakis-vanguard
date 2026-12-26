import React, { useState, useEffect } from "react";
import { getWaterForecast } from "../api";

const WaterPanel = () => {
  const [forecast, setForecast] = useState(null);

  useEffect(() => {
    getWaterForecast({ cistern_liters: 1200, burn_rate: 180 })
      .then(res => setForecast(res.data))
      .catch(console.error);
  }, []);

  if (!forecast) {
    return <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 animate-pulse h-48" />;
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'critical': return 'bg-red-500 text-white';
      case 'warning': return 'bg-amber-500 text-white';
      default: return 'bg-emerald-500 text-white';
    }
  };

  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Water Cistern Forecast</h3>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${getStatusColor(forecast.status)}`}>
            {forecast.status}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
            <span className="block text-[10px] font-bold text-gray-400 uppercase">Cistern</span>
            <span className="text-lg font-black text-gray-900 font-mono">{forecast.cistern_liters} <span className="text-xs font-normal text-gray-500">L</span></span>
          </div>
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
            <span className="block text-[10px] font-bold text-gray-400 uppercase">Burn Rate</span>
            <span className="text-lg font-black text-gray-900 font-mono">{forecast.burn_rate} <span className="text-xs font-normal text-gray-500">L/d</span></span>
          </div>
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
            <span className="block text-[10px] font-bold text-gray-400 uppercase">Reserves</span>
            <span className="text-lg font-black text-amber-600 font-mono">{forecast.days_left} <span className="text-xs font-normal text-gray-500">Days</span></span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-[10px] font-bold text-gray-400 mb-1">
          <span>0 Days</span>
          <span>Critical Threshold (3d)</span>
          <span>14 Days</span>
        </div>
        <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              forecast.days_left < 3 ? 'bg-red-500' : forecast.days_left < 7 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, (forecast.days_left / 14) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default WaterPanel;
