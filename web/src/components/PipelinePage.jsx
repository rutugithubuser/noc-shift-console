import Icon from './Icon'

function Step({ n, title, value, text }) {
  return (
    <div className="flow-step">
      <span className="flow-n">{n}</span>
      <b>{title}</b>
      <span className="flow-value">{value}</span>
      <span className="muted small">{text}</span>
    </div>
  )
}

export default function PipelinePage({ summary: s }) {
  const fmt = (n) => (n ?? 0).toLocaleString('en-IN')
  return (
    <>
      <section className="panel">
        <h2>From raw feed to clean readings</h2>
        <div className="flow">
          <Step n="1" title="Rows read" value={fmt(s.rows_read)} text="kpi_5min.csv, streamed line by line" />
          <Icon name="arrow" />
          <Step n="2" title="Duplicates removed" value={`− ${fmt(s.duplicates)}`} text="R1: highest ingest_seq wins" />
          <Icon name="arrow" />
          {s.late_rows ? (
            <>
              <Step n="3" title="Late rows applied" value={`+ ${fmt(s.late_filled)}`}
                text={`${s.late_rows} late rows: ${s.late_filled} filled gaps, ${s.late_replaced} replaced`} />
              <Icon name="arrow" />
            </>
          ) : null}
          <Step n={s.late_rows ? '4' : '3'} title="Clean readings" value={fmt(s.clean_readings)} text="one per cell per 5 minutes" />
        </div>
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>Speed</h2>
          <p className="muted small">Main process reads the file; rows go in batches to worker processes, grouped by tower.</p>
          <div className="speed">
            <div><span className="label">1 worker</span><b>48,102</b><span className="muted small">rows / sec · 5.80 s</span></div>
            <div className="best"><span className="label">4 workers</span><b>106,059</b><span className="muted small">rows / sec · 2.63 s</span></div>
          </div>
          <p className="muted small">About 2.2× faster. Not 4×, because one process still reads the CSV and hands it out.</p>
        </section>

        <section className="panel warn-panel">
          <h2>Found wrong in the data dictionary</h2>
          <p>The dictionary says <b>BRAVO</b> sends PRB as a 0–1 ratio. The data shows it is <b>CHARLIE</b>.</p>
          <table className="mini">
            <thead><tr><th>Vendor</th><th>PRB max as sent</th><th>Treated as</th></tr></thead>
            <tbody>
              <tr><td>ALPHA</td><td>99.5</td><td>percent</td></tr>
              <tr><td>BRAVO</td><td>99.5</td><td>percent</td></tr>
              <tr className="hl"><td>CHARLIE</td><td>0.995</td><td>ratio × 100</td></tr>
            </tbody>
          </table>
          <p className="muted small">The data wins. {fmt(s.prb_empty)} empty PRB values were left out of the average (R7).</p>
        </section>
      </div>

      <section className="panel">
        <h2>Rules applied</h2>
        <div className="rules">
          {[
            ['R1', 'Duplicates', 'One reading per cell per interval; highest ingest_seq wins.'],
            ['R2', 'Late rows', 'An interval is closed once the feed is 2 h past it. Rows closed too early: ' + fmt(s.too_late) + '.'],
            ['R3', 'Traffic', 'Counter difference; a drop means a restart, so the reading itself is the traffic.'],
            ['R4', 'Down', 'Only when avail_sec is 0. A missing row is not down.'],
            ['R5', 'Incident', `${s.min_down_intervals}+ down intervals in a row; overlapping ones on a tower count once.`],
            ['R6', 'Planned', 'Fully inside an approved maintenance window (IST → UTC).'],
            ['R7', 'PRB', 'Percentage 0–100; empty values skipped.'],
          ].map(([id, t, d]) => (
            <div key={id} className="rule"><span className="rule-id">{id}</span><b>{t}</b><span className="muted small">{d}</span></div>
          ))}
        </div>
      </section>
    </>
  )
}
