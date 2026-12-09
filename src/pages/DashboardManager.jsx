import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../supabase'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

// ─────────────────────────────────────────────
// SHARED UTILS
// ─────────────────────────────────────────────
const currentWeek = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7)
}


const AVATAR_COLORS = [
  ['#EDE9FE','#6D28D9'],['#D1FAE5','#065F46'],['#FEF3C7','#92400E'],
  ['#FCE7F3','#9D174D'],['#DBEAFE','#1E40AF'],['#DCFCE7','#166534'],
  ['#F3F4F6','#374151'],['#FFE4E6','#9F1239'],['#E0F2FE','#0369A1'],
  ['#FEF9C3','#854D0E'],
]

const CR_COLORS = [
  ['#EEEDFE','#534AB7'],['#E1F5EE','#085041'],['#FAEEDA','#633806'],
  ['#FBEAF0','#72243E'],['#E6F1FB','#0C447C'],
]

// ─────────────────────────────────────────────
// SHARED COMPONENTS
// ─────────────────────────────────────────────
const Trend = ({ current, previous }) => {
  if (previous === undefined || previous === null) return null
  const diff = current - previous
  if (diff === 0) return <span style={{ fontSize: 11, color: '#888780' }}>—</span>
  const up = diff > 0
  return <span style={{ fontSize: 12, fontWeight: 700, color: up ? '#065F46' : '#991B1B' }}>{up ? '↑ +' : '↓ '}{diff}</span>
}

