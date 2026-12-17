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
  { id: 'animateur',     label: 'Animateur',     icon: '🎤', desc: "Fait avancer l'ordre du jour et distribue la parole", grad: ['#A78BFA', '#6D28D9'] },
  { id: 'timekeeper',    label: 'Timekeeper',    icon: '⏱️', desc: 'Veille au temps imparti à chaque point', grad: ['#FBBF24', '#B45309'] },
  { id: 'push_decision', label: 'Push décision', icon: '📝', desc: 'Note les décisions prises en réunion et vérifie la semaine suivante si elles ont été tenues', grad: ['#34D399', '#0F6E56'] },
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
    <div className="rp-role-card">
      <div className="rp-role-head">
        <div className="rp-role-icon" style={{ background: `linear-gradient(135deg, ${role.grad[0]}, ${role.grad[1]})` }}>{role.icon}</div>
        <div style={{ minWidth: 0 }}>
          <div className="rp-role-label">{role.label}</div>
          <div className="rp-role-desc">{role.desc}</div>
        </div>
      </div>
      <select
        value={assigned?.id || ''}
        onChange={e => {
          const ia = pool.find(p => String(p.id) === e.target.value)
          if (ia) onChange(role.id, ia)
        }}
        className="rp-role-select">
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

function DecisionRow({ d, iaById, onStatutChange, onDelete }) {
  const owner = d.ia_id ? (iaById[d.ia_id]?.nom || '—') : 'Équipe (décision collective)'
  const cfg = DECISION_STATUTS.find(s => s.value === d.statut) || DECISION_STATUTS[0]
  return (
    <div className="rp-decision-row">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="rp-decision-owner" style={{ color: d.ia_id ? '#4338CA' : '#B45309' }}>{owner}</div>
          <div className="rp-decision-text">{d.texte}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <span className="rp-decision-badge" style={{ color: cfg.color, background: cfg.color + '18' }}>{cfg.label}</span>
          <button onClick={() => onDelete(d.id)} className="rp-decision-delete" title="Supprimer cette décision">
            <i className="ti ti-trash" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {DECISION_STATUTS.map(s => (
          <button key={s.value} onClick={() => onStatutChange(d.id, s.value)}
            className="rp-decision-statut-btn"
            style={{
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
    <div className="rp-add-form">
      <div className="rp-segment">
        <button className={`rp-segment-btn ${type === 'individuelle' ? 'active' : ''}`} onClick={() => setType('individuelle')}>
          👤 Décision individuelle
        </button>
        <button className={`rp-segment-btn ${type === 'collective' ? 'active' : ''}`} onClick={() => { setType('collective'); setIaId('') }}>
          👥 Décision d'équipe
        </button>
      </div>
      {type === 'individuelle' && (
        <select value={iaId} onChange={e => setIaId(e.target.value)} className="rp-form-input" style={{ marginBottom: 8 }}>
          <option value="">Qui s'engage ?</option>
          {pool.map(ia => <option key={ia.id} value={ia.id}>{ia.nom}</option>)}
        </select>
      )}
      <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={2} placeholder="Ex : Nassim s'engage à faire 5 RDV cette semaine"
        className="rp-form-input" style={{ fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 8, resize: 'vertical' }} />
      <button onClick={submit} disabled={!canSubmit || saving} className="rp-submit-btn" style={{ background: canSubmit ? '#1F2430' : '#D1D5DB', cursor: canSubmit ? 'pointer' : 'default' }}>
        {saving ? 'Enregistrement...' : '+ Ajouter la décision'}
      </button>
    </div>
  )
}

// ─────────────────────────────────────────────
// SYNTHÈSE ÉQUIPE (Commerce + Recrutement) — mêmes données que l'ancien "Préparer la réunion" du
// Dashboard Manager (ModalReunion), présentées ici en tuiles blanches sobres (icône teintée + valeur
// neutre) plutôt qu'en blocs pleine couleur — demande d'Antho, plus "pro / Apple-like".
// ─────────────────────────────────────────────
const Trend = ({ current, previous }) => {
  if (previous === undefined || previous === null) return null
  const diff = current - previous
  if (diff === 0) return <span style={{ fontSize: 11, color: '#9CA3AF' }}>—</span>
  const up = diff > 0
  return <span style={{ fontSize: 12, fontWeight: 700, color: up ? '#0F6E56' : '#9F1239' }}>{up ? '↑ +' : '↓ '}{diff}</span>
}

function SynthCard({ icon, label, value, previous, sublabel, color, breakdown }) {
  const [open, setOpen] = useState(false)
  const hasBreakdown = breakdown && breakdown.length > 0
  const sorted = hasBreakdown ? [...breakdown].sort((a, b) => a.value - b.value) : []

  return (
    <div className="rp-tile">
      <div onClick={() => hasBreakdown && setOpen(o => !o)} style={{ cursor: hasBreakdown ? 'pointer' : 'default' }}>
        <div className="rp-tile-head">
          <div className="rp-tile-icon" style={{ background: color + '14' }}>{icon}</div>
          <div className="rp-tile-label">{label}</div>
          {hasBreakdown && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color: '#9CA3AF', fontSize: 12 }}></i>}
        </div>
        <div className="rp-tile-value-row">
          <div className="rp-tile-value">{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div className="rp-tile-sub">Semaine précédente : {previous}</div>}
        {sublabel && <div className="rp-tile-sub">{sublabel}</div>}
      </div>

      {open && hasBreakdown && (
        <div className="rp-tile-detail">
          {sorted.map(m => {
            const hasExpected = m.expected !== undefined
            const missed = hasExpected && m.value === 0 && m.expected > 0
            const partial = hasExpected && m.value > 0 && m.value < m.expected
            const zero = !hasExpected && m.value === 0
            const bgRow = missed || zero ? '#FEF2F2' : partial ? '#FFFBEB' : '#F9FAFB'
            const borderRow = missed || zero ? '#FECACA' : partial ? '#FDE68A' : '#EEEFF3'
            const textRow = missed || zero ? '#B91C1C' : partial ? '#92400E' : '#374151'
            return (
              <div key={m.nom} className="rp-tile-detail-row" style={{ background: bgRow, border: `1px solid ${borderRow}` }}>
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
      )}
    </div>
  )
}

// Carte "Positionnements ITC — détail par collaborateur" : chaque ligne est un collaborateur ITC poussé
// cette semaine, avec son total et le détail de qui l'a poussé (nom de l'IA + nombre de fois).
function SynthCardPositionnementsItc({ value, previous, items }) {
  const [open, setOpen] = useState(false)
  const color = '#4338CA'
  const hasItems = items && items.length > 0

  return (
    <div className="rp-tile">
      <div onClick={() => hasItems && setOpen(o => !o)} style={{ cursor: hasItems ? 'pointer' : 'default' }}>
        <div className="rp-tile-head">
          <div className="rp-tile-icon" style={{ background: color + '14' }}>📤</div>
          <div className="rp-tile-label">Positionnements ITC — par collaborateur</div>
          {hasItems && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color: '#9CA3AF', fontSize: 12 }}></i>}
        </div>
        <div className="rp-tile-value-row">
          <div className="rp-tile-value">{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div className="rp-tile-sub">Semaine précédente : {previous}</div>}
      </div>

      {open && hasItems && (
        <div className="rp-tile-detail">
          {items.map(m => (
            <div key={m.nom} className="rp-tile-detail-row" style={{ background: '#F9FAFB', border: '1px solid #EEEFF3' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#1F2430' }}>{m.nom}</span>
                <span style={{ fontSize: 12, fontWeight: 800, color: '#1F2430' }}>{m.count}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
                {m.byIa.map(d => (
                  <span key={d.nom} className="rp-pill">{d.nom} ({d.count})</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Suivi des présentations réalisées (statut modifiable en direct) ────────────────────────────
const PRESENTATION_STATUTS = [
  { value: 'en_attente', label: 'En attente de retour', color: '#0369A1' },
  { value: 'en_cours',   label: 'En cours (2e tour, négo…)', color: '#7C3AED' },
  { value: 'signe',      label: 'Signé / Démarrage',    color: '#0F6E56' },
  { value: 'perdu',      label: 'Mort / perdu',         color: '#9F1239' },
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
  const color = '#1E40AF'
  const details = items || []

  return (
    <div className="rp-tile">
      <div onClick={() => value > 0 && setOpen(o => !o)} style={{ cursor: value > 0 ? 'pointer' : 'default' }}>
        <div className="rp-tile-head">
          <div className="rp-tile-icon" style={{ background: color + '14' }}>✅</div>
          <div className="rp-tile-label">Présentations réalisées</div>
          {value > 0 && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color: '#9CA3AF', fontSize: 12 }}></i>}
        </div>
        <div className="rp-tile-value-row">
          <div className="rp-tile-value">{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div className="rp-tile-sub">Semaine précédente : {previous}</div>}
        {sublabel && <div className="rp-tile-sub">{sublabel}</div>}
      </div>

      {open && (
        <div className="rp-tile-detail">
          {!loading && details.length < value && (
            <div className="rp-tile-warning">⚠️ {value} présentation{value > 1 ? 's' : ''} déclarée{value > 1 ? 's' : ''} cette semaine, mais seulement {details.length} avec le détail (nom du contact + client) rempli dans la saisie.</div>
          )}
          {loading ? (
            <div className="rp-tile-empty">Chargement…</div>
          ) : details.length === 0 ? (
            <div className="rp-tile-empty">Aucun détail renseigné</div>
          ) : details.map(d => (
            <div key={d.id} className="rp-tile-detail-row" style={{ background: '#F9FAFB', border: '1px solid #EEEFF3' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1F2430', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</div>
                <PresentationStatutSelect value={d.statut_suivi} onChange={v => onStatutChange(d.id, v)} />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                {d.client && <span className="rp-tile-detail-meta">🏢 {d.client}</span>}
                {d.date && <span className="rp-tile-detail-meta">📅 {new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                {d.ia?.nom && <span className="rp-tile-detail-meta">👤 {d.ia.nom}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function SynthCardPresentationsEnAttente({ selectedWeek, items, loading, onStatutChange }) {
  const [open, setOpen] = useState(false)
  const color = '#92400E'
  const enAttente = items || []

  return (
    <div className="rp-tile">
      <div onClick={() => setOpen(o => !o)} style={{ cursor: 'pointer' }}>
        <div className="rp-tile-head">
          <div className="rp-tile-icon" style={{ background: color + '14' }}>🔮</div>
          <div className="rp-tile-label">Retours de prez en attente</div>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color: '#9CA3AF', fontSize: 12 }}></i>
        </div>
        <div className="rp-tile-value-row">
          <div className="rp-tile-value">{loading ? '…' : enAttente.length}</div>
        </div>
        <div className="rp-tile-sub">À relancer · S{selectedWeek - 1} et S{selectedWeek}</div>
      </div>

      {open && (
        <div className="rp-tile-detail">
          {loading ? (
            <div className="rp-tile-empty">Chargement…</div>
          ) : enAttente.length === 0 ? (
            <div className="rp-tile-empty">Aucune présentation en attente de retour</div>
          ) : enAttente.map(d => (
            <div key={d.id} className="rp-tile-detail-row" style={{ background: '#F9FAFB', border: '1px solid #EEEFF3' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1F2430', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</div>
                <PresentationStatutSelect value={d.statut_suivi} onChange={v => onStatutChange(d.id, v)} />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                {d.client && <span className="rp-tile-detail-meta">🏢 {d.client}</span>}
                {d.date && <span className="rp-tile-detail-meta">📅 Présenté le {new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                {d.semaine && <span className="rp-tile-detail-meta">S{d.semaine}</span>}
                {d.ia?.nom && <span className="rp-tile-detail-meta">👤 {d.ia.nom}</span>}
              </div>
            </div>
          ))}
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

.rp-section { background: #EAEBEF; border-radius: 18px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(20,20,43,0.06), 0 1px 2px rgba(20,20,43,0.04); }
.rp-section-title { font-size: 14px; font-weight: 800; color: #1F2430; margin-bottom: 16px; display: flex; align-items: center; gap: 10px; }
.rp-section-icon { width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 15px; box-shadow: 0 3px 8px rgba(0,0,0,0.08); flex-shrink: 0; }

/* Rôles */
.rp-role-card { background: #fff; border: 2px solid #1F2430; border-radius: 14px; padding: 16px 18px; flex: 1 1 220px; }
.rp-role-head { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.rp-role-icon { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
.rp-role-label { font-size: 13px; font-weight: 800; color: #1F2430; margin-bottom: 3px; }
.rp-role-desc { font-size: 11px; color: #8A8D9B; line-height: 1.4; }
.rp-role-select { width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid #E5E7EB; background: #F9FAFB; color: #1F2430; font-weight: 700; font-size: 13px; cursor: pointer; }

/* Tuiles de synthèse */
.rp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
@media (max-width: 900px) { .rp-grid { grid-template-columns: 1fr; } }
.rp-tile { background: #fff; border: 2px solid #1F2430; border-radius: 14px; padding: 16px 16px 14px; }
.rp-tile-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.rp-tile-icon { width: 32px; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0; }
.rp-tile-label { font-size: 11px; font-weight: 800; color: #1F2430; text-transform: uppercase; letter-spacing: 0.3px; flex: 1; }
.rp-tile-value-row { display: flex; align-items: flex-end; gap: 10px; }
.rp-tile-value { font-size: 25px; font-weight: 800; color: #1F2430; letter-spacing: -0.5px; line-height: 1; }
.rp-tile-sub { font-size: 10.5px; color: #9CA3AF; margin-top: 5px; }
.rp-tile-detail { border-top: 1px solid #F0F0F3; margin-top: 12px; padding-top: 10px; }
.rp-tile-detail-row { padding: 7px 9px; margin-bottom: 5px; border-radius: 8px; }
.rp-tile-detail-meta { font-size: 10px; color: #9CA3AF; }
.rp-tile-warning { font-size: 10.5px; color: #92400E; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 7px 9px; margin-bottom: 8px; line-height: 1.4; }
.rp-tile-empty { text-align: center; font-size: 12px; color: #9CA3AF; padding: 6px 0; font-style: italic; }
.rp-pill { font-size: 10px; font-weight: 600; color: #4B5563; background: #fff; border: 1px solid #E5E7EB; border-radius: 20px; padding: 2px 8px; }

/* Décisions */
.rp-add-form { background: #F9FAFB; border: 2px solid #1F2430; border-radius: 12px; padding: 14px; margin-bottom: 14px; }
.rp-segment { display: inline-flex; background: #F0F1F4; border-radius: 9px; padding: 3px; gap: 2px; margin-bottom: 10px; }
.rp-segment-btn { padding: 6px 14px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; border: none; background: none; color: #6B7280; }
.rp-segment-btn.active { background: #fff; color: #1F2430; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
.rp-form-input { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid #E5E7EB; font-size: 13px; }
.rp-submit-btn { padding: 8px 16px; border-radius: 8px; border: none; color: #fff; font-weight: 700; font-size: 12px; }
.rp-decision-row { background: #fff; border: 2px solid #1F2430; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; }
.rp-decision-owner { font-size: 11px; font-weight: 700; margin-bottom: 3px; }
.rp-decision-text { font-size: 13px; color: #1F2430; }
.rp-decision-badge { font-size: 10px; font-weight: 700; border-radius: 6px; padding: 3px 8px; flex-shrink: 0; white-space: nowrap; }
.rp-decision-delete { width: 26px; height: 26px; border-radius: 7px; border: none; background: #F3F4F6; color: #9CA3AF; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0; }
.rp-decision-delete:hover { background: #FEE2E2; color: #B91C1C; }
.rp-decision-statut-btn { padding: 5px 10px; border-radius: 7px; font-size: 11px; font-weight: 700; cursor: pointer; }
.rp-empty { text-align: center; font-size: 12px; color: #9CA3AF; padding: 10px 0; font-style: italic; }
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

  // Suppression d'une décision (ex: entrée de test) — demande d'Antho, après avoir testé avec une
  // fausse décision ("Karim" / "test") qu'il ne pouvait pas retirer.
  const deleteDecision = async (id, isPrev) => {
    await supabase.from('decisions_reunion').delete().eq('id', id)
    if (isPrev) setDecisionsPrev(ds => ds.filter(d => d.id !== id))
    else setDecisionsThis(ds => ds.filter(d => d.id !== id))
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
        <div className="rp-section-title">
          <span className="rp-section-icon" style={{ background: 'linear-gradient(135deg,#818CF8,#4338CA)' }}>🎭</span>
          Rôles de la semaine — rotation automatique, modifiable
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {ROLES.map(role => (
            <RoleCard key={role.id} role={role} assigned={roles[role.id]} pool={iaList} onChange={reassignRole} />
          ))}
        </div>
      </div>

      {/* Synthèse Commerce */}
      <div className="rp-section">
        <div className="rp-section-title">
          <span className="rp-section-icon" style={{ background: 'linear-gradient(135deg,#8B5CF6,#6D28D9)' }}>💼</span>
          Synthèse Commerce — S{selectedWeek}
        </div>
        <div className="rp-grid">
          <SynthCard icon="📅" label="RDV réalisés" value={rdv} previous={rdvPrev} color="#6D28D9" breakdown={byIa('total_rdv')} />
          <SynthCard icon="🎉" label="Signatures" value={signatures} previous={signaturesPrev} color="#9D174D" breakdown={byIa('signatures')} />
          <SynthCardPresentationsDetail value={prezRealisees} previous={prezRealiseesPrev}
            sublabel={`Annoncées en S${selectedWeek - 1} : ${prezAnnonceesSemPrec} · ${prezAnnonceesSemPrec > 0 ? Math.round((prezRealisees / prezAnnonceesSemPrec) * 100) + '% réalisé' : 'aucune annonce'}`}
            items={presentationsWindow.filter(p => p.semaine === selectedWeek)} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
          <SynthCard icon="🔀" label="Pipe équipe" value={pipeActuel} previous={pipePrec} color="#854D0E" breakdown={pipeByIa} />
          <SynthCard icon="📋" label={`Prez à monter annoncées (S${selectedWeek})`} value={prezAMonterCetteSemaine} previous={prezAMonterPrec}
            sublabel="Objectif de présentations pour la suite" color="#374151" breakdown={byIa('presentations_a_monter')} />
          <SynthCard icon="📤" label="Positionnements ITC" value={weekPositionnements.length} previous={prevPositionnements.length} color="#4338CA" breakdown={positionnementsByIa} />
          <SynthCardPositionnementsItc value={weekPositionnements.length} previous={prevPositionnements.length} items={positionnementsByItc} />
          <SynthCardPresentationsEnAttente selectedWeek={selectedWeek}
            items={presentationsWindow.filter(p => !p.statut_suivi || p.statut_suivi === 'en_attente' || p.statut_suivi === 'en_cours')} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
        </div>
      </div>

      {/* Synthèse Recrutement */}
      <div className="rp-section">
        <div className="rp-section-title">
          <span className="rp-section-icon" style={{ background: 'linear-gradient(135deg,#34D399,#0F6E56)' }}>👥</span>
          Synthèse Recrutement — S{selectedWeek}
        </div>
        <div className="rp-grid">
          <SynthCard icon="🗣" label="Entretiens" value={entretiens} previous={entretiensPrev} color="#534AB7" breakdown={byCr('nb_entretiens')} />
          <SynthCard icon="✔️" label="Candidats validés" value={candidatsValides} previous={candidatsValidesPrev} color="#085041" breakdown={byCr('nb_candidats_valides')} />
          <SynthCard icon="📤" label="CV envoyés" value={cvEnvoyes} previous={cvEnvoyesPrev} color="#0C447C" breakdown={byCr('nb_cv_envoyes')} />
          <SynthCard icon="✅" label="Présentations" value={presentationsCr} previous={presentationsCrPrev} color="#633806" breakdown={byCr('nb_presentations')} />
          <SynthCard icon="🎉" label="Signatures" value={signaturesCr} previous={signaturesCrPrev} color="#72243E" breakdown={byCr('nb_signatures')} />
        </div>
      </div>

      {/* Décisions de cette semaine */}
      <div className="rp-section">
        <div className="rp-section-title">
          <span className="rp-section-icon" style={{ background: 'linear-gradient(135deg,#22D3EE,#0E7490)' }}>📝</span>
          Décisions de la semaine (S{selectedWeek})
        </div>
        <AddDecisionForm pool={iaList} onAdd={addDecision} />
        {decisionsThis.length === 0 ? (
          <div className="rp-empty">Aucune décision notée pour l'instant cette semaine.</div>
        ) : decisionsThis.map(d => (
          <DecisionRow key={d.id} d={d} iaById={iaById} onStatutChange={(id, s) => updateDecisionStatut(id, s, false)} onDelete={id => deleteDecision(id, false)} />
        ))}
      </div>

      {/* Décisions de la semaine précédente — à vérifier */}
      {selectedWeek > 1 && (
        <div className="rp-section">
          <div className="rp-section-title">
            <span className="rp-section-icon" style={{ background: 'linear-gradient(135deg,#94A3B8,#475569)' }}>🔍</span>
            Décisions de S{selectedWeek - 1} — ont-elles été tenues ?
          </div>
          {decisionsPrev.length === 0 ? (
            <div className="rp-empty">Aucune décision n'avait été notée la semaine précédente.</div>
          ) : decisionsPrev.map(d => (
            <DecisionRow key={d.id} d={d} iaById={iaById} onStatutChange={(id, s) => updateDecisionStatut(id, s, true)} onDelete={id => deleteDecision(id, true)} />
          ))}
        </div>
      )}
    </div>
  )
}
