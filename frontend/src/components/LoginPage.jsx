import React, { useState, useMemo, useRef } from "react";
import SandDustBlock from "./SandDustBlock";

export const PLAYABLE_CLANS = [
  {
    id: "HQ",
    name: "Sietch Vanguard",
    origin: "Central Sietch (HQ)",
    color: "#FFE7A3",
    x: 50,
    y: 50,
    tag: "DESERT ALLIANCE",
  },
  {
    id: "C1",
    name: "House Harkonnen",
    origin: "Giedi Prime",
    color: "#F43F5E",
    x: 19,
    y: 26,
    tag: "HEAVY INDUSTRIAL",
  },
  {
    id: "C2",
    name: "Sardaukar Legion",
    origin: "Salusa Secundus",
    color: "#C084FC",
    x: 80,
    y: 25,
    tag: "IMPERIAL ELITE",
  },
  {
    id: "C3",
    name: "Outer Rim Smugglers",
    origin: "Tupile Corridor",
    color: "#F59E0B",
    x: 78,
    y: 78,
    tag: "GUERRILLA CORPS",
  },
  {
    id: "C4",
    name: "House Ordos Enclave",
    origin: "Sigma Draconis",
    color: "#2DD4BF",
    x: 20,
    y: 80,
    tag: "CYBER & STEALTH",
  },
];

const ACCOUNTS_KEY = "av_accounts_v1";

