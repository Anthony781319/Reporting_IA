import { useState, useEffect, useMemo } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { supabase } from '../supabase'

// "Mon dashboard" — espace personnel d'un BM (onglet à côté de "Ma saisie") :
//  1. Tableau de bord : cumul de l'année (RDV, présentations, signatures, démarrages, fins de mission),
//     comparé à la moyenne de l'équipe, + courbe semaine par semaine.
//  2. Historique : navigation semaine par semaine dans ses propres saisies (compteurs, RDV avec
//     compte rendu, présentations / signatures / démarrages / fins de mission détaillés).
//  3. Comptes : mini-CRM lié au COMPTE CLIENT (pas au BM) — un BM qui reprend un compte voit tous les
//     contacts déjà rencontrés chez ce client par toute l'équipe, avec l'historique des RDV.
// Lecture seule : aucune écriture en base depuis cette page.

const currentWeek = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7)
}

const ACCENT = '#534AB7'
const ACCENT_LIGHT = '#EEEDFE'
const TITLE = '#101828'
const TEXT = '#344054'
const MUTED = '#667085'
const BORDER = '#EAECF0'

const OBJET_LABELS = { prospect: 'Prospect', decouverte: 'Découverte', client: 'Client', presentation: 'Présentation' }
const OBJET_COLORS = { prospect: '#534AB7', decouverte: '#0F6E56', client: '#BA7517', presentation: '#993556' }

const KPIS = [
  { key: 'total_rdv',       label: 'RDV réalisés',     color: '#534AB7', icon: 'ti-calendar-event', detail: null },
  { key: 'presentations',   label: 'Présentations',    color: '#1E40AF', icon: 'ti-presentation',   detail: 'presentation' },
  { key: 'signatures',      label: 'Signatures',       color: '#9D174D', icon: 'ti-writing-sign',   detail: 'signature' },
  { key: 'demarrages',      label: 'Démarrages',       color: '#065F46', icon: 'ti-rocket',         detail: 'demarrage' },
  { key: 'fins_de_mission', label: 'Fins de mission',  color: '#92400E', icon: 'ti-flag',           detail: 'fin_mission' },
]

const DETAIL_TYPES = [
  { type: 'presentation', label: 'Présentations',   color: '#1E40AF' },
  { type: 'signature',    label: 'Signatures',      color: '#9D174D' },
  { type: 'demarrage',    label: 'Démarrages',      color: '#065F46' },
  { type: 'fin_mission',  label: 'Fins de mission', color: '#92400E' },
]

const PIPE_FIELDS = [
  ['besoins_detectes', 'Besoins détectés'], ['rdv_candidats', 'RDV candidat'], ['cv_envoyes', 'Solutions envoyées'],
  ['attente_retour', 'Attente réponse client'], ['attente_retour_prez', 'Attente retour prez'], ['besoins_sans_solution', 'Besoins sans solution'],
]

// ---------- utilitaires ----------
const fmtDate = (d) => (d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('fr-FR') : '')
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
const cap = (s) => (s || '').trim().replace(/\s+/g, ' ')
const personName = (prenom, nom) => [cap(prenom), cap(nom).toUpperCase()].filter(Boolean).join(' ')

// Récupère toutes les lignes d'une requête (Supabase plafonne à 1000 lignes par appel)
const fetchAll = async (build) => {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999)
    if (error || !data) break
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

// Regroupe les variantes d'un même client ("BPCE IT", "bpce ", "BPCE") sous une même clé de compte :
// une clé normalisée qui commence par une clé plus courte (≥ 3 caractères) est rattachée à celle-ci.
const buildAccountResolver = (rawNames) => {
  const keys = [...new Set(rawNames.map(norm).filter(Boolean))].sort((a, b) => a.length - b.length)
  const parent = {}
  const roots = []
  keys.forEach(k => {
    const root = roots.find(r => r.length >= 3 && k.startsWith(r))
    if (root) parent[k] = root
    else { parent[k] = k; roots.push(k) }
  })
  return (name) => parent[norm(name)] || norm(name)
}

// ---------- petits composants ----------
const Card = ({ children, style, accent, className }) => (
  <div className={'md-card' + (accent ? ' md-card-accent' : '') + (className ? ' ' + className : '')} style={{ '--accent': accent || ACCENT, ...style }}>{children}</div>
)

const CardTitle = ({ icon, children, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {icon && <div className="md-chip"><i className={`ti ${icon}`} aria-hidden="true" /></div>}
      <div style={{ fontSize: 19, fontWeight: 800, color: '#0B1023', letterSpacing: '-0.015em' }}>{children}</div>
    </div>
    {right}
  </div>
)

const ObjetBadge = ({ objet }) => objet ? (
  <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: (OBJET_COLORS[objet] || MUTED) + '18', color: OBJET_COLORS[objet] || MUTED, whiteSpace: 'nowrap' }}>
    {OBJET_LABELS[objet] || objet}
  </span>
) : null

const Empty = ({ children }) => <div style={{ fontSize: 14, color: MUTED, padding: '8px 0' }}>{children}</div>

