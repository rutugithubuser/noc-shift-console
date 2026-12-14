import { useState } from 'react'
import Icon from './Icon'

// Rule-based note is always shown. The AI note is generated on demand (Gemini via Flask).
export default function HandoverNote({ handover }) {
  const [ai, setAi] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState('facts')    // 'facts' or 'ai'

  async function askAi() {
    setView('ai')
    if (ai) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/ai-summary', { method: 'POST' })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      setAi(body)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel handover">
      <div className="panel-head">
        <div>
          <h2>What happened last night</h2>
          <p className="muted small">Read this first. Written from the pipeline's results.</p>
        </div>
        <div className="seg">
          <button className={view === 'facts' ? 'active' : ''} onClick={() => setView('facts')}>Key facts</button>
          <button className={view === 'ai' ? 'active ai' : 'ai'} onClick={askAi}>
            <Icon name="spark" size={14} /> AI handover note
          </button>
        </div>
      </div>

      {view === 'facts' && (
        <ol className="facts">
          {handover.lines.map((l) => <li key={l}>{l}</li>)}
        </ol>
      )}

      {view === 'ai' && (
        <div className="ai-note">
          {loading && <div className="ai-loading"><div className="spinner small" /> Gemini is writing the handover note…</div>}
          {error && <p className="ai-error">AI note unavailable: {error}</p>}
          {ai && (
            <>
              <pre>{ai.text}</pre>
              <span className="label">Written by {ai.model} from the results only. Check numbers against the key facts.</span>
            </>
          )}
        </div>
      )}
    </section>
  )
}
