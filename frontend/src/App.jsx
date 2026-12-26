import { useState, useEffect, useCallback } from 'react'
import ArrakisIdModal from './components/ArrakisIdModal'
import LoginPage from './components/LoginPage'
import HomeScreen from './components/HomeScreen'
import DeviceToggle from './components/DeviceToggle'
import DeviceFrame from './components/DeviceFrame'
import SandShatterOverlay from './components/SandShatterOverlay'
import { getGridRisk, postRoutePlan } from './api'

const VALID_PLANS = ['safe', 'balanced', 'greedy'];
const VALID_PRESETS = ['normal', 'worm_surge', 'sabotage'];

const readSavedIntensity = () => {
  const raw = parseFloat(localStorage.getItem('av_intensity'));
  return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : 0.6;
};

const readSavedPlan = () => {
  const raw = localStorage.getItem('av_plan');
  return VALID_PLANS.includes(raw) ? raw : 'balanced';
};

const readSavedPreset = () => {
  const raw = localStorage.getItem('av_preset');
  return VALID_PRESETS.includes(raw) ? raw : 'normal';
};

const isKnownRoute = () => {
  const path = window.location.pathname || "/";
  return path === "/" || path === "/index.html";
};

const SESSION_KEY = 'av_session_v1';

const readSavedSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.arrakisId === 'string' && parsed.arrakisId.trim()) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt session
  }
  return null;
};