// Une ligne de RDV dépliable (compte rendu)
const RdvRow = ({ r, showBm, showClient = true }) => {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ borderLeft: '3px solid ' + (OBJET_COLORS[r.objet_meeting] || BORDER), background: '#F9FAFB', borderRadius: 8, padding: '8px 10px', marginBottom: 6, cursor: r.compte_rendu ? 'pointer' : 'default' }} onClick={() => setOpen(o => !o)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13.5, color: MUTED, minWidth: 70 }}>{fmtDate(r.date_meeting)}</span>
        <ObjetBadge objet={r.objet_meeting} />
        <span style={{ fontSize: 14.5, fontWeight: 600, color: TITLE }}>{personName(r.prenom, r.nom) || '—'}</span>
        {r.fonction && <span style={{ fontSize: 13.5, color: MUTED }}>· {cap(r.fonction)}</span>}
        {showClient && r.client && <span style={{ fontSize: 13.5, color: TEXT }}>· {cap(r.client)}{r.entite ? ' / ' + cap(r.entite) : ''}</span>}
        {showBm && r.bm && <span style={{ fontSize: 12.5, color: ACCENT, fontWeight: 600, marginLeft: 'auto' }}>vu par {r.bm}</span>}
        {r.compte_rendu && <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} style={{ fontSize: 14.5, color: MUTED, marginLeft: showBm ? 0 : 'auto' }} aria-hidden="true" />}
      </div>
      {open && r.compte_rendu && (
        <div style={{ marginTop: 8, fontSize: 14, color: TEXT, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{r.compte_rendu}</div>
      )}
    </div>
  )
}

const DetailRow = ({ d, color, showBm }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 14, padding: '6px 10px', borderLeft: '3px solid ' + color, background: '#F9FAFB', borderRadius: 8, marginBottom: 6 }}>
    <span style={{ fontWeight: 600, color: TITLE }}>{cap(d.nom_prenom) || '—'}</span>
    {d.client && <span style={{ color: TEXT }}>· {cap(d.client)}</span>}
    {d.tjm && <span style={{ color: MUTED }}>· TJM {cap(d.tjm)}</span>}
    {d.date_signature && <span style={{ color: MUTED }}>· signé le {fmtDate(d.date_signature)}</span>}
    {d.date && <span style={{ color: MUTED }}>· {fmtDate(d.date)}</span>}
    {showBm && d.bm && <span style={{ fontSize: 12.5, color: ACCENT, fontWeight: 600, marginLeft: 'auto' }}>{d.bm}</span>}
  </div>
)

