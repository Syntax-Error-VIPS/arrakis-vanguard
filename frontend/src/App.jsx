import { useState, useEffect } from 'react'
import ArrakisIdModal from './components/ArrakisIdModal'
import HomeScreen from './components/HomeScreen'
import { getGridRisk, postRoutePlan } from './api'

function App() {
  const [arrakisId, setArrakisId] = useState(localStorage.getItem('arrakis_id') || "")
  const [intensity, setIntensity] = useState(0.6)
  const [plan, setPlan] = useState('balanced')
  const [preset, setPreset] = useState('normal')
  const [override, setOverride] = useState(false)
  const [viewMode, setViewMode] = useState('risk')

  const [gridData, setGridData] = useState(null)
  const [routeData, setRouteData] = useState(null)

  const handleIdSet = (id) => {
    setArrakisId(id);
  };

  useEffect(() => {
    if (!arrakisId) return;

    getGridRisk({ harvest_intensity: intensity, preset })
      .then(res => setGridData(res.data))
      .catch(console.error);

    postRoutePlan({
      plan,
      start: [0, 0],
      goal: [19, 19],
      harvest_intensity: intensity
    })
      .then(res => setRouteData(res.data))
      .catch(console.error);

  }, [arrakisId, intensity, plan, preset]);

  return (
    <div className="min-h-screen bg-obsidian text-cream flex flex-col selection:bg-amber-600 selection:text-white relative">
      <ArrakisIdModal onIdSet={handleIdSet} />

      {arrakisId && (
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
        />
      )}
    </div>
  )
}

export default App
