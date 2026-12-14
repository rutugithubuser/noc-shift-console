import Icon from './Icon'
import HandoverNote from './HandoverNote'
import TrafficChart from './TrafficChart'
import { toIST } from '../api'

function Kpi({ icon, label, value, note, tone, onClick }) {
  return (
    <button className={`kpi ${tone || ''}`} onClick={onClick} disabled={!onClick}>
      <span className="kpi-icon"><Icon name={icon} /></span>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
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
        <Kpi icon="traffic" label="Traffic carried" value={`${Math.round(summary.total_gb).toLocaleString('en-IN')} GB`}
          note={`${summary.total_gb.toLocaleString('en-IN')} GB exact`} tone="info" />
        <Kpi icon="gauge" label="Mean PRB load" value={`${summary.mean_prb}%`}
          note="how full the cells were" tone="ok" />
        <Kpi icon="check" label="Clean readings" value={summary.clean_readings.toLocaleString('en-IN')}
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
