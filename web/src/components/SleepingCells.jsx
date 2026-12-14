import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceArea, Legend } from 'recharts'
import { toIST } from '../api'

export default function SleepingCells({ sleeping }) {
  return (
    <>
      <section className="panel">
        <h2>Sleeping-cell suspects</h2>
        <p className="muted">
          Rule: on day 2 the cell is available, but has <b>0 traffic and 0 users</b> for 30+ minutes in a row,
          at a time when the same cell was busy yesterday (10+ users on average).
          Cells that are quiet at the same time every day are not flagged.
        </p>
      </section>
      {sleeping.map((s) => (
        <section key={s.cell_id} className="panel suspect">
          <div className="panel-head">
            <h2><span className="mono">{s.cell_id}</span> <span className="muted">· {s.vendor} · site {s.site}</span></h2>
            <span className="tag warn">Asleep {s.minutes} min · {toIST(s.start_iso)} → {toIST(s.end_iso)} IST</span>
          </div>
          <div className="evidence">
            <div><span className="label">Availability</span>{s.evidence.avail_sec_today}</div>
            <div><span className="label">Traffic in that window</span>0 MB (yesterday {s.evidence.avg_traffic_mb_yesterday_same_time} MB / 5 min)</div>
            <div><span className="label">Users in that window</span>0 (yesterday {s.evidence.avg_users_yesterday_same_time})</div>
            <div><span className="label">PRB in that window</span>{s.evidence.avg_prb_today}% (idle)</div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={s.series} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <XAxis dataKey="t" interval={35} tick={{ fill: '#8b9bb0', fontSize: 11 }} />
              <YAxis tick={{ fill: '#8b9bb0', fontSize: 11 }} width={40} />
              <Tooltip contentStyle={{ background: '#111a24', border: '1px solid #2a3a4c' }} />
              <Legend />
              <ReferenceArea x1={s.chart_window[0]} x2={s.chart_window[1]} fill="#b57cf233" />
              <Line type="monotone" dataKey="yesterday_users" name="Users yesterday" stroke="#5a6b80" dot={false} strokeDasharray="4 3" />
              <Line type="monotone" dataKey="today_users" name="Users today" stroke="#b57cf2" dot={false} />
            </LineChart>
          </ResponsiveContainer>
          <p className="muted small">Chart times are UTC (day 2). Shaded area = the sleeping window.</p>
        </section>
      ))}
    </>
  )
}
