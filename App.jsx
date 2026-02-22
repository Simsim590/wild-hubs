import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabase.js'

// ─── Constants ────────────────────────────────────────────────────────────────
const DEFAULT_CRITERIA = [
  { key: 'water', label: 'Water', icon: '🏊' },
  { key: 'forest', label: 'Forest', icon: '🌲' },
  { key: 'intimate', label: 'Intimate', icon: '🏕️' },
  { key: 'bakery', label: 'Bakery', icon: '🥐' },
]

const SITE_TYPES = ['Campsite', 'Wellness Resort']
const STATUS_OPTIONS = ['Watchlist', 'Booked', 'Visited']

const P = {
  bg: '#0e0e0b',
  surface: '#161610',
  card: '#1a1a13',
  border: '#2a2a1e',
  gold: '#c8a96e',
  goldDim: '#c8a96e22',
  text: '#e8e4d8',
  muted: '#888878',
}

// ─── Utils ────────────────────────────────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36) }
function fmt(d) { return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }
function avgScore(scores, criteria) {
  const vals = criteria.map(c => scores?.[c.key] || 0).filter(v => v > 0)
  if (!vals.length) return null
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)
}

// ─── Global Styles ────────────────────────────────────────────────────────────
const GS = () => (
  <style>{`
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${P.bg}; color: ${P.text}; font-family: 'DM Mono', monospace; -webkit-font-smoothing: antialiased; }
    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-thumb { background: ${P.border}; border-radius: 2px; }
    input, textarea, select { font-family: 'DM Mono', monospace; background: ${P.surface}; color: ${P.text}; border: 1px solid ${P.border}; border-radius: 4px; padding: 8px 12px; outline: none; width: 100%; font-size: 13px; }
    input:focus, textarea:focus, select:focus { border-color: ${P.gold}; }
    select option { background: ${P.surface}; }
    button { cursor: pointer; font-family: 'DM Mono', monospace; border: none; }
    ::placeholder { color: ${P.muted}; }
    a { color: ${P.gold}; }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slideIn { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }
    .fu { animation: fadeUp 0.3s ease forwards; }
    .si { animation: slideIn 0.25s ease forwards; }
  `}</style>
)

// ─── Primitives ───────────────────────────────────────────────────────────────
function Btn({ children, onClick, v = 'primary', sm, sx = {}, disabled, type = 'button' }) {
  const s = {
    primary: { background: P.gold, color: '#0e0e0b', fontWeight: 500 },
    ghost: { background: 'transparent', color: P.gold, border: `1px solid ${P.gold}` },
    danger: { background: 'transparent', color: '#e06060', border: '1px solid #e0606044' },
    muted: { background: P.surface, color: P.muted, border: `1px solid ${P.border}` },
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      style={{ padding: sm ? '5px 12px' : '9px 18px', borderRadius: 4, fontSize: sm ? 11 : 13, letterSpacing: '0.05em', transition: 'opacity 0.15s', opacity: disabled ? 0.4 : 1, ...s[v], ...sx }}>
      {children}
    </button>
  )
}

function Stars({ value, onChange, size = 18 }) {
  return (
    <div style={{ display: 'flex', gap: 3 }}>
      {[1,2,3,4,5].map(i => (
        <span key={i} onClick={() => onChange && onChange(i === value ? 0 : i)}
          style={{ fontSize: size, color: i <= value ? P.gold : P.border, cursor: onChange ? 'pointer' : 'default', transition: 'color 0.1s' }}>★</span>
      ))}
    </div>
  )
}

function Tag({ children, active, col }) {
  return (
    <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', background: active ? (col ? col + '33' : P.goldDim) : '#ffffff08', color: active ? (col || P.gold) : P.muted, border: `1px solid ${active ? (col || P.gold) + '55' : P.border}` }}>
      {children}
    </span>
  )
}

function StatusBadge({ status }) {
  const cols = { Visited: '#6e9e6e', Watchlist: '#6e8abe', Booked: '#c8a96e' }
  return <Tag active col={cols[status]}>{status}</Tag>
}

