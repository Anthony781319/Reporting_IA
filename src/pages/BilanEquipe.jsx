import { useState, useEffect } from 'react'
import { supabase } from '../supabase'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from 'recharts'

// ─────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────
const METRICS = [
  { key: 'total_rdv',        label: 'Rendez-vous',      color: '#6D28D9', bg: '#EDE9FE' },
  { key: 'presentations',    label: 'Présentations',    color: '#1E40AF', bg: '#DBEAFE' },
  { key: 'signatures',       label: 'Signatures',       color: '#9D174D', bg: '#FCE7F3' },
  { key: 'demarrages',       label: 'Démarrages',       color: '#065F46', bg: '#D1FAE5' },
  { key: 'fins_de_mission',  label: 'Fins de mission',  color: '#92400E', bg: '#FEF3C7' },
]

const SEMESTRES = [
  { id: 1, label: '1er semestre', from: 1,  to: 26 },
  { id: 2, label: '2e semestre',  from: 27, to: 53 },
]

// exclut les comptes techniques de la table ia (mêmes règles que le reste de l'appli)
const isBM = (ia) => ia.nom !== 'Anthony' && ia.nom !== 'P1 of the week' && ia.nom !== 'RH' && ia.type !== 'cr' && ia.statut !== 'ancien'

const STORAGE_KEY = 'bilanEquipe_excludedIds'
const round1 = (n) => Math.round(n * 10) / 10

const loadExcluded = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}
const saveExcluded = (ids) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)) } catch {}
}

// ─────────────────────────────────────────────
// UI PIECES
// ─────────────────────────────────────────────
function MetricCard({ label, avg, total, color }) {
  return (
    <div className="be-kpi">
      <div className="be-kpi-l"><span className="dot" style={{ background: color }} />{label}</div>
      <div className="be-kpi-v">{avg}</div>
      <div className="be-kpi-s">moy. / BM · {total} au total</div>
    </div>
  )
}