const KpiCard = ({ label, value, color, bg, previous }) => (
  <div style={{ background: bg || color + '12', borderRadius: 10, padding: '10px 12px' }}>
    <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
      <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
      <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
    </div>
    {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
  </div>
)

const KpiCardDetail = ({ label, value, color, bg, previous, type, semaine, annee, iaId, allYear = false, expected, expectedLabel, scopedIds = null }) => {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => { setLoaded(false); setOpen(false); setDetails([]) }, [semaine, iaId])

  const handleClick = async () => {
    if (value === 0) return
    if (!loaded) {
      let query = supabase.from('details_resultats').select('*, ia(nom)').eq('annee', annee).eq('type', type).order('date')
      if (iaId) query = query.eq('ia_id', iaId)
      if (!allYear && semaine) query = query.eq('semaine', semaine)
      const { data } = await query
      setDetails(scopedIds ? (data || []).filter(d => scopedIds.has(d.ia_id)) : (data || []))
      setLoaded(true)
    }
    setOpen(o => !o)
  }

  return (
    <div>
      <div onClick={handleClick} style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
          {expected !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 1 }}>{expectedLabel || 'Attendu'} : {expected}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {details.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun détail renseigné</div>
          ) : details.map(d => (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: bg, borderRadius: 8, marginBottom: 5 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color }}>{d.nom_prenom || '—'}{d.ia?.nom && <span style={{ fontSize: 10, fontWeight: 400, opacity: 0.6 }}> · {d.ia.nom}</span>}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                  {d.client && <span style={{ fontSize: 10, color, opacity: 0.7 }}>🏢 {d.client}</span>}
                  {d.tjm && <span style={{ fontSize: 10, color, opacity: 0.7 }}>💰 {d.tjm}</span>}
                  {d.date_signature && <span style={{ fontSize: 10, color, opacity: 0.7 }}>✍️ Signé le {new Date(d.date_signature).toLocaleDateString('fr-FR')}</span>}
                  {d.date && <span style={{ fontSize: 10, color, opacity: 0.7 }}>📅 {type === 'signature' ? 'Démarrage envisagé ' : ''}{new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
const RDV_OBJET_LABELS = { prospect: 'Prospect', decouverte: 'Découverte', client: 'Client', presentation: 'Présentation' }
const RDV_PROG_OBJET_COLORS = { prospect: '#534AB7', decouverte: '#0F6E56', client: '#BA7517', presentation: '#993556' }

const RdvKpiCard = ({ value, previous, semaine, annee, iaId, iaList }) => {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState([])
  const [loaded, setLoaded] = useState(false)
  const color = '#6D28D9', bg = '#EDE9FE'

  useEffect(() => { setLoaded(false); setOpen(false); setDetails([]) }, [semaine, iaId])

  const handleClick = async () => {
    if (value === 0) return
    if (!loaded) {
      let query = supabase.from('rdv_details').select('*, ia(nom)').eq('annee', annee).eq('semaine', semaine).order('created_at')
      if (iaId) query = query.eq('ia_id', iaId)
      const { data } = await query
      setDetails(data || [])
      setLoaded(true)
    }
    setOpen(o => !o)
  }

  // Vue équipe (pas d'iaId) : répartition par IA (pour repérer les 0 d'un coup d'œil)
  // et par type de RDV, plutôt que la liste brute individuelle (réservée à Focus IA).
  const equipeView = !iaId && !!iaList
  const byIa = equipeView
    ? iaList
        .filter(ia => ia.nom !== 'Anthony' && !ia.nom.toLowerCase().includes('p1'))
        .map(ia => ({ id: ia.id, nom: ia.nom, count: details.filter(d => d.ia_id === ia.id).length }))
        .sort((a, b) => a.count - b.count)
    : []
  const byType = equipeView
    ? Object.entries(RDV_OBJET_LABELS)
        .map(([key, label]) => ({ key, label, count: details.filter(d => d.objet_meeting === key).length }))
        .filter(t => t.count > 0)
    : []

  return (
    <div>
      <div onClick={handleClick} style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>RDV</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {equipeView ? (
            <>
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: 6 }}>Par membre de l'équipe</div>
              {byIa.map(m => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: m.count === 0 ? '#FEF2F2' : '#fff', border: `1.5px solid ${m.count === 0 ? '#FECACA' : '#DDD6FE'}` }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: m.count === 0 ? '#B91C1C' : '#4C1D95' }}>{m.nom}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: m.count === 0 ? '#B91C1C' : '#6D28D9' }}>{m.count}</span>
                </div>
              ))}

              {byType.length > 0 && (
                <>
                  <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', margin: '10px 0 6px' }}>Par type de RDV</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {byType.map(t => (
                      <span key={t.key} style={{ fontSize: 11, fontWeight: 700, color: '#4C1D95', background: '#EDE9FE', borderRadius: 6, padding: '4px 9px' }}>{t.label} · {t.count}</span>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : details.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun détail renseigné</div>
          ) : details.map(r => (
            <div key={r.id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1.5px solid #C4B5FD' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#4C1D95' }}>{r.client || '—'}</div>
                <span style={{ fontSize: 9, fontWeight: 700, color: '#4C1D95', background: '#EDE9FE', borderRadius: 5, padding: '1px 6px', flexShrink: 0 }}>{RDV_OBJET_LABELS[r.objet_meeting] || r.objet_meeting}</span>
              </div>
              <div style={{ fontSize: 11, color: '#6D28D9', marginTop: 2 }}>
                {[r.prenom, r.nom].filter(Boolean).join(' ') || '—'}{r.fonction && ` · ${r.fonction}`}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                {r.date_meeting && <span style={{ fontSize: 10, color: '#7C3AED', opacity: 0.7 }}>📅 {new Date(r.date_meeting).toLocaleDateString('fr-FR')}</span>}
                {r.ia?.nom && <span style={{ fontSize: 10, color: '#7C3AED', opacity: 0.7 }}>👤 {r.ia.nom}</span>}
              </div>
              {r.compte_rendu && <div style={{ fontSize: 11, color: '#4C1D95', opacity: 0.85, marginTop: 4, fontStyle: 'italic' }}>« {r.compte_rendu} »</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Carte "Positionnements ITC" équipe : total de la semaine + tendance vs S-1, dépliable en détail par IA
// (mêmes conventions visuelles que RdvKpiCard : 0 remontés en premier et surlignés), et en détail par
// collaborateur ITC poussé (cumul sur l'année, pas juste la semaine sélectionnée — répond à "combien de
// fois X a-t-il été poussé", indépendant du commercial qui a fait la saisie).
const PositionnementsKpiCard = ({ value, previous, positionnements, allPositionnements, iaList, annee }) => {
  const [open, setOpen] = useState(false)
  const color = '#4338CA', bg = '#E0E7FF'

  const byIa = iaList
    .filter(ia => ia.nom !== 'Anthony' && !ia.nom.toLowerCase().includes('p1'))
    .map(ia => ({ id: ia.id, nom: ia.nom, count: positionnements.filter(x => x.ia_id === ia.id).length }))
    .sort((a, b) => a.count - b.count)

  const byItc = Object.values(
    (allPositionnements || []).reduce((acc, p) => {
      const nom = (p.collaborateur_itc || '').trim() || '(non renseigné)'
      if (!acc[nom]) acc[nom] = { nom, count: 0 }
      acc[nom].count += 1
      return acc
    }, {})
  ).sort((a, b) => b.count - a.count)

  return (
    <div>
      <div onClick={() => value > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>Positionnements ITC</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: 6 }}>Par membre de l'équipe (S. sélectionnée)</div>
          {byIa.map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: m.count === 0 ? '#FEF2F2' : '#fff', border: `1.5px solid ${m.count === 0 ? '#FECACA' : '#C7D2FE'}` }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: m.count === 0 ? '#B91C1C' : '#3730A3' }}>{m.nom}</span>
              <span style={{ fontSize: 12, fontWeight: 800, color: m.count === 0 ? '#B91C1C' : '#4338CA' }}>{m.count}</span>
            </div>
          ))}

          {byItc.length > 0 && (
            <>
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', margin: '10px 0 6px' }}>Par collaborateur ITC poussé (cumul {annee})</div>
              {byItc.map(m => (
                <div key={m.nom} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: '#fff', border: '1.5px solid #C7D2FE' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#3730A3' }}>{m.nom}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#4338CA' }}>{m.count}</span>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// Carte "Positionnements ITC" pour la vue Focus IA (un seul IA sélectionné) : le total reste affiché
// sur la carte comme les autres KPI, mais le détail (au clic) liste chaque push individuellement avec
// le nom du collaborateur ITC concerné — contrairement à la carte équipe ci-dessus qui agrège par personne,
// ici la vue est déjà scopée à un seul IA donc on veut le détail brut, pas un comptage par nom.
const POSITIONNEMENT_STATUTS_DASH = [
  { value: 'en_attente',             label: 'En attente de retour',   color: '#0369A1' },
  { value: 'presentation_a_prevoir', label: 'Présentation à prévoir', color: '#BA7517' },
  { value: 'presentation_realisee',  label: 'Présentation réalisée',  color: '#1E40AF' },
  { value: 'sans_suite',             label: 'Sans suite',             color: '#9F1239' },
  { value: 'signe',                  label: 'Signé / Démarrage',      color: '#0F6E56' },
]
const POSITIONNEMENT_TYPE_LABELS_DASH = { besoin: 'Positionnement sur besoin', push: 'Push' }

const PositionnementsDetailCard = ({ value, previous, items }) => {
  const [open, setOpen] = useState(false)
  const color = '#4338CA', bg = '#E0E7FF'
  const sorted = [...(items || [])].sort((a, b) => new Date(b.date_push || 0) - new Date(a.date_push || 0))

  return (
    <div>
      <div onClick={() => value > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>Positionnements ITC</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {sorted.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun détail renseigné</div>
          ) : sorted.map(p => {
            const cfg = POSITIONNEMENT_STATUTS_DASH.find(s => s.value === p.statut) || POSITIONNEMENT_STATUTS_DASH[0]
            const typeLabel = POSITIONNEMENT_TYPE_LABELS_DASH[p.type_positionnement]
            return (
              <div key={p.id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1.5px solid #C7D2FE' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#3730A3' }}>{p.collaborateur_itc || '—'}</div>
                  {typeLabel && <span style={{ fontSize: 9, fontWeight: 700, color: '#fff', background: '#4338CA', borderRadius: 20, padding: '2px 8px', flexShrink: 0 }}>{typeLabel}</span>}
                </div>
                {p.client && <div style={{ fontSize: 11, color: '#4338CA', marginTop: 2 }}>🏢 {p.client}</div>}
                {(p.nom || p.prenom) && (
                  <div style={{ fontSize: 10, color: '#3730A3', opacity: 0.7, marginTop: 2 }}>
                    👤 {[p.prenom, p.nom].filter(Boolean).join(' ')}{p.fonction && ` · ${p.fonction}`}
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 4 }}>
                  {p.date_push && <span style={{ fontSize: 10, color: '#4338CA', opacity: 0.7 }}>📅 {new Date(p.date_push).toLocaleDateString('fr-FR')}</span>}
                  <span style={{ fontSize: 9, fontWeight: 700, color: cfg.color, background: cfg.color + '14', borderRadius: 5, padding: '2px 7px' }}>{cfg.label}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const P1KpiCard = ({ value, previous, data, recurringIds }) => {
  const [open, setOpen] = useState(false)
  const color = '#6D28D9', bg = '#EDE9FE'
  return (
    <div>
      <div onClick={() => value > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>🎯 P1 actifs</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {data.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun P1 renseigné</div>
          ) : data.map(p => (
            <div key={p.id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1.5px solid #C4B5FD' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#4C1D95' }}>{p.profil || p.description}</div>
                {recurringIds?.has(p.id) && <span style={{ fontSize: 9, fontWeight: 700, color: '#92400E', background: '#FEF3C7', borderRadius: 5, padding: '1px 6px', flexShrink: 0 }}>🔁 récurrent</span>}
              </div>
              {p.client && <div style={{ fontSize: 11, color: '#6D28D9', marginTop: 2 }}>🏢 {p.client}</div>}
              {p.ia?.nom && <div style={{ fontSize: 10, color: '#7C3AED', opacity: 0.7, marginTop: 2 }}>👤 {p.ia.nom}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Renvoie l'ensemble des ids de P1 (semaine courante) déjà déclarés à l'identique la semaine précédente
// → signale les priorités qui ont de bonnes chances de rester des priorités dans les semaines à venir
const matchKeyP1 = p => (p.profil || p.description || '').trim().toLowerCase() + '|' + (p.client || '').trim().toLowerCase()
const getRecurringP1Ids = (currentList, previousList) =>
  new Set(
    currentList
      .filter(p => previousList.some(prev => prev.ia_id === p.ia_id && matchKeyP1(prev) === matchKeyP1(p)))
      .map(p => p.id)
  )

const SectionTitle = ({ title, color, icon }) => (
  <div style={{ fontSize: 13, fontWeight: 700, color, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, marginTop: 16 }}>
    <span>{icon}</span>{title}
  </div>
)

const isValidP1 = p => p.profil && p.profil.trim() || p.description && p.description.trim()

// Podium partagé
function Podium({ ranking, accentColor, bgGradient, borderColor }) {
  if (ranking.length === 0) return (
    <div style={{ textAlign: 'center', color: accentColor, fontSize: 12, padding: '20px 0', background: bgGradient, borderRadius: 12, marginBottom: 16, opacity: 0.6 }}>
      🏆 Aucune donnée cette semaine
    </div>
  )
  const maxScore = ranking[0]?.score || 1
  return (
    <div style={{ background: bgGradient, borderRadius: 12, padding: '12px', marginBottom: 16, border: `1px solid ${borderColor}` }}>
      {ranking.map((r, i) => (
        <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'rgba(255,255,255,0.7)', borderRadius: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 14, width: 20 }}>{['🥇','🥈','🥉','4.','5.'][i]}</span>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: accentColor, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, color: '#fff', flexShrink: 0 }}>{r.name.slice(0,2).toUpperCase()}</div>
          <span style={{ flex: 1, fontSize: 12, fontWeight: 600, color: '#1F2937' }}>{r.name}</span>
          <div style={{ flex: 2, height: 5, background: `${accentColor}20`, borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 3, background: accentColor, width: Math.round((r.score / maxScore) * 100) + '%' }} />
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: accentColor, minWidth: 48, textAlign: 'right' }}>{r.score % 1 === 0 ? r.score : r.score.toFixed(1)}pts</span>
        </div>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────
// PANNEAU GAUCHE : COMMERCE
// ─────────────────────────────────────────────
function PanneauCommerce({ saisies, iaList, p1Data, positionnements, rdvProgrammes, rdvDetailsAnnuel, selectedWeek, setSelectedWeek, semaine, annee, refreshKey, onRefresh, scopedIds = null }) {
  const [view, setView] = useState('equipe')
  const sum = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)

  const weekData = saisies.filter(s => s.semaine === selectedWeek)
  const prevData = saisies.filter(s => s.semaine === selectedWeek - 1)
  const p = key => selectedWeek > 1 ? sum(prevData, key) : undefined

  const weekPositionnements = positionnements.filter(x => x.semaine === selectedWeek)
  const prevPositionnements = positionnements.filter(x => x.semaine === selectedWeek - 1)

  const weekTrend = Array.from({ length: 6 }, (_, i) => {
    const w = selectedWeek - 5 + i
    const ws = saisies.filter(s => s.semaine === w)
    return { name: 'S' + w, RDV: ws.reduce((s, d) => s + (d.total_rdv || 0), 0), Signatures: ws.reduce((s, d) => s + (d.signatures || 0), 0) }
  })

  const validP1 = p1Data.filter(p => p.semaine === selectedWeek && isValidP1(p))
  const prevValidP1 = p1Data.filter(p => p.semaine === selectedWeek - 1 && isValidP1(p))
  const recurringP1Ids = getRecurringP1Ids(validP1, prevValidP1)
  const p1Trend = Array.from({ length: 6 }, (_, i) => {
    const w = selectedWeek - 5 + i
    return { name: 'S' + w, P1: p1Data.filter(p => p.semaine === w && isValidP1(p)).length }
  })
  const p1TrendMax = Math.max(1, ...p1Trend.map(t => t.P1))

  const ranking = [...weekData]
    .filter(d => d.ia?.nom && !d.ia.nom.toLowerCase().includes('p1'))
    .map(d => ({ name: d.ia.nom, score: (d.total_rdv || 0) * 0.5 + (d.presentations || 0) * 2 + (d.signatures || 0) * 3 }))
    .filter(d => d.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)

  return (
    <div className="dm-section dm-commerce">
      <div className="dm-section-head">
        <div className="dm-section-title"><span className="dm-section-icon">💼</span>Commerce</div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button onClick={onRefresh} className="dm-icon-btn">🔄</button>
          <div className="dm-week-nav">
            <button onClick={() => setSelectedWeek(w => Math.max(1, w - 1))}>‹</button>
            <span>S{selectedWeek}</span>
            <button onClick={() => setSelectedWeek(w => Math.min(semaine, w + 1))} disabled={selectedWeek === semaine} style={{ opacity: selectedWeek === semaine ? 0.4 : 1 }}>›</button>
          </div>
        </div>
      </div>

      <div className="dm-toggle">
        {[['equipe', '📊 Équipe'], ['focus', '👤 Focus IA']].map(([id, label]) => (
          <button key={id} onClick={() => setView(id)} className={view === id ? 'dm-active' : ''}>{label}</button>
        ))}
      </div>

      {view === 'equipe' ? (
        <>
          <div className="dm-kpi-grid">
            <RdvKpiCard value={sum(weekData, 'total_rdv')} previous={p('total_rdv')} semaine={selectedWeek} annee={annee} iaList={iaList} key={`rdv-${selectedWeek}-${refreshKey}`} />
            <RdvProgrammesKpiCard items={rdvProgrammes} iaList={iaList} key={`rdvprog-${refreshKey}`} />
            <ContactsRepetesKpiCard rdvDetailsAnnuel={rdvDetailsAnnuel} iaList={iaList} annee={annee} key={`repeats-${refreshKey}`} />
            <PositionnementsKpiCard value={weekPositionnements.length} previous={selectedWeek > 1 ? prevPositionnements.length : undefined} positionnements={weekPositionnements} allPositionnements={positionnements} iaList={iaList} annee={annee} key={`pos-${selectedWeek}-${refreshKey}`} />
            <KpiCard label="Solutions" value={sum(weekData, 'cv_envoyes')} color="#166534" bg="#DCFCE7" previous={p('cv_envoyes')} />
            <KpiCard label="Besoins" value={sum(weekData, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" previous={p('besoins_detectes')} />
            <KpiCard label="Prés. à monter" value={sum(weekData, 'presentations_a_monter')} color="#374151" bg="#F3F4F6" previous={p('presentations_a_monter')} />
            <KpiCard label="Pipe total" color="#854D0E" bg="#FEF9C3"
              value={sum(weekData, 'besoins_sans_solution') + sum(weekData, 'attente_retour') + sum(weekData, 'attente_retour_prez')}
              previous={selectedWeek > 1 ? sum(prevData, 'besoins_sans_solution') + sum(prevData, 'attente_retour') + sum(prevData, 'attente_retour_prez') : undefined} />
            <KpiCardDetail label="Présentations" value={sum(weekData, 'presentations')} color="#1E40AF" bg="#DBEAFE" previous={p('presentations')} type="presentation" semaine={selectedWeek} annee={annee} key={`p-${selectedWeek}-${refreshKey}`} expected={selectedWeek > 1 ? sum(prevData, 'presentations_a_monter') : undefined} expectedLabel={`Attendu (décl. S${selectedWeek - 1})`} scopedIds={scopedIds} />
            <KpiCardDetail label="Signatures" value={sum(weekData, 'signatures')} color="#9D174D" bg="#FCE7F3" previous={p('signatures')} type="signature" semaine={selectedWeek} annee={annee} key={`s-${selectedWeek}-${refreshKey}`} scopedIds={scopedIds} />
            <KpiCardDetail label="Démarrages" value={sum(weekData, 'demarrages')} color="#065F46" bg="#D1FAE5" previous={p('demarrages')} type="demarrage" semaine={selectedWeek} annee={annee} key={`d-${selectedWeek}-${refreshKey}`} scopedIds={scopedIds} />
            <KpiCardDetail label="Fins mission" value={sum(weekData, 'fins_de_mission')} color="#92400E" bg="#FEF3C7" previous={p('fins_de_mission')} type="fin_mission" semaine={selectedWeek} annee={annee} key={`f-${selectedWeek}-${refreshKey}`} scopedIds={scopedIds} />
            <P1KpiCard value={validP1.length} previous={selectedWeek > 1 ? prevValidP1.length : undefined} data={validP1} recurringIds={recurringP1Ids} key={`p1kpi-${selectedWeek}`} />
          </div>

          <div className="dm-row-split">
            <div className="dm-panel-sub">
              <div className="dm-sub-title">📈 Tendance 6 semaines</div>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={weekTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#1E40AF' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#1E40AF' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="RDV" stroke="#6D28D9" strokeWidth={2} dot={{ r: 2 }} />
                  <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="2 2" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="dm-panel-sub">
              <div className="dm-sub-title">🏆 Classement S{selectedWeek}</div>
              <Podium ranking={ranking} accentColor="#BE185D" bgGradient="linear-gradient(180deg,#FFF1F2,#FCE7F3)" borderColor="#FECDD3" />
            </div>

            <div className="dm-panel-sub">
              <div className="dm-sub-title">🎯 P1 actifs S{selectedWeek}</div>
              <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 40, marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid #EEE' }}>
                {p1Trend.map(t => (
                  <div key={t.name} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }} title={`${t.P1} P1 déclaré(s)`}>
                    <div style={{ width: '100%', maxWidth: 18, height: Math.max(3, Math.round((t.P1 / p1TrendMax) * 28)), background: t.name === 'S' + selectedWeek ? '#6D28D9' : '#C4B5FD', borderRadius: 3 }} />
                    <div style={{ fontSize: 8, color: '#6D28D9', opacity: 0.7 }}>{t.name}</div>
                  </div>
                ))}
              </div>
              {validP1.length === 0 ? (
                <div style={{ textAlign: 'center', fontSize: 12, color: '#6D28D9', opacity: 0.6, padding: '10px 0', fontStyle: 'italic' }}>Aucun P1 déclaré cette semaine</div>
              ) : validP1.map(p => (
                <div key={p.id} style={{ background: '#FAFAFD', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1px solid #EEE' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#4C1D95' }}>{p.profil || p.description}</div>
                    {recurringP1Ids.has(p.id) && <span style={{ fontSize: 9, fontWeight: 700, color: '#92400E', background: '#FEF3C7', borderRadius: 5, padding: '1px 6px', flexShrink: 0 }}>🔁 récurrent</span>}
                  </div>
                  {p.client && <div style={{ fontSize: 11, color: '#6D28D9', marginTop: 2 }}>🏢 {p.client}</div>}
                  {p.ia?.nom && <div style={{ fontSize: 10, color: '#7C3AED', opacity: 0.7, marginTop: 2 }}>👤 {p.ia.nom}</div>}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <FocusIAMini saisies={saisies} iaList={iaList} p1Data={p1Data} positionnements={positionnements} rdvProgrammes={rdvProgrammes} rdvDetailsAnnuel={rdvDetailsAnnuel} selectedWeek={selectedWeek} semaine={semaine} annee={annee} refreshKey={refreshKey} />
      )}
    </div>
  )
}

function FocusIAMini({ saisies, iaList, p1Data, positionnements, rdvProgrammes, rdvDetailsAnnuel, selectedWeek, semaine, annee, refreshKey }) {
  const [selectedIa, setSelectedIa] = useState(null)
  const [iaIndex, setIaIndex] = useState(0)
  const [viewMode, setViewMode] = useState('semaine')
  const sum = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)

  const iaData   = selectedIa ? saisies.filter(s => s.ia_id === selectedIa.id && s.semaine === selectedWeek) : []
  const iaPrev   = selectedIa ? saisies.filter(s => s.ia_id === selectedIa.id && s.semaine === selectedWeek - 1) : []
  const iaAnnuel = selectedIa ? saisies.filter(s => s.ia_id === selectedIa.id) : []
  const iaTrend  = selectedIa ? Array.from({ length: 6 }, (_, i) => {
    const w = selectedWeek - 5 + i
    const ws = saisies.filter(s => s.ia_id === selectedIa.id && s.semaine === w)
    return { name: 'S' + w, RDV: ws.reduce((s, d) => s + (d.total_rdv || 0), 0), Signatures: ws.reduce((s, d) => s + (d.signatures || 0), 0) }
  }) : []
  const p = key => selectedWeek > 1 ? sum(iaPrev, key) : undefined

  const iaValidP1 = selectedIa ? p1Data.filter(x => x.ia_id === selectedIa.id && x.semaine === selectedWeek && isValidP1(x)) : []
  const iaPrevValidP1 = selectedIa ? p1Data.filter(x => x.ia_id === selectedIa.id && x.semaine === selectedWeek - 1 && isValidP1(x)) : []
  const iaRecurringP1Ids = getRecurringP1Ids(iaValidP1, iaPrevValidP1)

  const iaPositionnements     = selectedIa ? (positionnements || []).filter(x => x.ia_id === selectedIa.id && x.semaine === selectedWeek) : []
  const iaPositionnementsPrev = selectedIa ? (positionnements || []).filter(x => x.ia_id === selectedIa.id && x.semaine === selectedWeek - 1) : []
  const iaPositionnementsAnnuel = selectedIa ? (positionnements || []).filter(x => x.ia_id === selectedIa.id) : []
  const iaRdvProgrammes = selectedIa ? (rdvProgrammes || []).filter(r => r.ia_id === selectedIa.id) : []
  const iaRdvDetailsAnnuel = selectedIa ? (rdvDetailsAnnuel || []).filter(r => r.ia_id === selectedIa.id) : []

  if (!selectedIa) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
      {iaList.map((ia, i) => {
        const [bg, fg] = AVATAR_COLORS[i % AVATAR_COLORS.length]
        return (
          <div key={ia.id} onClick={() => { setSelectedIa(ia); setIaIndex(i); setViewMode('semaine') }}
            style={{ background: bg, borderRadius: 12, padding: '12px 8px', cursor: 'pointer', textAlign: 'center' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: fg, margin: '0 auto 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 12 }}>
              {ia.nom.slice(0, 2).toUpperCase()}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: fg }}>{ia.nom}</div>
          </div>
        )
      })}
    </div>
  )

  const couleur = AVATAR_COLORS[iaIndex % AVATAR_COLORS.length]
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: couleur[0], borderRadius: 12, marginBottom: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: couleur[1], display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14, flexShrink: 0 }}>
          {selectedIa.nom.slice(0, 2).toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: couleur[1] }}>{selectedIa.nom}</div>
          <div style={{ fontSize: 10, color: couleur[1], opacity: 0.7 }}>Ingénieur d'Affaires</div>
        </div>
        <button onClick={() => setSelectedIa(null)} style={{ background: 'none', border: `1px solid ${couleur[1]}40`, borderRadius: 7, padding: '4px 8px', cursor: 'pointer', fontSize: 11, color: couleur[1] }}>← Retour</button>
      </div>

      <div style={{ display: 'flex', background: couleur[0], borderRadius: 10, padding: 3, marginBottom: 14, border: `1px solid ${couleur[1]}30` }}>
        {[['semaine', '📅 Semaine'], ['annuel', '📊 Annuel']].map(([id, label]) => (
          <button key={id} onClick={() => setViewMode(id)} style={{ flex: 1, padding: '7px 0', border: 'none', borderRadius: 8, fontSize: 11, fontWeight: viewMode === id ? 700 : 400, background: viewMode === id ? couleur[1] : 'transparent', color: viewMode === id ? '#fff' : couleur[1], cursor: 'pointer', transition: 'all 0.2s' }}>
            {label}
          </button>
        ))}
      </div>

      {viewMode === 'semaine' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8, marginBottom: 14 }}>
            <RdvKpiCard value={sum(iaData, 'total_rdv')} previous={p('total_rdv')} semaine={selectedWeek} annee={annee} iaId={selectedIa.id} key={`rdv-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
            <RdvProgrammesKpiCard items={iaRdvProgrammes} iaList={null} key={`rdvprog-${selectedIa.id}-${refreshKey}`} />
            <ContactsRepetesKpiCard rdvDetailsAnnuel={iaRdvDetailsAnnuel} iaList={null} annee={annee} key={`repeats-${selectedIa.id}-${refreshKey}`} />
            <KpiCard label="Solutions" value={sum(iaData, 'cv_envoyes')} color="#166534" bg="#DCFCE7" previous={p('cv_envoyes')} />
            <KpiCard label="Besoins" value={sum(iaData, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" previous={p('besoins_detectes')} />
            <KpiCard label="Prés. à monter" value={sum(iaData, 'presentations_a_monter')} color="#374151" bg="#F3F4F6" previous={p('presentations_a_monter')} />
            <KpiCard label="Pipe" color="#92400E" bg="#FEF3C7"
              value={sum(iaData, 'besoins_sans_solution') + sum(iaData, 'attente_retour') + sum(iaData, 'attente_retour_prez')}
              previous={selectedWeek > 1 ? sum(iaPrev, 'besoins_sans_solution') + sum(iaPrev, 'attente_retour') + sum(iaPrev, 'attente_retour_prez') : undefined} />
            <KpiCardDetail label="Présentations" value={sum(iaData, 'presentations')} color="#1E40AF" bg="#DBEAFE" previous={p('presentations')} type="presentation" semaine={selectedWeek} annee={annee} iaId={selectedIa.id} key={`fp-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
            <KpiCardDetail label="Signatures" value={sum(iaData, 'signatures')} color="#9D174D" bg="#FCE7F3" previous={p('signatures')} type="signature" semaine={selectedWeek} annee={annee} iaId={selectedIa.id} key={`fs-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
            <P1KpiCard value={iaValidP1.length} previous={selectedWeek > 1 ? iaPrevValidP1.length : undefined} data={iaValidP1} recurringIds={iaRecurringP1Ids} key={`fp1kpi-${selectedWeek}-${selectedIa.id}`} />
            <PositionnementsDetailCard value={iaPositionnements.length} previous={selectedWeek > 1 ? iaPositionnementsPrev.length : undefined} items={iaPositionnements} key={`fpos-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
          </div>
          {iaValidP1.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <SectionTitle title={`P1 actifs — ${selectedIa.nom}`} color="#6D28D9" icon="🎯" />
              <div style={{ background: '#EDE9FE', borderRadius: 12, padding: 12 }}>
                {iaValidP1.map(pr => (
                  <div key={pr.id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1.5px solid #C4B5FD' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#4C1D95' }}>{pr.profil || pr.description}</div>
                      {iaRecurringP1Ids.has(pr.id) && <span style={{ fontSize: 9, fontWeight: 700, color: '#92400E', background: '#FEF3C7', borderRadius: 5, padding: '1px 6px', flexShrink: 0 }}>🔁 récurrent</span>}
                    </div>
                    {pr.client && <div style={{ fontSize: 11, color: '#6D28D9', marginTop: 2 }}>🏢 {pr.client}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
          <SectionTitle title="Évolution" color="#1E40AF" icon="📈" />
          <div style={{ background: '#DBEAFE', borderRadius: 12, padding: 12, marginBottom: 14 }}>
            <ResponsiveContainer width="100%" height={110}>
              <LineChart data={iaTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#1E40AF' }} />
                <YAxis tick={{ fontSize: 10, fill: '#1E40AF' }} />
                <Tooltip />
                <Line type="monotone" dataKey="RDV" stroke="#6D28D9" strokeWidth={2} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="2 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
          <KpiCard label="RDV total" value={sum(iaAnnuel, 'total_rdv')} color="#6D28D9" bg="#EDE9FE" />
          <KpiCard label="Solutions" value={sum(iaAnnuel, 'cv_envoyes')} color="#166534" bg="#DCFCE7" />
          <KpiCard label="Besoins" value={sum(iaAnnuel, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" />
          <KpiCard label="Pipe" color="#854D0E" bg="#FEF9C3"
            value={sum(iaAnnuel, 'besoins_sans_solution') + sum(iaAnnuel, 'attente_retour') + sum(iaAnnuel, 'attente_retour_prez')} />
          <KpiCardDetail label="Présentations" value={sum(iaAnnuel, 'presentations')} color="#1E40AF" bg="#DBEAFE" type="presentation" semaine={null} annee={annee} iaId={selectedIa.id} key={`afp-${selectedIa.id}-${refreshKey}`} allYear={true} />
          <KpiCardDetail label="Signatures" value={sum(iaAnnuel, 'signatures')} color="#9D174D" bg="#FCE7F3" type="signature" semaine={null} annee={annee} iaId={selectedIa.id} key={`afs-${selectedIa.id}-${refreshKey}`} allYear={true} />
          <KpiCardDetail label="Démarrages" value={sum(iaAnnuel, 'demarrages')} color="#065F46" bg="#D1FAE5" type="demarrage" semaine={null} annee={annee} iaId={selectedIa.id} key={`afd-${selectedIa.id}-${refreshKey}`} allYear={true} />
          <KpiCardDetail label="Fins mission" value={sum(iaAnnuel, 'fins_de_mission')} color="#92400E" bg="#FEF3C7" type="fin_mission" semaine={null} annee={annee} iaId={selectedIa.id} key={`aff-${selectedIa.id}-${refreshKey}`} allYear={true} />
          <PositionnementsDetailCard value={iaPositionnementsAnnuel.length} items={iaPositionnementsAnnuel} key={`afpos-${selectedIa.id}-${refreshKey}`} />
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────
// PANNEAU DROIT : RECRUTEMENT
// ─────────────────────────────────────────────
const RH_KPIS = [
  { label: 'Entretiens',       key: 'nb_entretiens',        color: '#534AB7', bg: '#EEEDFE' },
  { label: 'Candidats validés',key: 'nb_candidats_valides', color: '#085041', bg: '#E1F5EE' },
  { label: 'CV envoyés',       key: 'nb_cv_envoyes',        color: '#0C447C', bg: '#E6F1FB' },
  { label: 'Présentations',    key: 'nb_presentations',     color: '#633806', bg: '#FAEEDA' },
  { label: 'Signatures',       key: 'nb_signatures',        color: '#72243E', bg: '#FBEAF0' },
]

const KpiCardDetailRH = ({ label, value, color, bg, previous, rows, renderDetail }) => {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <div onClick={() => value > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 2 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 3 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {rows.length === 0
            ? <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun détail</div>
            : rows.map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 10px', background: bg, borderRadius: 8, marginBottom: 5 }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 9, fontWeight: 700, flexShrink: 0 }}>
                  {r.cr_nom?.slice(0,2).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color }}>{r.identite_candidat || '—'}</div>
                  <div style={{ fontSize: 11, color, opacity: 0.75, marginTop: 1 }}>{r.profil}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 3, flexWrap: 'wrap' }}>
                    {r.ia_concerne && <span style={{ fontSize: 10, color, opacity: 0.7 }}>👤 {r.ia_concerne}</span>}
                    {r.ias_concernees && <span style={{ fontSize: 10, color, opacity: 0.7 }}>👤 {r.ias_concernees}</span>}
                    {r.date_presentation && <span style={{ fontSize: 10, color, opacity: 0.7 }}>📅 {new Date(r.date_presentation).toLocaleDateString('fr-FR')}</span>}
                    {r.date_signature && <span style={{ fontSize: 10, color, opacity: 0.7 }}>📅 {new Date(r.date_signature).toLocaleDateString('fr-FR')}</span>}
                    {r.salaire_envisage && <span style={{ fontSize: 10, color, opacity: 0.7 }}>💰 {r.salaire_envisage}</span>}
                    <span style={{ fontSize: 10, background: color + '20', color, borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}>{r.cr_nom}</span>
                  </div>
                </div>
              </div>
            ))
          }
        </div>
      )}
    </div>
  )
}

function PanneauRecrutement({ semaine, setSemaine, entite = null }) {
  const annee = new Date().getFullYear()
  const semaineCourante = currentWeek()
  const [view, setView] = useState('equipe')
  const [reportings, setReportings] = useState({})
  const [allReportings, setAllReportings] = useState([])
  const [allPres, setAllPres] = useState([])
  const [allSigs, setAllSigs] = useState([])
  const [allRdv, setAllRdv] = useState([])
  const [allCv, setAllCv] = useState([])
  const [crList, setCrList] = useState([])
  const [loading, setLoading] = useState(true)

  // Liste des CR : dynamique (table ia, type='cr'), gérée depuis Admin (ou AdminEntite pour Sandra) —
  // plus besoin de retoucher au code à chaque arrivée/départ d'une CR. Scopée par entité (étanche :
  // sans entite, on reste sur l'équipe d'Anthony et on exclut explicitement celle de Sandra).
  useEffect(() => {
    let active = true
    supabase.from('ia').select('nom, entite').eq('type', 'cr').neq('statut', 'ancien').order('nom').then(({ data }) => {
      if (active) setCrList((data || []).filter(r => entite ? r.entite === entite : r.entite !== 'sandra').map(r => r.nom))
    })
    return () => { active = false }
  }, [entite])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const [{ data: rep }, { data: pres }, { data: sigs }, { data: rdv }, { data: cv }] = await Promise.all([
        supabase.from('cr_reporting').select('*').eq('annee', annee),
        supabase.from('cr_presentations').select('*').eq('annee', annee),
        supabase.from('cr_signatures').select('*').eq('annee', annee),
        supabase.from('cr_rendez_vous').select('*').eq('annee', annee),
        supabase.from('cr_cv_proposes').select('*').eq('annee', annee),
      ])
      setAllReportings(rep || [])
      setAllPres(pres || [])
      setAllSigs(sigs || [])
      setAllRdv(rdv || [])
      setAllCv(cv || [])
      setLoading(false)
    }
    load()
  }, [annee])

  useEffect(() => {
    const repMap = {}
    crList.forEach(cr => {
      const rows = allReportings.filter(r => r.cr_nom === cr && r.semaine === semaine)
      repMap[cr] = {
        nb_entretiens:        rows.reduce((a,r)=>a+(r.nb_entretiens||0),0),
        nb_candidats_valides: rows.reduce((a,r)=>a+(r.nb_candidats_valides||0),0),
        nb_cv_envoyes:        rows.reduce((a,r)=>a+(r.nb_cv_envoyes||0),0),
        nb_presentations:     rows.reduce((a,r)=>a+(r.nb_presentations||0),0),
        nb_signatures:        rows.reduce((a,r)=>a+(r.nb_signatures||0),0),
      }
    })
    setReportings(repMap)
  }, [semaine, allReportings, crList])

  const total = key => crList.reduce((acc, cr) => acc + (reportings[cr]?.[key] || 0), 0)
  const prev  = key => {
    const prevMap = {}
    crList.forEach(cr => {
      const rows = allReportings.filter(r => r.cr_nom === cr && r.semaine === semaine - 1)
      prevMap[cr] = rows.reduce((a,r)=>a+(r[key]||0),0)
    })
    return crList.reduce((acc,cr) => acc + (prevMap[cr]||0), 0)
  }

  // Tendance 6 semaines
  const trend = Array.from({ length: 6 }, (_, i) => {
    const w = semaine - 5 + i
    const rows = allReportings.filter(r => r.semaine === w)
    return {
      name: 'S' + w,
      Entretiens:   rows.reduce((a,r)=>a+(r.nb_entretiens||0),0),
      Présentations:rows.reduce((a,r)=>a+(r.nb_presentations||0),0),
      Signatures:   rows.reduce((a,r)=>a+(r.nb_signatures||0),0),
    }
  })

  // Classement semaine : RDV=1pt, Prez=3pts, Sign=6pts
  const ranking = crList.map(cr => {
    const rows = allReportings.filter(r => r.cr_nom === cr && r.semaine === semaine)
    const rdv  = rows.reduce((a,r)=>a+(r.nb_entretiens||0),0)
    const prez = rows.reduce((a,r)=>a+(r.nb_presentations||0),0)
    const sign = rows.reduce((a,r)=>a+(r.nb_signatures||0),0)
    return { name: cr, score: rdv * 1 + prez * 3 + sign * 6 }
  }).filter(r => r.score > 0).sort((a,b) => b.score - a.score)

  return (
    <div className="dm-section dm-recrutement">
      <div className="dm-section-head">
        <div className="dm-section-title"><span className="dm-section-icon">👥</span>Recrutement</div>
        <div className="dm-week-nav">
          <button onClick={() => setSemaine(s => Math.max(1, s-1))}>‹</button>
          <span>S{semaine}</span>
          <button onClick={() => setSemaine(s => Math.min(semaineCourante, s+1))} disabled={semaine === semaineCourante} style={{ opacity: semaine === semaineCourante ? 0.4 : 1 }}>›</button>
        </div>
      </div>

      <div className="dm-toggle">
        {[['equipe', '📊 Équipe'], ['focus', '👤 Focus CR']].map(([id, label]) => (
          <button key={id} onClick={() => setView(id)} className={view === id ? 'dm-active' : ''}>{label}</button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 30, color: '#0F6E56', fontSize: 12 }}>Chargement...</div>
      ) : view === 'equipe' ? (
        <>
          <div className="dm-kpi-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            {RH_KPIS.map(k => {
              const presRows = allPres.filter(r => r.semaine === semaine)
              const sigRows  = allSigs.filter(r => r.semaine === semaine)
              const validRows = allRdv.filter(r => r.semaine === semaine && r.valide)
              const rdvRows = allRdv.filter(r => r.semaine === semaine)
              const cvRows = allCv.filter(r => r.semaine === semaine)
              if (k.key === 'nb_entretiens') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} rows={rdvRows} />
              )
              if (k.key === 'nb_candidats_valides') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} rows={validRows} />
              )
              if (k.key === 'nb_cv_envoyes') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} rows={cvRows} />
              )
              if (k.key === 'nb_presentations') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} rows={presRows} />
              )
              if (k.key === 'nb_signatures') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} rows={sigRows} />
              )
              return <KpiCard key={k.key} label={k.label} value={total(k.key)} color={k.color} bg={k.bg} previous={semaine > 1 ? prev(k.key) : undefined} />
            })}
          </div>

          <div className="dm-row-split" style={{ gridTemplateColumns: '1.3fr 1fr' }}>
            <div className="dm-panel-sub">
              <div className="dm-sub-title">📈 Tendance 6 semaines</div>
              <div style={{ display: 'flex', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                {[['#534AB7','Entretiens'],['#633806','Présentations'],['#72243E','Signatures']].map(([c,l]) => (
                  <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: c, fontWeight: 600 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: c }}></div>{l}
                  </div>
                ))}
              </div>
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#085041' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#085041' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="Entretiens" stroke="#534AB7" strokeWidth={2} dot={{ r: 2 }} />
                  <Line type="monotone" dataKey="Présentations" stroke="#633806" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="4 3" />
                  <Line type="monotone" dataKey="Signatures" stroke="#72243E" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="2 2" />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="dm-panel-sub">
              <div className="dm-sub-title">🏆 Classement S{semaine}</div>
              <div style={{ fontSize: 10, color: '#085041', opacity: 0.7, marginBottom: 8 }}>RDV=1pt · Prez=3pts · Sign=6pts</div>
              <Podium ranking={ranking} accentColor="#0F6E56" bgGradient="linear-gradient(180deg,#F0FDF9,#E1F5EE)" borderColor="#A7F3D0" />
            </div>
          </div>
        </>
      ) : (
        <FocusCR allReportings={allReportings} allPres={allPres} allSigs={allSigs} allRdv={allRdv} allCv={allCv} crList={crList} semaine={semaine} annee={annee} key={semaine} />
      )}
    </div>
  )
}

function FocusCR({ allReportings, allPres, allSigs, allRdv, allCv, crList, semaine, annee }) {
  const [selectedCR, setSelectedCR] = useState(null)
  const [crIndex, setCrIndex] = useState(0)
  const [viewMode, setViewMode] = useState('semaine')

  const getStats = (cr, s) => {
    const rows = allReportings.filter(r => r.cr_nom === cr && r.semaine === s)
    return {
      nb_entretiens:        rows.reduce((a,r)=>a+(r.nb_entretiens||0),0),
      nb_candidats_valides: rows.reduce((a,r)=>a+(r.nb_candidats_valides||0),0),
      nb_cv_envoyes:        rows.reduce((a,r)=>a+(r.nb_cv_envoyes||0),0),
      nb_presentations:     rows.reduce((a,r)=>a+(r.nb_presentations||0),0),
      nb_signatures:        rows.reduce((a,r)=>a+(r.nb_signatures||0),0),
    }
  }

  const getAnnualStats = (cr) => {
    const rows = allReportings.filter(r => r.cr_nom === cr)
    return {
      nb_entretiens:        rows.reduce((a,r)=>a+(r.nb_entretiens||0),0),
      nb_candidats_valides: rows.reduce((a,r)=>a+(r.nb_candidats_valides||0),0),
      nb_cv_envoyes:        rows.reduce((a,r)=>a+(r.nb_cv_envoyes||0),0),
      nb_presentations:     rows.reduce((a,r)=>a+(r.nb_presentations||0),0),
      nb_signatures:        rows.reduce((a,r)=>a+(r.nb_signatures||0),0),
    }
  }

  const trend = selectedCR ? Array.from({ length: 6 }, (_, i) => {
    const w = semaine - 5 + i
    const s = getStats(selectedCR, w)
    return { name: 'S' + w, Entretiens: s.nb_entretiens, Présentations: s.nb_presentations, Signatures: s.nb_signatures }
  }) : []

  if (!selectedCR) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
      {crList.map((cr, i) => {
        const [bg, fg] = CR_COLORS[i % CR_COLORS.length]
        return (
          <div key={cr} onClick={() => { setSelectedCR(cr); setCrIndex(i); setViewMode('semaine') }}
            style={{ background: bg, borderRadius: 12, padding: '12px 8px', cursor: 'pointer', textAlign: 'center' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: fg, margin: '0 auto 6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 12 }}>
              {cr.slice(0, 2).toUpperCase()}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: fg }}>{cr}</div>
          </div>
        )
      })}
    </div>
  )

  const couleur = CR_COLORS[crIndex % CR_COLORS.length]
  const stats     = getStats(selectedCR, semaine)
  const statsPrev = getStats(selectedCR, semaine - 1)
  const statsAnn  = getAnnualStats(selectedCR)
  const p = key => semaine > 1 ? statsPrev[key] : undefined

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: couleur[0], borderRadius: 12, marginBottom: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: couleur[1], display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14, flexShrink: 0 }}>
          {selectedCR.slice(0, 2).toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: couleur[1] }}>{selectedCR}</div>
          <div style={{ fontSize: 10, color: couleur[1], opacity: 0.7 }}>Chargée de recrutement</div>
        </div>
        <button onClick={() => setSelectedCR(null)} style={{ background: 'none', border: `1px solid ${couleur[1]}40`, borderRadius: 7, padding: '4px 8px', cursor: 'pointer', fontSize: 11, color: couleur[1] }}>← Retour</button>
      </div>

      <div style={{ display: 'flex', background: couleur[0], borderRadius: 10, padding: 3, marginBottom: 14, border: `1px solid ${couleur[1]}30` }}>
        {[['semaine', '📅 Semaine'], ['annuel', '📊 Annuel']].map(([id, label]) => (
          <button key={id} onClick={() => setViewMode(id)} style={{ flex: 1, padding: '7px 0', border: 'none', borderRadius: 8, fontSize: 11, fontWeight: viewMode === id ? 700 : 400, background: viewMode === id ? couleur[1] : 'transparent', color: viewMode === id ? '#fff' : couleur[1], cursor: 'pointer', transition: 'all 0.2s' }}>
            {label}
          </button>
        ))}
      </div>

      {viewMode === 'semaine' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 14 }}>
            {RH_KPIS.map(k => {
              if (k.key === 'nb_entretiens') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)}
                  rows={allRdv.filter(r => r.cr_nom === selectedCR && r.semaine === semaine)} />
              )
              if (k.key === 'nb_candidats_valides') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)}
                  rows={allRdv.filter(r => r.cr_nom === selectedCR && r.semaine === semaine && r.valide)} />
              )
              if (k.key === 'nb_cv_envoyes') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)}
                  rows={allCv.filter(r => r.cr_nom === selectedCR && r.semaine === semaine)} />
              )
              if (k.key === 'nb_presentations') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)}
                  rows={allPres.filter(r => r.cr_nom === selectedCR && r.semaine === semaine)} />
              )
              if (k.key === 'nb_signatures') return (
                <KpiCardDetailRH key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)}
                  rows={allSigs.filter(r => r.cr_nom === selectedCR && r.semaine === semaine)} />
              )
              return <KpiCard key={k.key} label={k.label} value={stats[k.key]} color={k.color} bg={k.bg} previous={p(k.key)} />
            })}
          </div>
          <SectionTitle title="Évolution" color={couleur[1]} icon="📈" />
          <div style={{ background: couleur[0], borderRadius: 12, padding: 12, marginBottom: 14, border: `1px solid ${couleur[1]}20` }}>
            <ResponsiveContainer width="100%" height={110}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: couleur[1] }} />
                <YAxis tick={{ fontSize: 10, fill: couleur[1] }} />
                <Tooltip />
                <Line type="monotone" dataKey="Entretiens" stroke="#534AB7" strokeWidth={2} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="Présentations" stroke="#633806" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="4 3" />
                <Line type="monotone" dataKey="Signatures" stroke="#72243E" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="2 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
          {RH_KPIS.map(k => {
            if (k.key === 'nb_entretiens') return (
              <KpiCardDetailRH key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg}
                rows={allRdv.filter(r => r.cr_nom === selectedCR)} />
            )
            if (k.key === 'nb_candidats_valides') return (
              <KpiCardDetailRH key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg}
                rows={allRdv.filter(r => r.cr_nom === selectedCR && r.valide)} />
            )
            if (k.key === 'nb_cv_envoyes') return (
              <KpiCardDetailRH key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg}
                rows={allCv.filter(r => r.cr_nom === selectedCR)} />
            )
            if (k.key === 'nb_presentations') return (
              <KpiCardDetailRH key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg}
                rows={allPres.filter(r => r.cr_nom === selectedCR)} />
            )
            if (k.key === 'nb_signatures') return (
              <KpiCardDetailRH key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg}
                rows={allSigs.filter(r => r.cr_nom === selectedCR)} />
            )
            return <KpiCard key={k.key} label={k.label + ' (annuel)'} value={statsAnn[k.key]} color={k.color} bg={k.bg} />
          })}
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────
// RDV PROGRAMMÉS — carte KPI (14 prochains jours)
// ─────────────────────────────────────────────
function RdvProgrammesKpiCard({ items, iaList }) {
  const [open, setOpen] = useState(false)
  const color = '#2563EB', bg = '#EFF6FF'
  const equipeView = !!iaList

  const byIa = equipeView
    ? iaList
        .filter(ia => ia.nom !== 'Anthony' && !ia.nom.toLowerCase().includes('p1'))
        .map(ia => ({ id: ia.id, nom: ia.nom, count: items.filter(r => r.ia_id === ia.id).length }))
        .sort((a, b) => a.count - b.count)
    : []

  const sorted = [...items].sort((a, b) => (a.date_rdv + a.heure_rdv).localeCompare(b.date_rdv + b.heure_rdv))

  return (
    <div>
      <div onClick={() => items.length > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: items.length > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>RDV programmés (14j)</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{items.length}</div>
          </div>
        </div>
        {items.length > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {equipeView && byIa.length > 0 && (
            <>
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: 6 }}>Par membre de l'équipe</div>
              {byIa.map(m => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: m.count === 0 ? '#FEF2F2' : '#fff', border: `1.5px solid ${m.count === 0 ? '#FECACA' : '#DBEAFE'}` }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: m.count === 0 ? '#B91C1C' : '#1E40AF' }}>{m.nom}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: m.count === 0 ? '#B91C1C' : '#2563EB' }}>{m.count}</span>
                </div>
              ))}
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', margin: '10px 0 6px' }}>Détail des RDV à venir</div>
            </>
          )}
          {sorted.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun RDV programmé</div>
          ) : sorted.map(r => {
            const objetColor = RDV_PROG_OBJET_COLORS[r.objet_meeting] || color
            return (
              <div key={r.id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: `1.5px solid ${color}30` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#1E40AF' }}>{r.prenom} {r.nom}{r.fonction ? ` · ${r.fonction}` : ''}</div>
                  {r.objet_meeting && <span style={{ fontSize: 9, fontWeight: 700, color: objetColor, background: objetColor + '18', borderRadius: 5, padding: '1px 6px', flexShrink: 0 }}>{RDV_OBJET_LABELS[r.objet_meeting] || r.objet_meeting}</span>}
                </div>
                <div style={{ fontSize: 11, color, marginTop: 2 }}>🏢 {r.client}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, color, opacity: 0.7 }}>📅 {new Date(r.date_rdv).toLocaleDateString('fr-FR')} à {r.heure_rdv?.slice(0, 5)}</span>
                  <span style={{ fontSize: 10, color, opacity: 0.7 }}>{r.modalite === 'teams' ? '💻 Teams' : '🤝 Physique'}</span>
                  {r.ia?.nom && <span style={{ fontSize: 10, color, opacity: 0.7 }}>👤 {r.ia.nom}</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// CONTACTS VUS PLUSIEURS FOIS (cumul annuel) — détecte le "sur-arrosage"
// des mêmes interlocuteurs plutôt qu'un élargissement du portefeuille
// ─────────────────────────────────────────────
function buildContactRepeats(rdvDetailsAnnuel) {
  const groups = {}
  for (const r of rdvDetailsAnnuel) {
    if (!r.contact_id) continue
    const key = r.ia_id + '|' + r.contact_id
    if (!groups[key]) groups[key] = { ia_id: r.ia_id, contact_id: r.contact_id, nom: r.nom, prenom: r.prenom, clients: new Set(), count: 0, lastDate: r.date_meeting }
    const g = groups[key]
    g.count += 1
    if (r.client) g.clients.add(r.client)
    if (r.date_meeting && (!g.lastDate || r.date_meeting > g.lastDate)) g.lastDate = r.date_meeting
  }
  return Object.values(groups).filter(g => g.count >= 2)
}

function ContactsRepetesKpiCard({ rdvDetailsAnnuel, iaList, annee }) {
  const [open, setOpen] = useState(false)
  const color = '#9F1239', bg = '#FFE4E6'
  const equipeView = !!iaList
  const repeats = buildContactRepeats(rdvDetailsAnnuel)

  const byIa = equipeView
    ? iaList
        .filter(ia => ia.nom !== 'Anthony' && !ia.nom.toLowerCase().includes('p1'))
        .map(ia => ({ id: ia.id, nom: ia.nom, count: repeats.filter(g => g.ia_id === ia.id).length }))
        .sort((a, b) => b.count - a.count)
    : []

  const sorted = [...repeats].sort((a, b) => b.count - a.count)

  return (
    <div>
      <div onClick={() => repeats.length > 0 && setOpen(o => !o)}
        style={{ background: bg, borderRadius: open ? '10px 10px 0 0' : 10, padding: '10px 12px', cursor: repeats.length > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 10, color, fontWeight: 600, opacity: 0.75, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.3px' }}>Contacts vus 2x+ (cumul {annee})</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{repeats.length}</div>
          </div>
        </div>
        {repeats.length > 0 && <span style={{ fontSize: 12, color, fontWeight: 700, marginLeft: 6 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 10 }}>
          {equipeView && byIa.some(m => m.count > 0) && (
            <>
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', marginBottom: 6 }}>Par membre de l'équipe</div>
              {byIa.filter(m => m.count > 0).map(m => (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 9px', marginBottom: 4, borderRadius: 7, background: '#fff', border: '1.5px solid #FECDD3' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#9F1239' }}>{m.nom}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#9F1239' }}>{m.count}</span>
                </div>
              ))}
              <div style={{ fontSize: 10, fontWeight: 700, color, opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.3px', margin: '10px 0 6px' }}>Détail des contacts concernés</div>
            </>
          )}
          {sorted.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '6px 0', fontStyle: 'italic' }}>Aucun contact revu plusieurs fois</div>
          ) : sorted.map(g => {
            const ia = equipeView ? iaList.find(i => i.id === g.ia_id) : null
            return (
              <div key={g.ia_id + '-' + g.contact_id} style={{ background: '#fff', borderRadius: 8, padding: '8px 10px', marginBottom: 6, border: '1.5px solid #FECDD3' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#9F1239' }}>{g.prenom} {g.nom}</div>
                  <span style={{ fontSize: 9, fontWeight: 700, color: '#fff', background: '#9F1239', borderRadius: 20, padding: '2px 8px', flexShrink: 0 }}>{g.count}x</span>
                </div>
                {g.clients.size > 0 && <div style={{ fontSize: 11, color, marginTop: 2 }}>🏢 {[...g.clients].join(', ')}</div>}
                <div style={{ display: 'flex', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                  {g.lastDate && <span style={{ fontSize: 10, color, opacity: 0.7 }}>📅 Dernier RDV : {new Date(g.lastDate).toLocaleDateString('fr-FR')}</span>}
                  {ia?.nom && <span style={{ fontSize: 10, color, opacity: 0.7 }}>👤 {ia.nom}</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────
// COMPOSANT PRINCIPAL
// ─────────────────────────────────────────────
// Style du dashboard unifié (demande d'Antho : plus d'écran scindé en deux, un seul écran qui défile,
// avec un rendu plus visuel — cartes blanches avec ombre légère, icônes par section, dégradés sur le
// bouton réunion et les fonds de section). Les cartes KPI individuelles gardent leur fond coloré propre
// à chaque indicateur (inchangé, logique de clic/dépli non touchée) ; seule une légère ombre leur est
// ajoutée via ".dm-kpi-grid > div" pour qu'elles se détachent sur le nouveau fond gris clair.
const DASHBOARD_STYLE = `
.dm-root { background: #F3F4F7; border-radius: 18px; padding: 18px 18px 26px; }
.dm-topbar { display: flex; justify-content: flex-end; margin-bottom: 4px; }
.dm-btn-reunion { display: flex; align-items: center; gap: 7px; padding: 9px 18px; background: linear-gradient(135deg,#6366F1,#4338CA); color: #fff; border: none; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 4px 10px rgba(67,56,202,0.25); }

.dm-section { margin-bottom: 24px; border-radius: 20px; padding: 20px 20px 22px; }
.dm-commerce { background: linear-gradient(160deg, #F5F3FF 0%, #FBFAFF 55%); border: 1px solid #ECE8FF; }
.dm-recrutement { background: linear-gradient(160deg, #F0FBF7 0%, #FBFEFD 55%); border: 1px solid #DFF5EC; }

.dm-section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; flex-wrap: wrap; gap: 10px; }
.dm-section-title { font-size: 17px; font-weight: 800; display: flex; align-items: center; gap: 10px; color: #1F2430; }
.dm-section-icon { width: 34px; height: 34px; border-radius: 11px; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 3px 8px rgba(0,0,0,0.08); flex-shrink: 0; }
.dm-commerce .dm-section-icon { background: linear-gradient(135deg,#8B5CF6,#6D28D9); }
.dm-recrutement .dm-section-icon { background: linear-gradient(135deg,#34D399,#0F6E56); }

.dm-week-nav { display: flex; gap: 4px; align-items: center; background: #fff; border-radius: 10px; padding: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.07); }
.dm-week-nav button { width: 24px; height: 24px; border-radius: 7px; font-size: 13px; border: none; background: none; cursor: pointer; }
.dm-week-nav span { font-size: 12px; font-weight: 800; padding: 0 8px; }
.dm-commerce .dm-week-nav span, .dm-commerce .dm-week-nav button { color: #6D28D9; }
.dm-recrutement .dm-week-nav span, .dm-recrutement .dm-week-nav button { color: #0F6E56; }

.dm-icon-btn { padding: 4px 9px; border: none; background: #fff; border-radius: 8px; font-size: 12px; cursor: pointer; box-shadow: 0 1px 3px rgba(0,0,0,0.07); }

.dm-toggle { display: inline-flex; background: #fff; border-radius: 11px; padding: 3px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.07); }
.dm-toggle button { padding: 8px 18px; border: none; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; background: none; color: #666; }
.dm-commerce .dm-toggle button.dm-active { background: linear-gradient(135deg,#8B5CF6,#6D28D9); color: #fff; font-weight: 700; }
.dm-recrutement .dm-toggle button.dm-active { background: linear-gradient(135deg,#34D399,#0F6E56); color: #fff; font-weight: 700; }

.dm-kpi-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-bottom: 18px; }
.dm-kpi-grid > div { border-radius: 10px; box-shadow: 0 1px 3px rgba(20,20,43,0.07), 0 1px 2px rgba(20,20,43,0.04); overflow: hidden; }

.dm-row-split { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: 14px; align-items: start; }
.dm-panel-sub { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 1px 3px rgba(20,20,43,0.07), 0 1px 2px rgba(20,20,43,0.04); }
.dm-sub-title { font-size: 12.5px; font-weight: 800; margin-bottom: 12px; display: flex; align-items: center; gap: 7px; color: #2B2A3D; }

@media (max-width: 1150px) {
  .dm-kpi-grid { grid-template-columns: repeat(3, 1fr); }
  .dm-row-split { grid-template-columns: 1fr; }
}
`

export default function DashboardManager({ restrictedScope = null }) {
  const semaine = currentWeek()
  const annee = new Date().getFullYear()
  const [selectedWeek, setSelectedWeek] = useState(semaine)
  const [saisies, setSaisies] = useState([])
  const [iaList, setIaList] = useState([])
  const [p1Data, setP1Data] = useState([])
  const [positionnements, setPositionnements] = useState([])
  const [rdvProgrammes, setRdvProgrammes] = useState([])
  const [rdvDetailsAnnuel, setRdvDetailsAnnuel] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [showReunion, setShowReunion] = useState(false)

  const load = async () => {
    const todayISO = new Date().toISOString().slice(0, 10)
    const in14ISO = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
    const [{ data: all }, { data: ia }, { data: p1 }, { data: pos }, { data: rdvProg }, { data: rdvDet }] = await Promise.all([
      supabase.from('saisies').select('*, ia(nom)').eq('annee', annee),
      supabase.from('ia').select('*').order('nom'),
      supabase.from('p1').select('*, ia(nom)').eq('annee', annee),
      supabase.from('positionnements').select('*').eq('annee', annee),
      supabase.from('rdv_programmes').select('*, ia(nom)').gte('date_rdv', todayISO).lte('date_rdv', in14ISO),
      supabase.from('rdv_details').select('ia_id, contact_id, nom, prenom, client, date_meeting').eq('annee', annee),
    ])
    setSaisies(all || [])
    setIaList((ia || []).filter(i => i.statut !== 'ancien' && i.type !== 'cr'))
    setP1Data(p1 || [])
    setPositionnements(pos || [])
    setRdvProgrammes(rdvProg || [])
    setRdvDetailsAnnuel(rdvDet || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    const app = document.querySelector('.app')
    if (app) app.classList.add('wide')
    return () => { if (app) app.classList.remove('wide') }
  }, [])

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 28 }}>⏳</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Chargement du dashboard...</div>
    </div>
  )

  // Périmètre actif : imposé quand cette instance est dédiée à un sous-manager
  // (accès restreint de Romain par liste de noms, Dashboard SOL (AS) de Sandra par entité, ou onglet
  // "Dashboard Romain"/"Dashboard SOL (AS)" côté Anthony) ; sinon vue complète (équipe d'Anthony, en
  // excluant explicitement l'entité de Sandra pour rester étanche).
  const activeScope = restrictedScope || null
  const scopedIaList = activeScope
    ? (activeScope.entite ? iaList.filter(ia => ia.entite === activeScope.entite) : iaList.filter(ia => activeScope.members.includes(ia.nom) && ia.entite !== 'sandra'))
    : iaList.filter(ia => ia.entite !== 'sandra')
  const scopedIds = new Set(scopedIaList.map(ia => ia.id))
  const scopedSaisies = activeScope ? saisies.filter(s => scopedIds.has(s.ia_id)) : saisies
  const scopedP1Data = activeScope ? p1Data.filter(p => scopedIds.has(p.ia_id)) : p1Data
  const scopedPositionnements = activeScope ? positionnements.filter(p => scopedIds.has(p.ia_id)) : positionnements
  const scopedRdvProgrammes = activeScope ? rdvProgrammes.filter(r => scopedIds.has(r.ia_id)) : rdvProgrammes
  const scopedRdvDetailsAnnuel = activeScope ? rdvDetailsAnnuel.filter(r => scopedIds.has(r.ia_id)) : rdvDetailsAnnuel

  return (
    <div className="dm-root">
      <style>{DASHBOARD_STYLE}</style>

      {/* Bouton réunion — visible en vue complète (Anthony) et pour un périmètre qui garde le
          Recrutement (Sandra), pas pour un accès restreint par liste de membres (Romain) */}
      {(!activeScope || activeScope.showRecrutement) && (
        <div className="dm-topbar">
          <button onClick={() => setShowReunion(true)} className="dm-btn-reunion">
            🗓 Préparer la réunion — S{selectedWeek - 1}
          </button>
        </div>
      )}

      {/* Dashboard unifié : Commerce et Recrutement empilés en pleine largeur, un seul défilement
          (demande d'Antho — avant : deux panneaux scindés avec scroll indépendant) */}
      <PanneauCommerce
        saisies={scopedSaisies}
        iaList={scopedIaList}
        p1Data={scopedP1Data}
        positionnements={scopedPositionnements}
        rdvProgrammes={scopedRdvProgrammes}
        rdvDetailsAnnuel={scopedRdvDetailsAnnuel}
        selectedWeek={selectedWeek}
        setSelectedWeek={setSelectedWeek}
        semaine={semaine}
        annee={annee}
        refreshKey={refreshKey}
        onRefresh={() => { load(); setRefreshKey(k => k + 1) }}
        scopedIds={activeScope ? scopedIds : null}
      />
      {(!activeScope || activeScope.showRecrutement) && (
        <PanneauRecrutement semaine={selectedWeek} setSemaine={setSelectedWeek} entite={activeScope ? activeScope.entite : null} />
      )}

      {/* Modale réunion */}
      {showReunion && (
        <ModalReunion
          saisies={scopedSaisies}
          iaList={scopedIaList}
          positionnements={scopedPositionnements}
          selectedWeek={selectedWeek - 1}
          annee={annee}
          onClose={() => setShowReunion(false)}
          entite={activeScope ? activeScope.entite : null}
        />
      )}
    </div>
  )
}

// Grande carte de synthèse équipe (réunion) : valeur + tendance vs semaine précédente,
// avec un détail par IA dépliable (nom + valeur), les 0 remontés en premier et surlignés.
// Quand un membre du breakdown porte un champ `expected` (ex. prez à monter annoncées en S-1),
// une 3e couleur (ambre) signale une réalisation partielle, en plus du rouge (rien réalisé alors qu'annoncé).
function ReunionCard({ icon, label, value, previous, sublabel, color, bg, breakdown }) {
  const [open, setOpen] = useState(false)
  const hasBreakdown = breakdown && breakdown.length > 0
  const sorted = hasBreakdown ? [...breakdown].sort((a, b) => a.value - b.value) : []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => hasBreakdown && setOpen(o => !o)} style={{ padding: '16px 18px', cursor: hasBreakdown ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 18 }}>{icon}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>{label}</span>
          {hasBreakdown && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 13 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 32, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 4 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 11, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
        {sublabel && <div style={{ fontSize: 11, color, opacity: 0.7, marginTop: 6 }}>{sublabel}</div>}
      </div>

      {open && hasBreakdown && (
        <div style={{ padding: '0 18px 16px' }}>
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

// Carte "Positionnements ITC — détail par collaborateur" : contrairement à ReunionCard (qui liste les IA
// et leur total), ici chaque ligne est un collaborateur ITC poussé cette semaine, avec son total et,
// juste en dessous, le détail de qui l'a poussé (nom de l'IA + nombre de fois), en petites pastilles.
// Ex. : Mohamed Soilhi — 2, avec les pastilles "Stéphane (1)" et "Laila (1)".
function ReunionCardPositionnementsItc({ value, previous, items }) {
  const [open, setOpen] = useState(false)
  const color = '#4338CA', bg = '#E0E7FF'
  const hasItems = items && items.length > 0

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => hasItems && setOpen(o => !o)} style={{ padding: '16px 18px', cursor: hasItems ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 18 }}>📤</span>
          <span style={{ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Positionnements ITC — détail par collaborateur</span>
          {hasItems && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 13 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 32, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 4 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 11, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
      </div>

      {open && hasItems && (
        <div style={{ padding: '0 18px 16px' }}>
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
// Une présentation réalisée reste "en attente de retour" tant qu'Antho n'a pas dit si le client a
// répondu ou non ; ce statut se change ici même, en direct (update Supabase immédiat), pour préparer
// la réunion suivante en sachant qui est encore en attente, qui a signé, qui est resté sans suite.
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

// Carte unique "Présentations réalisées" : le total + tendance comme n'importe quelle carte réunion,
// et au clic le détail nominatif (qui a été présenté, chez quel client, quand) avec le statut de suivi
// modifiable directement dans la liste.
//
// Cette carte et "Retours de prez en attente" ci-dessous partagent maintenant la MÊME source de données
// (le tableau `presentationsWindow` chargé une seule fois dans ModalReunion, et le même `onStatutChange`
// qui écrit dans Supabase ET met à jour ce tableau partagé) : changer un statut ici se répercute donc
// immédiatement, sans rechargement, sur l'autre carte — plus besoin de fermer/rouvrir la modale.
function ReunionCardPresentationsDetail({ value, previous, sublabel, items, loading, onStatutChange }) {
  const [open, setOpen] = useState(false)
  const color = '#1E40AF', bg = '#DBEAFE'
  const details = items || []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => value > 0 && setOpen(o => !o)} style={{ padding: '16px 18px', cursor: value > 0 ? 'pointer' : 'default' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 18 }}>✅</span>
          <span style={{ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Présentations réalisées</span>
          {value > 0 && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 13 }}></i>}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 32, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
          {previous !== undefined && <div style={{ paddingBottom: 4 }}><Trend current={value} previous={previous} /></div>}
        </div>
        {previous !== undefined && <div style={{ fontSize: 11, color, opacity: 0.6, marginTop: 4 }}>Semaine précédente : {previous}</div>}
        {sublabel && <div style={{ fontSize: 11, color, opacity: 0.7, marginTop: 6 }}>{sublabel}</div>}
      </div>

      {open && (
        <div style={{ padding: '0 18px 16px' }}>
          <div style={{ borderTop: `1px solid ${color}25`, paddingTop: 10 }}>
            {/* Le total ci-dessus vient du compteur saisi par l'IA dans son formulaire hebdo ; la liste
                ci-dessous ne montre que les présentations pour lesquelles un détail (nom/client) a été
                rempli séparément dans l'onglet "Détail" de la saisie — les deux ne coïncident pas tant
                que ce détail n'est pas rempli pour chaque présentation déclarée. Ce n'est pas un bug :
                c'est ce qui manque encore en saisie. */}
            {!loading && details.length < value && (
              <div style={{ fontSize: 10.5, color, opacity: 0.85, background: '#fff', border: `1px solid ${color}30`, borderRadius: 7, padding: '7px 9px', marginBottom: 8, lineHeight: 1.4 }}>
                ⚠️ {value} présentation{value > 1 ? 's' : ''} déclarée{value > 1 ? 's' : ''} cette semaine, mais seulement {details.length} avec le détail (nom du contact + client) rempli dans la saisie — {value - details.length} manquant{value - details.length > 1 ? 's' : ''} pour être suivie{value - details.length > 1 ? 's' : ''} ici et dans « Retours de prez en attente ».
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

// "Retours de prez en attente" — différence avec la carte "Présentations réalisées" ci-dessus :
// celle-ci liste TOUTES les présentations de la semaine affichée quel que soit leur statut, alors que
// celle-ci est un FILTRE qui ne montre que celles encore "en attente de retour", sur S-1 + S en cours
// (donc peut inclure des présentations faites la semaine dernière, pas seulement celle-ci) — une checklist
// de relance à trancher avant la réunion. Statut changé ici ou dans l'autre carte : les deux se
// répercutent l'une sur l'autre en direct, puisqu'elles lisent le même tableau partagé (voir ModalReunion).
function ReunionCardPresentationsEnAttente({ selectedWeek, items, loading, onStatutChange }) {
  const [open, setOpen] = useState(false)
  const color = '#92400E', bg = '#FEF3C7'
  const enAttente = items || []

  return (
    <div style={{ background: bg, borderRadius: 14, overflow: 'hidden' }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: '16px 18px', cursor: 'pointer' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 18 }}>🔮</span>
          <span style={{ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.3px', opacity: 0.85, flex: 1 }}>Retours de prez en attente</span>
          <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" style={{ color, opacity: 0.6, fontSize: 13 }}></i>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ fontSize: 32, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{loading ? '…' : enAttente.length}</div>
        </div>
        <div style={{ fontSize: 11, color, opacity: 0.6, marginTop: 4 }}>À relancer · uniquement le statut "en attente" · S{selectedWeek - 1} et S{selectedWeek}</div>
        <div style={{ fontSize: 10, color, opacity: 0.5, marginTop: 2 }}>Ne compte que les présentations avec détail renseigné (comme ci-dessus)</div>
      </div>

      {open && (
        <div style={{ padding: '0 18px 16px' }}>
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

function ModalReunion({ saisies, iaList, positionnements, selectedWeek, annee, onClose, entite = null }) {
  const [crReporting, setCrReporting] = useState([])
  const [crLoading, setCrLoading] = useState(true)
  const [crList, setCrList] = useState([])

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // Recrutement chargé à part (léger, seulement à l'ouverture de la modale) : mêmes 5 KPIs
  // que le panneau Recrutement, sommés par CR pour la semaine affichée.
  useEffect(() => {
    let active = true
    supabase.from('cr_reporting').select('*').eq('annee', annee).then(({ data }) => {
      if (active) { setCrReporting(data || []); setCrLoading(false) }
    })
    return () => { active = false }
  }, [annee])

  // Liste des CR, dynamique (table ia, type='cr') — mêmes conventions que PanneauRecrutement, scopée
  // par entité pour rester étanche entre l'équipe d'Anthony et celle de Sandra.
  useEffect(() => {
    let active = true
    supabase.from('ia').select('nom, entite').eq('type', 'cr').neq('statut', 'ancien').order('nom').then(({ data }) => {
      if (active) setCrList((data || []).filter(r => entite ? r.entite === entite : r.entite !== 'sandra').map(r => r.nom))
    })
    return () => { active = false }
  }, [entite])

  // Détail des présentations (S-1 + S en cours), chargé UNE SEULE FOIS ici et partagé entre les cartes
  // "Présentations réalisées" et "Retours de prez en attente" : elles filtrent chacune ce même tableau
  // différemment (par semaine pour l'une, par statut pour l'autre), et un changement de statut passe par
  // le même updater — donc une carte reflète en direct ce qui est modifié dans l'autre, sans refetch.
  const [presentationsWindow, setPresentationsWindow] = useState([])
  const [presentationsLoading, setPresentationsLoading] = useState(true)

  useEffect(() => {
    let active = true
    setPresentationsLoading(true)
    supabase.from('details_resultats').select('*, ia(nom)').eq('annee', annee).eq('type', 'presentation').in('semaine', [selectedWeek - 1, selectedWeek]).order('date').then(({ data }) => {
      if (active) { setPresentationsWindow(data || []); setPresentationsLoading(false) }
    })
    return () => { active = false }
  }, [annee, selectedWeek])

  const updatePresentationStatut = async (id, statut_suivi) => {
    setPresentationsWindow(ps => ps.map(p => p.id === id ? { ...p, statut_suivi } : p))
    await supabase.from('details_resultats').update({ statut_suivi }).eq('id', id)
  }

  const weekData = saisies.filter(s => s.semaine === selectedWeek)
  const prevData = saisies.filter(s => s.semaine === selectedWeek - 1)
  const sum = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)
  const pipe = (data) => sum(data, 'besoins_sans_solution') + sum(data, 'attente_retour') + sum(data, 'attente_retour_prez')

  const iasFiltrees = iaList.filter(ia => ia.nom !== 'Anthony' && !ia.nom.toLowerCase().includes('p1'))
  // Détail par IA : sommé sur la semaine affichée (S{selectedWeek}), tous les membres de l'équipe
  // apparaissent (y compris à 0) pour repérer d'un coup d'œil qui n'a rien déclaré.
  const byIa = (key) => iasFiltrees.map(ia => ({ nom: ia.nom, value: sum(weekData.filter(s => s.ia_id === ia.id), key) }))
  const pipeByIa = iasFiltrees.map(ia => ({ nom: ia.nom, value: pipe(weekData.filter(s => s.ia_id === ia.id)) }))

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

  // Positionnements ITC : mêmes conventions (semaine affichée vs S-1 + détail par IA).
  const weekPositionnements = positionnements.filter(x => x.semaine === selectedWeek)
  const prevPositionnements = positionnements.filter(x => x.semaine === selectedWeek - 1)
  const positionnementsByIa = iasFiltrees.map(ia => ({ nom: ia.nom, value: weekPositionnements.filter(x => x.ia_id === ia.id).length }))
  // Même semaine, mais regroupé par collaborateur ITC poussé plutôt que par IA : pour chaque nom,
  // le total et, en détail, quel(s) IA l'ont poussé et combien de fois chacun (ex. Mohamed Soilhi (2) → Stéphane (1), Laila (1)).
  const positionnementsByItc = Object.values(
    weekPositionnements.reduce((acc, x) => {
      const nom = (x.collaborateur_itc || '').trim() || '(non renseigné)'
      if (!acc[nom]) acc[nom] = { nom, count: 0, byIaCounts: {} }
      acc[nom].count += 1
      const iaNom = iasFiltrees.find(ia => ia.id === x.ia_id)?.nom || '—'
      acc[nom].byIaCounts[iaNom] = (acc[nom].byIaCounts[iaNom] || 0) + 1
      return acc
    }, {})
  )
    .map(x => ({ nom: x.nom, count: x.count, byIa: Object.entries(x.byIaCounts).map(([nom, count]) => ({ nom, count })).sort((a, b) => b.count - a.count) }))
    .sort((a, b) => b.count - a.count)

  // Recrutement : mêmes calculs équipe (semaine affichée vs S-1) + détail par CR.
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

  return createPortal(
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: '#1a1a2e', zIndex: 9999, overflowY: 'auto', padding: '24px 16px' }}>
      <div style={{ background: '#1a1a2e', borderRadius: 18, width: '100%', maxWidth: 900, margin: '0 auto' }}>

        {/* Header modale */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#fff' }}>🗓 Réunion — Semaine {selectedWeek}</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 3 }}>Synthèse équipe · Commerce</div>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13, color: '#fff' }}>✕ Fermer</button>
        </div>

        {/* KPIs équipe */}
        <div style={{ padding: '20px 24px 4px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, background: '#1a1a2e' }}>
          <ReunionCard icon="📅" label="RDV réalisés" value={rdv} previous={rdvPrev} color="#6D28D9" bg="#EDE9FE" breakdown={byIa('total_rdv')} />
          <ReunionCard icon="🎉" label="Signatures" value={signatures} previous={signaturesPrev} color="#9D174D" bg="#FCE7F3" breakdown={byIa('signatures')} />
          <ReunionCardPresentationsDetail value={prezRealisees} previous={prezRealiseesPrev}
            sublabel={`Annoncées en S${selectedWeek - 1} : ${prezAnnonceesSemPrec} · ${prezAnnonceesSemPrec > 0 ? Math.round((prezRealisees / prezAnnonceesSemPrec) * 100) + '% réalisé' : 'aucune annonce'}`}
            items={presentationsWindow.filter(p => p.semaine === selectedWeek)} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
          <ReunionCard icon="🔀" label="Pipe équipe" value={pipeActuel} previous={pipePrec} color="#854D0E" bg="#FEF9C3" breakdown={pipeByIa} />
          <ReunionCard icon="📋" label={`Prez à monter annoncées (S${selectedWeek})`} value={prezAMonterCetteSemaine} previous={prezAMonterPrec}
            sublabel="Objectif de présentations pour la suite" color="#374151" bg="#F3F4F6" breakdown={byIa('presentations_a_monter')} />
          <ReunionCard icon="📤" label="Positionnements ITC" value={weekPositionnements.length} previous={prevPositionnements.length} color="#4338CA" bg="#E0E7FF" breakdown={positionnementsByIa} />
          <ReunionCardPositionnementsItc value={weekPositionnements.length} previous={prevPositionnements.length} items={positionnementsByItc} />
          <ReunionCardPresentationsEnAttente selectedWeek={selectedWeek}
            items={presentationsWindow.filter(p => p.statut_suivi === 'en_attente')} loading={presentationsLoading} onStatutChange={updatePresentationStatut} />
        </div>

        {/* KPIs recrutement */}
        <div style={{ padding: '4px 24px 24px', background: '#1a1a2e', borderRadius: '0 0 18px 18px' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '4px 0 12px' }}>👥 Recrutement</div>
          {crLoading ? (
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>Chargement…</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <ReunionCard icon="🗣" label="Entretiens" value={entretiens} previous={entretiensPrev} color="#534AB7" bg="#EEEDFE" breakdown={byCr('nb_entretiens')} />
              <ReunionCard icon="✔️" label="Candidats validés" value={candidatsValides} previous={candidatsValidesPrev} color="#085041" bg="#E1F5EE" breakdown={byCr('nb_candidats_valides')} />
              <ReunionCard icon="📤" label="CV envoyés" value={cvEnvoyes} previous={cvEnvoyesPrev} color="#0C447C" bg="#E6F1FB" breakdown={byCr('nb_cv_envoyes')} />
              <ReunionCard icon="✅" label="Présentations" value={presentationsCr} previous={presentationsCrPrev} color="#633806" bg="#FAEEDA" breakdown={byCr('nb_presentations')} />
              <ReunionCard icon="🎉" label="Signatures" value={signaturesCr} previous={signaturesCrPrev} color="#72243E" bg="#FBEAF0" breakdown={byCr('nb_signatures')} />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
