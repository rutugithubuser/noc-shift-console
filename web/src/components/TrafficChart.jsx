import { AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from 'recharts'
import { toIST } from '../api'

function TipBox({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="tip">
      <b>{label} IST</b>
      <span>Traffic: {p.gb} GB</span>
      {p.prb != null && <span>Mean PRB: {p.prb}%</span>}
    </div>
  )
}

export default function TrafficChart({ traffic, incidents }) {
  const data = traffic.map((p) => ({ ...p, label: toIST(p.t) }))
  const unplanned = incidents.filter((i) => !i.planned)
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Network traffic, every 5 minutes</h2>
          <p className="muted small">Daily rhythm: busy in the day, quiet at night. Red lines = start of an unplanned incident.</p>
        </div>
        <div className="legend-inline">
          <span><i className="sw traffic" />Traffic (GB)</span>
          <span><i className="sw incident" />Unplanned incident</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="trafficFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1e293b" vertical={false} />
          <XAxis dataKey="label" interval={47} tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#1e293b' }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} width={40} tickLine={false} axisLine={false} />
          <Tooltip content={<TipBox />} />
          {unplanned.map((i) => (
            <ReferenceLine key={i.site + i.start} x={toIST(i.start_iso)} stroke="#f43f5e" strokeOpacity={0.5} strokeDasharray="3 3" />
          ))}
          <Area type="monotone" dataKey="gb" stroke="#38bdf8" fill="url(#trafficFill)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  )
}
