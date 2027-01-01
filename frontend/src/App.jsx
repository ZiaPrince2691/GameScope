import { useEffect, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import logo from './assets/logo.svg'
import './App.css'
import { API, Overview, Games, Assistant } from './Explore.jsx'

const PAGES = ['Overview', 'Explore Games', 'EDA & Insights', 'Sales Prediction', 'AI Knowledge Assistant', 'About & Methodology']

async function api(path, options) {
  const res = await fetch(API + path, options)
  if (!res.ok) throw new Error(res.status === 422 ? 'Some values are outside the accepted limits.' : `Request failed (${res.status}). Check the backend terminal.`)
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
  ['year_of_release', 'Release year (1980–2016)', 1980, 2016, 1],
  ['critic_score', 'Critic score (0–100)', 0, 100, 'any'],
  ['critic_count', 'Number of critics', 0, undefined, 1],
  ['user_score', 'User score (0–10)', 0, 10, 'any'],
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

const Todo = ({ children }) => <p className="note"><b>To be added:</b> {children}</p>

const About = () => (
  <section className="panel prose">
    <h2>Introduction</h2>
    <p>GameScope is a video game market intelligence platform for exploring historical sales, estimating a game’s global sales and asking questions about the data.</p>

    <h2>Objectives</h2>
    <p>Compare genres, platforms, publishers and regions, estimate global sales with machine learning, and answer questions about the dataset in plain language.</p>

    <h2>Dataset</h2>
    <p>Video Game Sales with Ratings, from Kaggle, with data up to December 2016. The raw file has 16,719 records and the cleaned file 16,715. Each record is one game on one platform.</p>
    <p>
      Source:{' '}
      <a
        href="https://www.kaggle.com/datasets/rush4ratio/video-game-sales-with-ratings"
        target="_blank"
        rel="noopener noreferrer"
      >
        Video Game Sales with Ratings on Kaggle
      </a>
    </p>

    <h2>Feature definitions</h2>
    <p>name, platform, genre, publisher, developer and rating describe the game, and year_of_release is its release year. na_sales, eu_sales, jp_sales, other_sales and global_sales are in millions of units. critic_score (0–100) and user_score (0–10) are review scores, with critic_count and user_count giving the number of reviews. user_score_100, has_critic_score and has_user_score were added during cleaning.</p>

    <h2>Data cleaning</h2>
    <p>We standardised column names and text, and removed two records without a name or genre. User scores marked “tbd” became missing, and release years after 2016 were set to missing. Split duplicate records for Madden NFL 13 and Sonic the Hedgehog on PS3 were merged. Missing publisher, developer and rating values became “Unknown”, and the K-A rating was merged into E. Missing review scores were not filled in; flag columns record their presence. Finally, we set data types and checked that regional sales match global sales within rounding.</p>

    <h2>Exploratory data analysis</h2>
    <p>Using pandas and matplotlib, we studied sales distribution, platforms, genres, publishers, release years, regions and review scores. Sales are highly skewed: the median is 0.17 million and the mean 0.53 million. PS2 leads platforms, Action leads genres, Nintendo leads publishers and North America is the largest region. Critic scores are more strongly related to sales (Pearson 0.25) than user scores (0.09).</p>

    <h2>Machine learning</h2>
    <p>The model uses platform, genre, publisher, rating, release year, review scores and review counts. Regional sales are excluded to prevent data leakage. Sales are log-transformed, numeric gaps are filled with the training median and flagged, and categories are one-hot encoded.</p>
    <p>We split the data about 80/20 (13,332 training and 3,383 test records), keeping each title on one side. Five-fold cross-validation on the training data compared a mean baseline (R² 0.00), ridge regression (0.41) and random forest (0.55). Random forest was selected.</p>
    <p>On the test set, its mean absolute error is 0.352 million units (baseline 0.494) and its RMSE is 1.058 million (baseline 1.317). R² is 0.49 on the log scale and 0.34 in original units. The training R² of 0.77 shows some overfitting.</p>

    <h2>AI assistant and RAG</h2>
    <p>A language model classifies each question. Questions about the dataset are answered from retrieved documentation generated from the cleaned data. Calculations use a structured query plan that the backend validates and runs with pandas; model-written code is never executed. Local retrieval uses ChromaDB with nomic-embed-text embeddings through Ollama, with keyword search as the fallback. Answers are written by a model served by Groq.</p>

    <h2>Technologies</h2>
    <p>Python, pandas, NumPy, matplotlib, scikit-learn, joblib, Jupyter, FastAPI, React, Recharts, Vite, Docker, ChromaDB, Ollama and Groq.</p>

    <h2>Workflow and architecture</h2>
    <p>Kaggle data → cleaning → exploratory analysis → model training → FastAPI backend → React frontend. The assistant runs inside the backend, combining document retrieval with pandas analysis.</p>

    <h2>Limitations</h2>
    <p>About half the records have no review scores, and digital sales and recent releases may be under-represented. The model relies on information available after release, so it cannot forecast unreleased games, and it accepts release years only up to 2016. The assistant can misread questions. Correlation does not show cause.</p>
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