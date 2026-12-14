import { useState } from 'react'
import { toIST } from '../api'

export default function Incidents({ incidents, compact = false }) {
  const [filter, setFilter] = useState('unplanned')
  const rows = incidents.filter((i) =>
    filter === 'all' ? true : filter === 'planned' ? i.planned : !i.planned)
  const shown = compact ? rows.slice(-8).reverse() : rows

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{compact ? 'Latest unplanned incidents' : 'Incidents'}</h2>
        {!compact && (
          <div className="filters">
            {['unplanned', 'planned', 'all'].map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
                {f} ({incidents.filter((i) => f === 'all' ? true : f === 'planned' ? i.planned : !i.planned).length})
              </button>
            ))}
          </div>
        )}
      </div>
      <table>
        <thead>
          <tr><th>Site</th><th>Cells down</th><th>Start (IST)</th><th>End (IST)</th><th>Duration</th><th>Type</th></tr>
        </thead>
        <tbody>
          {shown.map((i) => (
            <tr key={i.site + i.start}>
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
