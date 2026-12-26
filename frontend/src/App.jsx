import { useState, useEffect } from 'react'
import ArrakisIdModal from './components/ArrakisIdModal'
import ControlsBar from './components/ControlsBar'
import GridCanvas from './components/GridCanvas'
import WaterPanel from './components/WaterPanel'
import DeliveriesPanel from './components/DeliveriesPanel'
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
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <ArrakisIdModal onIdSet={setArrakisId} />

      {arrakisId && (
        <>
          <ControlsBar
            intensity={intensity}
            setIntensity={setIntensity}
            plan={plan}
            setPlan={setPlan}
            preset={preset}
            setPreset={setPreset}
            override={override}
            setOverride={setOverride}
          />

          <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
            <header className="mb-6 flex justify-between items-end">
              <div>
                <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                  ARRAKIS <span className="text-amber-600">VANGUARD</span>
                </h1>
                <p className="text-gray-500 font-medium text-sm">Pulse Desert Intelligence • {arrakisId}</p>
              </div>

              {/* View Mode Toggle for Heatmap */}
              <div className="flex bg-gray-200 p-1 rounded-lg border border-gray-300">
                <button
                  onClick={() => setViewMode('risk')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                    viewMode === 'risk' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Worm Risk
                </button>
                <button
                  onClick={() => setViewMode('spice')}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                    viewMode === 'spice' ? 'bg-amber-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Spice Density
                </button>
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Canvas & Heatmap */}
              <div className="lg:col-span-2">
                <GridCanvas gridData={gridData} routeData={routeData} mode={viewMode} />
              </div>

              {/* Side Panels */}
              <div className="space-y-6 flex flex-col">
                <WaterPanel />
                <DeliveriesPanel />
              </div>
            </div>
          </main>
        </>
      )}
    </div>
  )
}

export default App