// =====================================================================
export default function MonDashboard({ iaId, iaName }) {
  const thisYear = new Date().getFullYear()
  const [annee, setAnnee] = useState(thisYear)
  const [view, setView] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)

  // Débloque la largeur du conteneur global (même mécanique que Ma saisie)
  useEffect(() => {
    const app = document.querySelector('.app')
    if (app) app.classList.add('wide')
    return () => { if (app) app.classList.remove('wide') }
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const [ia, saisies, details, rdv, contacts, rdvProg] = await Promise.all([
        fetchAll(() => supabase.from('ia').select('id, nom, statut, type, entite')),
        fetchAll(() => supabase.from('saisies').select('*')),
        fetchAll(() => supabase.from('details_resultats').select('*')),
        fetchAll(() => supabase.from('rdv_details').select('*')),
        fetchAll(() => supabase.from('contacts').select('*')),
        fetchAll(() => supabase.from('rdv_programmes').select('*')),
      ])
      if (cancelled) return
      const bmById = {}
      ia.forEach(i => { bmById[i.id] = i.nom })
      const withBm = (rows) => rows.map(r => ({ ...r, bm: bmById[r.ia_id] || '' }))
      setData({ ia, bmById, saisies, details: withBm(details), rdv: withBm(rdv), contacts, rdvProg: withBm(rdvProg) })
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [iaId])

  const years = useMemo(() => {
    if (!data) return [thisYear]
    const ys = new Set(data.saisies.filter(s => s.ia_id === iaId).map(s => s.annee))
    ys.add(thisYear)
    return [...ys].filter(Boolean).sort((a, b) => b - a)
  }, [data, iaId, thisYear])

  if (loading || !data) {
    return <div style={{ padding: 40, textAlign: 'center', color: MUTED }}><div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>Chargement de ton dashboard…</div>
  }

  return (
    <div className="md-root" style={{ padding: 16, maxWidth: 1240, margin: '0 auto' }}>
      <style>{`
        body:has(.md-root), .app:has(.md-root) { background: #F4F5FA; }
        .md-card { position: relative; overflow: hidden; background: #fff; border: 1px solid #ECEEF4; border-radius: 22px; padding: 20px 22px 22px;
          box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 18px 40px -22px rgba(16,24,40,0.18); }
        .md-card-accent::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px;
          background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 35%, #ffffff)); }
        .md-chip { width: 38px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
          background: linear-gradient(135deg, var(--accent, ${ACCENT}), color-mix(in srgb, var(--accent, ${ACCENT}) 70%, #000000)); box-shadow: 0 8px 16px -8px var(--accent, ${ACCENT}); }
        .md-chip i { color: #fff; font-size: 18px; }
        .md-hero { position: relative; overflow: hidden; border-radius: 24px; padding: 24px 26px; margin-bottom: 22px; color: #fff;
          background: radial-gradient(90% 140% at 100% 0%, #7C3AED 0%, rgba(124,58,237,0) 55%), linear-gradient(135deg, #111436 0%, #2E2A7A 55%, #534AB7 100%);
          box-shadow: 0 24px 48px -28px rgba(46,42,122,0.8); }
        .md-hero::after { content: ''; position: absolute; width: 260px; height: 260px; right: -70px; bottom: -120px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.14), rgba(255,255,255,0) 70%); }
        .md-hero > * { position: relative; z-index: 1; }
        .md-hero-title { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; }
        .md-hero-sub { font-size: 14.5px; color: rgba(255,255,255,0.7); margin-top: 4px; }
        .md-hero .md-tabs { background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.18); backdrop-filter: blur(6px); }
        .md-hero .md-tab { color: rgba(255,255,255,0.75); }
        .md-hero .md-tab:hover { color: #fff; }
        .md-hero .md-tab.active { background: #fff; color: ${ACCENT}; box-shadow: 0 6px 16px -8px rgba(0,0,0,0.5); }
        .md-year { appearance: none; -webkit-appearance: none; background: rgba(255,255,255,0.12); color: #fff; border: 1px solid rgba(255,255,255,0.25); border-radius: 999px; padding: 9px 34px 9px 16px; font-size: 14.5px; font-weight: 700; cursor: pointer;
          background-image: linear-gradient(45deg, transparent 50%, #fff 50%), linear-gradient(135deg, #fff 50%, transparent 50%); background-position: calc(100% - 17px) 55%, calc(100% - 12px) 55%; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
        .md-year option { color: #101828; }
        .md-kpi { cursor: pointer; position: relative; overflow: hidden; border-radius: 18px; padding: 16px 16px 14px; background: #fff; border: 1px solid #ECEEF4;
          box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 14px 30px -22px rgba(16,24,40,0.25); transition: transform .15s ease, box-shadow .15s ease; }
        .md-kpi:hover { transform: translateY(-2px); box-shadow: 0 16px 30px -18px var(--accent); }
        .md-kpi .k-label { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; color: ${MUTED}; }
        .md-kpi .k-label i { color: var(--accent); font-size: 16px; }
        .md-kpi .k-value { font-size: 38px; font-weight: 800; color: #0B1023; letter-spacing: -0.03em; margin: 6px 0 2px; line-height: 1.1; }
        .md-kpi .k-sub { font-size: 13px; color: ${MUTED}; }
        .md-kpi .k-cta { font-size: 12.5px; font-weight: 700; margin-top: 8px; color: #98A2B3; }
        .md-kpi.active { border: none; color: #fff;
          background: radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent) 55%, #ffffff) 0%, var(--accent) 45%, color-mix(in srgb, var(--accent) 60%, #000000) 100%);
          box-shadow: 0 18px 32px -16px var(--accent); }
        .md-kpi.active .k-label, .md-kpi.active .k-label i, .md-kpi.active .k-value, .md-kpi.active .k-sub, .md-kpi.active .k-cta { color: #fff; }
        .md-kpi.active .k-sub span { color: #fff !important; background: rgba(255,255,255,0.18); padding: 1px 6px; border-radius: 6px; }
        .md-tabs { display: inline-flex; background: #F2F4F7; border-radius: 999px; padding: 4px; gap: 2px; flex-wrap: wrap; }
        .md-tab { border: none; background: transparent; padding: 8px 16px; border-radius: 999px; font-size: 14.5px; font-weight: 700; color: ${MUTED}; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all .15s ease; }
        .md-tab.active { background: #fff; color: ${ACCENT}; box-shadow: 0 1px 3px rgba(16,24,40,0.12); }
        .md-grid-kpi { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
        .md-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .md-crm { display: grid; grid-template-columns: 340px 1fr; gap: 14px; align-items: start; }
        .md-input { width: 100%; box-sizing: border-box; border: 1.5px solid #ECEEF4; background: #F8F9FC; border-radius: 12px; padding: 11px 14px; font-size: 15px; outline: none; }
        .md-input:focus { border-color: ${ACCENT}; box-shadow: 0 0 0 3px ${ACCENT_LIGHT}; }
        .md-list-item { padding: 11px 12px; border-radius: 14px; cursor: pointer; border: 1px solid transparent; margin-bottom: 4px; transition: all .15s ease; }
        .md-list-item:hover { background: #F8F9FC; border-color: #ECEEF4; }
        .md-list-item.active { background: linear-gradient(135deg, ${ACCENT_LIGHT}, #fff); border-color: ${ACCENT}55; box-shadow: 0 10px 20px -16px ${ACCENT}; }
        .md-weekchip { border: 1px solid #ECEEF4; background: #F8F9FC; border-radius: 12px; min-width: 44px; padding: 6px 6px; cursor: pointer; text-align: center; transition: all .15s ease; color: ${TEXT}; }
        .md-weekchip:hover { background: #fff; transform: translateY(-1px); }
        .md-weekchip.active { background: linear-gradient(135deg, #6D63D8, ${ACCENT} 55%, #3B3487); border-color: transparent; color: #fff; box-shadow: 0 10px 18px -10px ${ACCENT}; }
        .md-btn { border: 1px solid #ECEEF4; background: #F8F9FC; border-radius: 12px; padding: 8px 14px; cursor: pointer; font-size: 15.5px; font-weight: 700; color: ${TEXT}; transition: all .15s ease; }
        .md-btn:hover:not(:disabled) { background: #fff; box-shadow: 0 8px 16px -12px rgba(16,24,40,0.4); }
        .md-btn:disabled { opacity: 0.4; cursor: default; }
        @media (max-width: 900px) { .md-grid-kpi { grid-template-columns: repeat(2, 1fr); } .md-grid-2, .md-crm { grid-template-columns: 1fr; } }
      `}</style>

      <div className="md-hero">
       <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div className="md-hero-title">Mon dashboard</div>
          <div className="md-hero-sub">{iaName} · toute ton activité depuis que tu utilises l'outil</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="md-tabs">
            {[['dashboard', 'ti-chart-bar', 'Tableau de bord'], ['historique', 'ti-history', 'Historique'], ['comptes', 'ti-address-book', 'Comptes & contacts']].map(([id, icon, label]) => (
              <button key={id} className={`md-tab ${view === id ? 'active' : ''}`} onClick={() => setView(id)}>
                <i className={`ti ${icon}`} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {view !== 'comptes' && (
            <select className="md-year" value={annee} onChange={e => setAnnee(Number(e.target.value))}>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </div>
       </div>
      </div>

      {view === 'dashboard' && <VueTableau data={data} iaId={iaId} annee={annee} onOpenWeek={() => setView('historique')} />}
      {view === 'historique' && <VueHistorique data={data} iaId={iaId} annee={annee} />}
      {view === 'comptes' && <VueComptes data={data} iaId={iaId} />}
    </div>
  )
}

// =====================================================================
// 1. Tableau de bord
function VueTableau({ data, iaId, annee }) {
  const [focus, setFocus] = useState('signatures')
  const isCurrentYear = annee === new Date().getFullYear()
  const lastWeek = isCurrentYear ? currentWeek() : 52

  const teamIds = useMemo(() => new Set(
    data.ia.filter(i => i.statut !== 'ancien' && i.type !== 'cr' && i.entite !== 'sandra' && !['P1 of the week', 'RH', 'Contacts'].includes(i.nom)).map(i => i.id)
  ), [data])

  const mine = data.saisies.filter(s => s.ia_id === iaId && s.annee === annee)
  const totals = {}
  KPIS.forEach(k => { totals[k.key] = mine.reduce((a, s) => a + (s[k.key] || 0), 0) })
  const rdvSplit = ['prospects', 'decouvertes', 'clients', 'presentations'].map(k => [k, mine.reduce((a, s) => a + (s[k] || 0), 0)])

  // Moyenne équipe : total de chaque BM actif ayant au moins une saisie dans l'année, moyenné
  const teamTotals = {}
  data.saisies.filter(s => s.annee === annee && teamIds.has(s.ia_id)).forEach(s => {
    if (!teamTotals[s.ia_id]) teamTotals[s.ia_id] = {}
    KPIS.forEach(k => { teamTotals[s.ia_id][k.key] = (teamTotals[s.ia_id][k.key] || 0) + (s[k.key] || 0) })
  })
  const nbBm = Object.keys(teamTotals).length || 1
  const teamAvg = {}
  KPIS.forEach(k => { teamAvg[k.key] = Object.values(teamTotals).reduce((a, t) => a + (t[k.key] || 0), 0) / nbBm })

  const byWeek = {}
  mine.forEach(s => { byWeek[s.semaine] = s })
  const firstWeek = mine.length ? Math.min(...mine.map(s => s.semaine)) : 1
  const chartData = []
  for (let w = firstWeek; w <= lastWeek; w++) {
    const s = byWeek[w] || {}
    chartData.push({ semaine: 'S' + w, RDV: s.total_rdv || 0, Présentations: s.presentations || 0, Signatures: s.signatures || 0 })
  }
  const weeksActive = mine.filter(s => (s.total_rdv || 0) > 0).length

  // Top comptes de l'année (RDV du BM)
  const myRdv = data.rdv.filter(r => r.ia_id === iaId && r.annee === annee)
  const resolve = buildAccountResolver(data.rdv.map(r => r.client))
  const topAccounts = {}
  myRdv.forEach(r => {
    const k = resolve(r.client)
    if (!k) return
    if (!topAccounts[k]) topAccounts[k] = { names: {}, n: 0, contacts: new Set() }
    topAccounts[k].n++
    topAccounts[k].names[cap(r.client)] = (topAccounts[k].names[cap(r.client)] || 0) + 1
    topAccounts[k].contacts.add(r.contact_id || norm(r.nom))
  })
  const top = Object.values(topAccounts).map(a => ({ name: Object.entries(a.names).sort((x, y) => y[1] - x[1])[0][0], n: a.n, c: a.contacts.size })).sort((a, b) => b.n - a.n).slice(0, 8)

  // Détail de l'indicateur sélectionné (clic sur une tuile)
  const focusKpi = KPIS.find(k => k.key === focus) || KPIS[2]
  const sortDesc = (x, y) => (y || '').localeCompare(x || '')
  const focusRdv = focusKpi.detail ? [] : [...myRdv].sort((a, b) => sortDesc(a.date_meeting, b.date_meeting))
  const focusDetails = focusKpi.detail
    ? data.details.filter(d => d.ia_id === iaId && d.annee === annee && d.type === focusKpi.detail).sort((a, b) => sortDesc(a.date_signature || a.date, b.date_signature || b.date))
    : []
  const focusCount = focusKpi.detail ? focusDetails.length : focusRdv.length

  if (mine.length === 0) return <Card><Empty>Aucune saisie trouvée pour {annee}.</Empty></Card>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="md-grid-kpi">
        {KPIS.map(k => {
          const v = totals[k.key], avg = teamAvg[k.key]
          const diff = avg ? Math.round(((v - avg) / avg) * 100) : null
          return (
            <div key={k.key} role="button" tabIndex={0} onClick={() => setFocus(k.key)} onKeyDown={e => { if (e.key === 'Enter') setFocus(k.key) }} title="Cliquer pour voir le détail"
              className={`md-kpi${focus === k.key ? ' active' : ''}`} style={{ '--accent': k.color }}>
              <div className="k-label"><i className={`ti ${k.icon}`} aria-hidden="true" /> {k.label}</div>
              <div className="k-value">{v}</div>
              <div className="k-sub">
                moy. équipe {avg.toFixed(avg >= 10 ? 0 : 1).replace('.', ',')}
                {diff !== null && (
                  <span style={{ marginLeft: 6, fontWeight: 700, color: diff >= 0 ? '#0F6E56' : '#B42318' }}>{diff >= 0 ? '+' : ''}{diff}%</span>
                )}
              </div>
              <div className="k-cta">
                {focus === k.key ? '▼ détail affiché ci-dessous' : 'Voir le détail →'}
              </div>
            </div>
          )
        })}
      </div>

      <Card accent={focusKpi.color}>
        <CardTitle icon={focusKpi.icon} right={focusCount !== totals[focusKpi.key] ? <span style={{ fontSize: 13, color: MUTED }}>{totals[focusKpi.key]} déclaré{totals[focusKpi.key] > 1 ? 's' : ''} dans les compteurs · {focusCount} détaillé{focusCount > 1 ? 's' : ''}</span> : null}>
          {focusKpi.label} {annee} ({focusCount})
        </CardTitle>
        {focusCount === 0 && <Empty>Aucun détail saisi pour cet indicateur en {annee}.</Empty>}
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {focusRdv.map(r => <RdvRow key={r.id} r={r} />)}
          {focusDetails.map(d => <DetailRow key={d.id} d={d} color={focusKpi.color} />)}
        </div>
      </Card>

      <Card accent={ACCENT}>
        <CardTitle icon="ti-chart-line" right={<span style={{ fontSize: 13.5, color: MUTED }}>{weeksActive} semaine{weeksActive > 1 ? 's' : ''} avec des RDV</span>}>Semaine par semaine — {annee}</CardTitle>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F2F4F7" />
              <XAxis dataKey="semaine" tick={{ fontSize: 12.5, fill: MUTED }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12.5, fill: MUTED }} />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 13.5 }} />
              <Legend wrapperStyle={{ fontSize: 13.5 }} />
              <Bar dataKey="RDV" fill="#B9B5EC" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="Présentations" stroke="#1E40AF" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="md-grid-2">
        <Card accent={'#534AB7'}>
          <CardTitle icon="ti-calendar-event">Mes RDV par type</CardTitle>
          {rdvSplit.map(([k, n]) => {
            const objet = { prospects: 'prospect', decouvertes: 'decouverte', clients: 'client', presentations: 'presentation' }[k]
            const pct = totals.total_rdv ? (n / totals.total_rdv) * 100 : 0
            return (
              <div key={k} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: TEXT, marginBottom: 4 }}>
                  <span>{OBJET_LABELS[objet]}</span><span style={{ fontWeight: 700 }}>{n}</span>
                </div>
                <div style={{ height: 8, background: '#F2F4F7', borderRadius: 6 }}>
                  <div style={{ width: pct + '%', height: '100%', background: OBJET_COLORS[objet], borderRadius: 6 }} />
                </div>
              </div>
            )
          })}
        </Card>
        <Card accent={'#0E7490'}>
          <CardTitle icon="ti-building">Mes comptes les plus vus</CardTitle>
          {top.length === 0 ? <Empty>Aucun RDV détaillé cette année.</Empty> : top.map(a => (
            <div key={a.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5, padding: '6px 0', borderBottom: '1px solid ' + BORDER }}>
              <span style={{ fontWeight: 600, color: TITLE }}>{a.name}</span>
              <span style={{ color: MUTED }}>{a.n} RDV · {a.c} contact{a.c > 1 ? 's' : ''}</span>
            </div>
          ))}
        </Card>
      </div>

    </div>
  )
}

