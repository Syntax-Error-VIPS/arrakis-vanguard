import React, { useState, useEffect, useRef } from "react";
import SandDustBlock from "./SandDustBlock";

const ControlsBar = ({
  intensity,
  setIntensity,
  preset,
  setPreset,
  override,
  setOverride
}) => {
  const [draftIntensity, setDraftIntensity] = useState(intensity);
  const debounceRef = useRef(null);

  useEffect(() => {
    setDraftIntensity(intensity);
  }, [intensity]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const commitIntensity = (val) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (val !== intensity) {
      setIntensity(val);
    }
  };

  const handleSliderChange = (e) => {
    const val = parseFloat(e.target.value);
    setDraftIntensity(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => commitIntensity(val), 180);
  };

  return (
    <SandDustBlock dustIntensity={0.8} bleed={30} className="w-full">
    <div className="bg-obsidian rounded-xl border border-sandstone/50 p-4 z-40">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-4 sm:gap-8">

        {/* Harvest Intensity Slider (smooth local drag, commits on release/settle) */}
        <div className="flex flex-col gap-1.5 min-w-0 w-full sm:w-auto sm:min-w-[220px]">
          <div className="flex justify-between items-center">
            <label htmlFor="harvest-intensity-slider" className="text-[10px] font-bold text-ochre uppercase tracking-tighter">Harvest Intensity</label>
            <span className="font-mono tabular-nums text-sm font-bold text-amber-600">{(draftIntensity * 100).toFixed(0)}%</span>
          </div>
          <input
            id="harvest-intensity-slider"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={draftIntensity}
            onChange={handleSliderChange}
            onPointerUp={() => commitIntensity(draftIntensity)}
            onMouseUp={() => commitIntensity(draftIntensity)}
            onTouchEnd={() => commitIntensity(draftIntensity)}
            onKeyUp={() => commitIntensity(draftIntensity)}
            className="w-full h-2.5 bg-espresso rounded-lg appearance-none cursor-pointer accent-amber-600 touch-none"
          />
        </div>

        {/* Preset Selector */}
        <div className="flex flex-col gap-1 min-w-0">
          <label className="text-[10px] font-bold text-ochre uppercase tracking-tighter">Scenario Preset</label>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="bg-espresso border border-sandstone text-cream text-xs font-semibold rounded-lg focus:ring-amber-600 focus:border-amber-600 block p-1.5 outline-none transition-all"
          >
            <option value="normal">Normal Ops</option>
            <option value="worm_surge">Worm Surge</option>
            <option value="sabotage">Sabotage Risk</option>
          </select>
        </div>

        {/* Override Toggle */}
        <div className="flex items-center gap-3 ml-auto">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-ochre uppercase tracking-tighter">Human Override</span>
            <span className={`text-[9px] font-bold ${override ? 'text-red-500' : 'text-green-500'}`}>
              {override ? 'MANUAL' : 'AUTO-PILOT'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOverride(!override)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ring-2 ring-offset-2 ring-offset-obsidian cursor-pointer ${
              override ? 'bg-red-500 ring-red-400' : 'bg-espresso ring-transparent'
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
    </SandDustBlock>
  );
};

export default ControlsBar;