function App() {
  const [session, setSession] = useState(readSavedSession)
  const arrakisId = session?.arrakisId || ""
  const [deviceView, setDeviceView] = useState('desktop')
  const [intensity, setIntensity] = useState(readSavedIntensity)
  const [plan, setPlan] = useState(readSavedPlan)
  const [preset, setPreset] = useState(readSavedPreset)
  const [override, setOverride] = useState(false)
  const [viewMode, setViewMode] = useState('risk')
  const [isNotFound, setIsNotFound] = useState(() => !isKnownRoute())
  const [toast, setToast] = useState(null)
  const [shatterSnapshot, setShatterSnapshot] = useState(null)

  const [gridData, setGridData] = useState(null)
  const [routeData, setRouteData] = useState(null)

  const notify = useCallback((message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const triggerSandShatter = useCallback((elements = []) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let cards = [];
    if (Array.isArray(elements) && elements.length > 0) {
      cards = elements
        .filter(Boolean)
        .map((el) => {
          if (typeof el.getBoundingClientRect === 'function') {
            const r = el.getBoundingClientRect();
            return { left: r.left, top: r.top, width: r.width, height: r.height };
          }
          return el;
        })
        .filter((r) => r && r.width > 0 && r.height > 0);
    }

    if (cards.length === 0 && typeof window !== 'undefined') {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      cards = [
        {
          left: vw * 0.14,
          top: vh * 0.18,
          width: vw * 0.72,
          height: vh * 0.56,
        },
      ];
    }

    setShatterSnapshot({ id: Date.now() + Math.random(), cards });
  }, []);

  const handleShatterComplete = useCallback(() => {
    setShatterSnapshot(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    localStorage.setItem('av_intensity', String(intensity));
  }, [intensity]);

  useEffect(() => {
    localStorage.setItem('av_plan', plan);
  }, [plan]);

  useEffect(() => {
    localStorage.setItem('av_preset', preset);
  }, [preset]);

  useEffect(() => {
    const onPop = () => setIsNotFound(!isKnownRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleReturnHome = () => {
    window.history.pushState({}, '', '/');
    setIsNotFound(false);
  };

  const handleAuthSuccess = (nextSession) => {
    triggerSandShatter();
    localStorage.setItem('arrakis_id', nextSession.arrakisId);
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    notify(
      nextSession.isNew
        ? `Welcome, ${nextSession.arrakisId} · Aligned with ${nextSession.clanName}.`
        : `Signed in as ${nextSession.arrakisId} (${nextSession.clanName}).`
    );
  };

  const handleLogout = () => {
    triggerSandShatter();
    localStorage.removeItem('arrakis_id');
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    notify('Signed out of terminal.');
  };

  const handleDeviceViewChange = (nextView) => {
    if (nextView === deviceView) return;
    triggerSandShatter();
    setDeviceView(nextView);
  };

  useEffect(() => {
    if (!arrakisId || isNotFound) return;

    let cancelled = false;
    getGridRisk({ harvest_intensity: intensity, preset })
      .then((res) => {
        if (!cancelled) setGridData(res.data);
      })
      .catch(() => {
        if (!cancelled) notify('Unable to load live grid data — using local fallback.', 'warn');
      });

    postRoutePlan({
      plan,
      start: [0, 0],
      goal: [19, 19],
      harvest_intensity: intensity
    })
      .then((res) => {
        if (!cancelled) setRouteData(res.data);
      })
      .catch(() => {
        if (!cancelled) notify('Unable to compute live route — using fallback.', 'warn');
      });

    return () => {
      cancelled = true;
    };
  }, [arrakisId, intensity, plan, preset, isNotFound, notify]);

  if (isNotFound) {
    return (
      <div className="min-h-screen bg-[#120E0B] text-[#F5E6D3] flex flex-col items-center justify-center p-6 text-center overflow-x-hidden">
        <div className="max-w-md w-full bg-[#241812] border border-[#9B683C]/50 rounded-2xl p-8 shadow-2xl">
          <span className="inline-block px-2.5 py-1 rounded bg-[#E07A2C]/20 border border-[#E07A2C]/50 text-[#FFE7A3] text-[10px] font-mono font-bold uppercase tracking-widest mb-4">
            Error 404 · Lost in the Deep Desert
          </span>
          <h1 className="text-3xl font-black uppercase tracking-[0.12em] text-[#F5E6D3] mb-2">
            Sector Not Found
          </h1>
          <p className="text-xs text-[#DCC7B0] leading-relaxed mb-6">
            The route <code className="font-mono text-[#FFE7A3]">{window.location.pathname}</code> does not exist on Arrakis Vanguard. Return to Sietch Command to resume operations.
          </p>
          <button
            type="button"
            onClick={handleReturnHome}
            className="px-5 py-2.5 rounded-lg bg-[#E07A2C] hover:bg-[#E86321] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors shadow-lg"
          >
            ← Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian text-cream flex flex-col selection:bg-amber-600 selection:text-white relative overflow-x-hidden">
      <DeviceToggle view={deviceView} onChange={handleDeviceViewChange} />

      {deviceView === "mobile" ? (
        <DeviceFrame />
      ) : !session ? (
        <LoginPage onAuthSuccess={handleAuthSuccess} onSandTransition={triggerSandShatter} />
      ) : (
        <>
          <ArrakisIdModal
            arrakisId={arrakisId}
            clanName={session.clanName}
            clanColor={session.clanColor}
            onLogout={handleLogout}
          />

          <HomeScreen
            gridData={gridData}
            routeData={routeData}
            viewMode={viewMode}
            setViewMode={setViewMode}
            intensity={intensity}
            setIntensity={setIntensity}
            plan={plan}
            setPlan={setPlan}
            preset={preset}
            setPreset={setPreset}
            override={override}
            setOverride={setOverride}
            arrakisId={arrakisId}
            userClan={session.clanName}
            onNotify={notify}
            onSandTransition={triggerSandShatter}
          />
        </>
      )}

      {shatterSnapshot && (
        <SandShatterOverlay
          key={shatterSnapshot.id}
          snapshot={shatterSnapshot}
          onComplete={handleShatterComplete}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-[120] max-w-xs px-4 py-2.5 rounded-xl border text-xs font-mono shadow-2xl backdrop-blur-md transition-all ${
            toast.tone === 'error'
              ? 'bg-red-950/90 border-red-500/60 text-red-200'
              : toast.tone === 'warn'
              ? 'bg-amber-950/90 border-amber-500/60 text-amber-200'
              : 'bg-[#241812]/95 border-[#E07A2C]/60 text-[#FFE7A3]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default App
