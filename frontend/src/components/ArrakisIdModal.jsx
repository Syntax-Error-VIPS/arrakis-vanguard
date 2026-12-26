import React, { useState, useEffect } from "react";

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
          className="bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-1 rounded-full text-sm font-mono border border-amber-300 shadow-sm transition-colors"
        >
          ID: {localStorage.getItem("arrakis_id")} 🔄
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-8 border border-amber-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Identify Yourself</h2>
        <p className="text-gray-600 mb-6 text-sm">
          Enter your unique Arrakis ID (e.g., SIETCH-742) to isolate your simulation data.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Arrakis ID
            </label>
            <input
              type="text"
              value={arrakisId}
              onChange={(e) => setArrakisId(e.target.value)}
              placeholder="e.g. SIETCH-742"
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all font-mono"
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
    </div>
  );
};

export default ArrakisIdModal;
