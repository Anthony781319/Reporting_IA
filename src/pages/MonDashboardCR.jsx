import { useState, useEffect, useMemo } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { supabase } from '../supabase'

// "Mon dashboard" côté Recrutement — espace personnel d'une CR, même habillage que le dashboard Commerce :
//  1. Tableau de bord : cumul de l'année (entretiens, candidats validés, CV envoyés, présentations,
//     signatures) comparé à la moyenne des CR, entonnoir de conversion, courbe semaine par semaine,
//     tuiles cliquables qui affichent le détail juste en dessous.
//  2. Historique : navigation semaine par semaine dans ses saisies (compteurs + fiches détaillées).
//  3. Mes candidats : chaque candidat rencontré, avec son parcours (entretien → CV → présentation → signature).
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

// Couleurs alignées sur les sections de la page "Mon reporting" (SaisieCR)
const KPIS = [
  { key: 'nb_entretiens',        label: 'Entretiens',         color: '#534AB7', icon: 'ti-calendar-event', detail: 'rdv' },
  { key: 'nb_candidats_valides', label: 'Candidats validés',  color: '#0E7490', icon: 'ti-user-check',     detail: 'valides' },
  { key: 'nb_cv_envoyes',        label: 'CV envoyés',         color: '#2E7D32', icon: 'ti-send',           detail: 'cv' },
  { key: 'nb_presentations',     label: 'Présentations',      color: '#B45309', icon: 'ti-presentation',   detail: 'pres' },
  { key: 'nb_signatures',        label: 'Signatures',         color: '#9D174D', icon: 'ti-writing-sign',   detail: 'sig' },
]
const STAGES = [
  { id: 'rdv',  label: 'Entretien',    color: '#534AB7' },
  { id: 'cv',   label: 'CV envoyé',    color: '#2E7D32' },
  { id: 'pres', label: 'Présenté',     color: '#B45309' },
  { id: 'sig',  label: 'Signé',        color: '#9D174D' },
]

const fmtDate = (d) => (d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('fr-FR') : '')
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
const cap = (s) => (s || '').trim().replace(/\s+/g, ' ')
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

