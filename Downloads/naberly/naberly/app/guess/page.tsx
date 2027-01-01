'use client'
import { useState, useEffect, type CSSProperties } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

const NABERLY_WHATSAPP = '19174432797'
const box: CSSProperties = { background: 'var(--linen)', borderRadius: 12, padding: 13, marginBottom: 12, border: '1px solid var(--stone)' }
const small: CSSProperties = { fontSize: 12, fontFamily: '-apple-system, sans-serif', lineHeight: 1.5, color: 'var(--slate)' }
const gap: CSSProperties = { marginBottom: 10 }
const blank = { community: 'Barbary Hall', answer: '', other: '', contact: '', clues: ['', '', '', '', ''], consent: false }

export default function GuessPage() {
  const [kind, setKind] = useState('naber')
  const [list, setList] = useState<any[]>([])
  const [puzzle, setPuzzle] = useState<any>(null)
  const [clues, setClues] = useState<string[]>([])
  const [guess, setGuess] = useState('')
  const [result, setResult] = useState<any>(null)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(blank)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setPuzzle(null); setMessage('')
    supabase.rpc('gg_list', { p_kind: kind }).then(({ data, error }) => {
      setList(data || [])
      if (error) setMessage('Could not load puzzles. Please try again.')
    })
  }, [kind])

  async function nextClue(id: string, shown: string[]) {
    const { data } = await supabase.rpc('gg_clue', { p_id: id, p_n: shown.length + 1 })
    if (data) setClues([...shown, data])
  }

  function play(p: any) {
    setPuzzle(p); setClues([]); setGuess(''); setResult(null); setMessage('')
    nextClue(p.id, [])
  }

  async function check(giveUp: boolean) {
    setBusy(true); setMessage('')
    const { data, error } = await supabase.rpc('gg_guess', { p_id: puzzle.id, p_guess: guess, p_give_up: giveUp })
    setBusy(false)
    if (error) { setMessage(error.message); return }
    if (data.answer) setResult({ answer: data.answer, points: data.correct ? 60 - clues.length * 10 : 0 })
    else if (clues.length < 5) { setMessage('Not yet. Here is another clue.'); setGuess(''); await nextClue(puzzle.id, clues) }
    else setMessage('Not yet. Try again or see the answer.')
  }

  async function send() {
    setBusy(true); setMessage('')
    const { error } = await supabase.rpc('gg_submit', {
      p_kind: kind, p_community: form.community, p_answer: form.answer, p_other: form.other,
      p_clues: form.clues, p_contact: form.contact, p_consent: form.consent,
    })
    setBusy(false)
    if (error) { setMessage(error.message); return }
    setForm(blank); setAdding(false)
    setMessage('Sent! We will check with you on WhatsApp before it goes live.')
  }

  const isNaber = kind === 'naber'
  const title = isNaber ? 'Guess Di Naber' : 'Guess Di Business'
  const field = (label: string, key: 'community' | 'answer' | 'other' | 'contact') => (
    <>
      <label className="field-label">{label}</label>
      <input className="form-field" style={gap} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} />
    </>
  )

  return (
    <div className="app-shell">
      <div className="header-sm">
        <Link href="/" className="back-btn">←</Link>
        <p style={{ color: '#fff', fontSize: 15 }}>{title}</p>
      </div>
      <div className="scroll-area" style={{ padding: 13 }}>
        <div style={{ display: 'flex', gap: 6, ...gap }}>
          <button className={'pill' + (isNaber ? ' active' : '')} onClick={() => { setKind('naber'); setAdding(false) }}>Guess Di Naber</button>
          <button className={'pill' + (!isNaber ? ' active' : '')} onClick={() => { setKind('business'); setAdding(false) }}>Guess Di Business</button>
        </div>
        {message && <p style={{ ...small, color: 'var(--ember)', fontWeight: 700, ...gap }}>{message}</p>}

        {!puzzle && !adding && (
          <>
            <p style={{ ...small, ...gap }}>5 clues or less. Guess on the first clue for 50 points, then 40, 30, 20, 10.</p>
            {list.length === 0 && <p style={{ ...small, ...gap }}>No puzzles yet. Be the first to add one.</p>}
            {list.map((p, i) => (
              <button key={p.id} className="btn-ghost" style={gap} onClick={() => play(p)}>Mystery #{list.length - i} · {p.community}</button>
            ))}
            <button className="btn-gold" onClick={() => { setAdding(true); setMessage('') }}>{isNaber ? 'Add yourself as a mystery naber' : 'Add your business'}</button>
          </>
        )}

        {puzzle && (
          <>
            {clues.map((c, i) => (
              <div key={i} style={box}><p className="eyebrow">Clue {i + 1}</p><p>{c}</p></div>
            ))}
            {!result ? (
              <div style={box}>
                <label className="field-label">{isNaber ? 'Who is it?' : 'Which business?'}</label>
                <input className="form-field" style={gap} value={guess} onChange={e => setGuess(e.target.value)} />
                <button className="btn-primary" style={gap} disabled={busy || !guess.trim()} onClick={() => check(false)}>Guess</button>
                {clues.length < 5
                  ? <button className="btn-ghost" disabled={busy} onClick={() => nextClue(puzzle.id, clues)}>Show next clue</button>
                  : <button className="btn-ghost" disabled={busy} onClick={() => check(true)}>See the answer</button>}
              </div>
            ) : (
              <div style={{ ...box, textAlign: 'center' }}>
                <p style={{ fontSize: 22 }}>{result.answer}</p>
                <p style={{ ...small, ...gap }}>{result.points ? 'Correct! ' + result.points + ' points' : 'Better luck next time'}</p>
                <a className="btn-wa" target="_blank" rel="noreferrer" href={'https://wa.me/?text=' + encodeURIComponent((result.points ? 'I got ' + result.points + ' points on ' : 'Can you solve ') + title + ' on Naberly JA! https://naberlyja.com/guess')}>Share on WhatsApp</a>
              </div>
            )}
            <button className="btn-ghost" onClick={() => { setPuzzle(null); setMessage('') }}>Back to puzzles</button>
          </>
        )}

        {adding && !puzzle && (
          <div style={box}>
            <p style={{ ...small, ...gap }}>{isNaber ? 'Add only yourself. You must be 18 or older.' : 'Only the owner may add a business.'} No addresses, directions or phone numbers in clues.</p>
            {field(isNaber ? 'Your name, as players would guess it' : 'Business name', 'answer')}
            {field('Other names that count (commas between)', 'other')}
            {field('Community', 'community')}
            {form.clues.map((c, i) => (
              <div key={i} style={gap}>
                <label className="field-label">Clue {i + 1}{i === 0 ? ' (hardest)' : i === 4 ? ' (easiest)' : ''}</label>
                <input className="form-field-box" maxLength={140} value={c}
                  onChange={e => setForm({ ...form, clues: form.clues.map((x, j) => (j === i ? e.target.value : x)) })} />
              </div>
            ))}
            {field('Your WhatsApp number (not shown to players)', 'contact')}
            <label style={{ ...small, display: 'block', ...gap }}>
              <input type="checkbox" checked={form.consent} onChange={e => setForm({ ...form, consent: e.target.checked })} />{' '}
              {isNaber ? 'This is me, I am 18 or older, and I agree to these clues and my name being shown.' : 'I own this business and agree to these clues and its name being shown.'}
            </label>
            <button className="btn-primary" style={gap} disabled={busy} onClick={send}>Send for approval</button>
            <button className="btn-ghost" onClick={() => { setAdding(false); setMessage('') }}>Cancel</button>
          </div>
        )}

        <p style={{ ...small, textAlign: 'center', marginTop: 14 }}>
          <a href={'https://wa.me/' + NABERLY_WHATSAPP + '?text=' + encodeURIComponent('Please remove me from ' + title)} target="_blank" rel="noreferrer">Ask to be removed</a>
        </p>
      </div>
    </div>
  )
}
