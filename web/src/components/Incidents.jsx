import { useState } from 'react'
import { toIST } from '../api'

const FILTERS = {
  unplanned: (i) => !i.planned,
  planned: (i) => i.planned,
  all: () => true,
}

export default function Incidents({ incidents, compact = false, onOpen }) {
  const [filter, setFilter] = useState('unplanned')
  const [sortBy, setSortBy] = useState('start')    // 'start' or 'minutes'

  let rows = incidents.filter(FILTERS[filter])
  rows = [...rows].sort((a, b) => sortBy === 'minutes' ? b.minutes - a.minutes : a.start - b.start)
  const shown = compact ? rows.slice(-8).reverse() : rows

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{compact ? 'Latest unplanned incidents' : 'Incidents'}</h2>
        {!compact && (
          <div className="filters">
            {Object.keys(FILTERS).map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
                {f} ({incidents.filter(FILTERS[f]).length})
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="muted small">Click a row to see it on the cell map.</p>
      <table>
        <thead>
          <tr>
            <th>Site</th><th>Cells down</th>
            <th className="sortable" onClick={() => setSortBy('start')}>Start (IST) {sortBy === 'start' && '▾'}</th>
            <th>End (IST)</th>
            <th className="sortable" onClick={() => setSortBy('minutes')}>Duration {sortBy === 'minutes' && '▾'}</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((i) => (
            <tr key={i.site + i.start} className="clickable" onClick={() => onOpen && onOpen(i)}>
              <td className="mono">{i.site}</td>
              <td className="mono">{i.cells.join(', ')}</td>
              <td>{toIST(i.start_iso)}</td>
              <td>{toIST(i.end_iso)}</td>
              <td>{i.minutes} min</td>
              <td>{i.planned
                ? <span className="tag ok">Planned · {i.ticket}</span>
                : <span className="tag bad">Unplanned</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