function MetricChart({ metric, rows, teamAvg }) {
  const data = rows.map(r => ({ nom: r.nom, valeur: r[metric.key] || 0 }))
  return (
    <div className="be-card" style={{ '--accent': metric.color }}>
      <div className="be-card-t">
        <b>{metric.label}</b>
        <span>moyenne équipe : <strong style={{ color: metric.color }}>{teamAvg}</strong></span>
      </div>
      <ResponsiveContainer width="100%" height={Math.max(180, data.length * 34)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(0,0,0,0.06)" />
          <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} allowDecimals={false} />
          <YAxis type="category" dataKey="nom" width={96} tick={{ fontSize: 13, fill: '#344054', fontWeight: 600 }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => [v, metric.label]} />
          <ReferenceLine x={teamAvg} stroke="#888" strokeDasharray="4 4" label={{ value: 'moy.', position: 'top', fontSize: 11, fill: '#888' }} />
          <Bar dataKey="valeur" radius={[0, 8, 8, 0]} maxBarSize={22}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.valeur >= teamAvg ? metric.color : metric.color + '80'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function MembreFilter({ allBms, excludedIds, onToggle, onResetAll }) {
  const nbExclus = excludedIds.length
  return (
    <div className="be-members">
      <span className="be-members-l"><i className="ti ti-users" aria-hidden="true"></i> Membres pris en compte{nbExclus > 0 ? ` (${nbExclus} exclu${nbExclus > 1 ? 's' : ''})` : ''}</span>
      {allBms.map(ia => {
        const excluded = excludedIds.includes(ia.id)
        return (
          <button key={ia.id} onClick={() => onToggle(ia.id)} className={'be-chip' + (excluded ? ' off' : '')} title={excluded ? 'Réinclure' : 'Exclure du bilan'}>
            {ia.nom}
          </button>
        )
      })}
      {nbExclus > 0 && <button onClick={onResetAll} className="be-reset">Tout réinclure</button>}
    </div>
  )
}

const BE_CSS = `
  body:has(.be-root), .app:has(.be-root) { background: #F4F5FA; }
  .be-root { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 8px 20px 34px; max-width: 1600px; margin: 0 auto; }
  .be-root button, .be-root select { font-family: inherit; }
  .be-hero { position: relative; overflow: hidden; border-radius: 26px; padding: 24px 26px; margin-bottom: 16px; color: #fff;
    background: radial-gradient(90% 140% at 100% 0%, #7C3AED 0%, rgba(124,58,237,0) 55%), linear-gradient(135deg, #111436 0%, #2E2A7A 55%, #534AB7 100%);
    box-shadow: 0 24px 48px -28px rgba(46,42,122,0.8); }
  .be-hero::after { content: ''; position: absolute; width: 300px; height: 300px; right: -90px; bottom: -170px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.14), rgba(255,255,255,0) 70%); pointer-events: none; }
  .be-hero > * { position: relative; z-index: 1; }
  .be-eyebrow { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.65); }
  .be-title { font-size: 32px; font-weight: 800; letter-spacing: -0.03em; margin-top: 4px; }
  .be-sub { font-size: 14.5px; color: rgba(255,255,255,0.72); margin-top: 4px; }
  .be-pills { display: inline-flex; gap: 2px; padding: 4px; border-radius: 999px; background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.18); }
  .be-pill { border: none; background: transparent; color: rgba(255,255,255,0.78); padding: 9px 16px; border-radius: 999px; font-size: 14.5px; font-weight: 700; cursor: pointer; }
  .be-pill.on { background: #fff; color: #534AB7; box-shadow: 0 6px 16px -8px rgba(0,0,0,0.5); }
  .be-year { appearance: none; -webkit-appearance: none; background: rgba(255,255,255,0.12); color: #fff; border: 1px solid rgba(255,255,255,0.25); border-radius: 999px; padding: 10px 16px; font-size: 14.5px; font-weight: 800; cursor: pointer; }
  .be-year option { color: #101828; }
  .be-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-top: 20px; }
  .be-kpi { border-radius: 18px; padding: 14px 16px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); }
  .be-kpi-l { display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 700; color: rgba(255,255,255,0.78); }
  .be-kpi-l .dot { width: 9px; height: 9px; border-radius: 50%; box-shadow: 0 0 0 3px rgba(255,255,255,0.15); }
  .be-kpi-v { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; margin-top: 6px; }
  .be-kpi-s { font-size: 12.5px; color: rgba(255,255,255,0.62); margin-top: 2px; }
  .be-members { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 14px; margin-bottom: 16px; background: #fff; border: 1px solid #ECEEF4; border-radius: 20px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 14px 30px -24px rgba(16,24,40,0.25); }
  .be-members-l { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 800; color: #344054; margin-right: 6px; }
  .be-members-l i { color: #534AB7; font-size: 17px; }
  .be-chip { border: 1.5px solid #534AB733; background: linear-gradient(135deg, #EEEDFE, #fff); color: #3C3489; padding: 7px 14px; border-radius: 999px; font-size: 13.5px; font-weight: 700; cursor: pointer; transition: all .15s ease; }
  .be-chip:hover { border-color: #534AB7; }
  .be-chip.off { background: #F8F9FC; border-color: #ECEEF4; color: #98A2B3; text-decoration: line-through; }
  .be-reset { border: none; background: none; color: #534AB7; font-size: 13.5px; font-weight: 700; cursor: pointer; text-decoration: underline; }
  .be-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(440px, 1fr)); gap: 16px; }
  .be-card { position: relative; overflow: hidden; background: #fff; border: 1px solid #ECEEF4; border-radius: 22px; padding: 20px 20px 12px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 18px 40px -26px rgba(16,24,40,0.25); }
  .be-card::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px; background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 30%, #ffffff)); }
  .be-card-t { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
  .be-card-t b { font-size: 18px; font-weight: 800; color: #0B1023; letter-spacing: -0.015em; }
  .be-card-t span { font-size: 13px; color: #667085; font-weight: 600; }
  .be-empty { background: #fff; border: 1px solid #ECEEF4; border-radius: 20px; padding: 24px; font-size: 14.5px; color: #667085; }
  @media (max-width: 1100px) { .be-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
`

// ─────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────
export default function BilanEquipe({ scopeMembers = null, scopeEntite = null }) {
  const [annee, setAnnee] = useState(new Date().getFullYear())
  const [semestreId, setSemestreId] = useState(1)
  const [allBms, setAllBms] = useState([])
  const [saisies, setSaisies] = useState([])
  const [excludedIds, setExcludedIds] = useState(loadExcluded)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const semestre = SEMESTRES.find(s => s.id === semestreId)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    async function fetchData() {
      const [{ data: saisiesData, error: err1 }, { data: iaList, error: err2 }] = await Promise.all([
        supabase.from('saisies').select('*').eq('annee', annee).gte('semaine', semestre.from).lte('semaine', semestre.to),
        supabase.from('ia').select('*').order('nom'),
      ])

      if (!active) return
      if (err1 || err2) { setError((err1 || err2).message); setLoading(false); return }

            setAllBms((iaList || []).filter(isBM).filter(ia => scopeEntite ? ia.entite === scopeEntite : scopeMembers ? (scopeMembers.includes(ia.nom) && ia.entite !== 'sandra') : ia.entite !== 'sandra'))
      setSaisies(saisiesData || [])
      setLoading(false)
    }

    fetchData()
    return () => { active = false }
  }, [annee, semestreId, scopeMembers, scopeEntite])

  const toggleExcluded = (id) => {
    setExcludedIds(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      saveExcluded(next)
      return next
    })
  }
  const resetAll = () => { setExcludedIds([]); saveExcluded([]) }

  const activeBms = allBms.filter(ia => !excludedIds.includes(ia.id))

  const rows = activeBms.map(ia => {
    const mine = saisies.filter(s => s.ia_id === ia.id)
    const out = { id: ia.id, nom: ia.nom }
    METRICS.forEach(m => { out[m.key] = mine.reduce((sum, s) => sum + (s[m.key] || 0), 0) })
    return out
  }).sort((a, b) => a.nom.localeCompare(b.nom))

  const teamAverages = {}
  METRICS.forEach(m => {
    const total = rows.reduce((s, r) => s + (r[m.key] || 0), 0)
    teamAverages[m.key] = rows.length ? round1(total / rows.length) : 0
  })

  return (
    <div className="be-root md-root">
      <style>{BE_CSS}</style>
      <div className="be-hero">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="be-eyebrow">Comparatif des BM</div>
            <div className="be-title">Bilan équipe</div>
            <div className="be-sub">{semestre.label} {annee} · {rows.length} BM pris en compte</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div className="be-pills">
              {SEMESTRES.map(sm => <button key={sm.id} className={'be-pill' + (semestreId === sm.id ? ' on' : '')} onClick={() => setSemestreId(sm.id)}>{sm.label}</button>)}
            </div>
            <select className="be-year" value={annee} onChange={e => setAnnee(Number(e.target.value))}>
              {[annee - 1, annee, annee + 1].map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>
        {!loading && rows.length > 0 && (
          <div className="be-kpis">
            {METRICS.map(m => (
              <MetricCard key={m.key} label={m.label} avg={teamAverages[m.key]}
                total={rows.reduce((s, r) => s + (r[m.key] || 0), 0)} color={m.color === '#6D28D9' ? '#A78BFA' : m.color === '#1E40AF' ? '#60A5FA' : m.color === '#9D174D' ? '#F472B6' : m.color === '#065F46' ? '#34D399' : '#FBBF24'} />
            ))}
          </div>
        )}
      </div>

      {!loading && allBms.length > 0 && (
        <MembreFilter allBms={allBms} excludedIds={excludedIds} onToggle={toggleExcluded} onResetAll={resetAll} />
      )}

      {error && <div className="be-empty" style={{ color: '#B42318', marginBottom: 12 }}>❌ {error}</div>}
      {loading ? (
        <div className="be-empty">Chargement…</div>
      ) : rows.length === 0 ? (
        <div className="be-empty">Aucune donnée sur cette période pour les membres sélectionnés.</div>
      ) : (
        <div className="be-grid">
          {METRICS.map(m => (
            <MetricChart key={m.key} metric={m} rows={rows} teamAvg={teamAverages[m.key]} />
          ))}
        </div>
      )}
    </div>
  )
}
