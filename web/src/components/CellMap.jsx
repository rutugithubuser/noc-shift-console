import { useEffect, useMemo, useRef, useState } from 'react'
import { toIST } from '../api'

// One column per 5-minute interval, one row per cell
const STATUS = {
  U: { name: 'Up', color: '#15803d' },
  P: { name: 'Partly up', color: '#eab308' },
  D: { name: 'Down', color: '#f43f5e' },
  S: { name: 'Sleeping', color: '#a855f7' },
  M: { name: 'No data (missing row)', color: '#334155' },
  X: { name: 'Decommissioned', color: '#0b1220' },
}
const COL_W = 2
const ROW_H = 3
const EVENT = /[DSPX]/

export default function CellMap({ grid, focus, onClearFocus }) {
  const canvasRef = useRef(null)
  const [onlyEvents, setOnlyEvents] = useState(true)
  const [query, setQuery] = useState('')
  const [hover, setHover] = useState(null)

  const q = query.trim().toUpperCase()
  const rows = useMemo(() => {
    if (focus) return grid.cells.filter((c) => c.site === focus.site)
    let list = grid.cells
    if (q) list = list.filter((c) => c.cell_id.includes(q) || c.cluster.includes(q) || c.vendor.includes(q))
    else if (onlyEvents) list = list.filter((c) => EVENT.test(c.status))
    return list
  }, [grid, onlyEvents, focus, q])

  const rowH = focus || rows.length < 20 ? 22 : ROW_H
  const nIntervals = grid.cells[0].status.length
  const startMs = new Date(grid.start).getTime()
  const toIdx = (epoch) => Math.round((epoch * 1000 - startMs) / (grid.interval_min * 60000))

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d')
    const height = Math.max(rows.length, 1) * rowH
    ctx.clearRect(0, 0, nIntervals * COL_W, height)
    rows.forEach((cell, r) => {
      for (let i = 0; i < nIntervals; i++) {
        ctx.fillStyle = STATUS[cell.status[i]].color
        ctx.fillRect(i * COL_W, r * rowH, COL_W, rowH - 1)
      }
    })
    ctx.fillStyle = '#e2e8f0aa'                   // day 2 starts at interval 288
    ctx.fillRect(288 * COL_W, 0, 1, height)
    if (focus) {                                  // outline the incident window
      const a = toIdx(focus.start), b = toIdx(focus.end)
      ctx.strokeStyle = '#facc15'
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
    const t = new Date(startMs + i * grid.interval_min * 60000)
    setHover({ cell, time: toIST(t.toISOString()), code: cell.status[i] })
  }

  const eventCount = grid.cells.filter((c) => EVENT.test(c.status)).length

  return (
    <section className="panel">
      <div className="toolbar">
        {focus ? (
          <div className="focus">
            <span className="tag warn">Incident</span>
            Tower <b className="mono">{focus.site}</b> · {focus.minutes} min ·{' '}
            {focus.planned ? `planned (${focus.ticket})` : 'unplanned'} · yellow box = the outage
            <button className="btn" onClick={onClearFocus}>← Back to all cells</button>
          </div>
        ) : (
          <>
            <div className="seg">
              <button className={onlyEvents ? 'active' : ''} onClick={() => setOnlyEvents(true)}>Cells with events <em>{eventCount}</em></button>
              <button className={!onlyEvents ? 'active' : ''} onClick={() => setOnlyEvents(false)}>All cells <em>{grid.cells.length}</em></button>
            </div>
            <input className="search" placeholder="Find a cell, vendor or cluster, e.g. MH3254 or CL-07"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </>
        )}
      </div>

      <div className="legend">
        {Object.entries(STATUS).map(([k, s]) => (
          <span key={k}><i style={{ background: s.color, outline: k === 'X' ? '1px solid #334155' : 'none' }} />{s.name}</span>
        ))}
        <span><i className="day-line" />Day 2 starts</span>
      </div>

      <div className={`hover ${hover ? 'on' : ''}`}>
        {hover ? (
          <>
            <i style={{ background: STATUS[hover.code].color }} />
            <b className="mono">{hover.cell.cell_id}</b>
            <span>{hover.cell.vendor} · {hover.cell.cluster}</span>
            <span>{hover.time} IST</span>
            <b>{STATUS[hover.code].name}</b>
          </>
        ) : <span className="muted">Move the mouse over the map to read any square.</span>}
      </div>

      <div className="map-frame">
        {focus || rows.length < 20 ? (
          <div className="map-labels" style={{ gridAutoRows: `${rowH}px` }}>
            {rows.map((c) => <span key={c.cell_id} className="mono">{c.cell_id}</span>)}
          </div>
        ) : null}
        <div className="map-wrap">
          <canvas ref={canvasRef} width={nIntervals * COL_W} height={Math.max(rows.length, 1) * rowH}
            onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
          <div className="axis muted small">
            <span>07 Dec 05:30</span><span>07 Dec 17:30</span><span>08 Dec 05:30</span>
            <span>08 Dec 17:30</span><span>09 Dec 05:30 IST</span>
          </div>
        </div>
      </div>
      {rows.length === 0 && <p className="empty">No cells match "{query}".</p>}
    </section>
  )
}
