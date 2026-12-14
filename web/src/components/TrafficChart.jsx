import { AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from 'recharts'
import { toIST } from '../api'
import { CHART } from '../theme'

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
              <stop offset="0%" stopColor={CHART.trafficFill} stopOpacity={0.55} />
              <stop offset="100%" stopColor={CHART.traffic} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="label" interval={47} tick={{ fill: CHART.tick, fontSize: 11 }} tickLine={false} axisLine={{ stroke: CHART.grid }} />
          <YAxis tick={{ fill: CHART.tick, fontSize: 11 }} width={40} tickLine={false} axisLine={false} />
          <Tooltip content={<TipBox />} />
          {unplanned.map((i) => (
            <ReferenceLine key={i.site + i.start} x={toIST(i.start_iso)} stroke={CHART.incident} strokeOpacity={0.55} strokeDasharray="3 3" />
          ))}
          <Area type="monotone" dataKey="gb" stroke={CHART.traffic} fill="url(#trafficFill)" strokeWidth={2.5} animationDuration={1200} />
        </AreaChart>
      </ResponsiveContainer>
    </section>
  )
}
