import React, { useState, useEffect, useCallback } from "react";
import { getDeliveries, postDeliveriesVerify } from "../api";
import SandDustBlock from "./SandDustBlock";

const DeliveriesPanel = ({ onNotify }) => {
  const [deliveries, setDeliveries] = useState([]);
  const [isFallback, setIsFallback] = useState(false);
  const [error, setError] = useState(null);
  const [openManifestId, setOpenManifestId] = useState(null);
  const [manifestId, setManifestId] = useState("M-102");
  const [crewId, setCrewId] = useState("C-1");
  const [spiceMined, setSpiceMined] = useState(500);
  const [spiceReceived, setSpiceReceived] = useState(420);
  const [routeOk, setRouteOk] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchDeliveriesList = useCallback(async () => {
    setError(null);
    try {
      const res = await getDeliveries();
      if (Array.isArray(res?.data)) {
        setDeliveries(res.data);
        setIsFallback(!!res.fallback);
      } else {
        setDeliveries([]);
        setError("Unexpected deliveries response format.");
      }
    } catch {
      setError("Failed to fetch spice manifests.");
    }
  }, []);

  useEffect(() => {
    fetchDeliveriesList();
  }, [fetchDeliveriesList]);

  const handleVerify = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        manifest_id: manifestId,
        crew_id: crewId,
        spice_mined: parseFloat(spiceMined),
        spice_received: parseFloat(spiceReceived),
        route_ok: routeOk,
      };
      const res = await postDeliveriesVerify(payload);
      const record = {
        ...payload,
        ...res.data,
      };
      setDeliveries((prev) => [record, ...prev.filter((d) => d.manifest_id !== record.manifest_id)]);
      setOpenManifestId(record.manifest_id);
      setIsFallback(!!res.fallback);
      onNotify?.(
        res.fallback
          ? `Manifest ${record.manifest_id} verified locally (${record.status}).`
          : `Manifest ${record.manifest_id} verified (${record.status}).`,
        res.fallback ? "warn" : "info"
      );
    } catch {
      setError("Could not verify manifest.");
      onNotify?.("Manifest verification failed.", "error");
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
    <div className="sandstone-tile rounded-xl p-6 border-2 flex flex-col justify-between">
      <div>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-black engraved-text uppercase tracking-wider">Spice Deliveries & Audit</h3>
            {isFallback && (
              <span className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase border border-amber-500/40 text-amber-300 bg-amber-950/60">
                Demo Data
              </span>
            )}
          </div>
          <span className="text-xs font-mono font-bold tabular-nums engraved-sub">{deliveries.length} Manifests</span>
        </div>

        {error && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchDeliveriesList}
              className="text-[10px] font-mono uppercase underline cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Verification Form */}
        <SandDustBlock dustIntensity={0.65} bleed={24} className="mb-4">
        <form onSubmit={handleVerify} className="bg-obsidian p-4 rounded-xl border border-sandstone/30 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Spice Mined</label>
              <input
                type="number"
                value={spiceMined}
                onChange={(e) => setSpiceMined(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono tabular-nums text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-ochre uppercase">Spice Received</label>
              <input
                type="number"
                value={spiceReceived}
                onChange={(e) => setSpiceReceived(e.target.value)}
                className="w-full bg-espresso border border-sandstone/50 rounded px-2 py-1 text-xs font-mono tabular-nums text-cream focus:border-amber-600 outline-none"
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-1.5 rounded text-xs shadow transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Verifying...' : 'Verify Manifest'}
            </button>
          </div>
        </form>
        </SandDustBlock>

        {/* Deliveries List & Discrepancies (compact title row; click to expand) */}
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {deliveries.length === 0 ? (
            <div className="bg-obsidian/70 rounded-lg border border-sandstone/20 px-4 py-5 text-center text-xs text-ochre/80">
              No manifests audited yet. Submit the form above to verify a delivery.
            </div>
          ) : (
            deliveries.map((del) => {
              const isOpen = openManifestId === del.manifest_id;
              return (
                <SandDustBlock key={del.manifest_id} dustIntensity={0.6} bleed={20}>
                  <button
                    type="button"
                    onClick={() => setOpenManifestId(isOpen ? null : del.manifest_id)}
                    aria-expanded={isOpen}
                    className={`w-full text-left bg-obsidian px-3.5 py-2.5 rounded-lg border transition-all cursor-pointer ${
                      isOpen ? "border-amber-600/70" : "border-sandstone/20 hover:border-sandstone/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cream">{del.manifest_id}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${getStatusBadge(del.status)}`}>
                          {del.status}
                        </span>
                      </div>
                      <span className={`text-xs text-ochre transition-transform duration-200 ${isOpen ? "rotate-180 text-amber-500" : ""}`}>
                        ▾
                      </span>
                    </div>
                    {isOpen && (
                      <div className="mt-2 pt-2 border-t border-sandstone/20">
                        <div className="text-[10px] text-ochre tabular-nums">
                          Mined: <span className="font-mono">{del.spice_mined}</span> | Received: <span className="font-mono">{del.spice_received}</span> | Discrepancy: <span className="font-mono font-bold text-amber-600">{del.discrepancy_pct}%</span>
                        </div>
                        {del.reasons && del.reasons.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {del.reasons.map((r, i) => (
                              <span key={i} className="bg-red-900/40 text-red-400 border border-red-500/30 text-[9px] font-mono px-1 rounded">
                                {r}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                </SandDustBlock>
              );
            })
          )}
        </div>
      </div>
    </div>
    </SandDustBlock>
  );
};

export default DeliveriesPanel;