// ---------------------------------------------------------------------
// Rattachement signature -> commercial et typologie de profil
// La fiche signature ne porte pas le commercial : on le retrouve via la présentation (ou à défaut le CV)
// du même candidat. Les noms sont comparés sans accents / casse / ordre (« AWUDZI Julien » = « Julien
// Awudzi ») avec une tolérance d'une ou deux fautes de frappe (« Huibant » / « Hubiant »).
const candKey = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ')
const lev = (a, b) => {
  if (a === b) return 0
  const m = a.length, n = b.length
  if (Math.abs(m - n) > 2) return 99
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}
const sameCand = (a, b) => { const ka = candKey(a), kb = candKey(b); return !!ka && !!kb && (ka === kb || lev(ka, kb) <= 2) }
// Nom saisi librement (« Sarah BOUCHNAK », « LAILA ZINBI », « Virginie ») -> nom du commercial dans l'app
const iaCanon = (txt, iaNames) => {
  const first = norm((cap(txt).split(' ')[0]) || '')
  if (!first) return null
  for (const n of iaNames) { const f = norm(n.split(' ')[0]); if (f && (f === first || (f.length > 4 && lev(f, first) <= 1))) return n }
  return null
}
// Familles de profils (ordre = priorité : « Architecture Cybersécurité » -> Cybersécurité)
const FAMILLES = [
  { id: 'cyber',  label: 'Cybersécurité / IAM / GRC',      color: '#B42318', re: /cyber|securi|\biam\b|\bgrc\b|secure|soc\b|pentest/ },
  { id: 'itsm',   label: 'ITSM (change, incident, SDM)',   color: '#7C3AED', re: /change|incident|\bsdm\b|release|itsm|problem/ },
  { id: 'devops', label: 'DevOps / SRE / Cloud',           color: '#0E7490', re: /devops|devsecops|\bsre\b|cloud|openstack|kubernetes|aws|azure/ },
  { id: 'data',   label: 'Data / BI / DBA',                color: '#1D4ED8', re: /\bbi\b|data|\bdba\b|dbre|oracle|sql/ },
  { id: 'support',label: 'Support / Proximité',            color: '#B45309', re: /support|proxi|helpdesk|\bn1\b|\bn2\b|poste de travail|\bpdt\b|technicien|tech\b/ },
  { id: 'prod',   label: 'Production / Exploitation',      color: '#0F6E56', re: /prod|exploitation|itops|it ops|it\/ops|sysops|mvs|mainframe|z\/?os|integrat/ },
  { id: 'appli',  label: 'Applicatif / QA',                color: '#9D174D', re: /applicati|\bqa\b|test|recette|automation/ },
  { id: 'archi',  label: 'Architecture / Avant-vente',     color: '#344054', re: /archi|avant.vente|presales/ },
  { id: 'cdp',    label: 'Chef de projet / Pilotage',      color: '#534AB7', re: /chef de projet|projet|responsable|directeur|coordinat|pilot|manager/ },
  { id: 'sysres', label: 'Systèmes & Réseaux',             color: '#2E7D32', re: /syst|reseau|linux|windows|\bad\b|virtualis|admin|telecom|tufin/ },
]
const famille = (profil) => {
  const t = ' ' + (profil || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + ' '
  return FAMILLES.find(f => f.re.test(t)) || { id: 'autre', label: 'Autres profils', color: '#98A2B3' }
}
// Taux affichés sous chaque barre : chaque étape rapportée à celle qui l'alimente vraiment
const RATES = {
  nb_candidats_valides: ['nb_entretiens', 'des entretiens validés'],
  nb_presentations: ['nb_cv_envoyes', 'des CV présentés'],
  nb_signatures: ['nb_presentations', 'des présentations signées'],
}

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

const Card = ({ children, style, accent }) => (
  <div className={'md-card' + (accent ? ' md-card-accent' : '')} style={{ '--accent': accent || ACCENT, ...style }}>{children}</div>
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
const Empty = ({ children }) => <div style={{ fontSize: 14, color: MUTED, padding: '8px 0' }}>{children}</div>
const Pill = ({ color, children }) => (
  <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: color + '18', color, whiteSpace: 'nowrap' }}>{children}</span>
)

// Une ligne de fiche détaillée (entretien, CV, présentation ou signature)
const FicheRow = ({ kind, f }) => {
  const color = { rdv: '#534AB7', cv: '#2E7D32', pres: '#B45309', sig: '#9D174D' }[kind]
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 14, padding: '9px 12px', borderLeft: '3px solid ' + color, background: '#F9FAFB', borderRadius: 10, marginBottom: 6 }}>
      <span style={{ fontWeight: 700, color: TITLE }}>{cap(f.identite_candidat) || '—'}</span>
      {f.profil && <span style={{ color: MUTED }}>· {cap(f.profil)}</span>}
      {kind === 'rdv' && (f.valide ? <Pill color="#0F6E56">✓ validé</Pill> : <Pill color="#98A2B3">non validé</Pill>)}
      {kind === 'rdv' && f.positionne_sur_besoins && <span style={{ color: TEXT }}>· positionné : {cap(f.positionne_sur_besoins)}</span>}
      {kind === 'cv' && <Pill color={f.type_envoi === 'besoin' ? '#0E7490' : '#7C3AED'}>{f.type_envoi === 'besoin' ? 'Sur besoin' : 'Push'}</Pill>}
      {kind === 'cv' && f.besoin_concerne && <span style={{ color: TEXT }}>· {cap(f.besoin_concerne)}</span>}
      {kind === 'cv' && f.ias_concernees && <span style={{ color: MUTED }}>→ {cap(f.ias_concernees)}</span>}
      {kind === 'pres' && f.ia_concerne && <span style={{ color: MUTED }}>→ {cap(f.ia_concerne)}</span>}
      {kind === 'pres' && f.date_presentation && <span style={{ color: MUTED }}>· le {fmtDate(f.date_presentation)}</span>}
      {kind === 'sig' && f.date_signature && <span style={{ color: MUTED }}>· signé le {fmtDate(f.date_signature)}</span>}
      {kind === 'sig' && f.salaire_envisage && <span style={{ color: MUTED }}>· {cap(f.salaire_envisage)}</span>}
      <span style={{ marginLeft: 'auto', fontSize: 12, color: '#98A2B3' }}>S{f.semaine}</span>
    </div>
  )
}

