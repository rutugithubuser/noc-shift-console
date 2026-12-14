import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceArea, CartesianGrid } from 'recharts'
import { toIST } from '../api'
import Icon from './Icon'
import { CHART } from '../theme'

function Check({ children }) {
  return <li><span className="tick"><Icon name="check" size={14} /></span>{children}</li>
}

export default function SleepingCells({ sleeping }) {
  return (
    <>
      <section className="panel method">
        <div>
          <h2>How a cell gets flagged</h2>
          <p className="muted small">All four must be true for 30+ minutes in a row on day 2.</p>
        </div>
        <ol className="steps">
          <li><b>1</b>Cell reports it is <b>available</b></li>
          <li><b>2</b>It carries <b>0 traffic</b></li>
          <li><b>3</b>It has <b>0 users</b> connected</li>
          <li><b>4</b>Same time <b>yesterday</b> it had 10+ users</li>
        </ol>
        <p className="muted small">Comparing with the same time yesterday means a cell that is quiet every night is <b>not</b> flagged.</p>
      </section>

      {sleeping.map((s, n) => (
        <section key={s.cell_id} className="panel suspect">
          <div className="suspect-head">
            <div className="suspect-rank">#{n + 1}</div>
            <div>
              <h2 className="mono">{s.cell_id}</h2>
              <span className="muted">{s.vendor} · tower {s.site}</span>
            </div>
            <div className="suspect-when">
              <span className="tag sleep">Asleep {s.minutes} min</span>
              <span className="muted small">{toIST(s.start_iso)} → {toIST(s.end_iso)} IST</span>
            </div>
          </div>

          <div className="suspect-body">
            <ul className="checks">
              <Check>Available: <b>{s.evidence.avail_sec_today}</b></Check>
              <Check>Traffic: <b>0 MB</b> <span className="muted">(yesterday {s.evidence.avg_traffic_mb_yesterday_same_time} MB / 5 min)</span></Check>
              <Check>Users: <b>0</b> <span className="muted">(yesterday {s.evidence.avg_users_yesterday_same_time})</span></Check>
              <Check>PRB load: <b>{s.evidence.avg_prb_today}%</b> <span className="muted">(idle)</span></Check>
              <li className="action">Suggested action: remote reset, then ask the field team to check if users return.</li>
            </ul>
            <div className="suspect-chart">
              <div className="legend-inline">
                <span><i className="sw yday" />Users yesterday</span>
                <span><i className="sw today" />Users today</span>
                <span><i className="sw window" />Sleeping window</span>
              </div>
              <ResponsiveContainer width="100%" height={190}>
                <LineChart data={s.series} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="t" interval={47} tick={{ fill: CHART.tick, fontSize: 11 }} tickLine={false} />
                  <YAxis tick={{ fill: CHART.tick, fontSize: 11 }} width={34} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--glass-solid)', border: '1px solid var(--line-2)', borderRadius: 10, color: 'var(--text)' }}
                    labelFormatter={(t) => `${t} UTC`} />
                  <ReferenceArea x1={s.chart_window[0]} x2={s.chart_window[1]} fill={CHART.today} fillOpacity={0.15} />
                  <Line type="monotone" dataKey="yesterday_users" name="Users yesterday" stroke={CHART.yesterday} dot={false} strokeDasharray="4 3" />
                  <Line type="monotone" dataKey="today_users" name="Users today" stroke={CHART.today} dot={false} strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
              <p className="muted small">Day 2, times in UTC (IST = UTC + 5:30).</p>
            </div>
          </div>
        </section>
      ))}
    </>
  )
}
