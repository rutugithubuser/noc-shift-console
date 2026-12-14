import { useState } from 'react'
import { toIST } from '../api'
import Icon from './Icon'

const FILTERS = {
  unplanned: { label: 'Unplanned', test: (i) => !i.planned },
  planned: { label: 'Planned', test: (i) => i.planned },
  all: { label: 'All', test: () => true },
}

export default function Incidents({ incidents, onOpen }) {
  const [filter, setFilter] = useState('unplanned')
  const [sortBy, setSortBy] = useState('start')    // 'start' or 'minutes'
  const [query, setQuery] = useState('')

  const q = query.trim().toUpperCase()
  let rows = incidents.filter(FILTERS[filter].test)
    .filter((i) => !q || i.site.includes(q) || i.cells.some((c) => c.includes(q)))
  rows = [...rows].sort((a, b) => sortBy === 'minutes' ? b.minutes - a.minutes : a.start - b.start)
  const maxMin = Math.max(...incidents.map((i) => i.minutes), 1)
  const unplanned = incidents.filter((i) => !i.planned)
  const totalMin = unplanned.reduce((s, i) => s + i.minutes, 0)
  const multi = unplanned.filter((i) => i.cells.length > 1).length

  return (
    <>
      <div className="chips">
        <div className="chip bad"><b>{unplanned.length}</b> unplanned</div>
        <div className="chip ok"><b>{incidents.length - unplanned.length}</b> planned (inside maintenance)</div>
        <div className="chip"><b>{totalMin}</b> min of unplanned outage</div>
        <div className="chip"><b>{multi}</b> hit more than one cell</div>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="seg">
            {Object.entries(FILTERS).map(([k, f]) => (
              <button key={k} className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>
                {f.label} <em>{incidents.filter(f.test).length}</em>
              </button>
            ))}
          </div>
          <input className="search" placeholder="Search site or cell, e.g. MH7015" value={query}
            onChange={(e) => setQuery(e.target.value)} />
          <div className="seg">
            <button className={sortBy === 'start' ? 'active' : ''} onClick={() => setSortBy('start')}>By time</button>
            <button className={sortBy === 'minutes' ? 'active' : ''} onClick={() => setSortBy('minutes')}>Longest first</button>
          </div>
        </div>

        <table>
          <thead>
            <tr><th>Site</th><th>Cells down</th><th>Started (IST)</th><th>Ended (IST)</th><th>Duration</th><th>Type</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.site + i.start} className="clickable" onClick={() => onOpen(i)}>
                <td><b className="mono">{i.site}</b></td>
                <td className="mono small">{i.cells.map((c) => c.split('-')[1]).map((s) => `sector ${s}`).join(', ')}</td>
                <td>{toIST(i.start_iso)}</td>
                <td>{toIST(i.end_iso)}</td>
                <td>
                  <div className="dur">
                    <span>{i.minutes} min</span>
                    <div className="bar small"><span className={i.planned ? 'ok' : ''} style={{ width: `${(i.minutes / maxMin) * 100}%` }} /></div>
                  </div>
                </td>
                <td>{i.planned
                  ? <span className="tag ok">Planned · {i.ticket}</span>
                  : <span className="tag bad">Unplanned</span>}</td>
                <td className="go"><Icon name="arrow" size={16} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="empty">No incidents match.</td></tr>}
          </tbody>
        </table>
        <p className="muted small hint">Tip: click a row to see that tower on the cell map.</p>
      </section>
    </>
  )
}
