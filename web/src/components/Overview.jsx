import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import HandoverNote from './HandoverNote'
import TrafficChart from './TrafficChart'
import { toIST } from '../api'

// Counts a number up from 0 when the page opens
function useCountUp(target, ms = 900) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf, t0
    const step = (t) => {
      t0 = t0 || t
      const p = Math.min((t - t0) / ms, 1)
      setV(target * (1 - Math.pow(1 - p, 3)))   // ease-out
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

function Kpi({ icon, label, value, decimals = 0, suffix = '', note, tone, onClick }) {
  const ref = useRef(null)
  const n = useCountUp(value)
  const shown = n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix

  // 3D tilt: rotate the card towards the mouse
  function tilt(e) {
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.transform = `perspective(700px) rotateY(${x * 12}deg) rotateX(${-y * 12}deg) translateY(-4px)`
    ref.current.style.setProperty('--mx', `${(x + 0.5) * 100}%`)   // glow follows the mouse
    ref.current.style.setProperty('--my', `${(y + 0.5) * 100}%`)
  }
  const reset = () => { ref.current.style.transform = '' }

  return (
    <button ref={ref} className={`kpi ${tone || ''}`} onClick={onClick} onMouseMove={tilt} onMouseLeave={reset}
      style={{ cursor: onClick ? 'pointer' : 'default' }}>
      <span className="kpi-icon"><Icon name={icon} /></span>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{shown}</span>
      <span className="kpi-note">{note}{onClick && <Icon name="arrow" size={14} />}</span>
    </button>
  )
}

export default function Overview({ data, go, onOpen }) {
  const { summary, incidents, sleeping, traffic, handover } = data
  const unplanned = incidents.filter((i) => !i.planned)
  const topIncidents = [...unplanned].sort((a, b) => b.minutes - a.minutes).slice(0, 5)
  const maxMin = Math.max(...topIncidents.map((i) => i.minutes), 1)

  return (
    <>
      <div className="kpis">
        <Kpi icon="incidents" label="Unplanned incidents" value={summary.unplanned_incidents} tone="bad"
          note={`+ ${summary.incidents - summary.unplanned_incidents} planned`} onClick={() => go('incidents')} />
        <Kpi icon="sleeping" label="Sleeping cells" value={sleeping.length} tone="sleep"
          note="up, but serving nobody" onClick={() => go('sleeping')} />
        <Kpi icon="traffic" label="Traffic carried" value={Math.round(summary.total_gb)} suffix=" GB"
          note={`${summary.total_gb.toLocaleString('en-IN')} GB exact`} tone="info" />
        <Kpi icon="gauge" label="Mean PRB load" value={summary.mean_prb} decimals={2} suffix="%"
          note="how full the cells were" tone="ok" />
        <Kpi icon="check" label="Clean readings" value={summary.clean_readings}
          note={`${summary.duplicates.toLocaleString('en-IN')} duplicates removed`} onClick={() => go('pipeline')} />
      </div>

      <HandoverNote handover={handover} />

      <TrafficChart traffic={traffic} incidents={incidents} />

      <div className="two-col">
        <section className="panel">
          <div className="panel-head">
            <h2>Longest unplanned outages</h2>
            <button className="link" onClick={() => go('incidents')}>All incidents <Icon name="arrow" size={14} /></button>
          </div>
          <ul className="rank">
            {topIncidents.map((i) => (
              <li key={i.site + i.start} onClick={() => onOpen(i)} title="Open on the cell map">
                <div className="rank-top">
                  <b className="mono">{i.site}</b>
                  <span className="muted">{toIST(i.start_iso)} IST · {i.cells.length} cell{i.cells.length > 1 ? 's' : ''}</span>
                  <span className="rank-min">{i.minutes} min</span>
                </div>
                <div className="bar"><span style={{ width: `${(i.minutes / maxMin) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Sleeping-cell suspects</h2>
            <button className="link" onClick={() => go('sleeping')}>See evidence <Icon name="arrow" size={14} /></button>
          </div>
          <ul className="sleep-list">
            {sleeping.map((s) => (
              <li key={s.cell_id} onClick={() => go('sleeping')}>
                <span className="zz"><Icon name="sleeping" size={16} /></span>
                <div>
                  <b className="mono">{s.cell_id}</b>
                  <span className="muted"> · {s.vendor}</span>
                  <div className="muted small">{toIST(s.start_iso)} → {toIST(s.end_iso)} IST</div>
                </div>
                <div className="sleep-stat">
                  <b>0</b><span>users now</span>
                </div>
                <div className="sleep-stat dim">
                  <b>{Math.round(s.evidence.avg_users_yesterday_same_time)}</b><span>yesterday</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
