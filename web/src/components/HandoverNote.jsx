import { useState } from 'react'

// Rule-based note is always shown. The AI note is generated on demand (Gemini via Flask).
export default function HandoverNote({ handover }) {
  const [ai, setAi] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function askAi() {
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
        <h2>What happened last night</h2>
        <button className="ai-btn" onClick={askAi} disabled={loading}>
          {loading ? 'Writing…' : ai ? 'AI note ready' : '✨ Write AI handover note'}
        </button>
      </div>
      <ul>
        {handover.lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
      {error && <p className="ai-error">AI note unavailable: {error}</p>}
      {ai && (
        <div className="ai-note">
          <span className="label">AI handover note · {ai.model} · written only from the pipeline's results</span>
          <pre>{ai.text}</pre>
        </div>
      )}
    </section>
  )
}
