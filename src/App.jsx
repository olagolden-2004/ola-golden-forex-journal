
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './style.css'

const emptyTrade = {
  trade_date: new Date().toISOString().slice(0, 10),
  account_currency: 'USD',
  symbol: 'GBPUSD',
  side: 'BUY',
  entry_price: '',
  exit_price: '',
  lot_size: '0.01',
  pnl: '',
  risk_percent: '1',
  strategy: 'SMC',
  result: 'WIN',
  notes: ''
}

const inputStyle = {
  width: '100%',
  padding: '12px',
  marginTop: '6px',
  marginBottom: '14px',
  background: '#111827',
  color: '#fff',
  border: '1px solid #374151',
  borderRadius: '8px',
  boxSizing: 'border-box'
}

const buttonStyle = {
  padding: '12px 18px',
  background: '#d4af37',
  color: '#101827',
  border: 'none',
  borderRadius: '8px',
  fontWeight: 'bold',
  cursor: 'pointer'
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
  const [trade, setTrade] = useState(emptyTrade)

  useEffect(() => {
    if (!supabase) {
      setMessage('Supabase is not configured. Check your Vercel environment variables.')
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message)
      setUser(data.session?.user ?? null)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (user) loadTrades()
    else setTrades([])
  }, [user])

  async function loadTrades() {
    const { data, error } = await supabase
      .from('trades')
      .select('*')
      .order('trade_date', { ascending: false })

    if (error) {
      setMessage('Could not load trades: ' + error.message)
      return
    }

    setTrades(data || [])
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
          options: {
            emailRedirectTo: window.location.origin
          }
        })

        if (error) throw error

        if (data.session) {
          setMessage('Registration successful!')
        } else {
          setMessage('Account created. Check your email to confirm your account before logging in.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        })

        if (error) throw error
        setMessage('Login successful!')
      }
    } catch (error) {
      setMessage(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut()
    if (error) setMessage(error.message)
    else {
      setTrades([])
      setMessage('You have signed out.')
    }
  }

  async function saveTrade(event) {
    event.preventDefault()
    if (!user) return

    setSaving(true)
    setMessage('')

    const record = {
      ...trade,
      user_id: user.id,
      entry_price: trade.entry_price ? Number(trade.entry_price) : null,
      exit_price: trade.exit_price ? Number(trade.exit_price) : null,
      lot_size: Number(trade.lot_size),
      pnl: Number(trade.pnl),
      risk_percent: Number(trade.risk_percent)
    }

    const { error } = await supabase.from('trades').insert(record)

    if (error) {
      setMessage('Trade not saved: ' + error.message)
    } else {
      setMessage('Trade saved successfully to your cloud journal.')
      setTrade(emptyTrade)
      setShowForm(false)
      await loadTrades()
    }

    setSaving(false)
  }

  async function deleteTrade(id) {
    if (!window.confirm('Delete this trade permanently?')) return

    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', id)

    if (error) {
      setMessage(error.message)
    } else {
      setMessage('Trade deleted.')
      await loadTrades()
    }
  }

  const currencyStats = (currency) => {
    const list = trades.filter(t => t.account_currency === currency)
    const wins = list.filter(t => t.result === 'WIN').length
    const losses = list.filter(t => t.result === 'LOSS').length
    const pnl = list.reduce((sum, t) => sum + Number(t.pnl || 0), 0)
    const winRate = list.length ? (wins / list.length * 100) : 0

    return { list, wins, losses, pnl, winRate }
  }

  if (loading) {
    return <main style={pageStyle}>Loading OLA GOLDEN FOREX JOURNAL...</main>
  }

  if (!user) {
    return (
      <main style={pageStyle}>
        <section style={panelStyle}>
          <h1 style={{ color: '#d4af37', textAlign: 'center' }}>
            OLA GOLDEN
          </h1>
          <h2 style={{ textAlign: 'center' }}>FOREX JOURNAL</h2>
          <p style={{ color: '#9ca3af', textAlign: 'center' }}>
            Your professional trading workspace
          </p>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              style={buttonStyle}
              onClick={() => { setAuthMode('login'); setMessage('') }}
            >
              Login
            </button>
            <button
              style={{ ...buttonStyle, background: '#374151', color: '#fff' }}
              onClick={() => { setAuthMode('signup'); setMessage('') }}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth}>
            <label>Email address</label>
            <input
              style={inputStyle}
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
            />

            <label>Password (minimum 6 characters)</label>
            <input
              style={inputStyle}
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
            />

            <button style={{ ...buttonStyle, width: '100%' }} disabled={saving}>
              {saving ? 'Please wait...' : authMode === 'signup' ? 'Create Account' : 'Login to Journal'}
            </button>
          </form>

          {message && <p style={{ color: '#d4af37' }}>{message}</p>}
          <p style={{ color: '#9ca3af', fontSize: 12, textAlign: 'center' }}>
            Your trading records are private to your account.
          </p>
        </section>
      </main>
    )
  }

  const usd = currencyStats('USD')
  const ngn = currencyStats('NGN')

  return (
    <main style={pageStyle}>
      <header style={{ ...panelStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ color: '#d4af37', marginBottom: 4 }}>OLA GOLDEN</h1>
          <h3 style={{ margin: 0 }}>FOREX JOURNAL</h3>
          <small style={{ color: '#9ca3af' }}>{user.email}</small>
        </div>
        <button style={{ ...buttonStyle, background: '#374151', color: '#fff' }} onClick={logout}>
          Logout
        </button>
      </header>

      {message && (
        <p style={{ padding: 12, background: '#1f2937', borderRadius: 8 }}>
          {message}
        </p>
      )}

      <h2 style={{ color: '#d4af37' }}>Performance Overview</h2>

      <div style={statsGrid}>
        {[
          ['USD Net P/L', '$' + usd.pnl.toFixed(2), usd.pnl],
          ['USD Win Rate', usd.winRate.toFixed(1) + '%', 0],
          ['NGN Net P/L', '₦' + ngn.pnl.toLocaleString(), ngn.pnl],
          ['NGN Win Rate', ngn.winRate.toFixed(1) + '%', 0]
        ].map(([label, value, pnl]) => (
          <section style={statCard} key={label}>
            <small style={{ color: '#9ca3af' }}>{label}</small>
            <h2 style={{ color: pnl < 0 ? '#ef4444' : '#d4af37' }}>{value}</h2>
          </section>
        ))}
      </div>

      <section style={panelStyle}>
        <h3>Trading Summary</h3>
        <p>Total trades: {trades.length}</p>
        <p>Winning trades: {usd.wins + ngn.wins}</p>
        <p>Losing trades: {usd.losses + ngn.losses}</p>
        <button style={buttonStyle} onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Close Form' : '+ Add New Trade'}
        </button>
      </section>

      {showForm && (
        <section style={panelStyle}>
          <h2 style={{ color: '#d4af37' }}>Record New Trade</h2>
          <form onSubmit={saveTrade}>
            {[
              ['Trade date', 'trade_date', 'date'],
              ['Instrument', 'symbol', 'text'],
              ['Entry price', 'entry_price', 'number'],
              ['Exit price', 'exit_price', 'number'],
              ['Lot size', 'lot_size', 'number'],
              ['Profit / Loss', 'pnl', 'number'],
              ['Risk percentage', 'risk_percent', 'number'],
              ['Strategy', 'strategy', 'text']
            ].map(([label, name, type]) => (
              <label key={name} style={{ display: 'block' }}>
                {label}
                <input
                  style={inputStyle}
                  type={type}
                  step={type === 'number' ? 'any' : undefined}
                  required={['trade_date', 'symbol', 'lot_size', 'pnl'].includes(name)}
                  value={trade[name]}
                  onChange={e => setTrade({ ...trade, [name]: e.target.value })}
                />
              </label>
            ))}

            {[
              ['Account currency', 'account_currency', ['USD', 'NGN']],
              ['Direction', 'side', ['BUY', 'SELL']],
              ['Result', 'result', ['WIN', 'LOSS', 'BREAKEVEN']]
            ].map(([label, name, options]) => (
              <label key={name} style={{ display: 'block' }}>
                {label}
                <select
                  style={inputStyle}
                  value={trade[name]}
                  onChange={e => setTrade({ ...trade, [name]: e.target.value })}
                >
                  {options.map(option => <option key={option}>{option}</option>)}
                </select>
              </label>
            ))}

            <label>
              Trade notes
              <textarea
                style={inputStyle}
                rows="4"
                value={trade.notes}
                onChange={e => setTrade({ ...trade, notes: e.target.value })}
                placeholder="Explain why you took this setup..."
              />
            </label>

            <button style={buttonStyle} disabled={saving}>
              {saving ? 'Saving...' : 'Save Trade to Cloud'}
            </button>
          </form>
        </section>
      )}

      <section style={panelStyle}>
        <h2 style={{ color: '#d4af37' }}>Trade History</h2>
        {trades.length === 0 ? (
          <p style={{ color: '#9ca3af' }}>No trades recorded yet.</p>
        ) : trades.map(t => (
          <article key={t.id} style={{ borderBottom: '1px solid #374151', padding: '14px 0' }}>
            <strong>{t.symbol} · {t.side}</strong>
            <p style={{ margin: '6px 0', color: '#9ca3af' }}>
              {t.trade_date} · {t.account_currency} · {t.result}
            </p>
            <strong style={{ color: Number(t.pnl) >= 0 ? '#22c55e' : '#ef4444' }}>
              {t.account_currency === 'USD' ? '$' : '₦'}{Number(t.pnl).toLocaleString()}
            </strong>
            <button
              style={{ ...buttonStyle, background: '#7f1d1d', color: '#fff', marginLeft: 12, padding: 8 }}
              onClick={() => deleteTrade(t.id)}
            >
              Delete
            </button>
          </article>
        ))}
      </section>

      <footer style={{ textAlign: 'center', color: '#9ca3af', padding: 20 }}>
        OLA GOLDEN FOREX · Trade with discipline.
      </footer>
    </main>
  )
}

const pageStyle = {
  minHeight: '100vh',
  background: '#080e1b',
  color: '#f9fafb',
  padding: 16,
  fontFamily: 'Arial, sans-serif',
  boxSizing: 'border-box'
}

const panelStyle = {
  background: '#111827',
  border: '1px solid #263244',
  borderRadius: 14,
  padding: 18,
  marginBottom: 18
}

const statsGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
  gap: 12,
  marginBottom: 18
}

const statCard = {
  background: '#111827',
  border: '1px solid #263244',
  borderRadius: 12,
  padding: 14
}
