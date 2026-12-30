import { useEffect, useMemo, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts'

export const API = import.meta.env.VITE_API_URL || '/api'
const FILTERS = { genre: 'Genre', platform: 'Platform', publisher: 'Publisher', year_of_release: 'Release year' }
const REGIONS = { na_sales: 'North America', eu_sales: 'Europe', jp_sales: 'Japan', other_sales: 'Other' }
const COLUMNS = { name: 'Game', platform: 'Platform', year_of_release: 'Year', genre: 'Genre', publisher: 'Publisher', global_sales: 'Sales (M)', critic_score: 'Critic', user_score: 'User' }
const tip = { contentStyle: { background: '#18232e', border: '1px solid #2b3a48' }, cursor: { fill: '#ffffff10' } }

let cache
const loadGames = () => (cache ??= fetch(API + '/games').then((r) => {
  if (!r.ok) throw new Error(`Could not load games (${r.status}). Add the /games endpoint to the backend.`)
  return r.json()
}).catch((e) => { cache = undefined; throw e }))

function useGames() {
  const [state, setState] = useState({})
  const [filters, setFilters] = useState({})
  useEffect(() => { loadGames().then((all) => setState({ all })).catch((e) => setState({ error: e.message })) }, [])
  const rows = useMemo(() => (state.all ?? []).filter((g) =>
    Object.entries(filters).every(([k, v]) => !v || String(g[k]) === v)), [state.all, filters])
  const bar = state.all ? (
    <div className="filters">
      {Object.entries(FILTERS).map(([key, label]) => (
        <label key={key}>{label}
          <select value={filters[key] ?? ''} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
            <option value="">All</option>
            {[...new Set(state.all.map((g) => g[key]).filter((v) => v != null))].sort().map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
      ))}
      <button onClick={() => setFilters({})}>Clear filters</button>
    </div>
  ) : <p className={state.error ? 'note error' : 'note'}>{state.error ?? 'Loading games…'}</p>
  return { rows, bar, ready: !!state.all }
}

const total = (rows, key = 'global_sales') => rows.reduce((t, g) => t + (g[key] || 0), 0)
const group = (rows, key) => Object.entries(Object.groupBy(rows.filter((g) => g[key] != null), (g) => g[key]))
  .map(([name, list]) => ({ name, sales: Math.round(total(list) * 100) / 100, games: list.length, list }))
const top = (items) => [...items].sort((a, b) => b.sales - a.sales).slice(0, 10)

function Bars({ title, data, value = 'sales' }) {
  return (
    <section className="panel"><h2>{title}</h2>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} layout="vertical">
          <XAxis type="number" stroke="#93a4b5" /><YAxis type="category" dataKey="name" width={130} stroke="#93a4b5" />
          <Tooltip {...tip} /><Bar dataKey={value} fill="#2dd4bf" />
        </BarChart>
      </ResponsiveContainer>
    </section>
  )
}

export function Overview() {
  const { rows, bar, ready } = useGames()
  if (!ready) return bar
  const years = group(rows, 'year_of_release')
  const regions = Object.entries(REGIONS).map(([k, name]) => ({ name, sales: Math.round(total(rows, k)) }))
  const genres = group(rows, 'genre')
  const publishers = top(group(rows.filter((g) => g.publisher !== 'Unknown'), 'publisher'))
  const mix = genres.map(({ name, list }) => ({ name, ...Object.fromEntries(Object.keys(REGIONS).slice(0, 3).map((k) =>
    [REGIONS[k], Math.round((total(list, k) / (total(rows, k) || 1)) * 1000) / 10])) }))
  const best = top(genres)[0]
  const region = [...regions].sort((a, b) => b.sales - a.sales)[0]
  const kpis = { 'Game records': rows.length, 'Global sales (M)': Math.round(total(rows)), Platforms: group(rows, 'platform').length, Genres: genres.length }
  return (
    <>
      {bar}
      <div className="kpis">{Object.entries(kpis).map(([l, v]) => <div className="panel" key={l}><strong>{v.toLocaleString()}</strong><span>{l}</span></div>)}</div>
      {!rows.length ? <p className="panel">No games match these filters.</p> : (
        <div className="grid">
          <section className="panel"><h2>Business insights</h2>
            <p>{best?.name} has the highest sales in this selection ({best?.sales.toLocaleString()}M), so check its competition before entering it.</p>
            <p>{region.name} is the largest region ({region.sales.toLocaleString()}M), a likely priority for marketing.</p>
            <p>The top 10 publishers hold {Math.round((total(publishers, 'sales') / (total(rows) || 1)) * 100)}% of sales.</p>
          </section>
          <Bars title="Regional sales (M)" data={regions} />
          <Bars title="Top games (M)" data={top(rows.map((g) => ({ name: `${g.name} (${g.platform})`, sales: g.global_sales })))} />
          <Bars title="Top publishers (M)" data={publishers} />
          {[['sales', 'Sales by release year (M)'], ['games', 'Releases per year']].map(([key, title]) => (
            <section className="panel" key={key}><h2>{title}</h2>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={years}><XAxis dataKey="name" stroke="#93a4b5" /><YAxis stroke="#93a4b5" /><Tooltip {...tip} />
                  <Line dataKey={key} stroke="#5eead4" strokeWidth={2} dot={false} /></LineChart>
              </ResponsiveContainer>
            </section>
          ))}
          <section className="panel"><h2>Genre preference by region (%)</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={mix}><XAxis dataKey="name" stroke="#93a4b5" /><YAxis stroke="#93a4b5" /><Tooltip {...tip} /><Legend />
                <Bar dataKey="North America" fill="#2dd4bf" /><Bar dataKey="Europe" fill="#f2b84b" /><Bar dataKey="Japan" fill="#f47c6c" /></BarChart>
            </ResponsiveContainer>
          </section>
        </div>
      )}
    </>
  )
}

export function Games() {
  const { rows, bar, ready } = useGames()
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: 'global_sales', dir: -1 })
  const [page, setPage] = useState(0)
  const [compare, setCompare] = useState([])
  if (!ready) return bar
  const found = rows.filter((g) => String(g.name).toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort.dir * ((a[sort.key] ?? -1) > (b[sort.key] ?? -1) ? 1 : -1))
  const pages = Math.max(1, Math.ceil(found.length / 25))
  const current = Math.min(page, pages - 1)
  return (
    <>
      {bar}
      <label>Search by title<input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} /></label>
      {compare.length > 0 && (
        <section className="panel scroll"><h2>Game comparison</h2>
          <table><tbody>{Object.entries({ ...COLUMNS, ...REGIONS }).map(([k, l]) => <tr key={k}><th>{l}</th>{compare.map((g, i) => <td key={i}>{g[k] ?? '–'}</td>)}</tr>)}</tbody></table>
          <button onClick={() => setCompare([])}>Clear comparison</button>
        </section>
      )}
      <div className="panel scroll">
        <table>
          <thead><tr>{Object.entries(COLUMNS).map(([k, l]) => <th key={k}><button onClick={() => setSort({ key: k, dir: sort.key === k ? -sort.dir : 1 })}>{l}</button></th>)}<th /></tr></thead>
          <tbody>{found.slice(current * 25, current * 25 + 25).map((g, i) => (
            <tr key={i}>{Object.keys(COLUMNS).map((k) => <td key={k}>{g[k] ?? '–'}</td>)}
              <td><button disabled={compare.includes(g) || compare.length === 3} onClick={() => setCompare([...compare, g])}>Compare</button></td></tr>
          ))}</tbody>
        </table>
        {!found.length && <p>No games found.</p>}
      </div>
      <p><button disabled={!current} onClick={() => setPage(current - 1)}>Previous</button> Page {current + 1} of {pages} <button disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next</button></p>
    </>
  )
}

export function Assistant() {
  const [log, setLog] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  async function ask(question) {
    if (!question.trim() || busy) return
    setBusy(true); setText('')
    setLog((l) => [...l, { who: 'You', answer: question }])
    let reply
    try {
      const r = await fetch(API + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) })
      if (!r.ok) throw new Error()
      reply = await r.json()
    } catch { reply = { answer: 'The assistant is unavailable. Check that the backend has a working /chat endpoint.' } }
    setLog((l) => [...l, { who: 'Assistant', ...reply }])
    setBusy(false)
  }
  return (
    <section className="panel chat">
      {['What factors are commonly associated with game sales?', 'Summarise the sales pattern for Action games.'].map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}
      {log.map((m, i) => <div key={i}><b>{m.who}</b><p>{m.answer}</p>{m.sources?.map((s, j) => <p className="note" key={j}>{s.title}: {s.snippet}</p>)}</div>)}
      <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
        <input aria-label="Your question" value={text} onChange={(e) => setText(e.target.value)} />
        <button disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </section>
  )
}
