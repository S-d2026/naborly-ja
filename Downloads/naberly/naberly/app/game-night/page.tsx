'use client'
import { useState, useEffect, useRef, type CSSProperties } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

const COLUMNS = ['Boy', 'Girl', 'Animal', 'Place', 'Thing / Food']
const EMPTY = ['', '', '', '', '']
const KEY = 'naberly_game_night'

// [name, what it means]
const CARDS: Record<string, [string, string]> = {
  double: ['Double or Nothing', 'All 5 good: double points. Any one blank or wrong: zero.'],
  alliteration: ['Alliteration Station', 'Every answer needs two words with the letter, like Brown Bear.'],
  clock: ['Beat the Clock', '45 seconds. Nobody can call Stop.'],
  reverse: ['Reverse Scoring', 'Matching answers get 10. Different answers get 5.'],
  nobrand: ['No Brand Names', 'Brands do not count under Thing / Food. Host decides.'],
  nopatois: ['No Patois!', 'Standard English only. Host decides.'],
  yardbonus: ['Yard Bonus', 'Host adds +10 for a Jamaican or Caribbean Place or Thing / Food.'],
  moretime: ['Likkle More Time', 'After Stop, everyone gets 15 more seconds.'],
  onedrop: ['One Drop', 'One-syllable words only. Host decides.'],
  w_celeb: ['Famous Person', 'Celebrity or historical figure'],
  w_screen: ['Movie, TV or Song', 'A title'],
  w_company: ['Brand or Company', 'Any brand or business'],
  w_job: ['Job', 'A job or profession'],
  w_sport: ['Sport or Game', 'Sport, game or hobby'],
  w_parish: ['Parish, Town or District', 'Jamaica or the Caribbean'],
  w_food: ['Yard Food or Drink', 'Local dish, fruit, snack or drink'],
  w_artist: ['Reggae, Dancehall or Soca Artist', 'Artist or group'],
  w_patois: ['Patois Word', 'Word or expression'],
  w_brand: ['Island Brand', 'Caribbean company or product'],
  w_landmark: ['Landmark, Beach or River', 'In the Caribbean'],
}

const box: CSSProperties = { background: 'var(--linen)', borderRadius: 12, padding: 13, marginBottom: 12, border: '1px solid var(--stone)' }
const small: CSSProperties = { fontSize: 12, fontFamily: '-apple-system, sans-serif', lineHeight: 1.5, color: 'var(--slate)' }
const gap: CSSProperties = { marginBottom: 10 }

