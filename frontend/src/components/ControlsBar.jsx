import React from "react";

const ControlsBar = ({
  intensity,
  setIntensity,
  plan,
  setPlan,
  preset,
  setPreset,
  override,
  setOverride
}) => {
  return (
    <div className="bg-white border-b border-gray-200 p-4 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-8">

        {/* Harvest Intensity Slider */}
        <div className="flex flex-col gap-1 min-w-[200px]">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Harvest Intensity</label>
            <span className="font-mono text-sm font-bold text-amber-600">{(intensity * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={intensity}
            onChange={(e) => setIntensity(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>

        {/* Plan Switcher */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Mission Plan</label>
          <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            {['safe', 'balanced', 'greedy'].map((p) => (
              <button
                key={p}
                onClick={() => setPlan(p)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-all capitalize ${
                  plan === p
                    ? 'bg-white text-amber-600 shadow-sm ring-1 ring-black/5'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Scenario Preset</label>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="bg-gray-50 border border-gray-200 text-gray-900 text-xs font-semibold rounded-lg focus:ring-amber-500 focus:border-amber-500 block p-1.5 outline-none transition-all"
          >
            <option value="normal">Normal Ops</option>
            <option value="worm_surge">Worm Surge</option>
            <option value="sabotage">Sabotage Risk</option>
          </select>
        </div>

        {/* Override Toggle */}
        <div className="flex items-center gap-3 ml-auto">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Human Override</span>
            <span className={`text-[9px] font-bold ${override ? 'text-red-500' : 'text-green-500'}`}>
              {override ? 'MANUAL' : 'AUTO-PILOT'}
            </span>
          </div>
          <button
            onClick={() => setOverride(!override)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ring-2 ring-offset-2 ${
              override ? 'bg-red-500 ring-red-400' : 'bg-gray-200 ring-transparent'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                override ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

      </div>
    </div>
  );
};

export default ControlsBar;
