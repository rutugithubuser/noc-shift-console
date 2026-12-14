import { useEffect, useMemo, useRef, useState } from 'react'
import { toIST } from '../api'

// One pixel column per 5-minute interval, one row per cell
const COLORS = { U: '#1f6f4a', P: '#c9a227', D: '#f0616d', M: '#3a4656', S: '#b57cf2', X: '#0f151c' }
const NAMES = { U: 'Up', P: 'Partly up', D: 'Down', M: 'Missing row', S: 'Sleeping', X: 'Decommissioned' }
const COL_W = 2
const ROW_H = 3

export default function CellMap({ grid, focus, onClearFocus }) {
  const canvasRef = useRef(null)
  const [onlyEvents, setOnlyEvents] = useState(true)
  const [hover, setHover] = useState(null)

  // Cells with something worth seeing (down, sleeping, partly up, decommissioned)
  // An incident opened from the table shows only that site's cells
  const rows = useMemo(() => {
    if (focus) return grid.cells.filter((c) => c.site === focus.site)
    return onlyEvents ? grid.cells.filter((c) => /[DSPX]/.test(c.status)) : grid.cells
  }, [grid, onlyEvents, focus])
  const rowH = focus ? 24 : ROW_H

  // interval index of an epoch time
  const startMs = new Date(grid.start).getTime()
  const toIdx = (epoch) => Math.round((epoch * 1000 - startMs) / (grid.interval_min * 60000))

  const nIntervals = grid.cells[0].status.length

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    const height = rows.length * rowH
    ctx.clearRect(0, 0, nIntervals * COL_W, height)
    rows.forEach((cell, r) => {
      for (let i = 0; i < nIntervals; i++) {
        ctx.fillStyle = COLORS[cell.status[i]]
        ctx.fillRect(i * COL_W, r * rowH, COL_W, rowH - 1)
      }
    })
    ctx.fillStyle = '#ffffff88'                   // day 2 starts at interval 288
    ctx.fillRect(288 * COL_W, 0, 1, height)
    if (focus) {                                  // outline the incident window
      const a = toIdx(focus.start), b = toIdx(focus.end)
      ctx.strokeStyle = '#ffd54a'
      ctx.lineWidth = 2
      ctx.strokeRect(a * COL_W - 2, 1, (b - a) * COL_W + 4, height - 2)
    }
  }, [rows, nIntervals, rowH, focus]) // eslint-disable-line react-hooks/exhaustive-deps

  function onMove(e) {
    const box = canvasRef.current.getBoundingClientRect()
    const i = Math.floor(((e.clientX - box.left) / box.width) * nIntervals)
    const r = Math.floor(((e.clientY - box.top) / box.height) * rows.length)
    const cell = rows[r]
    if (!cell || i < 0 || i >= nIntervals) return setHover(null)
    const t = new Date(new Date(grid.start).getTime() + i * grid.interval_min * 60000)
    setHover({ cell, time: toIST(t.toISOString()), status: NAMES[cell.status[i]] })
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>All cells over time</h2>
        {focus ? (
          <span className="focus">
            Site <b className="mono">{focus.site}</b> · {focus.minutes} min · {focus.planned ? `planned (${focus.ticket})` : 'unplanned'}
            <button onClick={onClearFocus}>Show all cells</button>
          </span>
        ) : (
        <label className="check">
          <input type="checkbox" checked={onlyEvents} onChange={(e) => setOnlyEvents(e.target.checked)} />
          Only cells with events ({grid.cells.filter((c) => /[DSPX]/.test(c.status)).length} of {grid.cells.length})
        </label>
        )}
      </div>
      <div className="legend">
        {Object.entries(NAMES).map(([k, n]) => (
          <span key={k}><i style={{ background: COLORS[k] }} />{n}</span>
        ))}
        <span className="muted">White line = start of day 2</span>
      </div>
      <div className="hover">
        {hover
          ? <><b className="mono">{hover.cell.cell_id}</b> · {hover.cell.vendor} · {hover.cell.cluster} · {hover.time} IST · <b>{hover.status}</b></>
          : <span className="muted">Hover the map to inspect a cell</span>}
      </div>
      <div className="map-wrap">
        <canvas ref={canvasRef} width={nIntervals * COL_W} height={rows.length * rowH}
          onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
      </div>
      <div className="axis muted small"><span>07 Dec 05:30 IST</span><span>08 Dec 05:30</span><span>09 Dec 05:30</span></div>
    </section>
  )
}
