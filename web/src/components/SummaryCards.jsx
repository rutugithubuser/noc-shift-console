export default function SummaryCards({ summary, sleeping }) {
  const cards = [
    { label: 'Clean readings', value: summary.clean_readings.toLocaleString('en-IN'),
      note: `${summary.duplicates.toLocaleString('en-IN')} duplicates removed` },
    { label: 'Traffic carried', value: `${summary.total_gb.toLocaleString('en-IN')} GB`, note: '480 cells · 48 hours' },
    { label: 'Unplanned incidents', value: summary.unplanned_incidents,
      note: `${summary.incidents - summary.unplanned_incidents} planned (inside maintenance)`, tone: 'bad' },
    { label: 'Mean PRB', value: `${summary.mean_prb}%`, note: `${summary.prb_empty} empty values skipped` },
    { label: 'Sleeping cells', value: sleeping.length, note: 'up, but carrying nothing', tone: 'warn' },
  ]
  return (
    <section className="cards">
      {cards.map((c) => (
        <div key={c.label} className={`card ${c.tone || ''}`}>
          <span className="label">{c.label}</span>
          <span className="value">{c.value}</span>
          <span className="note">{c.note}</span>
        </div>
      ))}
    </section>
  )
}