function Row({ label, children }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 10, color: P.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 5 }}>{label}</label>
      {children}
    </div>
  )
}

function Spinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
      <div style={{ width: 24, height: 24, border: `2px solid ${P.border}`, borderTopColor: P.gold, borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
function Auth({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit() {
    setErr(''); setLoading(true)
    try {
      if (mode === 'register') {
        if (!name.trim()) { setErr('Name required.'); return }
        const { data, error } = await supabase.auth.signUp({
          email, password: pass,
          options: { data: { display_name: name.trim() } }
        })
        if (error) throw error
        onLogin(data.user)
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw error
        onLogin(data.user)
      }
    } catch (e) {
      setErr(e.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: P.bg, padding: 24 }}>
      <div className="fu" style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🌲</div>
          <h1 style={{ fontFamily: 'Cormorant Garamond', fontSize: 46, fontWeight: 300, color: P.gold, letterSpacing: '0.02em', lineHeight: 1 }}>Wild Hubs</h1>
          <p style={{ color: P.muted, fontSize: 11, marginTop: 8, letterSpacing: '0.12em' }}>YOUR NATURE CURATION</p>
        </div>
        <div style={{ background: P.surface, border: `1px solid ${P.border}`, borderRadius: 8, padding: 32 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
            {['login', 'register'].map(m => (
              <button key={m} onClick={() => { setMode(m); setErr('') }}
                style={{ flex: 1, padding: 8, borderRadius: 4, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', border: `1px solid ${mode === m ? P.gold : P.border}`, background: mode === m ? P.goldDim : 'transparent', color: mode === m ? P.gold : P.muted }}>
                {m}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mode === 'register' && <input placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />}
            <input placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <input placeholder="Password" type="password" value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
            {err && <p style={{ color: '#e06060', fontSize: 11, lineHeight: 1.5 }}>{err}</p>}
            <Btn onClick={submit} disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}</Btn>
          </div>
          <p style={{ marginTop: 16, fontSize: 11, color: P.muted, textAlign: 'center', lineHeight: 1.6 }}>
            Share with your husband — each sign in separately,<br />all data is shared between accounts.
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Criteria Manager ─────────────────────────────────────────────────────────
function CriteriaManager({ criteria, onSave, onClose }) {
  const [local, setLocal] = useState(criteria.map(c => ({ ...c })))
  const [newLabel, setNewLabel] = useState('')
  const [newIcon, setNewIcon] = useState('')

  function add() {
    if (!newLabel.trim()) return
    setLocal(p => [...p, { key: uid(), label: newLabel.trim(), icon: newIcon || '⭐' }])
    setNewLabel(''); setNewIcon('')
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000000cc', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 24 }}>
      <div className="si" style={{ background: P.card, border: `1px solid ${P.border}`, borderRadius: 8, padding: 28, width: '100%', maxWidth: 480 }}>
        <h3 style={{ fontFamily: 'Cormorant Garamond', fontSize: 26, fontWeight: 400, color: P.gold, marginBottom: 20 }}>Manage Criteria</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20, maxHeight: 320, overflowY: 'auto' }}>
          {local.map(c => (
            <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: P.surface, borderRadius: 4, border: `1px solid ${P.border}` }}>
              <input value={c.icon} onChange={e => setLocal(p => p.map(x => x.key === c.key ? { ...x, icon: e.target.value } : x))} style={{ width: 44, textAlign: 'center', padding: 4 }} />
              <input value={c.label} onChange={e => setLocal(p => p.map(x => x.key === c.key ? { ...x, label: e.target.value } : x))} style={{ flex: 1 }} />
              <button onClick={() => setLocal(p => p.filter(x => x.key !== c.key))} style={{ background: 'none', color: '#e06060', fontSize: 18, padding: '0 4px' }}>×</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          <input placeholder="🌊" value={newIcon} onChange={e => setNewIcon(e.target.value)} style={{ width: 56, textAlign: 'center' }} />
          <input placeholder="New criteria..." value={newLabel} onChange={e => setNewLabel(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
          <Btn onClick={add} sm>Add</Btn>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Btn v="muted" onClick={onClose}>Cancel</Btn>
          <Btn onClick={() => { onSave(local); onClose() }}>Save</Btn>
        </div>
      </div>
    </div>
  )
}

// ─── Site Form ────────────────────────────────────────────────────────────────
function SiteForm({ site, criteria, user, onSave, onClose }) {
  const isEdit = !!site
  const fileRef = useRef()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(site ? { ...site } : {
    id: uid(), name: '', type: 'Campsite', country: '', region: '', link: '',
    status: 'Watchlist', notes: '', scores: {}, photos: [],
    added_by_id: user.id, added_by_name: user.user_metadata?.display_name || user.email,
    edits: [], created_at: Date.now(),
  })

  function set(k, v) { setForm(p => ({ ...p, [k]: v })) }
  function setScore(k, v) { setForm(p => ({ ...p, scores: { ...p.scores, [k]: v } })) }

  function handlePhoto(e) {
    Array.from(e.target.files).forEach(file => {
      const r = new FileReader()
      r.onload = ev => setForm(p => ({ ...p, photos: [...(p.photos || []), { id: uid(), src: ev.target.result, added_by: user.user_metadata?.display_name || user.email, added_at: Date.now() }] }))
      r.readAsDataURL(file)
    })
  }

  const score = avgScore(form.scores, criteria)

  async function handleSave() {
    if (!form.name.trim()) return
    setSaving(true)
    const updated = {
      ...form,
      overall_score: score,
      updated_at: Date.now(),
      updated_by: user.user_metadata?.display_name || user.email,
      edits: isEdit ? [...(form.edits || []), { by: user.user_metadata?.display_name || user.email, at: Date.now() }] : [],
    }
    await onSave(updated)
    setSaving(false)
    onClose()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000000dd', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 100, padding: '24px 16px', overflowY: 'auto' }}>
      <div className="si" style={{ background: P.card, border: `1px solid ${P.border}`, borderRadius: 8, padding: 28, width: '100%', maxWidth: 560, marginTop: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h3 style={{ fontFamily: 'Cormorant Garamond', fontSize: 28, fontWeight: 400, color: P.gold }}>{isEdit ? 'Edit Site' : 'Add Site'}</h3>
          {score && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 32, fontFamily: 'Cormorant Garamond', color: P.gold, lineHeight: 1 }}>{score}</div>
              <div style={{ fontSize: 9, color: P.muted, letterSpacing: '0.08em' }}>AVG SCORE</div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Row label="Name"><input placeholder="Site name" value={form.name} onChange={e => set('name', e.target.value)} /></Row>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Row label="Type">
              <select value={form.type} onChange={e => set('type', e.target.value)}>
                {SITE_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </Row>
            <Row label="Status">
              <select value={form.status} onChange={e => set('status', e.target.value)}>
                {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
              </select>
            </Row>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Row label="Country"><input placeholder="e.g. Slovenia" value={form.country} onChange={e => set('country', e.target.value)} /></Row>
            <Row label="Region"><input placeholder="e.g. Lake Bled" value={form.region} onChange={e => set('region', e.target.value)} /></Row>
          </div>
          <Row label="Link"><input placeholder="https://..." value={form.link} onChange={e => set('link', e.target.value)} /></Row>

          <div style={{ borderTop: `1px solid ${P.border}`, paddingTop: 16 }}>
            <p style={{ fontSize: 10, color: P.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Score Each Criteria</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {criteria.map(c => (
                <div key={c.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13 }}>{c.icon} {c.label}</span>
                  <Stars value={form.scores?.[c.key] || 0} onChange={v => setScore(c.key, v)} />
                </div>
              ))}
            </div>
          </div>

          <Row label="Notes">
            <textarea placeholder="What makes it special, warnings, vibes..." value={form.notes} onChange={e => set('notes', e.target.value)} rows={4} style={{ resize: 'vertical' }} />
          </Row>

          <div style={{ borderTop: `1px solid ${P.border}`, paddingTop: 16 }}>
            <p style={{ fontSize: 10, color: P.muted, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Photos</p>
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={handlePhoto} style={{ display: 'none' }} />
            <Btn v="ghost" sm onClick={() => fileRef.current.click()}>+ Upload Photos</Btn>
            {form.photos?.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 12 }}>
                {form.photos.map(ph => (
                  <div key={ph.id} style={{ position: 'relative', aspectRatio: '1', borderRadius: 4, overflow: 'hidden' }}>
                    <img src={ph.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button onClick={() => setForm(p => ({ ...p, photos: p.photos.filter(x => x.id !== ph.id) }))} style={{ position: 'absolute', top: 3, right: 3, background: '#000a', color: '#fff', borderRadius: '50%', width: 18, height: 18, fontSize: 11 }}>×</button>
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: '#000a', padding: '2px 4px', fontSize: 9, color: '#aaa' }}>{ph.added_by}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24, paddingTop: 16, borderTop: `1px solid ${P.border}` }}>
          <Btn v="muted" onClick={onClose}>Cancel</Btn>
          <Btn onClick={handleSave} disabled={!form.name.trim() || saving}>{saving ? 'Saving...' : 'Save Site'}</Btn>
        </div>
        {isEdit && <p style={{ fontSize: 10, color: P.muted, textAlign: 'center', marginTop: 12 }}>Added by {form.added_by_name} · {fmt(form.created_at)}{form.updated_by && ` · Last edited by ${form.updated_by}`}</p>}
      </div>
    </div>
  )
}

// ─── Site Detail ──────────────────────────────────────────────────────────────
function SiteDetail({ site, criteria, user, onEdit, onDelete, onClose }) {
  const [idx, setIdx] = useState(null)
  const photos = site.photos || []

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000000dd', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 100, padding: '24px 16px', overflowY: 'auto' }}>
      <div className="si" style={{ background: P.card, border: `1px solid ${P.border}`, borderRadius: 8, width: '100%', maxWidth: 580, marginTop: 20, marginBottom: 20, overflow: 'hidden' }}>
        {photos.length > 0 && (
          <div style={{ height: 240, overflow: 'hidden', cursor: 'pointer', position: 'relative' }} onClick={() => setIdx(0)}>
            <img src={photos[0].src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            {photos.length > 1 && <div style={{ position: 'absolute', bottom: 10, right: 10, background: '#000a', color: '#fff', fontSize: 11, padding: '3px 10px', borderRadius: 20 }}>+{photos.length - 1} photos</div>}
          </div>
        )}
        <div style={{ padding: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                <Tag active>{site.type}</Tag>
                <StatusBadge status={site.status} />
              </div>
              <h2 style={{ fontFamily: 'Cormorant Garamond', fontSize: 34, fontWeight: 400, color: P.text, lineHeight: 1.1 }}>{site.name}</h2>
              {(site.region || site.country) && <p style={{ color: P.muted, fontSize: 12, marginTop: 4 }}>{[site.region, site.country].filter(Boolean).join(', ')}</p>}
            </div>
            {site.overall_score && (
              <div style={{ textAlign: 'center', background: P.goldDim, border: `1px solid ${P.gold}44`, borderRadius: 8, padding: '12px 18px', flexShrink: 0 }}>
                <div style={{ fontFamily: 'Cormorant Garamond', fontSize: 40, color: P.gold, lineHeight: 1 }}>{site.overall_score}</div>
                <div style={{ fontSize: 9, color: P.muted, letterSpacing: '0.08em', marginTop: 2 }}>/ 5.0</div>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 20 }}>
            {criteria.map(c => {
              const v = site.scores?.[c.key] || 0
              return (
                <div key={c.key} style={{ background: P.surface, borderRadius: 4, padding: '10px 12px', border: `1px solid ${v > 0 ? P.border : '#1a1a1322'}` }}>
                  <div style={{ fontSize: 10, color: P.muted, letterSpacing: '0.06em', marginBottom: 5 }}>{c.icon} {c.label}</div>
                  <Stars value={v} size={14} />
                </div>
              )
            })}
          </div>

          {site.notes && (
            <div style={{ background: P.surface, borderRadius: 4, padding: 16, marginBottom: 16, borderLeft: `3px solid ${P.gold}` }}>
              <p style={{ fontSize: 13, color: P.text, lineHeight: 1.75, fontStyle: 'italic' }}>{site.notes}</p>
            </div>
          )}

          {site.link && <a href={site.link} target="_blank" rel="noreferrer" style={{ display: 'inline-block', fontSize: 11, marginBottom: 16, textDecoration: 'none', borderBottom: `1px solid ${P.goldDim}` }}>→ Visit website</a>}

          {photos.length > 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, marginBottom: 16 }}>
              {photos.map((ph, i) => (
                <div key={ph.id} style={{ aspectRatio: '1', borderRadius: 4, overflow: 'hidden', cursor: 'pointer' }} onClick={() => setIdx(i)}>
                  <img src={ph.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              ))}
            </div>
          )}

          <p style={{ fontSize: 10, color: P.muted, marginBottom: 20 }}>
            Added by {site.added_by_name} · {fmt(site.created_at)}
            {site.updated_by && ` · Edited by ${site.updated_by}`}
          </p>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
            <Btn v="danger" sm onClick={() => { if (window.confirm('Delete this site?')) { onDelete(site.id); onClose() } }}>Delete</Btn>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn v="muted" sm onClick={onClose}>Close</Btn>
              <Btn v="ghost" sm onClick={() => { onEdit(site); onClose() }}>Edit</Btn>
            </div>
          </div>
        </div>
      </div>

      {idx !== null && (
        <div style={{ position: 'fixed', inset: 0, background: '#000000ee', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setIdx(null)}>
          <img src={photos[idx]?.src} alt="" style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain', borderRadius: 4 }} />
          {photos.length > 1 && <>
            <button onClick={e => { e.stopPropagation(); setIdx((idx - 1 + photos.length) % photos.length) }} style={{ position: 'fixed', left: 16, background: '#000a', color: '#fff', fontSize: 28, padding: '8px 14px', borderRadius: 4 }}>‹</button>
            <button onClick={e => { e.stopPropagation(); setIdx((idx + 1) % photos.length) }} style={{ position: 'fixed', right: 16, background: '#000a', color: '#fff', fontSize: 28, padding: '8px 14px', borderRadius: 4 }}>›</button>
          </>}
        </div>
      )}
    </div>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
function SiteCard({ site, criteria, onClick }) {
  const photos = site.photos || []
  const [hover, setHover] = useState(false)
  return (
    <div onClick={() => onClick(site)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      className="fu"
      style={{ background: P.card, border: `1px solid ${hover ? P.gold + '66' : P.border}`, borderRadius: 6, overflow: 'hidden', cursor: 'pointer', transition: 'border-color 0.2s, transform 0.15s', transform: hover ? 'translateY(-2px)' : 'none' }}>
      {photos.length > 0
        ? <div style={{ height: 150, overflow: 'hidden' }}><img src={photos[0].src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.3s', transform: hover ? 'scale(1.04)' : 'scale(1)' }} /></div>
        : <div style={{ height: 90, background: 'linear-gradient(135deg, #1a2a1a, #2a1a0a)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36 }}>{site.type === 'Campsite' ? '🏕️' : '🧘'}</div>
      }
      <div style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
          <div style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
            <p style={{ fontFamily: 'Cormorant Garamond', fontSize: 19, fontWeight: 400, color: P.text, lineHeight: 1.2, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{site.name}</p>
            {(site.region || site.country) && <p style={{ fontSize: 10, color: P.muted }}>{[site.region, site.country].filter(Boolean).join(', ')}</p>}
          </div>
          {site.overall_score && <span style={{ fontFamily: 'Cormorant Garamond', fontSize: 24, color: P.gold, flexShrink: 0 }}>{site.overall_score}</span>}
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          <StatusBadge status={site.status} />
          {criteria.filter(c => (site.scores?.[c.key] || 0) >= 4).map(c => <span key={c.key} style={{ fontSize: 14 }}>{c.icon}</span>)}
        </div>
        <p style={{ fontSize: 10, color: P.muted, marginTop: 8 }}>by {site.added_by_name}</p>
      </div>
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [sites, setSites] = useState([])
  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA)
  const [filterType, setFilterType] = useState('All')
  const [filterStatus, setFilterStatus] = useState('All')
  const [filterCrit, setFilterCrit] = useState({})
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('recent')
  const [showForm, setShowForm] = useState(false)
  const [editSite, setEditSite] = useState(null)
  const [detailSite, setDetailSite] = useState(null)
  const [showCritMgr, setShowCritMgr] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null)
      if (session?.user) loadData()
      else setReady(true)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function loadData() {
    const [{ data: sitesData }, { data: settingsData }] = await Promise.all([
      supabase.from('sites').select('*').order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('key', 'criteria').single(),
    ])
    if (sitesData) setSites(sitesData)
    if (settingsData?.value) setCriteria(settingsData.value)
    setReady(true)
  }

  async function saveSite(site) {
    const { data, error } = await supabase.from('sites').upsert(site).select().single()
    if (!error && data) {
      setSites(p => p.some(s => s.id === data.id) ? p.map(s => s.id === data.id ? data : s) : [data, ...p])
    }
  }

  async function deleteSite(id) {
    await supabase.from('sites').delete().eq('id', id)
    setSites(p => p.filter(s => s.id !== id))
  }

  async function saveCriteria(c) {
    setCriteria(c)
    await supabase.from('settings').upsert({ key: 'criteria', value: c })
  }

  async function logout() {
    await supabase.auth.signOut()
    setUser(null); setSites([]); setCriteria(DEFAULT_CRITERIA)
  }

  const filtered = sites.filter(s => {
    if (filterType !== 'All' && s.type !== filterType) return false
    if (filterStatus !== 'All' && s.status !== filterStatus) return false
    if (search) {
      const q = search.toLowerCase()
      if (!s.name?.toLowerCase().includes(q) && !s.country?.toLowerCase().includes(q) && !s.region?.toLowerCase().includes(q)) return false
    }
    for (const [k, v] of Object.entries(filterCrit)) {
      if (v && (s.scores?.[k] || 0) < 3) return false
    }
    return true
  }).sort((a, b) => {
    if (sortBy === 'score') return (parseFloat(b.overall_score) || 0) - (parseFloat(a.overall_score) || 0)
    if (sortBy === 'name') return a.name.localeCompare(b.name)
    return (b.created_at || 0) - (a.created_at || 0)
  })

  const counts = {
    All: sites.length,
    Watchlist: sites.filter(s => s.status === 'Watchlist').length,
    Booked: sites.filter(s => s.status === 'Booked').length,
    Visited: sites.filter(s => s.status === 'Visited').length,
  }

  if (!ready) return (
    <>
      <GS />
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: P.bg }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🌲</div>
          <Spinner />
        </div>
      </div>
    </>
  )

  if (!user) return <><GS /><Auth onLogin={u => { setUser(u); loadData() }} /></>

  return (
    <>
      <GS />
      <div style={{ minHeight: '100vh', background: P.bg }}>

        {/* Header */}
        <div style={{ borderBottom: `1px solid ${P.border}`, padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: P.bg + 'ee', backdropFilter: 'blur(8px)', zIndex: 50 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontSize: 22 }}>🌲</span>
            <h1 style={{ fontFamily: 'Cormorant Garamond', fontSize: 30, fontWeight: 300, color: P.gold, letterSpacing: '0.02em' }}>Wild Hubs</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Btn v="ghost" sm onClick={() => setShowCritMgr(true)}>⚙ Criteria</Btn>
            <Btn sm onClick={() => { setEditSite(null); setShowForm(true) }}>+ Add Site</Btn>
            <button onClick={logout} style={{ background: 'none', color: P.muted, fontSize: 11, padding: '4px 8px', borderRadius: 4 }}>↩ {user.user_metadata?.display_name || 'Sign out'}</button>
          </div>
        </div>

        {/* Status tabs */}
        <div style={{ borderBottom: `1px solid ${P.border}`, padding: '0 24px', display: 'flex', overflowX: 'auto' }}>
          {['All', 'Watchlist', 'Booked', 'Visited'].map(s => (
            <button key={s} onClick={() => setFilterStatus(s)} style={{ padding: '12px 16px', background: 'none', fontSize: 12, letterSpacing: '0.06em', whiteSpace: 'nowrap', color: filterStatus === s ? P.gold : P.muted, borderBottom: `2px solid ${filterStatus === s ? P.gold : 'transparent'}`, marginBottom: -1 }}>
              {s} <span style={{ fontSize: 10, opacity: 0.6 }}>({counts[s]})</span>
            </button>
          ))}
        </div>

        {/* Toolbar */}
        <div style={{ padding: '14px 24px', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', borderBottom: `1px solid ${P.border}`, background: P.surface + '44' }}>
          <input placeholder="Search name, country, region..." value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1, minWidth: 180, maxWidth: 300 }} />
          <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: 'auto' }}>
            <option value="All">All Types</option>
            {SITE_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ width: 'auto' }}>
            <option value="recent">Recent</option>
            <option value="score">Top Scored</option>
            <option value="name">A–Z</option>
          </select>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {criteria.map(c => (
              <button key={c.key} onClick={() => setFilterCrit(p => ({ ...p, [c.key]: !p[c.key] }))}
                style={{ padding: '5px 10px', borderRadius: 20, fontSize: 11, border: `1px solid ${filterCrit[c.key] ? P.gold : P.border}`, background: filterCrit[c.key] ? P.goldDim : 'transparent', color: filterCrit[c.key] ? P.gold : P.muted, transition: 'all 0.15s' }}>
                {c.icon} {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div style={{ padding: 24 }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 24px' }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>🏕️</div>
              <p style={{ fontFamily: 'Cormorant Garamond', fontSize: 26, color: P.muted, fontStyle: 'italic', marginBottom: 24 }}>
                {sites.length === 0 ? 'Your curation awaits.' : 'No sites match your filters.'}
              </p>
              {sites.length === 0 && <Btn onClick={() => { setEditSite(null); setShowForm(true) }}>+ Add Your First Site</Btn>}
            </div>
          ) : (
            <>
              <p style={{ fontSize: 10, color: P.muted, letterSpacing: '0.08em', marginBottom: 16 }}>{filtered.length} SITE{filtered.length !== 1 ? 'S' : ''}</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                {filtered.map(s => <SiteCard key={s.id} site={s} criteria={criteria} onClick={setDetailSite} />)}
              </div>
            </>
          )}
        </div>
      </div>

      {showCritMgr && <CriteriaManager criteria={criteria} onSave={saveCriteria} onClose={() => setShowCritMgr(false)} />}
      {(showForm || editSite) && <SiteForm site={editSite} criteria={criteria} user={user} onSave={saveSite} onClose={() => { setShowForm(false); setEditSite(null) }} />}
      {detailSite && <SiteDetail site={detailSite} criteria={criteria} user={user} onEdit={s => { setEditSite(s); setDetailSite(null) }} onDelete={deleteSite} onClose={() => setDetailSite(null)} />}
    </>
  )
}
