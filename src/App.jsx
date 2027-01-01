
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import './style.css'

const emptyTrade = {
  trade_date: new Date().toISOString().slice(0, 10),
  account_currency: 'USD',
  symbol: 'GBPUSD',
  side: 'BUY',
  entry_price: '',
  exit_price: '',
  stop_loss: '',
  take_profit: '',
  lot_size: '0.01',
  pnl: '',
  risk_percent: '1',
  strategy: 'SMC',
  setup_type: 'BOS / CHOCH',
  result: 'WIN',
  entry_reason: '',
  mistakes: '',
  emotions: '',
  lessons_learned: '',
  notes: '',
  screenshot_paths: []
}

const page = {
  minHeight: '100vh',
  background: '#080e1b',
  color: '#f9fafb',
  padding: 16,
  fontFamily: 'Arial, sans-serif',
  boxSizing: 'border-box'
}
const panel = {
  background: '#111827',
  border: '1px solid #263244',
  borderRadius: 14,
  padding: 16,
  marginBottom: 16
}
const input = {
  width: '100%',
  padding: 12,
  marginTop: 6,
  marginBottom: 14,
  background: '#080e1b',
  color: '#fff',
  border: '1px solid #374151',
  borderRadius: 8,
  boxSizing: 'border-box'
}
const gold = {
  padding: '12px 17px',
  background: '#d4af37',
  color: '#101827',
  border: 0,
  borderRadius: 8,
  fontWeight: 'bold',
  cursor: 'pointer'
}
const secondary = {
  ...gold,
  background: '#374151',
  color: '#fff'
}
const grid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))',
  gap: 10,
  marginBottom: 16
}
const green = '#22c55e'
const red = '#ef4444'
const muted = '#9ca3af'

function money(value, currency) {
  const symbol = currency === 'USD' ? '$' : '₦'
  return symbol + Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: currency === 'USD' ? 2 : 0,
    maximumFractionDigits: 2
  })
}

function Stat({ label, value, color }) {
  return (
    <section style={{ ...panel, margin: 0 }}>
      <small style={{ color: muted }}>{label}</small>
      <h2 style={{ color: color || '#d4af37', marginBottom: 0 }}>
        {value}
      </h2>
    </section>
  )
}

