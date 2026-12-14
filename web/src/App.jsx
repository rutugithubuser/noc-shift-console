import { useEffect, useState } from 'react'
import { getJson } from './api'
import Icon from './components/Icon'
import Overview from './components/Overview'
import Incidents from './components/Incidents'
import CellMap from './components/CellMap'
import SleepingCells from './components/SleepingCells'
import PipelinePage from './components/PipelinePage'
import { useTheme } from './theme'
import './App.css'

// Every page: id, sidebar label, icon, and one line that tells the user what they are looking at
const PAGES = [
  { id: 'overview', label: 'Overview', icon: 'overview',
    title: 'Shift handover', sub: 'Start here: what happened in the last 48 hours, in one screen.' },
  { id: 'incidents', label: 'Incidents', icon: 'incidents',
    title: 'Incidents', sub: 'A cell is down when it reports 0 seconds available. 2+ cells down together on one tower = one incident.' },
  { id: 'map', label: 'Cell map', icon: 'map',
    title: 'Cell map', sub: 'Every cell (row) for every 5 minutes (column). Red = down, purple = sleeping, grey = no data.' },
  { id: 'sleeping', label: 'Sleeping cells', icon: 'sleeping',
    title: 'Sleeping cells', sub: 'Cells that say they are on, but carry no users at a time they are normally busy.' },
  { id: 'pipeline', label: 'Pipeline & data', icon: 'pipeline',
    title: 'Pipeline & data quality', sub: 'How the raw feed was cleaned, and what we found wrong in it.' },
]

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState('overview')
  const [focus, setFocus] = useState(null)    // incident opened on the cell map
  const [theme, setTheme] = useTheme()

  useEffect(() => {
    Promise.all(['summary', 'incidents', 'sleeping', 'grid', 'traffic', 'handover'].map(getJson))
      .then(([summary, incidents, sleeping, grid, traffic, handover]) =>
        setData({ summary, incidents, sleeping, grid, traffic, handover }))
      .catch((e) => setError(e.message))
  }, [])

  function go(id) {
    if (id !== 'map') setFocus(null)
    setPage(id)
    window.scrollTo(0, 0)
  }

  function openOnMap(incident) {
    setFocus(incident)
    setPage('map')
    window.scrollTo(0, 0)
  }

  if (error) return (
    <div className="state error">
      <h2>Can't load the console</h2>
      <p>{error}</p>
      <code>python -m pipeline.run --workers 4</code> then <code>python api/app.py</code>
    </div>
  )
  if (!data) return <div className="state"><div className="spinner" />Loading last night's data…</div>

  const current = PAGES.find((p) => p.id === page)
  const counts = { incidents: data.summary.unplanned_incidents, sleeping: data.sleeping.length }
  const changed = Boolean(data.summary.late_rows)

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <strong>NOC Console</strong>
            <span>Night shift handover</span>
          </div>
        </div>
        <nav>
          {PAGES.map((p) => (
            <button key={p.id} className={p.id === page ? 'active' : ''} onClick={() => go(p.id)}>
              <Icon name={p.icon} />
              <span>{p.label}</span>
              {counts[p.id] > 0 && <em className={`count ${p.id}`}>{counts[p.id]}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="label">Data window</span>
          <span>07 Dec 05:30 → 09 Dec 05:30 IST</span>
          <span className="label">Network</span>
          <span>480 cells · 160 sites</span>
          <span className="label">Theme</span>
          <div className="theme-switch">
            {['light', 'dark', 'system'].map((t) => (
              <button key={t} className={theme === t ? 'active' : ''} onClick={() => setTheme(t)}>
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <main>
        <div className="topbar">
          <div>
            <div className="crumbs">NOC Console <Icon name="arrow" size={14} /> {current.label}</div>
            <h1>{current.title}</h1>
            <p className="sub">{current.sub}</p>
          </div>
          <div className={`mode ${changed ? 'changed' : ''}`} title="Which pipeline run is on screen">
            <span className="dot" />
            {changed
              ? <>After change request<small>{data.summary.late_rows} late rows applied · incident = {data.summary.min_down_intervals}+ down intervals</small></>
              : <>Original rules<small>incident = {data.summary.min_down_intervals}+ down intervals</small></>}
          </div>
        </div>

        <div className="page" key={page}>
          {page === 'overview' && <Overview data={data} go={go} onOpen={openOnMap} />}
          {page === 'incidents' && <Incidents incidents={data.incidents} onOpen={openOnMap} />}
          {page === 'map' && <CellMap grid={data.grid} focus={focus} onClearFocus={() => setFocus(null)} />}
          {page === 'sleeping' && <SleepingCells sleeping={data.sleeping} />}
          {page === 'pipeline' && <PipelinePage summary={data.summary} />}
        </div>
      </main>
    </div>
  )
}
