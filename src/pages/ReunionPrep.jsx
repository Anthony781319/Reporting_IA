import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const currentWeek = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7)
}

// ─────────────────────────────────────────────
// RÔLES DE LA RÉUNION — rotation automatique, réassignable à la main (demande d'Antho)
// ─────────────────────────────────────────────
const ROLES = [
  { id: 'animateur',     label: 'Animateur',     icon: '🎤', desc: "Fait avancer l'ordre du jour et distribue la parole", color: '#6D28D9', bg: '#EDE9FE' },
  { id: 'timekeeper',    label: 'Timekeeper',    icon: '⏱️', desc: 'Veille au temps imparti à chaque point', color: '#B45309', bg: '#FEF3C7' },
  { id: 'push_decision', label: 'Push décision', icon: '📝', desc: 'Note les décisions prises en réunion et vérifie la semaine suivante si elles ont été tenues', color: '#0F6E56', bg: '#DCFCE7' },
]

// Rotation déterministe : à effectif constant, les 3 rôles tournent chaque semaine entre les membres
// de l'équipe (hors Anthony, qui reste en dehors de la rotation — il pilote/supervise la réunion).
function computeRotation(pool, semaine) {
  const n = pool.length
  const out = {}
  if (n === 0) return out
  ROLES.forEach((r, i) => { out[r.id] = pool[(semaine * 3 + i) % n] })
  return out
}

