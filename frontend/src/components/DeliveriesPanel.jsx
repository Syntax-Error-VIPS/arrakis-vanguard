import React, { useState, useEffect } from "react";
import { getDeliveries, postDeliveriesVerify } from "../api";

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
      case 'quarantined': return 'bg-red-100 text-red-700 border-red-200';
      case 'flagged': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    }
  };

  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Spice Deliveries & Audit</h3>
          <span className="text-xs font-mono text-gray-400">{deliveries.length} Manifests</span>
        </div>

        {/* Verification Form */}
        <form onSubmit={handleVerify} className="bg-gray-50 p-4 rounded-xl border border-gray-200 mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase">Manifest ID</label>
              <input
                type="text"
                value={manifestId}
                onChange={(e) => setManifestId(e.target.value)}
                className="w-full bg-white border border-gray-300 rounded px-2 py-1 text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase">Crew ID</label>
              <input
                type="text"
                value={crewId}
                onChange={(e) => setCrewId(e.target.value)}
                className="w-full bg-white border border-gray-300 rounded px-2 py-1 text-xs font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase">Spice Mined</label>
              <input
                type="number"
                value={spiceMined}
                onChange={(e) => setSpiceMined(e.target.value)}
                className="w-full bg-white border border-gray-300 rounded px-2 py-1 text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase">Spice Received</label>
              <input
                type="number"
                value={spiceReceived}
                onChange={(e) => setSpiceReceived(e.target.value)}
                className="w-full bg-white border border-gray-300 rounded px-2 py-1 text-xs font-mono"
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
                className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
              />
              <span className="text-xs font-semibold text-gray-700">Route Integrity OK</span>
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

        {/* Deliveries List & Discrepancies */}
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {deliveries.map((del) => (
            <div key={del.manifest_id} className="bg-white p-3 rounded-lg border border-gray-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-gray-900">{del.manifest_id}</span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${getStatusBadge(del.status)}`}>
                    {del.status}
                  </span>
                </div>
                <div className="text-[10px] text-gray-500 mt-0.5">
                  Mined: <span className="font-mono">{del.spice_mined}</span> | Received: <span className="font-mono">{del.spice_received}</span> | Discrepancy: <span className="font-mono font-bold text-amber-600">{del.discrepancy_pct}%</span>
                </div>
                {del.reasons && del.reasons.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {del.reasons.map((r, i) => (
                      <span key={i} className="bg-red-50 text-red-600 border border-red-200 text-[9px] font-mono px-1 rounded">
                        {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DeliveriesPanel;
