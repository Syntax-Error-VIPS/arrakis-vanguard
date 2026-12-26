import React, { useState, useEffect } from "react";
import SandDustBlock from "./SandDustBlock";

const ArrakisIdModal = ({ onIdSet }) => {
  const [arrakisId, setArrakisId] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const savedId = localStorage.getItem("arrakis_id");
    if (!savedId) {
      setIsOpen(true);
    } else {
      onIdSet(savedId);
    }
  }, [onIdSet]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (arrakisId.trim()) {
      const normalizedId = arrakisId.trim().toUpperCase();
      localStorage.setItem("arrakis_id", normalizedId);
      onIdSet(normalizedId);
      setIsOpen(false);
    }
  };

  const handleSwitch = () => {
    setIsOpen(true);
  };

  if (!isOpen) {
    return (
      <div className="fixed top-4 right-4 z-50">
        <button
          onClick={handleSwitch}
          className="bg-espresso hover:bg-black text-amber-500 px-3 py-1 rounded-full text-sm font-mono border border-sandstone shadow-sm transition-colors"
        >
          ID: {localStorage.getItem("arrakis_id")} 🔄
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-obsidian/90 backdrop-blur-md flex items-center justify-center z-[100] p-4">
      <SandDustBlock dustIntensity={1} bleed={48} className="max-w-md w-full">
      <div className="bg-espresso rounded-xl shadow-2xl w-full p-8 border border-sandstone">
        <h2 className="text-2xl font-bold text-cream mb-2">Identify Yourself</h2>
        <p className="text-ochre mb-6 text-sm">
          Enter your unique Arrakis ID (e.g., SIETCH-742) to isolate your simulation data.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ochre uppercase tracking-wider mb-1">
              Arrakis ID
            </label>
            <input
              type="text"
              value={arrakisId}
              onChange={(e) => setArrakisId(e.target.value)}
              placeholder="e.g. SIETCH-742"
              className="w-full px-4 py-3 rounded-lg bg-obsidian border border-sandstone text-cream focus:ring-2 focus:ring-amber-600 focus:border-amber-600 outline-none transition-all font-mono"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-lg shadow-lg transition-transform active:scale-95"
          >
            Access Terminal
          </button>
        </form>
      </div>
      </SandDustBlock>
    </div>
  );
};

export default ArrakisIdModal;
