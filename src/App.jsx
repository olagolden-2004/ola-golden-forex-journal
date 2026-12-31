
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

const panelStyle = {
  background: '#111827',
  border: '1px solid #263244',
  borderRadius: 14,
  padding: 18,
  marginBottom: 18
}

const pageStyle = {
  minHeight: '100vh',
  background: '#080e1b',
  color: '#f9fafb',
  padding: 16,
  fontFamily: 'Arial, sans-serif',
  boxSizing: 'border-box'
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

const goldButton = {
  ...buttonStyle,
  width: '100%'
}

const secondaryButton = {
  ...buttonStyle,
  background: '#374151',
  color: '#fff'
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
        if (mounted) {
          setUser(session?.user ?? null)
        }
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
    } else {
      setTrades([])
      setScreenshotUrls({})
    }
  }, [user])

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

    const savedTrades = data || []
    setTrades(savedTrades)

    const urls = {}

    for (const item of savedTrades) {
      for (const path of item.screenshot_paths || []) {
        const { data: signedData, error: signedError } =
          await supabase.storage
            .from('trade-screenshots')
            .createSignedUrl(path, 3600)

        if (!signedError && signedData?.signedUrl) {
          urls[path] = signedData.signedUrl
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
          options: {
            emailRedirectTo: window.location.origin
          }
        })

        if (error) throw error

        if (data.session) {
          setMessage('Registration successful!')
        } else {
          setMessage('Account created. Check your email to confirm your account.')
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
      setMessage('Authentication failed: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  async function logout() {
    if (!supabase) return

    const { error } = await supabase.auth.signOut()

    if (error) {
      setMessage(error.message)
    } else {
      setTrades([])
      setMessage('You have signed out.')
    }
  }

  function updateTrade(name, value) {
    setTrade(previous => ({
      ...previous,
      [name]: value
    }))
  }

  function openNewTrade() {
    setTrade({ ...emptyTrade })
    setEditingId(null)
    setSelectedFiles([])
    setShowForm(true)
    setMessage('')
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
    const validFiles = files.filter(file => file.type.startsWith('image/'))

    if (validFiles.length !== files.length) {
      setMessage('Only image files can be uploaded.')
    }

    setSelectedFiles(previous => [...previous, ...validFiles])
    event.target.value = ''
  }

  function removeSelectedFile(index) {
    setSelectedFiles(previous =>
      previous.filter((_, i) => i !== index)
    )
  }

  function removeExistingScreenshot(path) {
    updateTrade(
      'screenshot_paths',
      (trade.screenshot_paths || []).filter(item => item !== path)
    )
  }

  async function uploadScreenshots(files) {
    const uploadedPaths = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]

      if (file.size > 8 * 1024 * 1024) {
        throw new Error(file.name + ' is larger than 8 MB.')
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
      const uniqueName = Date.now() + '-' + i + '-' + safeName
      const path = user.id + '/' + uniqueName

      const { error } = await supabase.storage
        .from('trade-screenshots')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) {
        throw error
      }

      uploadedPaths.push(path)
    }

    return uploadedPaths
  }

  async function saveTrade(event) {
    event.preventDefault()

    if (saving) return

    if (!supabase || !user) {
      setMessage('Please log in again before saving.')
      return
    }

    if (
      !trade.trade_date ||
      !trade.symbol.trim() ||
      trade.lot_size === '' ||
      trade.pnl === ''
    ) {
      setMessage('Please complete the date, instrument, lot size and P/L fields.')
      return
    }

    const numericFields = [
      ['Lot size', trade.lot_size],
      ['Profit / Loss', trade.pnl],
      ['Risk percentage', trade.risk_percent]
    ]

    for (const [label, value] of numericFields) {
      if (value === '' || !Number.isFinite(Number(value))) {
        setMessage('Please enter a valid number for ' + label + '.')
        return
      }
    }

    if (Number(trade.lot_size) <= 0 || Number(trade.risk_percent) < 0) {
      setMessage('Lot size must be positive and risk cannot be negative.')
      return
    }

    const optionalNumbers = [
      ['Entry price', trade.entry_price],
      ['Exit price', trade.exit_price],
      ['Stop Loss', trade.stop_loss],
      ['Take Profit', trade.take_profit]
    ]

    for (const [label, value] of optionalNumbers) {
      if (value !== '' && !Number.isFinite(Number(value))) {
        setMessage(label + ' must be a valid number.')
        return
      }
    }

    setSaving(true)
    setMessage('Saving your trade...')

    let uploadedPaths = []

    try {
      uploadedPaths = await uploadScreenshots(selectedFiles)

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
        screenshot_paths: [
          ...(trade.screenshot_paths || []),
          ...uploadedPaths
        ],
        user_id: user.id
      }

      let error
      let oldPaths = []

      if (editingId) {
        const oldTrade = trades.find(item => item.id === editingId)
        oldPaths = oldTrade?.screenshot_paths || []

        const result = await supabase
          .from('trades')
          .update(record)
          .eq('id', editingId)
          .eq('user_id', user.id)
          .select()

        error = result.error

        if (!error && (!result.data || result.data.length === 0)) {
          error = new Error('The database did not confirm the update.')
        }
      } else {
        const result = await supabase
          .from('trades')
          .insert([record])
          .select()

        error = result.error

        if (!error && (!result.data || result.data.length === 0)) {
          error = new Error('The database did not confirm the saved trade.')
        }
      }

      if (error) throw error

      const removedPaths = oldPaths.filter(
        path => !(record.screenshot_paths || []).includes(path)
      )

      if (removedPaths.length > 0) {
        await supabase.storage
          .from('trade-screenshots')
          .remove(removedPaths)
      }

      setTrade({ ...emptyTrade })
      setSelectedFiles([])
      setEditingId(null)
      setShowForm(false)

      setMessage(
        editingId
          ? 'Trade updated successfully.'
          : 'Trade saved successfully to your cloud journal.'
      )

      await loadTrades()
    } catch (error) {
      if (uploadedPaths.length > 0) {
        await supabase.storage
          .from('trade-screenshots')
          .remove(uploadedPaths)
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
      const { error } = await supabase
        .from('trades')
        .delete()
        .eq('id', item.id)
        .eq('user_id', user.id)

      if (error) throw error

      if (item.screenshot_paths?.length) {
        await supabase.storage
          .from('trade-screenshots')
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

  const currencyStats = currency => {
    const list = trades.filter(t => t.account_currency === currency)
    const wins = list.filter(t => t.result === 'WIN').length
    const losses = list.filter(t => t.result === 'LOSS').length
    const pnl = list.reduce((sum, t) => sum + Number(t.pnl || 0), 0)
    const winRate = list.length ? wins / list.length * 100 : 0

    return { list, wins, losses, pnl, winRate }
  }

  if (loading) {
    return (
      <main style={pageStyle}>
        Loading OLA GOLDEN FOREX JOURNAL...
      </main>
    )
  }

  if (!user) {
    return (
      <main style={pageStyle}>
        <section style={{ ...panelStyle, maxWidth: 480, margin: '50px auto' }}>
          <h1 style={{ color: '#d4af37', textAlign: 'center' }}>
            OLA GOLDEN
          </h1>

          <h2 style={{ textAlign: 'center' }}>FOREX JOURNAL</h2>

          <p style={{ color: '#9ca3af', textAlign: 'center' }}>
            Your professional trading workspace
          </p>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              style={buttonStyle}
              onClick={() => {
                setAuthMode('login')
                setMessage('')
              }}
            >
              Login
            </button>

            <button
              type="button"
              style={secondaryButton}
              onClick={() => {
                setAuthMode('signup')
                setMessage('')
              }}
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

            <label>Password</label>
            <input
              style={inputStyle}
              type="password"
              required
              minLength={6}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
            />

            <button
              type="submit"
              style={goldButton}
              disabled={saving}
            >
              {saving
                ? 'Please wait...'
                : authMode === 'signup'
                  ? 'Create Account'
                  : 'Login to Journal'}
            </button>
          </form>

          {message && (
            <p style={{ color: '#d4af37' }}>{message}</p>
          )}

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
      <header
        style={{
          ...panelStyle,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <div>
          <h1 style={{ color: '#d4af37', marginBottom: 4 }}>
            OLA GOLDEN
          </h1>
          <h3 style={{ margin: 0 }}>FOREX JOURNAL</h3>
          <small style={{ color: '#9ca3af' }}>{user.email}</small>
        </div>

        <button
          type="button"
          style={secondaryButton}
          onClick={logout}
        >
          Logout
        </button>
      </header>

      {message && (
        <p
          style={{
            padding: 12,
            background: '#1f2937',
            borderRadius: 8,
            overflowWrap: 'anywhere',
            color: message.includes('FAILED') ? '#fca5a5' : '#d4af37'
          }}
        >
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
            <h2 style={{ color: pnl < 0 ? '#ef4444' : '#d4af37' }}>
              {value}
            </h2>
          </section>
        ))}
      </div>

      <section style={panelStyle}>
        <h3>Trading Summary</h3>
        <p>Total trades: {trades.length}</p>
        <p>Winning trades: {usd.wins + ngn.wins}</p>
        <p>Losing trades: {usd.losses + ngn.losses}</p>

        <button
          type="button"
          style={buttonStyle}
          onClick={openNewTrade}
        >
          + Add New Trade
        </button>
      </section>

      {showForm && (
        <section style={panelStyle}>
          <h2 style={{ color: '#d4af37' }}>
            {editingId ? 'Edit Trade' : 'Record New Trade'}
          </h2>

          <form onSubmit={saveTrade}>
            <label>Trade date</label>
            <input
              style={inputStyle}
              type="date"
              required
              value={trade.trade_date}
              onChange={e => updateTrade('trade_date', e.target.value)}
            />

            <label>Instrument</label>
            <input
              style={inputStyle}
              type="text"
              required
              value={trade.symbol}
              onChange={e => updateTrade('symbol', e.target.value)}
              placeholder="GBPUSD"
            />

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
                <input
                  style={inputStyle}
                  type="number"
                  step="any"
                  required={['lot_size', 'pnl'].includes(name)}
                  value={trade[name]}
                  onChange={e => updateTrade(name, e.target.value)}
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
                  onChange={e => updateTrade(name, e.target.value)}
                >
                  {options.map(option => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            ))}

            <label>Trading strategy</label>
            <input
              style={inputStyle}
              value={trade.strategy}
              onChange={e => updateTrade('strategy', e.target.value)}
              placeholder="SMC, ICT, Price Action..."
            />

            <label>Setup type</label>
            <input
              style={inputStyle}
              value={trade.setup_type}
              onChange={e => updateTrade('setup_type', e.target.value)}
              placeholder="BOS, CHOCH, OB, FVG, Liquidity Sweep..."
            />

            <label>Why did you enter this trade?</label>
            <textarea
              style={inputStyle}
              rows="3"
              value={trade.entry_reason}
              onChange={e => updateTrade('entry_reason', e.target.value)}
              placeholder="Explain your entry confirmation..."
            />

            <label>Mistakes made</label>
            <textarea
              style={inputStyle}
              rows="3"
              value={trade.mistakes}
              onChange={e => updateTrade('mistakes', e.target.value)}
              placeholder="What mistakes did you make?"
            />

            <label>Trading emotions</label>
            <textarea
              style={inputStyle}
              rows="3"
              value={trade.emotions}
              onChange={e => updateTrade('emotions', e.target.value)}
              placeholder="Were you patient, fearful, greedy, confident?"
            />

            <label>Lessons learned</label>
            <textarea
              style={inputStyle}
              rows="3"
              value={trade.lessons_learned}
              onChange={e => updateTrade('lessons_learned', e.target.value)}
              placeholder="What will you improve next time?"
            />

            <label>Additional trade notes</label>
            <textarea
              style={inputStyle}
              rows="3"
              value={trade.notes}
              onChange={e => updateTrade('notes', e.target.value)}
              placeholder="Other important details..."
            />

            <label>Trade screenshots</label>
            <input
              style={inputStyle}
              type="file"
              accept="image/*"
              multiple
              onChange={chooseScreenshots}
            />

            <p style={{ color: '#9ca3af', fontSize: 12 }}>
              Maximum 8 MB per image. Screenshots are private to your account.
            </p>

            {(trade.screenshot_paths || []).map(path => (
              <div
                key={path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 10
                }}
              >
                {screenshotUrls[path] && (
                  <img
                    src={screenshotUrls[path]}
                    alt="Existing trade screenshot"
                    style={{
                      width: 85,
                      height: 75,
                      objectFit: 'cover',
                      borderRadius: 8
                    }}
                  />
                )}

                <button
                  type="button"
                  style={{
                    ...secondaryButton,
                    background: '#7f1d1d',
                    padding: 8
                  }}
                  onClick={() => removeExistingScreenshot(path)}
                >
                  Remove screenshot
                </button>
              </div>
            ))}

            {selectedFiles.map((file, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 8
                }}
              >
                <small>{file.name}</small>
                <button
                  type="button"
                  style={{
                    ...secondaryButton,
                    background: '#7f1d1d',
                    padding: 8
                  }}
                  onClick={() => removeSelectedFile(index)}
                >
                  Remove
                </button>
              </div>
            ))}

            <button
              type="submit"
              style={{
                ...goldButton,
                opacity: saving ? 0.6 : 1
              }}
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Trade'
                  : 'Save Trade'}
            </button>

            <button
              type="button"
              style={{
                ...secondaryButton,
                width: '100%',
                marginTop: 10
              }}
              onClick={cancelForm}
              disabled={saving}
            >
              Cancel
            </button>
          </form>
        </section>
      )}

      <section style={panelStyle}>
        <h2 style={{ color: '#d4af37' }}>Trade History</h2>

        {trades.length === 0 ? (
          <p style={{ color: '#9ca3af' }}>No trades recorded yet.</p>
        ) : (
          trades.map(item => (
            <article
              key={item.id}
              style={{
                borderBottom: '1px solid #374151',
                padding: '16px 0'
              }}
            >
              <strong style={{ fontSize: 17 }}>
                {item.symbol} · {item.side}
              </strong>

              <p style={{ margin: '6px 0', color: '#9ca3af' }}>
                {item.trade_date} · {item.account_currency} · {item.result}
              </p>

              <strong
                style={{
                  color: Number(item.pnl) >= 0 ? '#22c55e' : '#ef4444',
                  fontSize: 18
                }}
              >
                {item.account_currency === 'USD' ? '$' : '₦'}
                {Number(item.pnl).toLocaleString()}
              </strong>

              <p style={{ color: '#9ca3af', fontSize: 13 }}>
                Strategy: {item.strategy || 'Not specified'}
              </p>

              {item.setup_type && (
                <p style={{ color: '#9ca3af', fontSize: 13 }}>
                  Setup: {item.setup_type}
                </p>
              )}

              {item.stop_loss !== null && (
                <p style={{ fontSize: 13 }}>
                  Stop Loss: {item.stop_loss}
                </p>
              )}

              {item.take_profit !== null && (
                <p style={{ fontSize: 13 }}>
                  Take Profit: {item.take_profit}
                </p>
              )}

              {item.entry_reason && (
                <p>
                  <strong>Entry reason:</strong> {item.entry_reason}
                </p>
              )}

              {item.mistakes && (
                <p>
                  <strong>Mistakes:</strong> {item.mistakes}
                </p>
              )}

              {item.emotions && (
                <p>
                  <strong>Emotions:</strong> {item.emotions}
                </p>
              )}

              {item.lessons_learned && (
                <p>
                  <strong>Lessons:</strong> {item.lessons_learned}
                </p>
              )}

              {item.notes && (
                <p>
                  <strong>Notes:</strong> {item.notes}
                </p>
              )}

              {(item.screenshot_paths || []).map(path => (
                screenshotUrls[path] ? (
                  <img
                    key={path}
                    src={screenshotUrls[path]}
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
                    }}
                  />
                ) : null
              ))}

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => openEditTrade(item)}
                  disabled={saving}
                >
                  Edit
                </button>

                <button
                  type="button"
                  style={{
                    ...buttonStyle,
                    background: '#7f1d1d',
                    color: '#fff'
                  }}
                  onClick={() => deleteTrade(item)}
                  disabled={saving}
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <footer
        style={{
          textAlign: 'center',
          color: '#9ca3af',
          padding: 20
        }}
      >
        OLA GOLDEN FOREX · Trade with discipline.
      </footer>
    </main>
  )
}