// =====================================================================
// 2. Historique semaine par semaine
function VueHistorique({ data, iaId, annee }) {
  const isCurrentYear = annee === new Date().getFullYear()
  const mine = data.saisies.filter(s => s.ia_id === iaId && s.annee === annee)
  const weeksWithData = [...new Set([
    ...mine.map(s => s.semaine),
    ...data.rdv.filter(r => r.ia_id === iaId && r.annee === annee).map(r => r.semaine),
    ...data.details.filter(d => d.ia_id === iaId && d.annee === annee).map(d => d.semaine),
  ])].filter(Boolean).sort((a, b) => a - b)
  const maxWeek = isCurrentYear ? currentWeek() : Math.max(52, ...weeksWithData)
  const minWeek = weeksWithData.length ? weeksWithData[0] : maxWeek
  const defaultWeek = weeksWithData.length ? weeksWithData[weeksWithData.length - 1] : maxWeek
  const [week, setWeek] = useState(defaultWeek)
  useEffect(() => { setWeek(defaultWeek) }, [annee]) // eslint-disable-line

  const s = mine.find(x => x.semaine === week) || {}
  const rdv = data.rdv.filter(r => r.ia_id === iaId && r.annee === annee && r.semaine === week).sort((a, b) => (a.date_meeting || '').localeCompare(b.date_meeting || ''))
  const details = data.details.filter(d => d.ia_id === iaId && d.annee === annee && d.semaine === week)
  const weeks = []
  for (let w = minWeek; w <= maxWeek; w++) weeks.push(w)
  const rdvByWeek = {}
  mine.forEach(x => { rdvByWeek[x.semaine] = x.total_rdv || 0 })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card style={{ padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <button className="md-btn" disabled={week <= minWeek} onClick={() => setWeek(w => w - 1)}>←</button>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#0B1023', letterSpacing: '-0.02em', minWidth: 130, textAlign: 'center' }}>Semaine {week}</div>
          <button className="md-btn" disabled={week >= maxWeek} onClick={() => setWeek(w => w + 1)}>→</button>
          <span style={{ fontSize: 13.5, color: MUTED, marginLeft: 6 }}>Clique sur une semaine ci-dessous pour y aller directement</span>
        </div>
        <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 4 }}>
          {weeks.map(w => (
            <button key={w} className={`md-weekchip ${w === week ? 'active' : ''}`} onClick={() => setWeek(w)} title={`Semaine ${w}`}>
              <div style={{ fontSize: 12, opacity: 0.8 }}>S{w}</div>
              <div style={{ fontSize: 14.5, fontWeight: 700 }}>{rdvByWeek[w] ?? '·'}</div>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>Le chiffre sous chaque semaine = nombre de RDV déclarés.</div>
      </Card>

      <div className="md-grid-kpi">
        {KPIS.map(k => (
          <div key={k.key} className="md-kpi" style={{ '--accent': k.color, cursor: 'default' }}>
            <div className="k-label"><i className={`ti ${k.icon}`} aria-hidden="true" /> {k.label}</div>
            <div className="k-value" style={{ fontSize: 28 }}>{s[k.key] || 0}</div>
          </div>
        ))}
      </div>

      <div className="md-grid-2">
        <Card accent={'#534AB7'}>
          <CardTitle icon="ti-calendar-event">RDV de la semaine ({rdv.length})</CardTitle>
          {rdv.length === 0 ? <Empty>Aucun RDV détaillé cette semaine.</Empty> : rdv.map(r => <RdvRow key={r.id} r={r} />)}
          {rdv.some(r => r.compte_rendu) && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>Clique sur un RDV pour lire le compte rendu.</div>}
        </Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card accent={'#9D174D'}>
            <CardTitle icon="ti-trophy">Résultats de la semaine</CardTitle>
            {details.length === 0 ? <Empty>Aucun résultat détaillé cette semaine.</Empty> : DETAIL_TYPES.map(t => {
              const list = details.filter(d => d.type === t.type)
              if (!list.length) return null
              return (
                <div key={t.type} style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: t.color, marginBottom: 4 }}>{t.label} ({list.length})</div>
                  {list.map(d => <DetailRow key={d.id} d={d} color={t.color} />)}
                </div>
              )
            })}
          </Card>
          <Card accent={'#2F8F83'}>
            <CardTitle icon="ti-filter">Gestion du pipe</CardTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {PIPE_FIELDS.map(([k, label]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '6px 10px', background: '#F9FAFB', borderRadius: 8 }}>
                  <span style={{ color: TEXT }}>{label}</span><span style={{ fontWeight: 700, color: TITLE }}>{s[k] || 0}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

// =====================================================================
// 3. Comptes & contacts (mini-CRM lié au compte client)
function VueComptes({ data, iaId }) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)

  const { accounts, resolve } = useMemo(() => {
    const allNames = [...data.rdv.map(r => r.client), ...data.details.map(d => d.client), ...data.rdvProg.map(r => r.client)]
    const resolve = buildAccountResolver(allNames)
    const acc = {}
    const touch = (name) => {
      const k = resolve(name)
      if (!k) return null
      if (!acc[k]) acc[k] = { key: k, names: {}, rdv: [], details: [], prog: [], bms: new Set(), mine: false, last: '' }
      acc[k].names[cap(name)] = (acc[k].names[cap(name)] || 0) + 1
      return acc[k]
    }
    data.rdv.forEach(r => {
      const a = touch(r.client); if (!a) return
      a.rdv.push(r); if (r.bm) a.bms.add(r.bm); if (r.ia_id === iaId) a.mine = true
      if ((r.date_meeting || '') > a.last) a.last = r.date_meeting
    })
    data.details.forEach(d => { const a = touch(d.client); if (!a) return; a.details.push(d); if (d.ia_id === iaId) a.mine = true })
    data.rdvProg.forEach(p => { const a = touch(p.client); if (!a) return; a.prog.push(p); if (p.ia_id === iaId) a.mine = true })
    Object.values(acc).forEach(a => { a.name = Object.entries(a.names).sort((x, y) => y[1] - x[1])[0][0] })
    return { accounts: acc, resolve }
  }, [data, iaId])

  const contactsById = useMemo(() => {
    const m = {}; data.contacts.forEach(c => { m[c.id] = c }); return m
  }, [data])

  const q = norm(search)
  const list = Object.values(accounts)
    .filter(a => a.mine)
    .filter(a => !q || norm(a.name).includes(q) || a.key.includes(q) || a.rdv.some(r => norm(r.nom).includes(q) || norm(r.prenom + r.nom).includes(q)))
    .sort((a, b) => (b.last || '').localeCompare(a.last || '') || b.rdv.length - a.rdv.length)

  const current = selected ? accounts[selected] : null

  return (
    <div className="md-crm">
      <Card accent={ACCENT} style={{ padding: 14 }}>
        <CardTitle icon="ti-building">Mes comptes</CardTitle>
        <input className="md-input" placeholder="Rechercher un client ou un contact…" value={search} onChange={e => setSearch(e.target.value)} />
        <div style={{ fontSize: 13, color: MUTED, margin: '8px 2px' }}>{list.length} compte{list.length > 1 ? 's' : ''}</div>
        <div style={{ maxHeight: 560, overflowY: 'auto' }}>
          {list.length === 0 && <Empty>Aucun compte trouvé.</Empty>}
          {list.map(a => {
            const nbContacts = new Set(a.rdv.map(r => r.contact_id || norm(r.prenom) + norm(r.nom))).size
            return (
              <div key={a.key} className={`md-list-item ${selected === a.key ? 'active' : ''}`} onClick={() => setSelected(a.key)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: TITLE }}>{a.name}</span>
                  {a.last && <span style={{ fontSize: 12.5, color: MUTED, whiteSpace: 'nowrap' }}>{fmtDate(a.last)}</span>}
                </div>
                <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>
                  {nbContacts} contact{nbContacts > 1 ? 's' : ''} · {a.rdv.length} RDV{a.bms.size ? ' · ' + [...a.bms].join(', ') : ''}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {current ? <FicheCompte a={current} contactsById={contactsById} iaId={iaId} resolve={resolve} />
        : <Card><Empty>Choisis un compte à gauche pour voir tous les contacts rencontrés chez ce client, par toute l'équipe, avec l'historique des RDV et des comptes rendus.</Empty></Card>}
    </div>
  )
}

function FicheCompte({ a, contactsById }) {
  const [openContact, setOpenContact] = useState(null)
  useEffect(() => { setOpenContact(null) }, [a.key])

  // Contacts du compte : regroupés par fiche contact (ou par nom/prénom quand le RDV n'est rattaché à aucune fiche)
  const contacts = {}
  a.rdv.forEach(r => {
    const k = r.contact_id || ('n:' + norm(r.prenom) + '|' + norm(r.nom))
    if (!contacts[k]) contacts[k] = { key: k, rdv: [], bms: new Set(), fonction: '', last: '', prenom: '', nom: '' }
    const c = contacts[k]
    c.rdv.push(r)
    if (r.bm) c.bms.add(r.bm)
    if (r.fonction && !c.fonction) c.fonction = r.fonction
    if ((r.date_meeting || '') >= c.last) { c.last = r.date_meeting || ''; c.prenom = r.prenom || c.prenom; c.nom = r.nom || c.nom; if (r.fonction) c.fonction = r.fonction }
  })
  const contactList = Object.values(contacts).map(c => {
    const fiche = c.key.startsWith('n:') ? null : contactsById[c.key]
    return { ...c, prenom: fiche?.prenom || c.prenom, nom: fiche?.nom || c.nom, email: fiche?.email, telephone: fiche?.telephone }
  }).sort((x, y) => (y.last || '').localeCompare(x.last || ''))

  const today = new Date().toISOString().slice(0, 10)
  const upcoming = a.prog.filter(p => (p.date_rdv || '') >= today).sort((x, y) => (x.date_rdv || '').localeCompare(y.date_rdv || ''))
  const results = DETAIL_TYPES.map(t => ({ ...t, list: a.details.filter(d => d.type === t.type).sort((x, y) => (y.date || '').localeCompare(x.date || '')) })).filter(t => t.list.length)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card accent={ACCENT}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0B1023', letterSpacing: '-0.02em' }}>{a.name}</div>
          <div style={{ fontSize: 13.5, color: MUTED }}>{Object.keys(a.names).length > 1 ? 'Saisi aussi comme : ' + Object.keys(a.names).filter(n => n !== a.name).join(', ') : ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 10, fontSize: 14.5, color: TEXT }}>
          <span><b>{contactList.length}</b> contact{contactList.length > 1 ? 's' : ''}</span>
          <span><b>{a.rdv.length}</b> RDV</span>
          {DETAIL_TYPES.map(t => { const n = a.details.filter(d => d.type === t.type).length; return n ? <span key={t.type}><b>{n}</b> {t.label.toLowerCase()}</span> : null })}
          {a.bms.size > 0 && <span>Équipe : <b>{[...a.bms].join(', ')}</b></span>}
          {a.last && <span>Dernier RDV : <b>{fmtDate(a.last)}</b></span>}
        </div>
      </Card>

      {upcoming.length > 0 && (
        <Card accent={'#2563EB'}>
          <CardTitle icon="ti-calendar-time">RDV programmés à venir ({upcoming.length})</CardTitle>
          {upcoming.map(p => (
            <div key={p.id} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 14, padding: '6px 10px', background: '#F9FAFB', borderRadius: 8, marginBottom: 6 }}>
              <span style={{ color: MUTED }}>{fmtDate(p.date_rdv)}{p.heure_rdv ? ' ' + p.heure_rdv.slice(0, 5) : ''}</span>
              <ObjetBadge objet={p.objet_meeting} />
              <span style={{ fontWeight: 600, color: TITLE }}>{personName(p.prenom, p.nom)}</span>
              {p.fonction && <span style={{ color: MUTED }}>· {cap(p.fonction)}</span>}
              <span style={{ fontSize: 12.5, color: ACCENT, fontWeight: 600, marginLeft: 'auto' }}>{p.bm}</span>
            </div>
          ))}
        </Card>
      )}

      <Card accent={'#534AB7'}>
        <CardTitle icon="ti-users">Contacts rencontrés ({contactList.length})</CardTitle>
        {contactList.length === 0 && <Empty>Aucun RDV détaillé chez ce client.</Empty>}
        {contactList.map(c => {
          const open = openContact === c.key
          return (
            <div key={c.key} style={{ border: '1px solid ' + (open ? ACCENT + '60' : BORDER), borderRadius: 12, marginBottom: 8, overflow: 'hidden' }}>
              <div style={{ padding: '10px 12px', cursor: 'pointer', background: open ? ACCENT_LIGHT : '#fff' }} onClick={() => setOpenContact(open ? null : c.key)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 15.5, fontWeight: 700, color: TITLE }}>{personName(c.prenom, c.nom) || '—'}</span>
                  {c.fonction && <span style={{ fontSize: 13.5, color: MUTED }}>{cap(c.fonction)}</span>}
                  <span style={{ marginLeft: 'auto', fontSize: 13, color: MUTED }}>{c.rdv.length} RDV · dernier le {fmtDate(c.last)}</span>
                  <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} style={{ fontSize: 15.5, color: MUTED }} aria-hidden="true" />
                </div>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5, color: TEXT, marginTop: 4 }}>
                  {c.email && <span><i className="ti ti-mail" aria-hidden="true" /> {c.email}</span>}
                  {c.telephone && <span><i className="ti ti-phone" aria-hidden="true" /> {c.telephone}</span>}
                  <span style={{ color: ACCENT, fontWeight: 600 }}>vu par {[...c.bms].join(', ')}</span>
                </div>
              </div>
              {open && (
                <div style={{ padding: '10px 12px', borderTop: '1px solid ' + BORDER }}>
                  {[...c.rdv].sort((x, y) => (y.date_meeting || '').localeCompare(x.date_meeting || '')).map(r => <RdvRow key={r.id} r={r} showBm showClient={false} />)}
                </div>
              )}
            </div>
          )
        })}
      </Card>

      {results.length > 0 && (
        <Card accent={'#9D174D'}>
          <CardTitle icon="ti-trophy">Résultats chez ce client</CardTitle>
          {results.map(t => (
            <div key={t.type} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: t.color, marginBottom: 4 }}>{t.label} ({t.list.length})</div>
              {t.list.map(d => <DetailRow key={d.id} d={d} color={t.color} showBm />)}
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