function RoleCard({ role, assigned, pool, onChange }) {
  return (
    <div style={{ background: role.bg, borderRadius: 14, padding: '16px 18px', flex: '1 1 220px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{role.icon}</div>
        <div style={{ fontSize: 13, fontWeight: 800, color: role.color }}>{role.label}</div>
      </div>
      <div style={{ fontSize: 11, color: role.color, opacity: 0.8, marginBottom: 10, lineHeight: 1.35 }}>{role.desc}</div>
      <select
        value={assigned?.id || ''}
        onChange={e => {
          const ia = pool.find(p => String(p.id) === e.target.value)
          if (ia) onChange(role.id, ia)
        }}
        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid ' + role.color + '40', background: '#fff', color: role.color, fontWeight: 700, fontSize: 13 }}>
        <option value="">— à assigner —</option>
        {pool.map(ia => <option key={ia.id} value={ia.id}>{ia.nom}</option>)}
      </select>
    </div>
  )
}

// ─────────────────────────────────────────────
// DÉCISIONS — individuelles (rattachées à une personne) ou collectives (toute l'équipe)
// ─────────────────────────────────────────────
const DECISION_STATUTS = [
  { value: 'en_attente', label: 'En attente', color: '#B45309' },
  { value: 'fait',       label: '✅ Fait',     color: '#0F6E56' },
  { value: 'pas_fait',   label: '❌ Pas fait', color: '#9F1239' },
]

function DecisionRow({ d, iaById, onStatutChange }) {
  const owner = d.ia_id ? (iaById[d.ia_id]?.nom || '—') : 'Équipe (décision collective)'
  const cfg = DECISION_STATUTS.find(s => s.value === d.statut) || DECISION_STATUTS[0]
  return (
    <div style={{ background: '#fff', border: '1.5px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: d.ia_id ? '#4338CA' : '#B45309', marginBottom: 3 }}>{owner}</div>
          <div style={{ fontSize: 13, color: '#1F2430' }}>{d.texte}</div>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: cfg.color, background: cfg.color + '18', borderRadius: 6, padding: '3px 8px', flexShrink: 0, whiteSpace: 'nowrap' }}>{cfg.label}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {DECISION_STATUTS.map(s => (
          <button key={s.value} onClick={() => onStatutChange(d.id, s.value)}
            style={{
              padding: '5px 10px', borderRadius: 7, fontSize: 11, fontWeight: 700, cursor: 'pointer',
              border: '1.5px solid ' + s.color + (d.statut === s.value ? '' : '30'),
              background: d.statut === s.value ? s.color : '#fff',
              color: d.statut === s.value ? '#fff' : s.color,
            }}>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function AddDecisionForm({ pool, onAdd }) {
  const [type, setType] = useState('individuelle')
  const [iaId, setIaId] = useState('')
  const [texte, setTexte] = useState('')
  const [saving, setSaving] = useState(false)

  const canSubmit = texte.trim() && (type === 'collective' || iaId)

  const submit = async () => {
    if (!canSubmit || saving) return
    setSaving(true)
    await onAdd({ type, ia_id: type === 'individuelle' ? iaId : null, texte: texte.trim() })
    setTexte('')
    setIaId('')
    setSaving(false)
  }

  return (
    <div style={{ background: '#F9FAFB', border: '1.5px dashed #D1D5DB', borderRadius: 10, padding: 12, marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setType('individuelle')}
          style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1.5px solid #4338CA' + (type === 'individuelle' ? '' : '40'), background: type === 'individuelle' ? '#4338CA' : '#fff', color: type === 'individuelle' ? '#fff' : '#4338CA' }}>
          👤 Décision individuelle
        </button>
        <button onClick={() => { setType('collective'); setIaId('') }}
          style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1.5px solid #B45309' + (type === 'collective' ? '' : '40'), background: type === 'collective' ? '#B45309' : '#fff', color: type === 'collective' ? '#fff' : '#B45309' }}>
          👥 Décision d'équipe
        </button>
      </div>
      {type === 'individuelle' && (
        <select value={iaId} onChange={e => setIaId(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #D1D5DB', marginBottom: 8 }}>
          <option value="">Qui s'engage ?</option>
          {pool.map(ia => <option key={ia.id} value={ia.id}>{ia.nom}</option>)}
        </select>
      )}
      <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={2} placeholder="Ex : Nassim s'engage à faire 5 RDV cette semaine"
        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #D1D5DB', fontFamily: 'inherit', fontSize: 13, boxSizing: 'border-box', marginBottom: 8 }} />
      <button onClick={submit} disabled={!canSubmit || saving}
        style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: canSubmit ? '#1F2430' : '#D1D5DB', color: '#fff', fontWeight: 700, fontSize: 12, cursor: canSubmit ? 'pointer' : 'default' }}>
        {saving ? 'Enregistrement...' : '+ Ajouter la décision'}
      </button>
    </div>
  )
}

// ─────────────────────────────────────────────
// SYNTHÈSE ÉQUIPE (Commerce + Recrutement) — repris tel quel de l'ancien "Préparer la réunion" du
// Dashboard Manager (ModalReunion), juste déplacé ici en page normale plutôt qu'en modale.
// ─────────────────────────────────────────────
const Trend = ({ current, previous }) => {
  if (previous === undefined || previous === null) return null
  const diff = current - previous
  if (diff === 0) return <span style={{ fontSize: 11, color: '#888780' }}>—</span>
  const up = diff > 0
  return <span style={{ fontSize: 12, fontWeight: 700, color: up ? '#065F46' : '#991B1B' }}>{up ? '↑ +' : '↓ '}{diff}</span>
}

function SynthCard({ icon, label, value, previous, sublabel, color, bg, breakdown }) {
  const [open, setOpen] = useState(false)
  const hasBreakdown = breakdown && breakdown.length > 0
  const sorted = hasBreakdown ? [...breakdown].sort((a, b) => a.value - b.value) : []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => hasBreakdown && setOpen(o => !o)} style={{ padding: '14px 16px', cursor: hasBreakdown ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 16 }}>{icon}</span>
          <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>{label}</span>
          {hasBreakdown && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 12 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 10.5, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
        {sublabel && <div style={{ fontSize: 10.5, color, opacity: 0.7, marginTop: 5 }}>{sublabel}</div>}
      </div>

      {open && hasBreakdown && (
        <div style={{ padding: '0 16px 14px' }}>
          <div style={{ borderTop: `1px solid ${color}25`, paddingTop: 10 }}>
            {sorted.map(m => {
              const hasExpected = m.expected !== undefined
              const missed = hasExpected && m.value === 0 && m.expected > 0
              const partial = hasExpected && m.value > 0 && m.value < m.expected
              const zero = !hasExpected && m.value === 0
              const bgRow = missed ? '#FEF2F2' : partial ? '#FFFBEB' : zero ? '#FEF2F2' : 'rgba(255,255,255,0.6)'
              const borderRow = missed ? '#FECACA' : partial ? '#FDE68A' : zero ? '#FECACA' : color + '25'
              const textRow = missed ? '#B91C1C' : partial ? '#92400E' : zero ? '#B91C1C' : color
              return (
                <div key={m.nom} style={{ padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: bgRow, border: `1.5px solid ${borderRow}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: textRow }}>{m.nom}</span>
                    <span style={{ fontSize: 12, fontWeight: 800, color: textRow }}>{m.value}</span>
                  </div>
                  {missed && <div style={{ fontSize: 10, color: textRow, opacity: 0.85, marginTop: 2 }}>avait annoncé {m.expected} prez en S-1, aucune réalisée</div>}
                  {partial && <div style={{ fontSize: 10, color: textRow, opacity: 0.85, marginTop: 2 }}>{m.value}/{m.expected} prez annoncées réalisées</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// Carte "Positionnements ITC — détail par collaborateur" : chaque ligne est un collaborateur ITC poussé
// cette semaine, avec son total et le détail de qui l'a poussé (nom de l'IA + nombre de fois).
function SynthCardPositionnementsItc({ value, previous, items }) {
  const [open, setOpen] = useState(false)
  const color = '#4338CA', bg = '#E0E7FF'
  const hasItems = items && items.length > 0

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => hasItems && setOpen(o => !o)} style={{ padding: '14px 16px', cursor: hasItems ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 16 }}>📤</span>
          <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Positionnements ITC — par collaborateur</span>
          {hasItems && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 12 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 10.5, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
      </div>

      {open && hasItems && (
        <div style={{ padding: '0 16px 14px' }}>
          <div style={{ borderTop: `1px solid ${color}25`, paddingTop: 10 }}>
            {items.map(m => (
              <div key={m.nom} style={{ padding: '7px 9px', marginBottom: 5, borderRadius: 7, background: 'rgba(255,255,255,0.6)', border: `1.5px solid ${color}25` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color }}>{m.nom}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color }}>{m.count}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                  {m.byIa.map(d => (
                    <span key={d.nom} style={{ fontSize: 10, fontWeight: 600, color, background: '#fff', border: `1px solid ${color}30`, borderRadius: 20, padding: '2px 8px' }}>
                      {d.nom} ({d.count})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Suivi des présentations réalisées (statut modifiable en direct) ────────────────────────────
const PRESENTATION_STATUTS = [
  { value: 'en_attente', label: 'En attente de retour', color: '#0369A1' },
  { value: 'signe',      label: 'Signé / Démarrage',    color: '#0F6E56' },
  { value: 'perdu',      label: 'Perdu',                color: '#9F1239' },
]

const PresentationStatutSelect = ({ value, onChange }) => {
  const cfg = PRESENTATION_STATUTS.find(s => s.value === value) || PRESENTATION_STATUTS[0]
  return (
    <select value={value || 'en_attente'} onChange={e => onChange(e.target.value)}
      style={{ padding: '4px 8px', borderRadius: 7, border: `1.5px solid ${cfg.color}60`, background: cfg.color + '14', color: cfg.color, fontSize: 10.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', flexShrink: 0 }}>
      {PRESENTATION_STATUTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
  )
}

function SynthCardPresentationsDetail({ value, previous, sublabel, items, loading, onStatutChange }) {
  const [open, setOpen] = useState(false)
  const color = '#1E40AF', bg = '#DBEAFE'
  const details = items || []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => value > 0 && setOpen(o => !o)} style={{ padding: '14px 16px', cursor: value > 0 ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 16 }}>✅</span>
          <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Présentations réalisées</span>
          {value > 0 && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 12 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 10.5, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
        {sublabel && <div style={{ fontSize: 10.5, color, opacity: 0.7, marginTop: 5 }}>{sublabel}</div>}
      </div>

      {open && (
        <div style={{ padding: '0 16px 14px' }}>
          <div style={{ borderTop: `1px solid ${color}25`, paddingTop: 10 }}>
            {!loading && details.length < value && (
              <div style={{ fontSize: 10.5, color, opacity: 0.85, background: '#fff', border: `1px solid ${color}30`, borderRadius: 7, padding: '7px 9px', marginBottom: 8, lineHeight: 1.4 }}>
                ⚠️ {value} présentation{value > 1 ? 's' : ''} déclarée{value > 1 ? 's' : ''} cette semaine, mais seulement {details.length} avec le détail (nom du contact + client) rempli dans la saisie.
              </div>
            )}
            {loading ? (
              <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Chargement…</div>
            ) : details.length === 0 ? (
              <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun détail renseigné</div>
            ) : details.map(d => (
              <div key={d.id} style={{ padding: '8px 10px', marginBottom: 6, borderRadius: 8, background: 'rgba(255,255,255,0.7)', border: `1.5px solid ${color}25` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</div>
                  <PresentationStatutSelect value={d.statut_suivi} onChange={v => onStatutChange(d.id, v)} />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                  {d.client && <span style={{ fontSize: 10, color, opacity: 0.75 }}>🏢 {d.client}</span>}
                  {d.date && <span style={{ fontSize: 10, color, opacity: 0.75 }}>📅 {new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                  {d.ia?.nom && <span style={{ fontSize: 10, color, opacity: 0.75 }}>👤 {d.ia.nom}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function SynthCardPresentationsEnAttente({ selectedWeek, items, loading, onStatutChange }) {
  const [open, setOpen] = useState(false)
  const color = '#92400E', bg = '#FEF3C7'
  const enAttente = items || []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: '14px 16px', cursor: 'pointer' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 16 }}>🔮</span>
          <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Retours de prez en attente</span>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 12 }}></i>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{loading ? '…' : enAttente.length}</div>
        </div>
        <div style={{ fontSize: 10.5, color, opacity: 0.6, marginTop: 4 }}>À relancer · S{selectedWeek - 1} et S{selectedWeek}</div>
      </div>

      {open && (
        <div style={{ padding: '0 16px 14px' }}>
          <div style={{ borderTop: `1px solid ${color}25`, paddingTop: 10 }}>
            {loading ? (
              <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Chargement…</div>
            ) : enAttente.length === 0 ? (
              <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucune présentation en attente de retour</div>
            ) : enAttente.map(d => (
              <div key={d.id} style={{ padding: '8px 10px', marginBottom: 6, borderRadius: 8, background: 'rgba(255,255,255,0.7)', border: `1.5px solid ${color}25` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</div>
                  <PresentationStatutSelect value={d.statut_suivi} onChange={v => onStatutChange(d.id, v)} />
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                  {d.client && <span style={{ fontSize: 10, color, opacity: 0.75 }}>🏢 {d.client}</span>}
                  {d.date && <span style={{ fontSize: 10, color, opacity: 0.75 }}>📅 Présenté le {new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                  {d.semaine && <span style={{ fontSize: 10, color, opacity: 0.75 }}>S{d.semaine}</span>}
                  {d.ia?.nom && <span style={{ fontSize: 10, color, opacity: 0.75 }}>👤 {d.ia.nom}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// PAGE PRINCIPALE
// ─────────────────────────────────────────────
const PAGE_STYLE = `
.rp-root { background: #F3F4F7; border-radius: 18px; padding: 18px 18px 30px; }
.rp-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; flex-wrap: wrap; gap: 10px; }
.rp-title { font-size: 19px; font-weight: 800; color: #1F2430; display: flex; align-items: center; gap: 10px; }
.rp-title-icon { width: 38px; height: 38px; border-radius: 12px; background: linear-gradient(135deg,#6366F1,#4338CA); display: flex; align-items: center; justify-content: center; font-size: 18px; box-shadow: 0 3px 8px rgba(0,0,0,0.1); }
.rp-week-nav { display: flex; gap: 4px; align-items: center; background: #fff; border-radius: 10px; padding: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.07); }
.rp-week-nav button { width: 26px; height: 26px; border-radius: 7px; font-size: 13px; border: none; background: none; cursor: pointer; color: #4338CA; }
.rp-week-nav span { font-size: 12px; font-weight: 800; padding: 0 8px; color: #4338CA; }
.rp-section { background: #fff; border-radius: 18px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(20,20,43,0.06), 0 1px 2px rgba(20,20,43,0.04); }
.rp-section-title { font-size: 14px; font-weight: 800; color: #1F2430; margin-bottom: 14px; display: flex; align-items: center; gap: 8px; }
.rp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
@media (max-width: 900px) { .rp-grid { grid-template-columns: 1fr; } }
`

export default function ReunionPrep() {
  const semaineCourante = currentWeek()
  const annee = new Date().getFullYear()
  const [selectedWeek, setSelectedWeek] = useState(semaineCourante)

  const [iaList, setIaList] = useState([])
  const [roles, setRoles] = useState({})
  const [decisionsThis, setDecisionsThis] = useState([])
  const [decisionsPrev, setDecisionsPrev] = useState([])
  const [saisies, setSaisies] = useState([])
  const [positionnements, setPositionnements] = useState([])
  const [crReporting, setCrReporting] = useState([])
  const [crList, setCrList] = useState([])
  const [presentationsWindow, setPresentationsWindow] = useState([])
  const [presentationsLoading, setPresentationsLoading] = useState(true)
  const [loading, setLoading] = useState(true)

  // Équipe commerciale concernée par la rotation des rôles et les décisions — mêmes conventions que
  // le reste de l'appli (hors Anthony, hors compte technique "P1 of the week", hors CR, hors entité Sandra).
  useEffect(() => {
    const app = document.querySelector('.app')
    if (app) app.classList.add('wide')
    supabase.from('ia').select('*').order('nom').then(({ data }) => {
      const pool = (data || []).filter(ia => ia.nom !== 'Anthony' && ia.statut !== 'ancien' && ia.type !== 'cr' && ia.entite !== 'sandra' && !ia.nom.toLowerCase().includes('p1'))
      setIaList(pool)
    })
    return () => { if (app) app.classList.remove('wide') }
  }, [])

  const iaById = Object.fromEntries(iaList.map(ia => [ia.id, ia]))

  // Recrutement : liste des CR (même table/convention que PanneauRecrutement)
  useEffect(() => {
    let active = true
    supabase.from('ia').select('nom, entite').eq('type', 'cr').neq('statut', 'ancien').order('nom').then(({ data }) => {
      if (active) setCrList((data || []).filter(r => r.entite !== 'sandra').map(r => r.nom))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (iaList.length === 0) return
    let active = true
    const load = async () => {
      setLoading(true)
      setPresentationsLoading(true)
      const [{ data: roleRows }, { data: decThis }, { data: decPrev }, { data: allSaisies }, { data: pos }, { data: crRep }, { data: presWindow }] = await Promise.all([
        supabase.from('reunion_roles').select('*').eq('annee', annee).eq('semaine', selectedWeek),
        supabase.from('decisions_reunion').select('*').eq('annee', annee).eq('semaine', selectedWeek).order('created_at'),
        selectedWeek > 1
          ? supabase.from('decisions_reunion').select('*').eq('annee', annee).eq('semaine', selectedWeek - 1).order('created_at')
          : Promise.resolve({ data: [] }),
        supabase.from('saisies').select('*, ia(nom)').eq('annee', annee).in('semaine', [selectedWeek - 1, selectedWeek]),
        supabase.from('positionnements').select('*').eq('annee', annee).in('semaine', [selectedWeek - 1, selectedWeek]),
        supabase.from('cr_reporting').select('*').eq('annee', annee).in('semaine', [selectedWeek - 1, selectedWeek]),
        supabase.from('details_resultats').select('*, ia(nom)').eq('annee', annee).eq('type', 'presentation').in('semaine', [selectedWeek - 1, selectedWeek]).order('date'),
      ])
      if (!active) return

      // Rôles : complète automatiquement ceux qui manquent encore pour cette semaine (rotation),
      // en les enregistrant tout de suite pour qu'ils restent stables et réassignables ensuite.
      const existingRoles = {}
      ;(roleRows || []).forEach(r => { if (iaById[r.ia_id]) existingRoles[r.role] = iaById[r.ia_id] })
      const missing = ROLES.filter(r => !existingRoles[r.id])
      if (missing.length > 0) {
        const computed = computeRotation(iaList, selectedWeek)
        await Promise.all(missing.map(r => {
          if (!computed[r.id]) return null
          existingRoles[r.id] = computed[r.id]
          return supabase.from('reunion_roles').upsert({ annee, semaine: selectedWeek, role: r.id, ia_id: computed[r.id].id }, { onConflict: 'annee,semaine,role' })
        }))
      }
      if (!active) return
      setRoles(existingRoles)
      setDecisionsThis(decThis || [])
      setDecisionsPrev(decPrev || [])
      setSaisies(allSaisies || [])
      setPositionnements(pos || [])
      setCrReporting(crRep || [])
      setPresentationsWindow(presWindow || [])
      setPresentationsLoading(false)
      setLoading(false)
    }
    load()
    return () => { active = false }
  }, [selectedWeek, iaList])

  const reassignRole = async (roleId, ia) => {
    setRoles(r => ({ ...r, [roleId]: ia }))
    await supabase.from('reunion_roles').upsert({ annee, semaine: selectedWeek, role: roleId, ia_id: ia.id }, { onConflict: 'annee,semaine,role' })
  }

  const addDecision = async ({ type, ia_id, texte }) => {
    const { data } = await supabase.from('decisions_reunion').insert({ annee, semaine: selectedWeek, type, ia_id, texte, statut: 'en_attente' }).select().single()
    if (data) setDecisionsThis(ds => [...ds, data])
  }

  const updateDecisionStatut = async (id, statut, isPrev) => {
    await supabase.from('decisions_reunion').update({ statut }).eq('id', id)
    const updater = ds => ds.map(d => (d.id === id ? { ...d, statut } : d))
    if (isPrev) setDecisionsPrev(updater)
    else setDecisionsThis(updater)
  }

  const updatePresentationStatut = async (id, statut_suivi) => {
    setPresentationsWindow(ps => ps.map(p => (p.id === id ? { ...p, statut_suivi } : p)))
    await supabase.from('details_resultats').update({ statut_suivi }).eq('id', id)
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 28 }}>⏳</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Chargement...</div>
    </div>
  )

  // ── Synthèse Commerce (sur la semaine affichée, vs S-1) ──
  const weekData = saisies.filter(s => s.semaine === selectedWeek)
  const prevData = saisies.filter(s => s.semaine === selectedWeek - 1)
  const sum = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)
  const pipe = (data) => sum(data, 'besoins_sans_solution') + sum(data, 'attente_retour') + sum(data, 'attente_retour_prez')
  const byIa = (key) => iaList.map(ia => ({ nom: ia.nom, value: sum(weekData.filter(s => s.ia_id === ia.id), key) }))
  const pipeByIa = iaList.map(ia => ({ nom: ia.nom, value: pipe(weekData.filter(s => s.ia_id === ia.id)) }))

  const rdv = sum(weekData, 'total_rdv')
  const rdvPrev = sum(prevData, 'total_rdv')
  const signatures = sum(weekData, 'signatures')
  const signaturesPrev = sum(prevData, 'signatures')
  const prezRealisees = sum(weekData, 'presentations')
  const prezRealiseesPrev = sum(prevData, 'presentations')
  const prezAnnonceesSemPrec = sum(prevData, 'presentations_a_monter')
  const pipeActuel = pipe(weekData)
  const pipePrec = pipe(prevData)
  const prezAMonterCetteSemaine = sum(weekData, 'presentations_a_monter')
  const prezAMonterPrec = sum(prevData, 'presentations_a_monter')

  const weekPositionnements = positionnements.filter(x => x.semaine === selectedWeek)
  const prevPositionnements = positionnements.filter(x => x.semaine === selectedWeek - 1)
  const positionnementsByIa = iaList.map(ia => ({ nom: ia.nom, value: weekPositionnements.filter(x => x.ia_id === ia.id).length }))
  const positionnementsByItc = Object.values(
    weekPositionnements.reduce((acc, x) => {
      const nom = (x.collaborateur_itc || '').trim() || '(non renseigné)'
      if (!acc[nom]) acc[nom] = { nom, count: 0, byIaCounts: {} }
      acc[nom].count += 1
      const iaNom = iaList.find(ia => ia.id === x.ia_id)?.nom || '—'
      acc[nom].byIaCounts[iaNom] = (acc[nom].byIaCounts[iaNom] || 0) + 1
      return acc
    }, {})
  )
    .map(x => ({ nom: x.nom, count: x.count, byIa: Object.entries(x.byIaCounts).map(([nom, count]) => ({ nom, count })).sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.count - a.count)

  // ── Synthèse Recrutement ──
  const crWeekData = crReporting.filter(r => r.semaine === selectedWeek)
  const crPrevData = crReporting.filter(r => r.semaine === selectedWeek - 1)
  const sumCr = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)
  const byCr = (key) => crList.map(cr => ({ nom: cr, value: sumCr(crWeekData.filter(r => r.cr_nom === cr), key) }))

  const entretiens = sumCr(crWeekData, 'nb_entretiens')
  const entretiensPrev = sumCr(crPrevData, 'nb_entretiens')
  const candidatsValides = sumCr(crWeekData, 'nb_candidats_valides')
  const candidatsValidesPrev = sumCr(crPrevData, 'nb_candidats_valides')
  const cvEnvoyes = sumCr(crWeekData, 'nb_cv_envoyes')
  const cvEnvoyesPrev = sumCr(crPrevData, 'nb_cv_envoyes')
  const presentationsCr = sumCr(crWeekData, 'nb_presentations')
  const presentationsCrPrev = sumCr(crPrevData, 'nb_presentations')
  const signaturesCr = sumCr(crWeekData, 'nb_signatures')
  const signaturesCrPrev = sumCr(crPrevData, 'nb_signatures')

  return (
    <div className="rp-root">
      <style>{PAGE_STYLE}</style>

      <div className="rp-header">
        <div className="rp-title"><span className="rp-title-icon">🗓</span>Préparer la réunion</div>
        <div className="rp-week-nav">
          <button onClick={() => setSelectedWeek(w => Math.max(1, w - 1))}>‹</button>
          <span>Semaine {selectedWeek}</span>
          <button onClick={() => setSelectedWeek(w => Math.min(semaineCourante, w + 1))} disabled={selectedWeek === semaineCourante} style={{ opacity: selectedWeek === semaineCourante ? 0.4 : 1 }}>›</button>
        </div>
      </div>

      {/* Rôles de la semaine */}
      <div className="rp-section">
        <div className="rp-section-title">🎭 Rôles de la semaine — rotation automatique, modifiable</div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {ROLES.map(role => (
            <RoleCard key={role.id} role={role} assigned={roles[role.id]} pool={iaList} onChange={reassignRole} />
          ))}
        </div>
      </div>

      {/* Décisions de cette semaine */}
      <div className="rp-section">
        <div className="rp-section-title">📝 Décisions de la semaine (S{selectedWeek})</div>
        <AddDecisionForm pool={iaList} onAdd={addDecision} />
        {decisionsThis.length === 0 ? (
          <div style={{ textAlign: 'center', fontSize: 12, color: '#8A8D9B', padding: '10px 0', fontStyle: 'italic' }}>Aucune décision notée pour l'instant cette semaine.</div>
        ) : decisionsThis.map(d => (
          <DecisionRow key={d.id} d={d} iaById={iaById} onStatutChange={(id, s) => updateDecisionStatut(id, s, false)} />
        ))}
      </div>

      {/* Décisions de la semaine précédente — à vérifier */}
      {selectedWeek > 1 && (
        <div className="rp-section">
          <div className="rp-section-title">🔍 Décisions de S{selectedWeek - 1} — ont-elles été tenues ?</div>
          {decisionsPrev.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color: '#8A8D9B', padding: '10px 0', fontStyle: 'italic' }}>Aucune décision n'avait été notée la semaine précédente.</div>
          ) : decisionsPrev.map(d => (
            <DecisionRow key={d.id} d={d} iaById={iaById} onStatutChange={(id, s) => updateDecisionStatut(id, s, true)} />
          ))}
        </div>
      )}

      {/* Synthèse Commerce */}
      <div className="rp-section">
        <div className="rp-section-title">💼 Synthèse Commerce — S{selectedWeek}</div>
        <div className="rp-grid">
          <SynthCard icon="📅" label="RDV réalisés" value={rdv} previous={rdvPrev} color="#6D28D9" bg="#EDE9FE" breakdown={byIa('total_rdv')} />
          <SynthCard icon="🎉" label="Signatures" value={signatures} previous={signaturesPrev} color="#9D174D" bg="#FCE7F3" breakdown={byIa('signatures')} />
          <SynthCardPresentationsDetail value={prezRealisees} previous={prezRealiseesPrev}
            sublabel={`Annoncées en S${selectedWeek - 1} : ${prezAnnonceesSemPrec} · ${prezAnnonceesSemPrec > 0 ? Math.round((prezRealisees / prezAnnonceesSemPrec) * 100) + '% réalisé' : 'aucune annonce'}`}
            items={presentationsWindow.filter(p => p.semaine === selectedWeek)} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
          <SynthCard icon="🔀" label="Pipe équipe" value={pipeActuel} previous={pipePrec} color="#854D0E" bg="#FEF9C3" breakdown={pipeByIa} />
          <SynthCard icon="📋" label={`Prez à monter annoncées (S${selectedWeek})`} value={prezAMonterCetteSemaine} previous={prezAMonterPrec}
            sublabel="Objectif de présentations pour la suite" color="#374151" bg="#F3F4F6" breakdown={byIa('presentations_a_monter')} />
          <SynthCard icon="📤" label="Positionnements ITC" value={weekPositionnements.length} previous={prevPositionnements.length} color="#4338CA" bg="#E0E7FF" breakdown={positionnementsByIa} />
          <SynthCardPositionnementsItc value={weekPositionnements.length} previous={prevPositionnements.length} items={positionnementsByItc} />
          <SynthCardPresentationsEnAttente selectedWeek={selectedWeek}
            items={presentationsWindow.filter(p => p.statut_suivi === 'en_attente')} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
        </div>
      </div>

      {/* Synthèse Recrutement */}
      <div className="rp-section">
        <div className="rp-section-title">👥 Synthèse Recrutement — S{selectedWeek}</div>
        <div className="rp-grid">
          <SynthCard icon="🗣" label="Entretiens" value={entretiens} previous={entretiensPrev} color="#534AB7" bg="#EEEDFE" breakdown={byCr('nb_entretiens')} />
          <SynthCard icon="✔️" label="Candidats validés" value={candidatsValides} previous={candidatsValidesPrev} color="#085041" bg="#E1F5EE" breakdown={byCr('nb_candidats_valides')} />
          <SynthCard icon="📤" label="CV envoyés" value={cvEnvoyes} previous={cvEnvoyesPrev} color="#0C447C" bg="#E6F1FB" breakdown={byCr('nb_cv_envoyes')} />
          <SynthCard icon="✅" label="Présentations" value={presentationsCr} previous={presentationsCrPrev} color="#633806" bg="#FAEEDA" breakdown={byCr('nb_presentations')} />
          <SynthCard icon="🎉" label="Signatures" value={signaturesCr} previous={signaturesCrPrev} color="#72243E" bg="#FBEAF0" breakdown={byCr('nb_signatures')} />
        </div>
      </div>
    </div>
  )
}
