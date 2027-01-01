import { useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts'
import { API } from './Explore.jsx'

const EXAMPLES = ['What does global_sales mean?', 'Which genre has the highest total global sales?', 'Show global sales by genre as a bar chart']
const COLORS = ['#2dd4bf', '#f2b84b', '#f47c6c', '#93c5fd']

function Chart({ chart }) {
  const [Wrapper, Series] = chart.type === 'line' ? [LineChart, Line] : [BarChart, Bar]
  return (
    <ResponsiveContainer width="100%" height={300}>
      <Wrapper data={chart.data}>
        <XAxis dataKey={chart.x} stroke="#93a4b5" /><YAxis stroke="#93a4b5" />
        <Tooltip contentStyle={{ background: '#18232e' }} /><Legend />
        {chart.y.map((key, i) => <Series key={key} dataKey={key} fill={COLORS[i]} stroke={COLORS[i]} />)}
      </Wrapper>
    </ResponsiveContainer>
  )
}

function Table({ result }) {
  if (!result?.row_count) return null
  return (
    <div className="scroll"><table>
      <thead><tr>{result.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{result.rows.map((row, i) => <tr key={i}>{result.columns.map((c) => <td key={c}>{row[c] ?? '–'}</td>)}</tr>)}</tbody>
    </table></div>
  )
}

const LABELS = { clarification: 'Needs more detail', unsupported: 'Outside my scope', error: 'Problem' }

export default function Assistant() {
  const [log, setLog] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask(question) {
    if (!question.trim() || busy) return
    setBusy(true)
    setText('')
    let reply
    try {
      const r = await fetch(API + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }), signal: AbortSignal.timeout(150000) })
      if (!r.ok) throw new Error()
      reply = await r.json()
    } catch {
      reply = { type: 'error', answer: 'The assistant is unavailable. A sleeping free server can take about a minute to wake, so try again.' }
    }
    setLog((l) => [...l, { question, ...reply }])
    setBusy(false)
  }

  return (
    <section className="panel chat">
      {EXAMPLES.map((q) => <button key={q} disabled={busy} onClick={() => ask(q)}>{q}</button>)}
      {log.map((m, i) => (
        <div key={i}>
          <b>You</b><p>{m.question}</p>
          <b>Assistant{LABELS[m.type] && ` (${LABELS[m.type]})`}</b><p>{m.answer}</p>
          {m.chart && <Chart chart={m.chart} />}
          <Table result={m.result} />
          {m.sources?.map((s, j) => <p className="note" key={j}>{s.title}: {s.snippet}</p>)}
        </div>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
        <input aria-label="Your question" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
        <button disabled={busy}>{busy ? 'Working…' : 'Send'}</button>
      </form>
    </section>
  )
}
