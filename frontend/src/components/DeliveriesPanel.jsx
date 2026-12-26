import React, { useState, useEffect } from "react";
import { getDeliveries, postDeliveriesVerify } from "../api";
import SandDustBlock from "./SandDustBlock";

const DeliveriesPanel = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [manifestId, setManifestId] = useState("M-102");
  const [crewId, setCrewId] = useState("C-1");
  const [spiceMined, setSpiceMined] = useState(500);
  const [spiceReceived, setSpiceReceived] = useState(420);
  const [routeOk, setRouteOk] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchDeliveriesList = async () => {
    try {
      const res = await getDeliveries();
      setDeliveries(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDeliveriesList();
  }, []);

  const handleVerify = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        manifest_id: manifestId,
        crew_id: crewId,
        spice_mined: parseFloat(spiceMined),
        spice_received: parseFloat(spiceReceived),
        route_ok: routeOk,
      };
      const res = await postDeliveriesVerify(payload);
      // Append or update in list
      setDeliveries((prev) => [res.data, ...prev.filter(d => d.manifest_id !== res.data.manifest_id)]);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'quarantined': return 'bg-red-900/40 text-red-400 border-red-500/50';
      case 'flagged': return 'bg-amber-900/40 text-amber-400 border-amber-500/50';
      default: return 'bg-emerald-900/40 text-emerald-400 border-emerald-500/50';
    }
  };

  return (
    <SandDustBlock dustIntensity={0.9} bleed={42} className="w-full">
    <div className="bg-espresso rounded-xl p-6 shadow-sm border border-sandstone flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-bold text-ochre uppercase tracking-wider">Spice Deliveries & Audit</h3>
          <span className="text-xs font-mono text-ochre/60">{deliveries.length} Manifests</span>
        </div>

        {/* Verification Form */}
        <SandDustBlock dustIntensity={0.65} bleed={24} className="mb-4">
        <form onSubmit={handleVerify} className="bg-obsidian p-4 rounded-xl border border-sandstone/30 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Manifest ID</label>
              <input
                type="text"
                value={manifestId}
                onChange={(e) => setManifestId(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Crew ID</label>
              <input
                type="text"
                value={crewId}
                onChange={(e) => setCrewId(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Spice Mined</label>
              <input
                type="number"
                value={spiceMined}
                onChange={(e) => setSpiceMined(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Spice Received</label>
              <input
                type="number"
                value={spiceReceived}
                onChange={(e) => setSpiceReceived(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={routeOk}
                onChange={(e) => setRouteOk(e.target.checked)}
                className="rounded border-sandstone text-amber-600 focus:ring-amber-500 bg-espresso"
              />
              <span className="text-xs font-semibold text-cream">Route Integrity OK</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-1.5 rounded text-xs shadow transition-all disabled:opacity-50"
            >
              {submitting ? 'Verifying...' : 'Verify Manifest'}
            </button>
          </div>
        </form>
        </SandDustBlock>

        {/* Deliveries List & Discrepancies */}
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {deliveries.map((del) => (
            <SandDustBlock key={del.manifest_id} dustIntensity={0.6} bleed={20}>
            <div className="bg-obsidian p-3 rounded-lg border border-sandstone/20 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cream">{del.manifest_id}</span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${getStatusBadge(del.status)}`}>
                    {del.status}
                  </span>
                </div>
                <div className="text-[10px] text-ochre mt-0.5">
                  Mined: <span className="font-mono">{del.spice_mined}</span> | Received: <span className="font-mono">{del.spice_received}</span> | Discrepancy: <span className="font-mono font-bold text-amber-600">{del.discrepancy_pct}%</span>
                </div>
                {del.reasons && del.reasons.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {del.reasons.map((r, i) => (
                      <span key={i} className="bg-red-900/40 text-red-400 border border-red-500/30 text-[9px] font-mono px-1 rounded">
                        {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            </SandDustBlock>
          ))}
        </div>
      </div>
    </div>
    </SandDustBlock>
  );
};

export default DeliveriesPanel;