export default function GameNightPage() {
  const [session, setSession] = useState<{ code: string; token: string } | null>(null)
  const [state, setState] = useState<any>(null)
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [stopMode, setStopMode] = useState('race')
  const [deck, setDeck] = useState('yard')
  const [rounds, setRounds] = useState(5)
  const [hard, setHard] = useState(false)
  const [words, setWords] = useState<string[]>(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const wordsRef = useRef<string[]>(EMPTY)
  const roundRef = useRef(0)

  useEffect(() => {
    const invite = new URLSearchParams(window.location.search).get('code')
    if (invite) setJoinCode(invite.toUpperCase())
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
      if (saved && (!invite || invite.toUpperCase() === saved.code)) setSession(saved)
    } catch (e) {}
  }, [])

  // Refresh the room every second
  useEffect(() => {
    if (!session) return
    let off = false
    let timer: any
    async function poll() {
      const { data, error } = await supabase.rpc('gn_state', { p_code: session.code, p_token: session.token })
      if (off) return
      if (error) {
        if (error.message.includes('not in this room')) { leave(); setError('That room has closed.'); return }
        setError('Connection problem. Trying again...')
      } else {
        setError(e => (e.startsWith('Connection') ? '' : e))
        if (data.room.round !== roundRef.current) {
          roundRef.current = data.room.round
          wordsRef.current = data.mine || EMPTY
          setWords(wordsRef.current)
        }
        setState(data)
      }
      timer = setTimeout(poll, 1000)
    }
    poll()
    return () => { off = true; clearTimeout(timer) }
  }, [session])

  const room = state?.room
  const me = state?.me
  const isHost = room && room.host === me
  const isPicker = room && room.picker === me
  const locked = room?.seconds_left === 0

  async function save() {
    if (!session) return
    await supabase.rpc('gn_save', { p_code: session.code, p_token: session.token, p_round: roundRef.current, p_words: wordsRef.current })
  }

  // Save as you type
  useEffect(() => {
    if (room?.status !== 'playing' || locked) return
    const t = setTimeout(() => { save() }, 300)
    return () => clearTimeout(t)
  }, [words])

  // When time is up, send whatever is typed
  useEffect(() => {
    if (room?.status === 'playing' && locked) save()
  }, [locked])

  function enter(data: any) {
    const s = { code: data.code, token: data.token }
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) {}
    roundRef.current = 0
    setState(null)
    setSession(s)
  }

  function leave() {
    try { localStorage.removeItem(KEY) } catch (e) {}
    setSession(null)
    setState(null)
    setJoinCode('')
  }

  async function open(fn: string, args: any) {
    setBusy(true); setError('')
    const { data, error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) setError(error.message)
    else enter(data)
  }

  async function act(action: string, target: string = null, col: number = null) {
    setError('')
    if (action === 'stop') await save()
    const { error } = await supabase.rpc('gn_action', { p_code: session.code, p_token: session.token, p_action: action, p_target: target, p_col: col })
    if (error) setError(error.message)
  }

  const inviteLink = typeof window !== 'undefined' && room ? window.location.origin + '/game-night?code=' + room.code : ''
  const nameOf = (id: string) => state?.players?.find((p: any) => p.id === id)?.name || 'Someone'
  const card = room?.card ? CARDS[room.card] : null
  const columns = COLUMNS.map((c, i) => (room?.wild_col === i + 1 && card ? card[0] : c))
  const ranked = state?.players ? [...state.players].sort((a: any, b: any) => b.score - a.score) : []
  const sponsor = state?.sponsor

  return (
    <div className="app-shell">
      <div className="header-sm">
        <Link href="/" className="back-btn">←</Link>
        <p style={{ color: '#fff', fontSize: 15, flex: 1 }}>Game Night{room ? ' · Room ' + room.code : ''}</p>
        {session && <button onClick={leave} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>Leave</button>}
      </div>

      <div className="scroll-area" style={{ padding: 13 }}>
        {sponsor && (
          <div style={{ ...box, textAlign: 'center', borderColor: 'var(--gold)' }}>
            <p style={small}>Game Night sponsored by</p>
            {sponsor.whatsapp
              ? <a href={'https://wa.me/' + sponsor.whatsapp.replace(/\D/g, '')} target="_blank" rel="noreferrer" style={{ color: 'var(--soil)', fontWeight: 700 }}>{sponsor.name}</a>
              : <p style={{ fontWeight: 700 }}>{sponsor.name}</p>}
          </div>
        )}
        {error && <p style={{ ...small, color: 'var(--ember)', fontWeight: 700, ...gap }}>{error}</p>}

        {!session && (
          <>
            <p style={{ fontSize: 19, marginBottom: 4 }}>Boy, Girl, Animal, Place, Thing</p>
            <p style={{ ...small, ...gap }}>Play with family on your own phones, yard or foreign.</p>
            <div style={box}>
              <label className="field-label">Your name</label>
              <input className="form-field" style={gap} maxLength={20} value={name} onChange={e => setName(e.target.value)} />
              <label className="field-label">Room code (to join)</label>
              <input className="form-field" style={gap} maxLength={4} value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} />
              <button className="btn-primary" disabled={busy || joinCode.length !== 4} onClick={() => open('gn_join', { p_code: joinCode, p_name: name })}>Join room</button>
            </div>
            <div style={box}>
              <p className="eyebrow" style={gap}>Or start a new room</p>
              <label className="field-label">Cards</label>
              <select className="form-field-box" style={gap} value={deck} onChange={e => setDeck(e.target.value)}>
                <option value="yard">Yard & Caribbean</option>
                <option value="classic">Classic</option>
              </select>
              <label className="field-label">Who can call STOP?</label>
              <select className="form-field-box" style={gap} value={stopMode} onChange={e => setStopMode(e.target.value)}>
                <option value="race">Race: first to fill all 5</option>
                <option value="picker">Letter picker controls the clock</option>
              </select>
              <label className="field-label">Rounds</label>
              <select className="form-field-box" style={gap} value={rounds} onChange={e => setRounds(Number(e.target.value))}>
                <option value={3}>3</option>
                <option value={5}>5</option>
                <option value={10}>10</option>
              </select>
              <label style={{ ...small, display: 'block', ...gap }}>
                <input type="checkbox" checked={hard} onChange={e => setHard(e.target.checked)} /> Include Q, X and Z (double points)
              </label>
              <button className="btn-gold" disabled={busy} onClick={() => open('gn_create', { p_name: name, p_stop: stopMode, p_deck: deck, p_rounds: rounds, p_hard: hard })}>Create room</button>
            </div>
          </>
        )}

        {session && !room && <div className="loading">Loading room...</div>}

        {room?.status === 'lobby' && (
          <div style={box}>
            <p style={{ fontSize: 34, textAlign: 'center', letterSpacing: 8 }}>{room.code}</p>
            <a className="btn-wa" style={gap} target="_blank" rel="noreferrer" href={'https://wa.me/?text=' + encodeURIComponent('Come play Game Night on Naberly JA! ' + inviteLink)}>Invite on WhatsApp</a>
            <button className="btn-ghost" style={gap} onClick={() => { navigator.clipboard?.writeText(inviteLink).then(() => setCopied(true)) }}>{copied ? 'Link copied' : 'Copy invite link'}</button>
            {isHost
              ? <button className="btn-gold" onClick={() => act('start')}>Start game</button>
              : <p style={small}>Waiting for the host to start...</p>}
          </div>
        )}

        {room?.status === 'picking' && (
          <div style={{ ...box, textAlign: 'center' }}>
            <p style={{ ...small, ...gap }}>Round {room.round} of {room.max_rounds}</p>
            {isPicker
              ? <button className="btn-gold" onClick={() => act('spin')}>Spin the letter</button>
              : <p style={small}>{nameOf(room.picker)} is picking the letter...</p>}
            {isHost && !isPicker && <button className="btn-ghost" style={{ marginTop: 10 }} onClick={() => act('spin')}>Spin for them</button>}
          </div>
        )}

        {(room?.status === 'playing' || room?.status === 'review') && (
          <div style={{ ...box, textAlign: 'center' }}>
            <p style={small}>Round {room.round} of {room.max_rounds}</p>
            <p style={{ fontSize: 56, lineHeight: 1.1 }}>{room.letter}</p>
            {card && <p style={small}><b>{card[0]}:</b> {card[1]}</p>}
          </div>
        )}

        {room?.status === 'playing' && (
          <>
            {room.seconds_left !== null && (
              <p style={{ textAlign: 'center', fontSize: 16, color: 'var(--ember)', ...gap }}>
                {locked ? (room.stopped_by ? 'STOP! ' + nameOf(room.stopped_by) + ' called it.' : 'Time!') : room.seconds_left + ' seconds left'}
              </p>
            )}
            {columns.map((label, i) => (
              <div key={i} style={gap}>
                <label className="field-label">{label}</label>
                <input className="form-field-box" maxLength={40} autoComplete="off" disabled={locked} value={words[i] || ''}
                  onChange={e => {
                    const next = [...wordsRef.current]
                    next[i] = e.target.value
                    wordsRef.current = next
                    setWords(next)
                  }} />
              </div>
            ))}
            {!room.stopped_by && room.card !== 'clock' && (room.stop_mode === 'race' || isPicker) && (
              <button className="btn-primary" style={{ background: '#A81E1E', fontSize: 20, ...gap }}
                disabled={room.stop_mode === 'race' && words.some(w => !w.trim())}
                onClick={() => act('stop')}>STOP!</button>
            )}
            {room.stop_mode === 'picker' && !isPicker && <p style={small}>{nameOf(room.picker)} controls STOP this round.</p>}
            {isHost && <button className="btn-ghost" style={{ marginTop: 10 }} onClick={() => act('end')}>Host: end this round</button>}
          </>
        )}

        {room?.status === 'review' && (
          <>
            {isHost && <p style={{ ...small, ...gap }}>Tap an answer to reject it. Tap again to allow it. Use −5 or +5 to change points.</p>}
            {state.results?.map((r: any) => (
              <div key={r.id} style={box}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, ...gap }}>
                  <p style={{ fontWeight: 700 }}>{nameOf(r.id)} · {r.pts} points</p>
                  {isHost && (
                    <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button className="pill" aria-label="Take away 5 points" onClick={() => act('minus', r.id)}>−5</button>
                      <button className="pill" aria-label="Add 5 points" onClick={() => act('plus', r.id)}>+5</button>
                    </span>
                  )}
                </div>
                {!!r.adjust && <p style={{ ...small, ...gap }}>Host changed: {r.adjust > 0 ? '+' : ''}{r.adjust}</p>}
                {columns.map((label, i) => (
                  <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                    <button disabled={!isHost} onClick={() => act('reject', r.id, i + 1)}
                      style={{ flex: 1, textAlign: 'left', background: 'var(--parchment)', border: '1px solid var(--stone)', borderRadius: 6, padding: '6px 9px', color: r.valid[i] ? 'var(--ink)' : 'var(--ember)', fontSize: 13 }}>
                      <span style={{ ...small, fontSize: 10 }}>{label}: </span>
                      <span style={{ textDecoration: r.valid[i] ? 'none' : 'line-through' }}>{r.words[i] || '—'}</span>
                    </button>
                    {room.card === 'yardbonus' && (i === 3 || i === 4) && (
                      <button disabled={!isHost} className="pill" onClick={() => act('star', r.id, i + 1)}>{r.starred[i] ? '★ +10' : '☆ +10'}</button>
                    )}
                  </div>
                ))}
              </div>
            ))}
            {isHost
              ? <button className="btn-gold" style={gap} onClick={() => act('next')}>{room.round >= room.max_rounds ? 'Show winner' : 'Next round'}</button>
              : <p style={{ ...small, ...gap }}>The host checks answers, then starts the next round.</p>}
          </>
        )}

        {room?.status === 'finished' && (
          <div style={{ ...box, textAlign: 'center' }}>
            <p style={{ fontSize: 22, ...gap }}>🏆 {ranked.filter((p: any) => p.score === ranked[0].score).map((p: any) => p.name).join(' & ')}</p>
            <button className="btn-gold" onClick={leave}>Play again</button>
          </div>
        )}

        {room && (
          <div style={{ ...box, marginTop: 12 }}>
            <p className="eyebrow" style={gap}>Players</p>
            {ranked.map((p: any) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0' }}>
                <span style={{ fontSize: 13 }}>{p.name}{p.id === room.host ? ' (host)' : ''}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 13 }}>{p.score}</span>
                  {isHost && p.id !== me && <button className="pill" onClick={() => act('kick', p.id)}>Remove</button>}
                </span>
              </div>
            ))}
          </div>
        )}

        <Link href="/sponsor" className="btn-ghost" style={{ marginTop: 8 }}>🏪 Sponsor on Naberly JA</Link>
      </div>
    </div>
  )
}
