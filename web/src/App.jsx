import { useEffect, useState } from 'react'
import { getJson } from './api'
import SummaryCards from './components/SummaryCards'
import TrafficChart from './components/TrafficChart'
import Incidents from './components/Incidents'
import CellMap from './components/CellMap'
import SleepingCells from './components/SleepingCells'
import HandoverNote from './components/HandoverNote'
import './App.css'

const TABS = ['Overview', 'Incidents', 'Cell map', 'Sleeping cells']

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('Overview')
  const [focus, setFocus] = useState(null)   // incident opened on the cell map

  function openOnMap(incident) {
    setFocus(incident)
    setTab('Cell map')
  }

  useEffect(() => {
    Promise.all(['summary', 'incidents', 'sleeping', 'grid', 'traffic', 'handover'].map(getJson))
      .then(([summary, incidents, sleeping, grid, traffic, handover]) =>
        setData({ summary, incidents, sleeping, grid, traffic, handover }))
      .catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="state error">⚠ {error}</div>
  if (!data) return <div className="state">Loading last night's data…</div>

  return (
    <div className="app">
      <header>
        <div>
          <p className="eyebrow">NOC shift console · feed 07–09 Dec 2026</p>
          <h1>Night shift handover</h1>
          <span className={`mode ${data.summary.late_rows ? 'changed' : ''}`}>
            {data.summary.late_rows
              ? `After change request · ${data.summary.late_rows} late rows applied · incident = ${data.summary.min_down_intervals}+ down intervals`
              : `Original rules · incident = ${data.summary.min_down_intervals}+ down intervals`}
          </span>
        </div>
        <nav>
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>
              {t}
              {t === 'Incidents' && <span className="pill">{data.summary.unplanned_incidents}</span>}
              {t === 'Sleeping cells' && <span className="pill warn">{data.sleeping.length}</span>}
            </button>
          ))}
        </nav>
      </header>

      {tab === 'Overview' && (
        <>
          <HandoverNote handover={data.handover} />
          <SummaryCards summary={data.summary} sleeping={data.sleeping} />
          <TrafficChart traffic={data.traffic} incidents={data.incidents} />
          <Incidents incidents={data.incidents} compact onOpen={openOnMap} />
        </>
      )}
      {tab === 'Incidents' && <Incidents incidents={data.incidents} onOpen={openOnMap} />}
      {tab === 'Cell map' && <CellMap grid={data.grid} focus={focus} onClearFocus={() => setFocus(null)} />}
      {tab === 'Sleeping cells' && <SleepingCells sleeping={data.sleeping} />}
    </div>
  )
}
