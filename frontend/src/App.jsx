import { useEffect, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import logo from './assets/logo.svg'
import './App.css'
import { API, Overview, Games, Assistant } from './Explore.jsx'

const PAGES = ['Overview', 'Explore Games', 'EDA & Insights', 'Sales Prediction', 'AI Knowledge Assistant', 'About & Methodology']

async function api(path, options) {
  const res = await fetch(API + path, options)
  if (!res.ok) throw new Error(`Request failed (${res.status}). Check the backend terminal.`)
  return res.json()
}

function useApi(path) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let active = true
    setState({ loading: true })
    api(path)
      .then((data) => active && setState({ data }))
      .catch((e) => active && setState({ error: e.message }))
    return () => { active = false }
  }, [path])
  return state
}

// Accepts either a list of rows or an object keyed by group name
function toRows(data, dim) {
  if (!data) return []
  const list = Array.isArray(data)
    ? data
    : Object.entries(data).map(([name, v]) => ({ [dim]: name, ...(typeof v === 'object' ? v : { sales: v }) }))
  return list.map((row) => {
    const keys = Object.keys(row)
    const find = (re) => keys.find((k) => k !== dim && re.test(k))
    return {
      name: String(row[dim] ?? row.name ?? row[keys[0]]),
      sales: Math.round(Number(row[find(/sales|sum|total/i)] ?? 0) * 100) / 100,
      games: Number(row[find(/count|games|entries/i)] ?? 0),
    }
  })
}

function Status({ state }) {
  if (state.loading) return <p className="note">Loading…</p>
  if (state.error) return <p className="note error">{state.error}</p>
  return null
}

function Chart({ dim, title }) {
  const state = useApi(`/stats/${dim}`)
  const isYear = dim === 'year_of_release'
  let rows = toRows(state.data, dim)
  rows = isYear
    ? rows.sort((a, b) => a.name - b.name)
    : rows.sort((a, b) => b.sales - a.sales).slice(0, 10)
  const Wrapper = isYear ? LineChart : BarChart
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="note">Millions of units{!isYear && ', top 10'}</p>
      <Status state={state} />
      {state.data && (rows.length === 0 ? <p className="note">No data returned.</p> : (
        <ResponsiveContainer width="100%" height={300}>
          <Wrapper data={rows} layout={isYear ? 'horizontal' : 'vertical'}>
            <CartesianGrid stroke="#2b3a48" />
            <XAxis type={isYear ? 'category' : 'number'} dataKey={isYear ? 'name' : undefined} stroke="#93a4b5" />
            <YAxis type={isYear ? 'number' : 'category'} dataKey={isYear ? undefined : 'name'} width={isYear ? 50 : 110} stroke="#93a4b5" />
            <Tooltip contentStyle={{ background: '#18232e', border: '1px solid #2b3a48' }} cursor={{ fill: '#ffffff10' }} />
            {isYear
              ? <Line dataKey="sales" stroke="#5eead4" strokeWidth={3} dot={false} />
              : <Bar dataKey="sales" fill="#2dd4bf" radius={[0, 4, 4, 0]} />}
          </Wrapper>
        </ResponsiveContainer>
      ))}
    </section>
  )
}

const Insights = () => (
  <div className="grid">
    <Chart dim="genre" title="Sales by genre" />
    <Chart dim="platform" title="Sales by platform" />
    <Chart dim="publisher" title="Sales by publisher" />
    <Chart dim="year_of_release" title="Sales over release years" />
  </div>
)

const NUMBERS = [
  ['year_of_release', 'Release year', 1980, 2030, 1],
  ['critic_score', 'Critic score (0–100)', 0, 100, 'any'],
  ['critic_count', 'Number of critics', 0, undefined, 1],
  ['user_score', 'User score (0–10)', 0, 10, 0.1],
  ['user_count', 'Number of user ratings', 0, undefined, 1],
]

function Predict() {
  const options = useApi('/options')
  const [form, setForm] = useState({})
  const [result, setResult] = useState({})
  const set = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value })
    setResult({})
  }

  async function submit(e) {
    e.preventDefault()
    const body = { platform: form.platform, genre: form.genre }
    if (form.publisher) body.publisher = form.publisher
    if (form.rating) body.rating = form.rating
    NUMBERS.forEach(([key]) => { if (form[key]) body[key] = Number(form[key]) })
    setResult({ loading: true })
    try {
      const data = await api('/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      setResult({ data })
    } catch (err) {
      setResult({ error: err.message })
    }
  }

  const choices = (key) => options.data?.[key] ?? options.data?.[key + 's']

  return (
    <div className="grid">
      <form className="panel fields" onSubmit={submit}>
        <Status state={options} />
        {['platform', 'genre', 'publisher', 'rating'].map((key) => {
          const required = key === 'platform' || key === 'genre'
          const list = choices(key)
          return (
            <label key={key}>{key[0].toUpperCase() + key.slice(1)}{!required && ' (optional)'}
              {list ? (
                <select required={required} value={form[key] ?? ''} onChange={set(key)}>
                  <option value="">Choose {key}</option>
                  {list.map((v) => <option key={v}>{v}</option>)}
                </select>
              ) : <input required={required} value={form[key] ?? ''} onChange={set(key)} />}
            </label>
          )
        })}
        {NUMBERS.map(([key, label, min, max, step]) => (
          <label key={key}>{label}
            <input type="number" min={min} max={max} step={step} value={form[key] ?? ''} onChange={set(key)} />
          </label>
        ))}
        <button disabled={result.loading}>{result.loading ? 'Predicting…' : 'Predict sales'}</button>
      </form>
      <section className="panel result" aria-live="polite">
        <h2>Estimated global sales</h2>
        {result.data ? (
          <>
            <strong>{Number(result.data.estimated_sales_millions).toFixed(2)}M</strong>
            <p>{result.data.note}</p>
          </>
        ) : result.error ? <p className="note error">{result.error}</p>
          : <p className="note">Fill in the game details, then select Predict sales.</p>}
      </section>
    </div>
  )
}

const About = () => (
  <section className="panel prose">
    <h2>About GameScope</h2>
    <p>GameScope analyses video game sales data and estimates global sales for a game.</p>
    <h2>Dataset</h2>
    <p>Video Game Sales with Ratings, from Kaggle. Sales are in millions of units.</p>
    <h2>Method</h2>
    <p>The cleaned dataset is explored with pandas and matplotlib. The data ends in December 2016, and about half the games have no scores. Correlation does not show cause.</p>
    <h2>Workflow</h2>
    <p>Cleaned CSV, then analysis and a model, then a FastAPI backend, then this React and Recharts frontend.</p>
  </section>
)

export default function App() {
  const [page, setPage] = useState(PAGES[0])
  const views = {
    'Overview': <Overview />,
    'Explore Games': <Games />,
    'EDA & Insights': <Insights />,
    'Sales Prediction': <Predict />,
    'AI Knowledge Assistant': <Assistant />,
    'About & Methodology': <About />,
  }
  return (
    <div className="app">
      <aside>
        <div className="logo"><img src={logo} alt="" width="28" height="28" /> GameScope</div>
        <nav>
          {PAGES.map((p) => (
            <button key={p} className={p === page ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
          ))}
        </nav>
      </aside>
      <main>
        <header><h1>{page}</h1><span>Video game market workspace</span></header>
        {views[page]}
      </main>
    </div>
  )
}