// =====================================================================
export default function MonDashboardCR({ crNom }) {
  const thisYear = new Date().getFullYear()
  const [annee, setAnnee] = useState(thisYear)
  const [view, setView] = useState('dashboard')
  const [data, setData] = useState(null)

  useEffect(() => {
    const app = document.querySelector('.app')
    if (app) app.classList.add('wide')
    return () => { if (app) app.classList.remove('wide') }
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [ia, rep, rdv, cv, pres, sig] = await Promise.all([
        fetchAll(() => supabase.from('ia').select('nom, statut, type, entite')),
        fetchAll(() => supabase.from('cr_reporting').select('*')),
        fetchAll(() => supabase.from('cr_rendez_vous').select('*').eq('cr_nom', crNom)),
        fetchAll(() => supabase.from('cr_cv_proposes').select('*').eq('cr_nom', crNom)),
        fetchAll(() => supabase.from('cr_presentations').select('*').eq('cr_nom', crNom)),
        fetchAll(() => supabase.from('cr_signatures').select('*').eq('cr_nom', crNom)),
      ])
      if (cancelled) return
      setData({ ia, rep, rdv, cv, pres, sig })
    }
    load()
    return () => { cancelled = true }
  }, [crNom])

  const years = useMemo(() => {
    if (!data) return [thisYear]
    const ys = new Set(data.rep.filter(r => r.cr_nom === crNom).map(r => r.annee))
    ys.add(thisYear)
    return [...ys].filter(Boolean).sort((a, b) => b - a)
  }, [data, crNom, thisYear])

  if (!data) return <div style={{ padding: 40, textAlign: 'center', color: MUTED }}><div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>Chargement de ton dashboard…</div>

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

        .mc-rank { padding: 10px 0; border-bottom: 1px solid #F2F4F7; }
        .mc-rank:last-child { border-bottom: none; }
        .mc-funnel { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; align-items: end; }
        .mc-step { text-align: center; }
        .mc-bar { border-radius: 14px 14px 6px 6px; margin: 0 auto; width: 100%; max-width: 120px; transition: height .4s ease; }
        .mc-rate { font-size: 12.5px; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: #F2F4F7; color: ${TEXT}; display: inline-block; margin-top: 6px; }
        .mc-cand { border: 1px solid #ECEEF4; border-radius: 16px; padding: 12px 14px; margin-bottom: 8px; background: #FBFBFD; transition: all .15s ease; cursor: pointer; }
        .mc-cand:hover { background: #fff; box-shadow: 0 12px 24px -16px rgba(16,24,40,0.35); }
        .mc-cand.open { background: #fff; border-color: ${ACCENT}55; }
        .mc-track { display: flex; gap: 4px; margin-top: 8px; }
        .mc-track span { flex: 1; height: 6px; border-radius: 6px; background: #EAECF0; }
        @media (max-width: 900px) { .mc-funnel { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      `}</style>

      <div className="md-hero">
       <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div className="md-hero-title">Mon dashboard</div>
          <div className="md-hero-sub">{crNom} · toute ton activité recrutement depuis que tu utilises l'outil</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="md-tabs">
            {[['dashboard', 'ti-chart-bar', 'Tableau de bord'], ['historique', 'ti-history', 'Historique'], ['candidats', 'ti-users', 'Mes candidats']].map(([id, icon, label]) => (
              <button key={id} className={`md-tab ${view === id ? 'active' : ''}`} onClick={() => setView(id)}>
                <i className={`ti ${icon}`} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <select className="md-year" value={annee} onChange={e => setAnnee(Number(e.target.value))}>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
       </div>
      </div>

      {view === 'dashboard' && <VueTableau data={data} crNom={crNom} annee={annee} />}
      {view === 'historique' && <VueHistorique data={data} crNom={crNom} annee={annee} />}
      {view === 'candidats' && <VueCandidats data={data} annee={annee} />}
    </div>
  )
}

// Fiches détaillées de l'année, par type
const fichesOf = (data, annee) => ({
  rdv: data.rdv.filter(f => f.annee === annee),
  valides: data.rdv.filter(f => f.annee === annee && f.valide),
  cv: data.cv.filter(f => f.annee === annee),
  pres: data.pres.filter(f => f.annee === annee),
  sig: data.sig.filter(f => f.annee === annee),
})

// =====================================================================
// 1. Tableau de bord
function VueTableau({ data, crNom, annee }) {
  const [focus, setFocus] = useState('nb_signatures')
  const isCurrentYear = annee === new Date().getFullYear()
  const lastWeek = isCurrentYear ? currentWeek() : 52

  const mine = data.rep.filter(r => r.cr_nom === crNom && r.annee === annee)
  const totals = {}
  KPIS.forEach(k => { totals[k.key] = mine.reduce((a, r) => a + (r[k.key] || 0), 0) })

  // Moyenne des CR actives ayant au moins une semaine saisie dans l'année
  const activeCr = new Set(data.ia.filter(i => i.type === 'cr' && i.statut !== 'ancien' && i.entite !== 'sandra').map(i => i.nom))
  const teamTotals = {}
  data.rep.filter(r => r.annee === annee && activeCr.has(r.cr_nom)).forEach(r => {
    if (!teamTotals[r.cr_nom]) teamTotals[r.cr_nom] = {}
    KPIS.forEach(k => { teamTotals[r.cr_nom][k.key] = (teamTotals[r.cr_nom][k.key] || 0) + (r[k.key] || 0) })
  })
  const nb = Object.keys(teamTotals).length || 1
  const teamAvg = {}
  KPIS.forEach(k => { teamAvg[k.key] = Object.values(teamTotals).reduce((a, t) => a + (t[k.key] || 0), 0) / nb })

  const byWeek = {}
  mine.forEach(r => { byWeek[r.semaine] = r })
  const firstWeek = mine.length ? Math.min(...mine.map(r => r.semaine)) : 1
  const chartData = []
  for (let w = firstWeek; w <= lastWeek; w++) {
    const r = byWeek[w] || {}
    chartData.push({ semaine: 'S' + w, Entretiens: r.nb_entretiens || 0, 'CV envoyés': r.nb_cv_envoyes || 0, Présentations: r.nb_presentations || 0, Signatures: r.nb_signatures || 0 })
  }

  const fiches = fichesOf(data, annee)
  const focusKpi = KPIS.find(k => k.key === focus) || KPIS[4]
  const focusList = [...fiches[focusKpi.detail]].sort((a, b) => (b.semaine || 0) - (a.semaine || 0))
  const focusKind = focusKpi.detail === 'valides' ? 'rdv' : focusKpi.detail

  // IA les plus servies (CV envoyés) + répartition push / sur besoin
  const iaCount = {}
  fiches.cv.forEach(c => (c.ias_concernees || '').split(',').map(cap).filter(Boolean).forEach(n => { iaCount[n] = (iaCount[n] || 0) + 1 }))
  const topIa = Object.entries(iaCount).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const nbBesoin = fiches.cv.filter(c => c.type_envoi === 'besoin').length
  const nbPush = fiches.cv.length - nbBesoin

  // Signatures par commercial : commercial retrouvé via la présentation (ou le CV) du même candidat
  const iaNames = data.ia.filter(i => i.type !== 'cr').map(i => cap(i.nom)).filter(n => n && n !== 'Anthony' && n !== 'P1 of the week')
  const presParIa = {}
  fiches.pres.forEach(p => { const n = iaCanon(p.ia_concerne, iaNames); if (n) presParIa[n] = (presParIa[n] || 0) + 1 })
  const sigParIa = {}
  let sigSansIa = 0
  fiches.sig.forEach(sg => {
    const pres = data.pres.filter(p => sameCand(p.identite_candidat, sg.identite_candidat)).sort((a, b) => (b.annee - a.annee) || (b.semaine - a.semaine))
    let n = null
    for (const p of pres) { n = iaCanon(p.ia_concerne, iaNames); if (n) break }
    if (!n) {
      const cvs = data.cv.filter(c => sameCand(c.identite_candidat, sg.identite_candidat))
      for (const c of cvs) { n = iaCanon((c.ias_concernees || '').split(',')[0], iaNames); if (n) break }
    }
    if (n) { if (!sigParIa[n]) sigParIa[n] = []; sigParIa[n].push(sg) } else sigSansIa++
  })
  const topSigIa = Object.entries(sigParIa).sort((a, b) => b[1].length - a[1].length || (presParIa[b[0]] || 0) - (presParIa[a[0]] || 0))

  // Typologie de profils : signatures vs présentations par famille
  const fam = {}
  const famOf = (f) => { const F = famille(f.profil); if (!fam[F.id]) fam[F.id] = { ...F, sig: 0, pres: 0, exemples: [] }; return fam[F.id] }
  fiches.sig.forEach(sg => { const F = famOf(sg); F.sig++; if (F.exemples.length < 3 && sg.profil) F.exemples.push(cap(sg.profil)) })
  fiches.pres.forEach(p => { famOf(p).pres++ })
  const famSignees = Object.values(fam).filter(f => f.sig > 0).sort((a, b) => b.sig - a.sig || b.pres - a.pres)
  const famNonSignees = Object.values(fam).filter(f => f.sig === 0 && f.pres > 0).sort((a, b) => b.pres - a.pres)

  if (mine.length === 0) return <Card><Empty>Aucune saisie trouvée pour {annee}.</Empty></Card>

  const funnel = KPIS.map(k => ({ ...k, v: totals[k.key] }))
  const maxF = Math.max(1, ...funnel.map(f => f.v))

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
                moy. CR {avg.toFixed(avg >= 10 ? 0 : 1).replace('.', ',')}
                {diff !== null && <span style={{ marginLeft: 6, fontWeight: 700, color: diff >= 0 ? '#0F6E56' : '#B42318' }}>{diff >= 0 ? '+' : ''}{diff}%</span>}
              </div>
              <div className="k-cta">{focus === k.key ? '▼ détail affiché ci-dessous' : 'Voir le détail →'}</div>
            </div>
          )
        })}
      </div>

      <Card accent={focusKpi.color}>
        <CardTitle icon={focusKpi.icon} right={focusList.length !== totals[focusKpi.key] ? <span style={{ fontSize: 13, color: MUTED }}>{totals[focusKpi.key]} au compteur · {focusList.length} détaillé{focusList.length > 1 ? 's' : ''}</span> : null}>
          {focusKpi.label} {annee} ({focusList.length})
        </CardTitle>
        {focusList.length === 0 && <Empty>Aucune fiche détaillée pour cet indicateur en {annee}.</Empty>}
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {focusList.map(f => <FicheRow key={focusKind + f.id} kind={focusKind} f={f} />)}
        </div>
      </Card>

      <Card accent={ACCENT}>
        <CardTitle icon="ti-filter">Mes taux de transformation {annee}</CardTitle>
        <div className="mc-funnel">
          {funnel.map((f, i) => (
            <div key={f.key} className="mc-step">
              <div style={{ height: 150, display: 'flex', alignItems: 'flex-end' }}>
                <div className="mc-bar" style={{ height: Math.max(8, (f.v / maxF) * 150), background: `linear-gradient(180deg, color-mix(in srgb, ${f.color} 70%, #ffffff), ${f.color})`, boxShadow: `0 12px 22px -14px ${f.color}` }} />
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#0B1023', marginTop: 8 }}>{f.v}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>{f.label}</div>
              {RATES[f.key] && <div className="mc-rate">{pct(f.v, totals[RATES[f.key][0]])}% {RATES[f.key][1]}</div>}
            </div>
          ))}
        </div>
      </Card>

      <Card accent={ACCENT}>
        <CardTitle icon="ti-chart-line">Semaine par semaine — {annee}</CardTitle>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F2F4F7" />
              <XAxis dataKey="semaine" tick={{ fontSize: 12, fill: MUTED }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: MUTED }} />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 13 }} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Bar dataKey="Entretiens" fill="#B9B5EC" radius={[4, 4, 0, 0]} />
              <Bar dataKey="CV envoyés" fill="#A7D7AA" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="Présentations" stroke="#B45309" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="md-grid-2">
        <Card accent={'#2E7D32'}>
          <CardTitle icon="ti-send">Mes CV : push ou sur besoin</CardTitle>
          {fiches.cv.length === 0 ? <Empty>Aucun CV détaillé cette année.</Empty> : (
            <>
              <div style={{ display: 'flex', height: 14, borderRadius: 8, overflow: 'hidden', background: '#F2F4F7' }}>
                <div style={{ width: pct(nbBesoin, fiches.cv.length) + '%', background: '#0E7490' }} />
                <div style={{ width: pct(nbPush, fiches.cv.length) + '%', background: '#7C3AED' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 14 }}>
                <span style={{ color: '#0E7490', fontWeight: 700 }}>Sur besoin : {nbBesoin} ({pct(nbBesoin, fiches.cv.length)}%)</span>
                <span style={{ color: '#7C3AED', fontWeight: 700 }}>Push : {nbPush} ({pct(nbPush, fiches.cv.length)}%)</span>
              </div>
            </>
          )}
        </Card>
        <Card accent={'#0E7490'}>
          <CardTitle icon="ti-briefcase">Les commerciaux que j'alimente le plus</CardTitle>
          {topIa.length === 0 ? <Empty>Aucun CV détaillé cette année.</Empty> : topIa.map(([n, c]) => (
            <div key={n} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: TEXT, marginBottom: 4 }}><span style={{ fontWeight: 700 }}>{n}</span><span>{c} CV</span></div>
              <div style={{ height: 8, background: '#F2F4F7', borderRadius: 6 }}><div style={{ width: pct(c, topIa[0][1]) + '%', height: '100%', background: '#0E7490', borderRadius: 6 }} /></div>
            </div>
          ))}
        </Card>
      </div>

      <div className="md-grid-2">
        <Card accent={'#9D174D'}>
          <CardTitle icon="ti-writing-sign">Les commerciaux avec qui je signe le plus</CardTitle>
          {fiches.sig.length === 0 ? <Empty>Aucune signature détaillée cette année.</Empty> : (
            <>
              {topSigIa.map(([n, list]) => (
                <div key={n} className="mc-rank">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                    <span style={{ fontWeight: 800, color: '#0B1023', fontSize: 15 }}>{n}</span>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#9D174D' }}>{list.length} signature{list.length > 1 ? 's' : ''}</span>
                  </div>
                  <div style={{ height: 8, background: '#F2F4F7', borderRadius: 6, margin: '6px 0 5px' }}>
                    <div style={{ width: pct(list.length, topSigIa[0][1].length) + '%', height: '100%', background: 'linear-gradient(90deg, #DB2777, #9D174D)', borderRadius: 6 }} />
                  </div>
                  <div style={{ fontSize: 12.5, color: MUTED }}>
                    {presParIa[n] ? <>{presParIa[n]} présenté{presParIa[n] > 1 ? 's' : ''} · <strong style={{ color: TEXT }}>{pct(list.length, presParIa[n])}% signés</strong> · </> : null}
                    {list.map(x => cap(x.identite_candidat)).join(', ')}
                  </div>
                </div>
              ))}
              {sigSansIa > 0 && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>+ {sigSansIa} signature{sigSansIa > 1 ? 's' : ''} sans commercial retrouvé (candidat jamais présenté dans l'outil)</div>}
            </>
          )}
        </Card>
        <Card accent={'#534AB7'}>
          <CardTitle icon="ti-id-badge-2">Les profils que je signe le plus</CardTitle>
          {fiches.sig.length === 0 ? <Empty>Aucune signature détaillée cette année.</Empty> : (
            <>
              {famSignees.map(f => (
                <div key={f.id} className="mc-rank">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                    <span style={{ fontWeight: 800, color: '#0B1023', fontSize: 15 }}>{f.label}</span>
                    <span style={{ fontSize: 14, fontWeight: 800, color: f.color }}>{f.sig} signature{f.sig > 1 ? 's' : ''}</span>
                  </div>
                  <div style={{ height: 8, background: '#F2F4F7', borderRadius: 6, margin: '6px 0 5px' }}>
                    <div style={{ width: pct(f.sig, famSignees[0].sig) + '%', height: '100%', background: f.color, borderRadius: 6 }} />
                  </div>
                  <div style={{ fontSize: 12.5, color: MUTED }}>
                    {f.pres ? <>{f.pres} présenté{f.pres > 1 ? 's' : ''} · <strong style={{ color: TEXT }}>{pct(f.sig, f.pres)}% signés</strong> · </> : null}
                    ex. {f.exemples.join(', ')}
                  </div>
                </div>
              ))}
              {famNonSignees.length > 0 && (
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 6, paddingTop: 10, borderTop: '1px dashed #EAECF0' }}>
                  Présentés mais pas encore signés : {famNonSignees.slice(0, 4).map(f => `${f.label} (${f.pres})`).join(' · ')}
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

// =====================================================================
// 2. Historique semaine par semaine
function VueHistorique({ data, crNom, annee }) {
  const isCurrentYear = annee === new Date().getFullYear()
  const mine = data.rep.filter(r => r.cr_nom === crNom && r.annee === annee)
  const weeksWithData = [...new Set([
    ...mine.map(r => r.semaine), ...['rdv', 'cv', 'pres', 'sig'].flatMap(k => data[k].filter(f => f.annee === annee).map(f => f.semaine)),
  ])].filter(Boolean).sort((a, b) => a - b)
  const maxWeek = isCurrentYear ? currentWeek() : Math.max(52, ...weeksWithData)
  const minWeek = weeksWithData.length ? weeksWithData[0] : maxWeek
  const defaultWeek = weeksWithData.length ? weeksWithData[weeksWithData.length - 1] : maxWeek
  const [week, setWeek] = useState(defaultWeek)
  useEffect(() => { setWeek(defaultWeek) }, [annee]) // eslint-disable-line

  const r = mine.find(x => x.semaine === week) || {}
  const weeks = []
  for (let w = minWeek; w <= maxWeek; w++) weeks.push(w)
  const byWeek = {}
  mine.forEach(x => { byWeek[x.semaine] = x.nb_entretiens || 0 })
  const sections = [
    { kind: 'rdv', title: 'Entretiens', icon: 'ti-calendar-event', color: '#534AB7' },
    { kind: 'cv', title: 'CV envoyés', icon: 'ti-send', color: '#2E7D32' },
    { kind: 'pres', title: 'Présentations', icon: 'ti-presentation', color: '#B45309' },
    { kind: 'sig', title: 'Signatures', icon: 'ti-writing-sign', color: '#9D174D' },
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
          <button className="md-btn" disabled={week <= minWeek} onClick={() => setWeek(w => w - 1)}>←</button>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#0B1023', letterSpacing: '-0.02em', minWidth: 130, textAlign: 'center' }}>Semaine {week}</div>
          <button className="md-btn" disabled={week >= maxWeek} onClick={() => setWeek(w => w + 1)}>→</button>
          <span style={{ fontSize: 13, color: MUTED, marginLeft: 6 }}>Clique sur une semaine ci-dessous pour y aller directement</span>
        </div>
        <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 4 }}>
          {weeks.map(w => (
            <button key={w} className={`md-weekchip ${w === week ? 'active' : ''}`} onClick={() => setWeek(w)} title={`Semaine ${w}`}>
              <div style={{ fontSize: 12, opacity: 0.8 }}>S{w}</div>
              <div style={{ fontSize: 14.5, fontWeight: 700 }}>{byWeek[w] ?? '·'}</div>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>Le chiffre sous chaque semaine = nombre d'entretiens réalisés.</div>
      </Card>

      <div className="md-grid-kpi">
        {KPIS.map(k => (
          <div key={k.key} className="md-kpi" style={{ '--accent': k.color, cursor: 'default' }}>
            <div className="k-label"><i className={`ti ${k.icon}`} aria-hidden="true" /> {k.label}</div>
            <div className="k-value" style={{ fontSize: 28 }}>{r[k.key] || 0}</div>
          </div>
        ))}
      </div>

      <div className="md-grid-2">
        {sections.map(sec => {
          const list = data[sec.kind].filter(f => f.annee === annee && f.semaine === week)
          return (
            <Card key={sec.kind} accent={sec.color}>
              <CardTitle icon={sec.icon}>{sec.title} ({list.length})</CardTitle>
              {list.length === 0 ? <Empty>Rien de détaillé cette semaine.</Empty> : list.map(f => <FicheRow key={sec.kind + f.id} kind={sec.kind} f={f} />)}
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// =====================================================================
// 3. Mes candidats : regroupe toutes les fiches d'un même candidat (par nom normalisé) en un parcours
function VueCandidats({ data, annee }) {
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState('all')
  const [open, setOpen] = useState(null)

  const candidats = useMemo(() => {
    const m = {}
    ;['rdv', 'cv', 'pres', 'sig'].forEach(kind => {
      data[kind].filter(f => f.annee === annee).forEach(f => {
        const k = norm(f.identite_candidat)
        if (!k) return
        if (!m[k]) m[k] = { key: k, name: cap(f.identite_candidat), profil: '', rdv: [], cv: [], pres: [], sig: [], last: 0 }
        const c = m[k]
        c[kind].push(f)
        if (f.profil && !c.profil) c.profil = cap(f.profil)
        if ((f.semaine || 0) > c.last) c.last = f.semaine
      })
    })
    return Object.values(m).map(c => {
      const reached = STAGES.filter(s => c[s.id].length > 0).map(s => s.id)
      const top = [...STAGES].reverse().find(s => c[s.id].length > 0)
      return { ...c, reached, top }
    }).sort((a, b) => b.last - a.last)
  }, [data, annee])

  const q = norm(search)
  const list = candidats.filter(c => (stage === 'all' || c.top.id === stage) && (!q || c.key.includes(q) || norm(c.profil).includes(q)))
  const countBy = (id) => candidats.filter(c => c.top.id === id).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card accent={ACCENT}>
        <CardTitle icon="ti-users" right={<span style={{ fontSize: 13, color: MUTED }}>{candidats.length} candidat{candidats.length > 1 ? 's' : ''} en {annee}</span>}>Mes candidats</CardTitle>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button className="md-btn" style={stage === 'all' ? { background: ACCENT, color: '#fff', borderColor: ACCENT } : undefined} onClick={() => setStage('all')}>Tous ({candidats.length})</button>
          {STAGES.map(s => (
            <button key={s.id} className="md-btn" style={stage === s.id ? { background: s.color, color: '#fff', borderColor: s.color } : undefined} onClick={() => setStage(s.id)}>
              {s.label} ({countBy(s.id)})
            </button>
          ))}
        </div>
        <input className="md-input" placeholder="Rechercher un candidat ou un profil…" value={search} onChange={e => setSearch(e.target.value)} />
        <div style={{ fontSize: 12.5, color: MUTED, margin: '8px 2px 10px' }}>Le filtre range chaque candidat selon l'étape la plus avancée qu'il a atteinte.</div>
        {list.length === 0 && <Empty>Aucun candidat trouvé.</Empty>}
        {list.map(c => {
          const isOpen = open === c.key
          return (
            <div key={c.key} className={`mc-cand${isOpen ? ' open' : ''}`} onClick={() => setOpen(isOpen ? null : c.key)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 15.5, fontWeight: 800, color: TITLE }}>{c.name}</span>
                {c.profil && <span style={{ fontSize: 13.5, color: MUTED }}>{c.profil}</span>}
                <span style={{ marginLeft: 'auto' }}><Pill color={c.top.color}>{c.top.label}</Pill></span>
                <span style={{ fontSize: 12.5, color: '#98A2B3' }}>dernière activité S{c.last}</span>
              </div>
              <div className="mc-track">
                {STAGES.map(s => <span key={s.id} title={s.label} style={c.reached.includes(s.id) ? { background: s.color } : undefined} />)}
              </div>
              {isOpen && (
                <div style={{ marginTop: 12 }} onClick={e => e.stopPropagation()}>
                  {STAGES.map(s => c[s.id].map(f => <FicheRow key={s.id + f.id} kind={s.id} f={f} />))}
                </div>
              )}
            </div>
          )
        })}
      </Card>
    </div>
  )
}