const hashPassword = async (password) => {
  const input = `arrakis:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Lightweight deterministic fallback for non-secure contexts
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return `fb_${(h >>> 0).toString(16)}`;
};

const loadAccounts = () => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return {};
};

const saveAccounts = (accounts) => {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
};

const LoginPage = ({ onAuthSuccess, onSandTransition }) => {
  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const cardRef = useRef(null);
  const [arrakisId, setArrakisId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [selectedClanId, setSelectedClanId] = useState("HQ");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const normalizedId = arrakisId.trim().toUpperCase();
  const existingAccounts = useMemo(() => loadAccounts(), [mode]);
  const idTaken =
    mode === "register" &&
    normalizedId.length > 0 &&
    Boolean(existingAccounts[normalizedId]);

  const activeClan =
    PLAYABLE_CLANS.find((c) => c.id === selectedClanId) || PLAYABLE_CLANS[0];

  const handleModeSwitch = (nextMode) => {
    if (nextMode === mode) return;
    onSandTransition?.(cardRef.current ? [cardRef.current] : []);
    setMode(nextMode);
    setError("");
    setPassword("");
    setConfirmPassword("");
  };

  const handleDemoLogin = () => {
    const demoClan = PLAYABLE_CLANS[0];
    onAuthSuccess({
      arrakisId: "SIETCH-742",
      clanId: demoClan.id,
      clanName: demoClan.name,
      clanColor: demoClan.color,
      isNew: false,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!normalizedId) {
      setError("Please enter your Arrakis ID.");
      return;
    }
    if (normalizedId.length < 3) {
      setError("Arrakis ID must be at least 3 characters.");
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(normalizedId)) {
      setError("Use only letters, numbers, hyphens (-), or underscores (_).");
      return;
    }
    if (password.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    setBusy(true);
    try {
      const accounts = loadAccounts();
      const passHash = await hashPassword(password);

      if (mode === "register") {
        if (accounts[normalizedId]) {
          setError("That Arrakis ID is already taken. Choose a unique ID or sign in.");
          return;
        }
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          return;
        }

        const chosen = PLAYABLE_CLANS.find((c) => c.id === selectedClanId) || PLAYABLE_CLANS[0];
        const newAccount = {
          arrakisId: normalizedId,
          passwordHash: passHash,
          clanId: chosen.id,
          clanName: chosen.name,
          clanColor: chosen.color,
          createdAt: new Date().toISOString(),
        };
        accounts[normalizedId] = newAccount;
        saveAccounts(accounts);

        onAuthSuccess({
          arrakisId: newAccount.arrakisId,
          clanId: newAccount.clanId,
          clanName: newAccount.clanName,
          clanColor: newAccount.clanColor,
          isNew: true,
        });
      } else {
        const account = accounts[normalizedId];
        if (!account) {
          setError("No account found with that Arrakis ID. Switch to Create Account.");
          return;
        }
        if (account.passwordHash !== passHash) {
          setError("Incorrect password for this Arrakis ID.");
          return;
        }

        onAuthSuccess({
          arrakisId: account.arrakisId,
          clanId: account.clanId,
          clanName: account.clanName,
          clanColor: account.clanColor,
          isNew: false,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#120E0B] text-[#F5E6D3] flex flex-col items-center justify-center px-4 py-10 relative overflow-x-hidden">
      {/* Subtle dune sun glow matching main app */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-10 right-10 w-64 h-64 rounded-full opacity-20 blur-3xl z-0"
        style={{ background: "radial-gradient(circle, #F6C453 0%, #E07A2C 45%, transparent 72%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 w-72 h-72 rounded-full opacity-15 blur-3xl z-0"
        style={{ background: "radial-gradient(circle, #C58B58 0%, #4D3018 55%, transparent 78%)" }}
      />

      {/* Brand Header */}
      <div className="relative z-10 text-center mb-6">
        <h1 className="text-3xl sm:text-5xl font-black tracking-[0.14em] uppercase drop-shadow-[0_6px_28px_rgba(224,122,44,0.28)]">
          ARRAKIS <span className="text-[#E07A2C]">VANGUARD</span>
        </h1>
        <div className="w-36 h-1 bg-gradient-to-r from-transparent via-[#E07A2C] to-transparent mx-auto mt-2.5 rounded-full" />
        <p className="text-[#B88252] text-[10px] sm:text-xs tracking-[0.24em] uppercase mt-2 font-mono">
          Terminal Access · Clan Alignment
        </p>
      </div>

      {/* Main Auth Card */}
      <SandDustBlock dustIntensity={0.6} bleed={34} className={`relative z-10 w-full ${mode === "register" ? "max-w-4xl" : "max-w-md"}`}>
        <div ref={cardRef} className="bg-[#241812] rounded-2xl border border-[#9B683C]/50 shadow-[0_24px_60px_rgba(0,0,0,0.75)] p-5 sm:p-7">
          {/* Mode Toggle */}
          <div className="flex bg-[#150E0A] p-1 rounded-xl border border-[#9B683C]/35 mb-5">
            <button
              type="button"
              onClick={() => handleModeSwitch("login")}
              className={`flex-1 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-[#E07A2C] text-white shadow"
                  : "text-[#DCC7B0] hover:text-[#FFE7A3]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("register")}
              className={`flex-1 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer ${
                mode === "register"
                  ? "bg-[#E07A2C] text-white shadow"
                  : "text-[#DCC7B0] hover:text-[#FFE7A3]"
              }`}
            >
              Create Arrakis ID
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className={mode === "register" ? "grid grid-cols-1 lg:grid-cols-2 gap-6" : "space-y-4"}
          >
            {/* Left / Only column: Credentials */}
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-arrakis-id" className="text-[10px] font-mono font-bold text-[#B88252] uppercase tracking-wider">
                    Arrakis ID (Username)
                  </label>
                  {mode === "register" && normalizedId.length >= 3 && (
                    <span className={`text-[9px] font-mono font-bold ${idTaken ? "text-red-400" : "text-emerald-400"}`}>
                      {idTaken ? "✕ Already taken" : "✓ Available"}
                    </span>
                  )}
                </div>
                <input
                  id="auth-arrakis-id"
                  type="text"
                  autoComplete="username"
                  value={arrakisId}
                  onChange={(e) => {
                    setArrakisId(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="e.g. STILGAR-01"
                  className={`w-full px-3.5 py-2.5 rounded-lg bg-[#120E0B] border text-[#F5E6D3] font-mono text-sm uppercase outline-none transition-colors ${
                    idTaken
                      ? "border-red-500/70 focus:border-red-400"
                      : "border-[#9B683C]/45 focus:border-[#E07A2C]"
                  }`}
                  required
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-[10px] font-mono font-bold text-[#B88252] uppercase tracking-wider mb-1">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Min. 4 characters"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#120E0B] border border-[#9B683C]/45 text-[#F5E6D3] font-mono text-sm outline-none focus:border-[#E07A2C] transition-colors"
                  required
                />
              </div>

              {mode === "register" && (
                <div>
                  <label htmlFor="auth-confirm-password" className="block text-[10px] font-mono font-bold text-[#B88252] uppercase tracking-wider mb-1">
                    Confirm Password
                  </label>
                  <input
                    id="auth-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#120E0B] border border-[#9B683C]/45 text-[#F5E6D3] font-mono text-sm outline-none focus:border-[#E07A2C] transition-colors"
                    required
                  />
                </div>
              )}

              {error && (
                <div role="alert" className="px-3 py-2 rounded-lg bg-red-950/70 border border-red-500/50 text-red-200 text-xs">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || idTaken}
                className="w-full bg-[#E07A2C] hover:bg-[#E86321] disabled:opacity-50 text-white font-black uppercase tracking-wider text-xs py-3 rounded-lg shadow-lg transition-all active:scale-[0.99] cursor-pointer"
              >
                {busy
                  ? "Authenticating..."
                  : mode === "register"
                  ? `Register & Join ${activeClan.name}`
                  : "Access Terminal"}
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-[#9B683C]/25" />
                <span className="px-2.5 text-[9px] font-mono uppercase tracking-widest text-[#B88252]/70">
                  or
                </span>
                <div className="flex-1 border-t border-[#9B683C]/25" />
              </div>

              <button
                type="button"
                onClick={handleDemoLogin}
                className="w-full bg-[#150E0A] hover:bg-[#1E140E] border border-[#9B683C]/50 hover:border-[#F6C453] text-[#FFE7A3] font-mono font-bold uppercase tracking-wider text-xs py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                Demo Login · SIETCH-742
              </button>

              <p className="text-[10px] font-mono text-[#B88252]/80 text-center">
                {mode === "login"
                  ? "New to Arrakis? Switch to Create Arrakis ID to register and pick a clan."
                  : "Usernames are unique and stored locally in this browser session."}
              </p>
            </div>

            {/* Right column (Register only): 5-Clan Map & Selector */}
            {mode === "register" && (
              <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-[#9B683C]/25 pt-5 lg:pt-0 lg:pl-6">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#FFE7A3]">
                    Choose Your Clan (5 on Map)
                  </span>
                  <span className="text-[9px] font-mono text-[#B88252] tabular-nums">
                    ({activeClan.x}, {activeClan.y})
                  </span>
                </div>

                {/* Compact Interactive 5-Clan Mini-Map */}
                <div className="relative w-full aspect-[16/9] rounded-xl bg-[#140D09] border border-[#9B683C]/40 overflow-hidden">
                  <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="w-full h-full">
                    <defs>
                      <radialGradient id="loginMapGlow" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#3B2516" stopOpacity="0.65" />
                        <stop offset="100%" stopColor="#120E0B" stopOpacity="0.95" />
                      </radialGradient>
                    </defs>
                    <rect width="100" height="100" fill="url(#loginMapGlow)" />
                    <line x1="50" y1="0" x2="50" y2="100" stroke="#9B683C" strokeOpacity="0.18" strokeDasharray="2 3" />
                    <line x1="0" y1="50" x2="100" y2="50" stroke="#9B683C" strokeOpacity="0.18" strokeDasharray="2 3" />

                    {PLAYABLE_CLANS.map((clan) => {
                      const picked = clan.id === selectedClanId;
                      return (
                        <g
                          key={clan.id}
                          onClick={() => setSelectedClanId(clan.id)}
                          className="cursor-pointer"
                        >
                          {picked && (
                            <circle
                              cx={clan.x}
                              cy={clan.y}
                              r="9"
                              fill={clan.color}
                              fillOpacity="0.2"
                              stroke={clan.color}
                              strokeWidth="0.9"
                            />
                          )}
                          <circle
                            cx={clan.x}
                            cy={clan.y}
                            r={picked ? 4.4 : 3.2}
                            fill={clan.color}
                            stroke="#FFF4E4"
                            strokeWidth={picked ? 1.2 : 0.6}
                          />
                          <text
                            x={clan.x}
                            y={clan.y > 65 ? clan.y - 6 : clan.y + 8.5}
                            textAnchor="middle"
                            fontSize="4.6"
                            fontWeight="700"
                            fill={picked ? "#FFF4E4" : "#DCC7B0"}
                            style={{ fontFamily: "ui-monospace, monospace" }}
                          >
                            {clan.id}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Clan Selection Rows */}
                <div className="space-y-1.5">
                  {PLAYABLE_CLANS.map((clan) => {
                    const picked = clan.id === selectedClanId;
                    return (
                      <button
                        key={clan.id}
                        type="button"
                        onClick={() => setSelectedClanId(clan.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          picked
                            ? "bg-[#150E0A] border-2 shadow"
                            : "bg-[#150E0A]/70 border-[#9B683C]/25 hover:border-[#9B683C]/65"
                        }`}
                        style={{ borderColor: picked ? clan.color : undefined }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: clan.color }}
                          />
                          <span className="text-xs font-bold text-[#F5E6D3] truncate">
                            {clan.name}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono text-[#B88252] uppercase shrink-0">
                          {clan.origin}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </form>
        </div>
      </SandDustBlock>

      <footer className="relative z-10 mt-6 text-[10px] font-mono uppercase tracking-[0.2em] text-[#B88252]/70">
        © {new Date().getFullYear()} Arrakis Vanguard
      </footer>
    </div>
  );
};

export default LoginPage;