function Bar({ label, value, maximum, currency }) {
  const width = maximum
    ? Math.max(2, Math.abs(value) / maximum * 100)
    : 2

  return (
    <div style={{ marginBottom: 13 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <strong>{label}</strong>
        <strong style={{ color: value >= 0 ? green : red }}>
          {money(value, currency)}
        </strong>
      </div>
      <div style={{
        height: 9,
        background: '#263244',
        borderRadius: 20,
        marginTop: 6,
        overflow: 'hidden'
      }}>
        <div style={{
          width: width + '%',
          height: '100%',
          background: value >= 0 ? green : red,
          borderRadius: 20
        }} />
      </div>
    </div>
  )
}

function EquityChart({ trades, currency }) {
  const ordered = [...trades].sort((a, b) =>
    String(a.trade_date).localeCompare(String(b.trade_date)) ||
    Number(a.id) - Number(b.id)
  )

  let running = 0
  const values = ordered.map(t => {
    running += Number(t.pnl || 0)
    return running
  })

  if (!values.length) {
    return <p style={{ color: muted }}>Record trades to see your performance chart.</p>
  }

  const all = [0, ...values]
  const min = Math.min(...all)
  const max = Math.max(...all)
  const range = max - min || 1

  const points = values.map((v, i) => {
    const x = values.length === 1 ? 50 : 5 + i / (values.length - 1) * 90
    const y = 90 - ((v - min) / range) * 80
    return `${x},${y}`
  }).join(' ')

  return (
    <div>
      <svg viewBox="0 0 100 100" width="100%" role="img"
        aria-label="Cumulative profit and loss chart">
        <line x1="5" y1="90" x2="95" y2="90"
          stroke="#374151" strokeWidth="0.7" />
        <polyline points={points} fill="none" stroke="#d4af37"
          strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {values.map((v, i) => {
          const x = values.length === 1 ? 50 : 5 + i / (values.length - 1) * 90
          const y = 90 - ((v - min) / range) * 80
          return <circle key={i} cx={x} cy={y} r="1.5" fill="#d4af37" />
        })}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', color: muted }}>
        <small>{ordered[0]?.trade_date}</small>
        <small>{ordered[ordered.length - 1]?.trade_date}</small>
      </div>
      <p style={{ color: muted, fontSize: 12 }}>
        Cumulative recorded P/L: {money(running, currency)}. This is not your account balance.
      </p>
    </div>
  )
}

function formatDate(value) {
  if (!value) return 'Not available'
  return new Date(value).toLocaleString()
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [trades, setTrades] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [trade, setTrade] = useState({ ...emptyTrade })
  const [editingId, setEditingId] = useState(null)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [screenshotUrls, setScreenshotUrls] = useState({})
  const [activePage, setActivePage] = useState('dashboard')
  const [analyticsCurrency, setAnalyticsCurrency] = useState('USD')
  const [calendarMonth, setCalendarMonth] = useState(
    new Date().toISOString().slice(0, 7)
  )

  // Administrator states
  const [isAdmin, setIsAdmin] = useState(false)
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [adminError, setAdminError] = useState('')

  useEffect(() => {
    if (!supabase) {
      setMessage('Supabase is not configured. Check your environment variables.')
      setLoading(false)
      return
    }

    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setMessage(error.message)
      setUser(data.session?.user ?? null)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) setUser(session?.user ?? null)
      }
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (user) {
      loadTrades()
      checkAdmin()
    } else {
      setTrades([])
      setScreenshotUrls({})
      setIsAdmin(false)
      setUsers([])
      setActivePage('dashboard')
    }
  }, [user])

  async function checkAdmin() {
    if (!supabase || !user) return

    const { data, error } = await supabase
      .from('journal_admins')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (error) {
      setIsAdmin(false)
      setAdminError('Could not verify administrator access: ' + error.message)
      return
    }

    setIsAdmin(!!data)
    if (data) loadUsers()
  }

  async function loadUsers() {
    if (!supabase) return

    setUsersLoading(true)
    setAdminError('')

    const { data, error } = await supabase
      .from('journal_profiles')
      .select('id,email,created_at')
      .order('created_at', { ascending: false })

    if (error) {
      setAdminError('Could not load registered users: ' + error.message)
      setUsers([])
    } else {
      setUsers(data || [])
    }

    setUsersLoading(false)
  }

  async function loadTrades() {
    if (!supabase || !user) return

    const { data, error } = await supabase
      .from('trades')
      .select('*')
      .order('trade_date', { ascending: false })

    if (error) {
      setMessage('Could not load trades: ' + error.message)
      return
    }

    const saved = data || []
    setTrades(saved)

    const urls = {}
    for (const item of saved) {
      for (const path of item.screenshot_paths || []) {
        const { data: signed, error: signedError } = await supabase.storage
          .from('trade-screenshots')
          .createSignedUrl(path, 3600)

        if (!signedError && signed?.signedUrl) {
          urls[path] = signed.signedUrl
        }
      }
    }
    setScreenshotUrls(urls)
  }

  async function handleAuth(event) {
    event.preventDefault()
    setMessage('')
    setSaving(true)

    try {
      if (!supabase) throw new Error('Supabase is not configured.')

      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin }
        })

        if (error) throw error

        setMessage(data.session
          ? 'Registration successful!'
          : 'Account created. Check your email to confirm your account.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        })
        if (error) throw error
        setMessage('Login successful!')
      }
    } catch (error) {
      setMessage('Authentication failed: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut()
    if (error) setMessage(error.message)
    else {
      setTrades([])
      setUsers([])
      setIsAdmin(false)
      setActivePage('dashboard')
      setMessage('You have signed out.')
    }
  }

  function updateTrade(name, value) {
    setTrade(previous => ({ ...previous, [name]: value }))
  }

  function openNewTrade() {
    setTrade({ ...emptyTrade })
    setEditingId(null)
    setSelectedFiles([])
    setShowForm(true)
    setActivePage('dashboard')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openEditTrade(item) {
    setTrade({
      ...emptyTrade,
      ...item,
      entry_price: item.entry_price ?? '',
      exit_price: item.exit_price ?? '',
      stop_loss: item.stop_loss ?? '',
      take_profit: item.take_profit ?? '',
      lot_size: item.lot_size ?? '0.01',
      pnl: item.pnl ?? '',
      risk_percent: item.risk_percent ?? '1',
      screenshot_paths: item.screenshot_paths || []
    })
    setEditingId(item.id)
    setSelectedFiles([])
    setShowForm(true)
    setActivePage('dashboard')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
    setTrade({ ...emptyTrade })
    setSelectedFiles([])
    setMessage('')
  }

  function chooseScreenshots(event) {
    const files = Array.from(event.target.files || [])
    const valid = files.filter(file => file.type.startsWith('image/'))

    if (valid.length !== files.length) {
      setMessage('Only image files can be uploaded.')
    }

    setSelectedFiles(previous => [...previous, ...valid])
    event.target.value = ''
  }

  function removeSelectedFile(index) {
    setSelectedFiles(previous => previous.filter((_, i) => i !== index))
  }

  function removeExistingScreenshot(path) {
    updateTrade('screenshot_paths',
      (trade.screenshot_paths || []).filter(item => item !== path))
  }

  async function uploadScreenshots(files) {
    const uploaded = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]

      if (file.size > 8 * 1024 * 1024) {
        throw new Error(file.name + ' is larger than 8 MB.')
      }

      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const path = user.id + '/' + Date.now() + '-' + i + '-' + safe

      const { error } = await supabase.storage
        .from('trade-screenshots')
        .upload(path, file, { cacheControl: '3600', upsert: false })

      if (error) throw error
      uploaded.push(path)
    }

    return uploaded
  }

  async function saveTrade(event) {
    event.preventDefault()
    if (saving) return

    if (!supabase || !user) {
      setMessage('Please log in again before saving.')
      return
    }

    if (!trade.trade_date || !trade.symbol.trim() ||
        trade.lot_size === '' || trade.pnl === '') {
      setMessage('Complete the date, instrument, lot size and P/L fields.')
      return
    }

    const requiredNumbers = [
      ['Lot size', trade.lot_size],
      ['Profit / Loss', trade.pnl],
      ['Risk percentage', trade.risk_percent]
    ]

    for (const [label, value] of requiredNumbers) {
      if (value === '' || !Number.isFinite(Number(value))) {
        setMessage('Enter a valid number for ' + label + '.')
        return
      }
    }

    const recordedPnl = Number(trade.pnl)

    if (trade.result === 'WIN' && recordedPnl <= 0) {
      setMessage('A WIN trade must have a positive P/L amount. Enter an amount greater than 0.')
      return
    }

    if (trade.result === 'LOSS' && recordedPnl >= 0) {
      setMessage('A LOSS trade must have a negative P/L amount. Enter the loss with a minus sign, for example -52.14.')
      return
    }

    if (trade.result === 'BREAKEVEN' && recordedPnl !== 0) {
      setMessage('A BREAKEVEN trade must have a P/L amount of exactly 0.')
      return
    }

    if (Number(trade.lot_size) <= 0 || Number(trade.risk_percent) < 0) {
      setMessage('Lot size must be positive and risk cannot be negative.')
      return
    }

    for (const [label, value] of [
      ['Entry price', trade.entry_price],
      ['Exit price', trade.exit_price],
      ['Stop Loss', trade.stop_loss],
      ['Take Profit', trade.take_profit]
    ]) {
      if (value !== '' && !Number.isFinite(Number(value))) {
        setMessage(label + ' must be a valid number.')
        return
      }
    }

    setSaving(true)
    setMessage('Saving your trade...')
    let uploaded = []

    try {
      uploaded = await uploadScreenshots(selectedFiles)

      const record = {
        trade_date: trade.trade_date,
        account_currency: trade.account_currency,
        symbol: trade.symbol.trim().toUpperCase(),
        side: trade.side,
        entry_price: trade.entry_price === '' ? null : Number(trade.entry_price),
        exit_price: trade.exit_price === '' ? null : Number(trade.exit_price),
        stop_loss: trade.stop_loss === '' ? null : Number(trade.stop_loss),
        take_profit: trade.take_profit === '' ? null : Number(trade.take_profit),
        lot_size: Number(trade.lot_size),
        pnl: Number(trade.pnl),
        risk_percent: Number(trade.risk_percent),
        strategy: trade.strategy,
        setup_type: trade.setup_type,
        result: trade.result,
        entry_reason: trade.entry_reason,
        mistakes: trade.mistakes,
        emotions: trade.emotions,
        lessons_learned: trade.lessons_learned,
        notes: trade.notes,
        screenshot_paths: [...(trade.screenshot_paths || []), ...uploaded],
        user_id: user.id
      }

      let error
      let oldPaths = []

      if (editingId) {
        const old = trades.find(item => item.id === editingId)
        oldPaths = old?.screenshot_paths || []

        const result = await supabase.from('trades')
          .update(record)
          .eq('id', editingId)
          .eq('user_id', user.id)
          .select()

        error = result.error

        if (!error && (!result.data || !result.data.length)) {
          error = new Error('The database did not confirm the update.')
        }
      } else {
        const result = await supabase.from('trades')
          .insert([record])
          .select()

        error = result.error

        if (!error && (!result.data || !result.data.length)) {
          error = new Error('The database did not confirm the saved trade.')
        }
      }

      if (error) throw error

      const removed = oldPaths.filter(
        path => !record.screenshot_paths.includes(path)
      )

      if (removed.length) {
        await supabase.storage.from('trade-screenshots').remove(removed)
      }

      setTrade({ ...emptyTrade })
      setSelectedFiles([])
      setEditingId(null)
      setShowForm(false)
      setMessage(editingId ? 'Trade updated successfully.' : 'Trade saved successfully.')
      await loadTrades()
    } catch (error) {
      if (uploaded.length) {
        await supabase.storage.from('trade-screenshots').remove(uploaded)
      }
      setMessage('SAVE FAILED: ' + (error.message || 'Unknown error'))
    } finally {
      setSaving(false)
    }
  }

  async function deleteTrade(item) {
    if (!window.confirm('Delete this trade permanently?')) return

    setSaving(true)
    setMessage('Deleting trade...')

    try {
      const { error } = await supabase.from('trades')
        .delete()
        .eq('id', item.id)
        .eq('user_id', user.id)

      if (error) throw error

      if (item.screenshot_paths?.length) {
        await supabase.storage.from('trade-screenshots')
          .remove(item.screenshot_paths)
      }

      setMessage('Trade deleted successfully.')
      await loadTrades()
    } catch (error) {
      setMessage('DELETE FAILED: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const stats = currency => {
    const list = trades.filter(t => t.account_currency === currency)
    const wins = list.filter(t => t.result === 'WIN')
    const losses = list.filter(t => t.result === 'LOSS')
    const breakevens = list.filter(t => t.result === 'BREAKEVEN')

    const pnl = list.reduce((sum, t) => sum + Number(t.pnl || 0), 0)
    const winProfit = wins.reduce(
      (sum, t) => sum + Math.max(0, Number(t.pnl || 0)), 0
    )
    const lossAmount = losses.reduce(
      (sum, t) => sum + Math.abs(Math.min(0, Number(t.pnl || 0))), 0
    )
    const winRate = list.length ? wins.length / list.length * 100 : 0
    const profitFactor = lossAmount
      ? winProfit / lossAmount
      : (winProfit ? Infinity : 0)

    const ordered = [...list].sort((a, b) =>
      String(a.trade_date).localeCompare(String(b.trade_date)) ||
      Number(a.id) - Number(b.id)
    )

    let running = 0
    let peak = 0
    let maxDrawdown = 0

    for (const t of ordered) {
      running += Number(t.pnl || 0)
      peak = Math.max(peak, running)
      maxDrawdown = Math.max(maxDrawdown, peak - running)
    }

    const pairMap = {}
    const strategyMap = {}
    const monthMap = {}
    const dayMap = {}

    for (const t of list) {
      const pnlValue = Number(t.pnl || 0)
      const pair = t.symbol || 'Unspecified'
      const strategy = t.strategy || 'Unspecified'
      pairMap[pair] = (pairMap[pair] || 0) + pnlValue
      strategyMap[strategy] = (strategyMap[strategy] || 0) + pnlValue

      const month = String(t.trade_date || '').slice(0, 7)
      monthMap[month] = (monthMap[month] || 0) + pnlValue

      const day = String(t.trade_date || '')
      dayMap[day] = (dayMap[day] || 0) + pnlValue
    }

    const plannedRRs = list
      .filter(t => Number(t.entry_price) && Number(t.stop_loss) &&
        Number(t.take_profit) &&
        Math.abs(Number(t.entry_price) - Number(t.stop_loss)) > 0)
      .map(t => Math.abs(Number(t.take_profit) - Number(t.entry_price)) /
        Math.abs(Number(t.entry_price) - Number(t.stop_loss)))

    const averageRR = plannedRRs.length
      ? plannedRRs.reduce((a, b) => a + b, 0) / plannedRRs.length
      : null

    return {
      list, wins, losses, breakevens, pnl, winRate,
      profitFactor, maxDrawdown, pairMap, strategyMap,
      monthMap, dayMap, averageRR
    }
  }

  const usd = stats('USD')
  const ngn = stats('NGN')
  const selected = stats(analyticsCurrency)

  const monthlyRows = Object.entries(selected.monthMap)
    .sort((a, b) => b[0].localeCompare(a[0]))

  const pairRows = Object.entries(selected.pairMap)
    .sort((a, b) => b[1] - a[1])

  const strategyRows = Object.entries(selected.strategyMap)
    .sort((a, b) => b[1] - a[1])

  const calendarDays = useMemo(() => {
    const [year, month] = calendarMonth.split('-').map(Number)
    const first = new Date(year, month - 1, 1)
    const total = new Date(year, month, 0).getDate()
    const offset = (first.getDay() + 6) % 7

    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: total }, (_, i) => i + 1)
    ]
  }, [calendarMonth])

  const calendarData = Object.fromEntries(
    Object.entries(selected.dayMap)
      .filter(([day]) => day.startsWith(calendarMonth))
  )

  const filteredUsers = users.filter(item =>
    (item.email || '').toLowerCase().includes(userSearch.toLowerCase())
  )

  const newUsers = users.filter(item => {
    const created = new Date(item.created_at).getTime()
    return Date.now() - created <= 7 * 24 * 60 * 60 * 1000
  })

  if (loading) {
    return <main style={page}>Loading OLA GOLDEN FOREX JOURNAL...</main>
  }

  if (!user) {
    return (
      <main style={page}>
        <section style={{ ...panel, maxWidth: 450, margin: '50px auto' }}>
          <h1 style={{ color: '#d4af37', textAlign: 'center' }}>OLA GOLDEN</h1>
          <h2 style={{ textAlign: 'center' }}>FOREX JOURNAL</h2>
          <p style={{ color: muted, textAlign: 'center' }}>
            Your professional trading workspace
          </p>

          <div style={{ display: 'flex', gap: 10 }}>
            <button style={gold} type="button"
              onClick={() => setAuthMode('login')}>Login</button>
            <button style={secondary} type="button"
              onClick={() => setAuthMode('signup')}>Register</button>
          </div>

          <form onSubmit={handleAuth}>
            <label>Email address</label>
            <input style={input} type="email" required value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com" />

            <label>Password</label>
            <input style={input} type="password" required minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password" />

            <button type="submit" style={{ ...gold, width: '100%' }}
              disabled={saving}>
              {saving ? 'Please wait...' :
                authMode === 'signup' ? 'Create Account' : 'Login to Journal'}
            </button>
          </form>

          {message && <p style={{ color: '#d4af37' }}>{message}</p>}

          <p style={{ color: muted, fontSize: 12, textAlign: 'center' }}>
            Your trading records are private to your account.
          </p>
        </section>
      </main>
    )
  }

  return (
    <main style={page}>
      <header style={{
        ...panel,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div>
          <h1 style={{ color: '#d4af37', margin: 0 }}>OLA GOLDEN</h1>
          <h3 style={{ margin: '5px 0' }}>FOREX JOURNAL</h3>
          <small style={{ color: muted }}>{user.email}</small>
        </div>
        <button type="button" style={secondary} onClick={logout}>Logout</button>
      </header>

      <nav style={{ ...panel, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button"
          style={activePage === 'dashboard' ? gold : secondary}
          onClick={() => { setActivePage('dashboard'); setShowForm(false) }}>
          Dashboard
        </button>

        <button type="button"
          style={activePage === 'analytics' ? gold : secondary}
          onClick={() => { setActivePage('analytics'); setShowForm(false) }}>
          Analytics
        </button>

        <button type="button"
          style={activePage === 'guide' ? gold : secondary}
          onClick={() => { setActivePage('guide'); setShowForm(false); setMessage('') }}>
          Help &amp; Guide
        </button>

        {isAdmin && (
          <button type="button"
            style={activePage === 'admin' ? gold : secondary}
            onClick={() => {
              setActivePage('admin')
              setShowForm(false)
              loadUsers()
            }}>
            Admin
          </button>
        )}
      </nav>

      {message && (
        <p style={{
          padding: 12,
          background: '#1f2937',
          borderRadius: 8,
          overflowWrap: 'anywhere',
          color: message.includes('FAILED') ? '#fca5a5' : '#d4af37'
        }}>{message}</p>
      )}

      {activePage === 'dashboard' && (
        <>
          <h2 style={{ color: '#d4af37' }}>Main Dashboard</h2>

          <div style={grid}>
            <Stat label="USD Net P/L" value={money(usd.pnl, 'USD')}
              color={usd.pnl < 0 ? red : green} />
            <Stat label="USD Win Rate" value={usd.winRate.toFixed(1) + '%'} />
            <Stat label="NGN Net P/L" value={money(ngn.pnl, 'NGN')}
              color={ngn.pnl < 0 ? red : green} />
            <Stat label="NGN Win Rate" value={ngn.winRate.toFixed(1) + '%'} />
          </div>

          <section style={panel}>
            <h3>Trading Summary</h3>
            <p>Total trades: <strong>{trades.length}</strong></p>
            <p>Winning trades: <strong style={{ color: green }}>
              {usd.wins.length + ngn.wins.length}
            </strong></p>
            <p>Losing trades: <strong style={{ color: red }}>
              {usd.losses.length + ngn.losses.length}
            </strong></p>
            <p>Breakeven trades: <strong>
              {usd.breakevens.length + ngn.breakevens.length}
            </strong></p>
            <button type="button" style={gold} onClick={openNewTrade}>
              + Add New Trade
            </button>
            <button type="button" style={{ ...secondary, marginLeft: 8 }}
              onClick={() => setActivePage('analytics')}>
              View Analytics
            </button>
          </section>
        </>
      )}

      {activePage === 'analytics' && (
        <>
          <h2 style={{ color: '#d4af37' }}>Performance Analytics</h2>
          <p style={{ color: muted }}>
            Analyse your recorded trading performance.
          </p>

          <section style={panel}>
            <label>Choose account currency</label>
            <select style={input} value={analyticsCurrency}
              onChange={e => setAnalyticsCurrency(e.target.value)}>
              <option value="USD">USD Account ($)</option>
              <option value="NGN">NGN Account (₦)</option>
            </select>
          </section>

          <div style={grid}>
            <Stat label="Net P/L" value={money(selected.pnl, analyticsCurrency)}
              color={selected.pnl < 0 ? red : green} />
            <Stat label="Win Rate" value={selected.winRate.toFixed(1) + '%'} />
            <Stat label="Total Trades" value={selected.list.length} />
            <Stat label="Winning Trades" value={selected.wins.length} color={green} />
            <Stat label="Losing Trades" value={selected.losses.length} color={red} />
            <Stat label="Breakeven" value={selected.breakevens.length} />
            <Stat label="Profit Factor"
              value={selected.profitFactor === Infinity
                ? '∞' : selected.profitFactor.toFixed(2)} />
            <Stat label="Max Recorded Drawdown"
              value={money(selected.maxDrawdown, analyticsCurrency)}
              color={selected.maxDrawdown > 0 ? red : green} />
            <Stat label="Average Planned R:R"
              value={selected.averageRR === null
                ? '—' : selected.averageRR.toFixed(2) + 'R'} />
          </div>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Cumulative P/L Curve</h3>
            <EquityChart trades={selected.list} currency={analyticsCurrency} />
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Monthly Performance</h3>
            {monthlyRows.length ? monthlyRows.map(([month, value]) => (
              <Bar key={month} label={month} value={value}
                maximum={Math.max(1, ...monthlyRows.map(row => Math.abs(row[1])))}
                currency={analyticsCurrency} />
            )) : <p style={{ color: muted }}>No monthly data yet.</p>}
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Pair Performance</h3>
            {pairRows.length ? pairRows.map(([pair, value]) => (
              <Bar key={pair} label={pair} value={value}
                maximum={Math.max(1, ...pairRows.map(row => Math.abs(row[1])))}
                currency={analyticsCurrency} />
            )) : <p style={{ color: muted }}>No pair data yet.</p>}
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Strategy Performance</h3>
            {strategyRows.length ? strategyRows.map(([name, value]) => (
              <Bar key={name} label={name} value={value}
                maximum={Math.max(1, ...strategyRows.map(row => Math.abs(row[1])))}
                currency={analyticsCurrency} />
            )) : <p style={{ color: muted }}>No strategy data yet.</p>}
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Trading Calendar</h3>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" style={secondary}
                onClick={() => {
                  const [y, m] = calendarMonth.split('-').map(Number)
                  const d = new Date(y, m - 2, 1)
                  setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
                }}>Previous</button>

              <strong>{calendarMonth}</strong>

              <button type="button" style={secondary}
                onClick={() => {
                  const [y, m] = calendarMonth.split('-').map(Number)
                  const d = new Date(y, m, 1)
                  setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
                }}>Next</button>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7,minmax(0,1fr))',
              gap: 5,
              marginTop: 15,
              textAlign: 'center'
            }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <small key={day} style={{ color: muted }}>{day}</small>
              ))}

              {calendarDays.map((day, i) => {
                if (!day) return <div key={'blank-' + i} />

                const date = `${calendarMonth}-${String(day).padStart(2, '0')}`
                const value = calendarData[date]

                return (
                  <div key={date}
                    title={value === undefined
                      ? 'No recorded trades'
                      : money(value, analyticsCurrency)}
                    style={{
                      minHeight: 54,
                      padding: 5,
                      borderRadius: 7,
                      background: value === undefined
                        ? '#1f2937'
                        : value > 0 ? '#14532d'
                        : value < 0 ? '#7f1d1d' : '#374151',
                      border: '1px solid #374151',
                      fontSize: 12
                    }}>
                    <strong>{day}</strong>
                    {value !== undefined && (
                      <div style={{ fontSize: 10, marginTop: 5 }}>
                        {value > 0 ? '+' : ''}{Number(value).toLocaleString()}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <p style={{ color: muted, fontSize: 12 }}>
              Green = profitable day. Red = losing day. Grey = no profit or loss recorded.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Drawdown Information</h3>
            <p>
              Maximum recorded peak-to-trough decline:
              <strong style={{ color: red }}>
                {' '}{money(selected.maxDrawdown, analyticsCurrency)}
              </strong>
            </p>
            <p style={{ color: muted, fontSize: 12 }}>
              Calculated from cumulative recorded trade P/L, starting at zero.
              This is not your broker's official account drawdown.
            </p>
          </section>
        </>
      )}

      {activePage === 'guide' && (
        <>
          <h2 style={{ color: '#d4af37' }}>Help &amp; User Guide</h2>
          <p style={{ color: muted }}>
            Welcome to OLA GOLDEN FOREX JOURNAL. This guide explains how to
            record trades, understand your dashboard and use the tools correctly.
          </p>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>1. What this journal is for</h3>
            <p>
              Use this website to keep a clear record of your forex trades,
              review your decisions, monitor your recorded results and learn
              from your trading history. It is a record-keeping and analysis
              tool. It does not place trades or connect to your broker.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>2. How to record a new trade</h3>
            <ol style={{ paddingLeft: 22, lineHeight: 1.7 }}>
              <li>Open <strong>Dashboard</strong>.</li>
              <li>Tap <strong>+ Add New Trade</strong>.</li>
              <li>Enter the trade date, instrument and BUY or SELL direction.</li>
              <li>Select the account currency: USD or NGN.</li>
              <li>Enter the entry price, exit price, stop loss and take profit when available.</li>
              <li>Enter your lot size, risk percentage and the actual profit or loss amount.</li>
              <li>Select the correct result: WIN, LOSS or BREAKEVEN.</li>
              <li>Add your setup, entry reason, emotions, mistakes and lessons learned.</li>
              <li>Optionally attach chart screenshots, then tap <strong>Save Trade</strong>.</li>
            </ol>
            <p style={{ color: muted, fontSize: 13 }}>
              Required fields include trade date, instrument, lot size and P/L.
              Complete the other fields where the information is available.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>3. Important P/L and result rules</h3>
            <p>The result and P/L amount must agree. Enter the actual amount with the correct sign:</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
              <div style={{ background: '#123522', padding: 12, borderRadius: 9 }}>
                <strong style={{ color: green }}>WIN</strong>
                <p>Enter a positive amount, for example <strong>52.14</strong>.</p>
              </div>
              <div style={{ background: '#451d25', padding: 12, borderRadius: 9 }}>
                <strong style={{ color: red }}>LOSS</strong>
                <p>Enter a negative amount, for example <strong>-52.14</strong>.</p>
              </div>
              <div style={{ background: '#263244', padding: 12, borderRadius: 9 }}>
                <strong>BREAKEVEN</strong>
                <p>Enter exactly <strong>0</strong>.</p>
              </div>
            </div>
            <p>
              If the result and amount do not match, the journal will show a
              message explaining what to correct. Read the message, correct the
              field and save again. The journal will not silently change your amount.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>4. Understanding the trade form</h3>
            <ul style={{ paddingLeft: 22, lineHeight: 1.7 }}>
              <li><strong>Instrument:</strong> the market or pair traded, such as GBPUSD.</li>
              <li><strong>Side:</strong> BUY or SELL.</li>
              <li><strong>Entry / Exit:</strong> the prices where the trade was opened and closed.</li>
              <li><strong>Stop Loss / Take Profit:</strong> the planned exit levels.</li>
              <li><strong>Lot size:</strong> the position size used for the trade.</li>
              <li><strong>Risk percentage:</strong> the percentage of account balance you planned to risk.</li>
              <li><strong>Strategy / Setup type:</strong> the method and pattern behind the entry.</li>
              <li><strong>Entry reason:</strong> why you decided to take the trade.</li>
              <li><strong>Mistakes:</strong> anything you did incorrectly or failed to follow.</li>
              <li><strong>Emotions:</strong> how you felt while managing the trade.</li>
              <li><strong>Lessons learned:</strong> what you want to improve next time.</li>
              <li><strong>Notes:</strong> any extra information you want to keep.</li>
              <li><strong>Screenshots:</strong> chart images that help you review the setup.</li>
            </ul>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>5. Dashboard and trade history</h3>
            <p>
              The Dashboard shows separate USD and NGN net P/L and win rates,
              together with your total, winning, losing and breakeven trades.
              Scroll down to Trade History to review individual records.
            </p>
            <p>
              Use <strong>Edit</strong> to correct or update a saved trade. Use
              <strong> Delete</strong> only when you want to permanently remove
              a trade. Check the details carefully before deleting.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>6. Understanding Analytics</h3>
            <ul style={{ paddingLeft: 22, lineHeight: 1.7 }}>
              <li><strong>Currency filter:</strong> switch between USD and NGN records.</li>
              <li><strong>Net P/L:</strong> the total of the recorded profit and loss amounts.</li>
              <li><strong>Win rate:</strong> winning trades as a percentage of all recorded trades in that currency, including losses and breakeven trades in the total.</li>
              <li><strong>Profit factor:</strong> gross recorded winning P/L divided by gross recorded losing P/L.</li>
              <li><strong>Average planned R:R:</strong> average planned reward-to-risk ratio for trades with entry, stop loss and take profit entered.</li>
              <li><strong>P/L curve:</strong> cumulative recorded P/L, not your broker balance or live equity.</li>
              <li><strong>Monthly, pair and strategy performance:</strong> grouped totals based on the records you entered.</li>
              <li><strong>Trading calendar:</strong> green indicates a positive day, red a negative day, grey a zero-P/L day, and dark grey means no trade was recorded.</li>
              <li><strong>Maximum recorded drawdown:</strong> peak-to-trough decline calculated from recorded cumulative P/L starting at zero. It is not your broker's official drawdown.</li>
            </ul>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>7. Your account and privacy</h3>
            <p>
              Sign in with your own registered email and password. Your journal
              records are stored under your account. Do not share your password
              with anyone, and always log out when using a device that other
              people can access.
            </p>
            <p>
              The Admin page is for authorised administrators only. Ordinary
              users do not need Admin access to record trades or view their own
              dashboard and analytics.
            </p>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>8. Good journaling habits</h3>
            <ul style={{ paddingLeft: 22, lineHeight: 1.7 }}>
              <li>Record each trade as soon as practical after closing it.</li>
              <li>Enter the actual P/L, including the minus sign for a loss.</li>
              <li>Keep your currency selection consistent with the account used.</li>
              <li>Save screenshots and explain why you entered the trade.</li>
              <li>Be honest about mistakes and emotions; the journal is for learning.</li>
              <li>Review your analytics regularly and avoid changing old records just to make results look better.</li>
            </ul>
          </section>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>9. Need help?</h3>
            <p>
              If a button does not work or an error appears, read the message
              displayed on the page first. Check that required fields are
              completed and that your internet connection is active. If the
              issue continues, contact the website administrator and include
              the exact error message. Never send your password.
            </p>
          </section>
        </>
      )}

      {activePage === 'admin' && isAdmin && (
        <>
          <h2 style={{ color: '#d4af37' }}>Administrator Dashboard</h2>
          <p style={{ color: muted }}>
            Manage and monitor registrations for OLA GOLDEN FOREX JOURNAL.
          </p>

          <div style={grid}>
            <Stat label="Total Registered Users" value={users.length} />
            <Stat label="Joined in Last 7 Days" value={newUsers.length}
              color={green} />
          </div>

          <section style={panel}>
            <h3 style={{ color: '#d4af37' }}>Registered Users</h3>

            <input style={input}
              type="search"
              placeholder="Search users by email..."
              value={userSearch}
              onChange={e => setUserSearch(e.target.value)}
            />

            <button type="button" style={gold}
              onClick={loadUsers} disabled={usersLoading}>
              {usersLoading ? 'Refreshing...' : 'Refresh User List'}
            </button>

            {adminError && (
              <p style={{ color: '#fca5a5', overflowWrap: 'anywhere' }}>
                {adminError}
              </p>
            )}

            {usersLoading ? (
              <p style={{ color: muted }}>Loading registered users...</p>
            ) : filteredUsers.length === 0 ? (
              <p style={{ color: muted }}>
                {users.length === 0
                  ? 'No registered users found.'
                  : 'No users match your search.'}
              </p>
            ) : (
              <div style={{ marginTop: 18 }}>
                {filteredUsers.map((item, index) => (
                  <article key={item.id} style={{
                    borderBottom: '1px solid #374151',
                    padding: '15px 0'
                  }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap'
                    }}>
                      <strong style={{ color: '#d4af37' }}>
                        User #{users.length -
                          users.findIndex(u => u.id === item.id)}
                      </strong>
                      {index === 0 && !userSearch && (
                        <small style={{
                          color: green,
                          border: '1px solid #166534',
                          padding: '3px 8px',
                          borderRadius: 12
                        }}>Most recent in this list</small>
                      )}
                    </div>

                    <p style={{ overflowWrap: 'anywhere' }}>
                      <strong>Email:</strong> {item.email || 'No email available'}
                    </p>

                    <p style={{ color: muted, fontSize: 13 }}>
                      <strong>Registered:</strong> {formatDate(item.created_at)}
                    </p>

                    <small style={{ color: muted, overflowWrap: 'anywhere' }}>
                      Account ID: {item.id}
                    </small>
                  </article>
                ))}
              </div>
            )}

            <p style={{ color: muted, fontSize: 12, marginTop: 15 }}>
              This page displays registration information only. It does not
              expose users' passwords or private trading records.
            </p>
          </section>
        </>
      )}

      {activePage === 'admin' && !isAdmin && (
        <section style={panel}>
          <h2 style={{ color: red }}>Administrator access required</h2>
          <p>You do not have permission to view this page.</p>
        </section>
      )}

      {showForm && activePage === 'dashboard' && (
        <section style={panel}>
          <h2 style={{ color: '#d4af37' }}>
            {editingId ? 'Edit Trade' : 'Record New Trade'}
          </h2>

          <form onSubmit={saveTrade}>
            <label>Trade date</label>
            <input style={input} type="date" required
              value={trade.trade_date}
              onChange={e => updateTrade('trade_date', e.target.value)} />

            <label>Instrument</label>
            <input style={input} required value={trade.symbol}
              onChange={e => updateTrade('symbol', e.target.value)}
              placeholder="GBPUSD" />

            {[
              ['Entry price', 'entry_price'],
              ['Exit price', 'exit_price'],
              ['Stop Loss', 'stop_loss'],
              ['Take Profit', 'take_profit'],
              ['Lot size', 'lot_size'],
              ['Profit / Loss', 'pnl'],
              ['Risk percentage', 'risk_percent']
            ].map(([label, name]) => (
              <label key={name} style={{ display: 'block' }}>
                {label}
                <input style={input} type="number" step="any"
                  required={['lot_size', 'pnl'].includes(name)}
                  value={trade[name]}
                  onChange={e => updateTrade(name, e.target.value)} />
              </label>
            ))}

            {[
              ['Account currency', 'account_currency', ['USD', 'NGN']],
              ['Direction', 'side', ['BUY', 'SELL']],
              ['Result', 'result', ['WIN', 'LOSS', 'BREAKEVEN']]
            ].map(([label, name, options]) => (
              <label key={name} style={{ display: 'block' }}>
                {label}
                <select style={input} value={trade[name]}
                  onChange={e => updateTrade(name, e.target.value)}>
                  {options.map(option => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
            ))}

            <label>Trading strategy</label>
            <input style={input} value={trade.strategy}
              onChange={e => updateTrade('strategy', e.target.value)}
              placeholder="SMC, ICT, Price Action..." />

            <label>Setup type</label>
            <input style={input} value={trade.setup_type}
              onChange={e => updateTrade('setup_type', e.target.value)}
              placeholder="BOS, CHOCH, OB, FVG..." />

            {[
              ['Why did you enter this trade?', 'entry_reason'],
              ['Mistakes made', 'mistakes'],
              ['Trading emotions', 'emotions'],
              ['Lessons learned', 'lessons_learned'],
              ['Additional trade notes', 'notes']
            ].map(([label, name]) => (
              <label key={name} style={{ display: 'block' }}>
                {label}
                <textarea style={input} rows="3" value={trade[name]}
                  onChange={e => updateTrade(name, e.target.value)} />
              </label>
            ))}

            <label>Trade screenshots</label>
            <input style={input} type="file" accept="image/*"
              multiple onChange={chooseScreenshots} />

            <p style={{ color: muted, fontSize: 12 }}>
              Maximum 8 MB per image. Screenshots are private to your account.
            </p>

            {(trade.screenshot_paths || []).map(path => (
              <div key={path} style={{
                display: 'flex', gap: 10,
                alignItems: 'center', marginBottom: 10
              }}>
                {screenshotUrls[path] && (
                  <img src={screenshotUrls[path]}
                    alt="Existing trade screenshot"
                    style={{
                      width: 85, height: 75,
                      objectFit: 'cover', borderRadius: 8
                    }} />
                )}
                <button type="button" style={secondary}
                  onClick={() => removeExistingScreenshot(path)}>
                  Remove screenshot
                </button>
              </div>
            ))}

            {selectedFiles.map((file, index) => (
              <div key={index} style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 8
              }}>
                <small>{file.name}</small>
                <button type="button" style={secondary}
                  onClick={() => removeSelectedFile(index)}>
                  Remove
                </button>
              </div>
            ))}

            <button type="submit" style={{ ...gold, width: '100%' }}
              disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Trade' : 'Save Trade'}
            </button>

            <button type="button"
              style={{ ...secondary, width: '100%', marginTop: 10 }}
              onClick={cancelForm} disabled={saving}>
              Cancel
            </button>
          </form>
        </section>
      )}

      {activePage === 'dashboard' && (
        <section style={panel}>
          <h2 style={{ color: '#d4af37' }}>Trade History</h2>

          {trades.length === 0 ? (
            <p style={{ color: muted }}>No trades recorded yet.</p>
          ) : trades.map(item => (
            <article key={item.id} style={{
              borderBottom: '1px solid #374151',
              padding: '16px 0'
            }}>
              <strong style={{ fontSize: 17 }}>
                {item.symbol} · {item.side}
              </strong>

              <p style={{ color: muted, margin: '6px 0' }}>
                {item.trade_date} · {item.account_currency} · {item.result}
              </p>

              <strong style={{
                color: Number(item.pnl) >= 0 ? green : red,
                fontSize: 18
              }}>
                {money(item.pnl, item.account_currency)}
              </strong>

              <p style={{ color: muted, fontSize: 13 }}>
                Strategy: {item.strategy || 'Not specified'}
              </p>

              {item.setup_type && <p>Setup: {item.setup_type}</p>}
              {item.stop_loss !== null && <p>Stop Loss: {item.stop_loss}</p>}
              {item.take_profit !== null && <p>Take Profit: {item.take_profit}</p>}
              {item.entry_reason && <p><strong>Entry reason:</strong> {item.entry_reason}</p>}
              {item.mistakes && <p><strong>Mistakes:</strong> {item.mistakes}</p>}
              {item.emotions && <p><strong>Emotions:</strong> {item.emotions}</p>}
              {item.lessons_learned && <p><strong>Lessons:</strong> {item.lessons_learned}</p>}
              {item.notes && <p><strong>Notes:</strong> {item.notes}</p>}

              {(item.screenshot_paths || []).map(path =>
                screenshotUrls[path] ? (
                  <img key={path} src={screenshotUrls[path]}
                    alt="Trade chart screenshot"
                    style={{
                      width: '100%',
                      maxWidth: 320,
                      maxHeight: 240,
                      objectFit: 'contain',
                      display: 'block',
                      marginTop: 10,
                      borderRadius: 8,
                      background: '#080e1b'
                    }} />
                ) : null
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button type="button" style={gold}
                  onClick={() => openEditTrade(item)}
                  disabled={saving}>Edit</button>

                <button type="button"
                  style={{ ...gold, background: '#7f1d1d', color: '#fff' }}
                  onClick={() => deleteTrade(item)}
                  disabled={saving}>Delete</button>
              </div>
            </article>
          ))}
        </section>
      )}

      <footer style={{
        textAlign: 'center',
        color: muted,
        padding: 20
      }}>
        OLA GOLDEN FOREX · Trade with discipline.
      </footer>
    </main>
  )
}
