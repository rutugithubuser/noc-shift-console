import { AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from 'recharts'
import { toIST } from '../api'

export default function TrafficChart({ traffic, incidents }) {
  const data = traffic.map((p) => ({ ...p, label: toIST(p.t) }))
  return (
    <section className="panel">
      <h2>Network traffic per 5 minutes <span className="muted">(GB, India time)</span></h2>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1f2a37" vertical={false} />
          <XAxis dataKey="label" interval={47} tick={{ fill: '#8b9bb0', fontSize: 11 }} />
          <YAxis tick={{ fill: '#8b9bb0', fontSize: 11 }} width={40} />
          <Tooltip contentStyle={{ background: '#111a24', border: '1px solid #2a3a4c' }}
            formatter={(v, n) => [n === 'gb' ? `${v} GB` : `${v}%`, n === 'gb' ? 'Traffic' : 'Mean PRB']} />
          <Area type="monotone" dataKey="gb" stroke="#4cc3e0" fill="#4cc3e033" strokeWidth={1.5} />
          {incidents.filter((i) => !i.planned).map((i) => (
            <ReferenceLine key={i.site + i.start} x={toIST(i.start_iso)} stroke="#f0616d55" />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <p className="muted small">Red lines mark the start of each unplanned incident.</p>
    </section>
  )
}
