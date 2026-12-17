// Vignettes KPI du dashboard manager (vue Équipe et Focus IA).
// Chaque vignette est cliquable et ouvre un panneau de détail à droite :
//   - répartition par commercial (semaine vs semaine précédente) pour tous les compteurs ;
//   - le détail saisi quand il existe (RDV, RDV programmés, présentations, signatures, démarrages, fins, P1) ;
//   - pour les présentations : statut de suivi modifiable (en attente, en cours, signé, mort) et la liste
//     des présentations des 4 semaines précédentes toujours sans retour, pour pouvoir challenger.
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabase'

export const PRESENTATION_STATUTS = [
  { value: 'en_attente', label: 'En attente de retour', color: '#0369A1' },
  { value: 'en_cours',   label: 'En cours (2e tour, négo…)', color: '#7C3AED' },
  { value: 'signe',      label: 'Signé',                color: '#0F6E56' },
  { value: 'perdu',      label: 'Mort / perdu',         color: '#9F1239' },
]
// Statuts qui laissent la présentation dans la liste « en attente de retour »
export const STATUTS_OUVERTS = ['en_attente', 'en_cours']
const statutOuvert = (s) => !s || STATUTS_OUVERTS.includes(s)
const FENETRE_SEMAINES = 4

const KPIS = [
  { id: 'rdv',      label: 'RDV',               color: '#6D28D9', field: 'total_rdv',              detail: 'rdv' },
  { id: 'rdvprog',  label: 'RDV programmés (14j)', color: '#1D4ED8', detail: 'rdvprog' },
  { id: 'cv',       label: 'Solutions',         color: '#166534', field: 'cv_envoyes' },
  { id: 'besoins',  label: 'Besoins',           color: '#9F1239', field: 'besoins_detectes' },
  { id: 'pam',      label: 'Prés. à monter',    color: '#374151', field: 'presentations_a_monter' },
  { id: 'pipe',     label: 'Pipe total',        color: '#854D0E', fields: [['besoins_sans_solution', 'Besoins sans solution'], ['attente_retour', 'Attente retour CV'], ['attente_retour_prez', 'Attente retour prez']] },
  { id: 'prez',     label: 'Présentations',     color: '#1E40AF', field: 'presentations', detail: 'presentation' },
  { id: 'sign',     label: 'Signatures',        color: '#9D174D', field: 'signatures',             detail: 'signature' },
  { id: 'dem',      label: 'Démarrages',        color: '#065F46', field: 'demarrages',             detail: 'demarrage' },
  { id: 'fin',      label: 'Fins mission',      color: '#92400E', field: 'fins_de_mission',        detail: 'fin_mission' },
  { id: 'p1',       label: '🎯 P1 actifs',      color: '#6D28D9', detail: 'p1' },
]

const fmtD = (d) => (d ? new Date(d + (String(d).length === 10 ? 'T00:00:00' : '')).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) : '')
const OBJETS = { prospect: 'Prospect', decouverte: 'Découverte', client: 'Client', presentation: 'Présentation' }

const CSS = `
  .mk-tile { position: relative; cursor: pointer; background: #fff; border-radius: 18px; padding: 16px 16px 14px; height: 100%; box-sizing: border-box; }
  .mk-tile::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px; background: linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 30%, #ffffff)); }
  .mk-tile .mk-open { position: absolute; top: 14px; right: 14px; font-size: 15px; color: color-mix(in srgb, var(--accent) 55%, #ffffff); transition: transform .15s ease; }
  .mk-tile:hover .mk-open { transform: translateX(2px); color: var(--accent); }
  .mk-badge { display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 12px; font-weight: 800; padding: 3px 9px; border-radius: 999px;
    color: #B45309; background: #FEF3C7; border: 1px solid #FDE68A; }
  .mk-trend { font-size: 13px; font-weight: 800; }
  .mk-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(16,24,40,0.45); backdrop-filter: blur(3px); display: flex; justify-content: flex-end; animation: mkfade .15s ease; }
  @keyframes mkfade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes mkslide { from { transform: translateX(40px); opacity: 0 } to { transform: none; opacity: 1 } }
  .mk-drawer { width: min(720px, 96vw); height: 100%; overflow-y: auto; background: #F4F5FA; box-shadow: -24px 0 60px -20px rgba(16,24,40,0.45); animation: mkslide .2s ease;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  .mk-head { position: sticky; top: 0; z-index: 2; color: #fff; padding: 22px 24px 20px;
    background: radial-gradient(90% 160% at 100% 0%, color-mix(in srgb, var(--accent) 60%, #ffffff) 0%, rgba(255,255,255,0) 55%), linear-gradient(135deg, color-mix(in srgb, var(--accent) 55%, #000000), var(--accent)); }
  .mk-head h3 { margin: 4px 0 0; font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
  .mk-eyebrow { font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; opacity: .75; }
  .mk-close { position: absolute; top: 16px; right: 16px; width: 36px; height: 36px; border-radius: 999px; border: 1px solid rgba(255,255,255,.3); background: rgba(255,255,255,.14); color: #fff; font-size: 20px; cursor: pointer; }
  .mk-stats { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
  .mk-stats div { background: rgba(255,255,255,.14); border: 1px solid rgba(255,255,255,.22); border-radius: 14px; padding: 8px 14px; }
  .mk-stats b { display: block; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
  .mk-stats small { font-size: 12px; opacity: .8; font-weight: 600; }
  .mk-body { padding: 18px 20px 30px; display: grid; gap: 14px; }
  .mk-card { background: #fff; border: 1px solid #ECEEF4; border-radius: 18px; padding: 16px 18px; box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 14px 30px -24px rgba(16,24,40,.3); }
  .mk-card h4 { margin: 0 0 12px; font-size: 16px; font-weight: 800; color: #0B1023; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .mk-card h4 small { font-size: 12.5px; font-weight: 600; color: #667085; }
  .mk-table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .mk-table th { text-align: right; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: #667085; padding: 6px 8px; border-bottom: 1px solid #ECEEF4; }
  .mk-table th:first-child, .mk-table td:first-child { text-align: left; }
  .mk-table td { text-align: right; padding: 8px; border-bottom: 1px solid #F2F4F7; color: #344054; font-variant-numeric: tabular-nums; }
  .mk-table tr.zero td { color: #98A2B3; }
  .mk-table tr.zero td:first-child { color: #B42318; font-weight: 700; }
  .mk-bar { height: 6px; border-radius: 4px; background: #F2F4F7; overflow: hidden; min-width: 60px; }
  .mk-bar > div { height: 100%; border-radius: 4px; background: var(--accent); }
  .mk-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 14px; background: #F8F9FC; border: 1px solid #ECEEF4; }
  .mk-item + .mk-item { margin-top: 6px; }
  .mk-item .t { font-size: 14.5px; font-weight: 800; color: #0B1023; }
  .mk-item .s { font-size: 12.5px; color: #667085; margin-top: 3px; display: flex; gap: 10px; flex-wrap: wrap; }
  .mk-item .cr { font-size: 12.5px; color: #475467; margin-top: 6px; line-height: 1.45; white-space: pre-wrap; }
  .mk-item.old { border-color: #FDE68A; background: #FFFBEB; }
  .mk-age { font-size: 11.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: #FEF3C7; color: #92400E; white-space: nowrap; }
  .mk-age.hot { background: #FEE4E2; color: #B42318; }
  .mk-select { border-radius: 999px; padding: 6px 10px; font-size: 12.5px; font-weight: 800; cursor: pointer; font-family: inherit; flex-shrink: 0; }
  .mk-empty { font-size: 14px; color: #667085; padding: 6px 0; }
  .mk-note { font-size: 12.5px; color: #667085; }
`

const Trend = ({ cur, prev }) => {
  if (prev === undefined || prev === null) return null
  const d = cur - prev
  if (d === 0) return <span className="mk-trend" style={{ color: '#98A2B3' }}>=</span>
  return <span className="mk-trend" style={{ color: d > 0 ? '#067647' : '#B42318' }}>{d > 0 ? '↑ +' : '↓ '}{d}</span>
}

export function StatutSelect({ value, onChange }) {
  const cfg = PRESENTATION_STATUTS.find(s => s.value === value) || PRESENTATION_STATUTS[0]
  return (
    <select className="mk-select" value={value || 'en_attente'} onChange={e => onChange(e.target.value)} onClick={e => e.stopPropagation()}
      style={{ border: `1.5px solid ${cfg.color}55`, background: cfg.color + '14', color: cfg.color }}>
      {PRESENTATION_STATUTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
  )
}

// Index absolu de semaine (gère le passage d'année pour la fenêtre des 4 semaines)
const absWeek = (annee, semaine) => annee * 53 + semaine

export default function ManagerKpis({ saisies, iaList, selectedWeek, annee, rdvProgrammes, validP1, prevValidP1, recurringP1Ids, scopedIds = null, iaId = null, refreshKey }) {
  const [open, setOpen] = useState(null)
  const [pending, setPending] = useState([])
  const [tick, setTick] = useState(0)

  const inScope = useCallback((id) => (iaId ? id === iaId : (!scopedIds || scopedIds.has(id))), [iaId, scopedIds])
  const weekData = saisies.filter(s => s.semaine === selectedWeek && inScope(s.ia_id))
  const prevData = saisies.filter(s => s.semaine === selectedWeek - 1 && inScope(s.ia_id))
  const sum = (rows, f) => rows.reduce((a, s) => a + (s[f] || 0), 0)
  const valueOf = (k, rows) => k.field ? sum(rows, k.field) : k.fields ? k.fields.reduce((a, [f]) => a + sum(rows, f), 0) : 0
  const rdvProg = (rdvProgrammes || []).filter(r => inScope(r.ia_id))

  // Présentations des 4 semaines précédentes toujours sans retour (badge sur la vignette + panneau)
  useEffect(() => {
    let cancelled = false
    const from = absWeek(annee, selectedWeek) - FENETRE_SEMAINES
    const load = async () => {
      let q = supabase.from('details_resultats').select('*, ia(nom)').eq('type', 'presentation').in('annee', [annee - 1, annee])
      if (iaId) q = q.eq('ia_id', iaId)
      const { data } = await q
      if (cancelled) return
      setPending((data || []).filter(d => inScope(d.ia_id) && statutOuvert(d.statut_suivi)
        && absWeek(d.annee, d.semaine) >= from && absWeek(d.annee, d.semaine) < absWeek(annee, selectedWeek))
        .sort((a, b) => absWeek(a.annee, a.semaine) - absWeek(b.annee, b.semaine)))
    }
    load()
    return () => { cancelled = true }
  }, [annee, selectedWeek, iaId, inScope, refreshKey, tick])

  const kpis = KPIS.filter(k => !(iaId && k.id === 'fin'))
  const valeur = (k) => k.id === 'rdvprog' ? rdvProg.length : k.id === 'p1' ? validP1.length : valueOf(k, weekData)
  const precedent = (k) => selectedWeek <= 1 || k.id === 'rdvprog' ? undefined : k.id === 'p1' ? prevValidP1.length : valueOf(k, prevData)

  return (
    <>
      <style>{CSS}</style>
      <div className="dm-kpi-grid" style={iaId ? { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' } : undefined}>
        {kpis.map(k => (
          <div key={k.id} onClick={() => setOpen(k)}>
            <div className="mk-tile" style={{ '--accent': k.color }} title="Voir le détail">
              <span className="mk-open">↗</span>
              <div className="dm-k-label" style={{ color: k.color }}>{k.label}</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                <div className="dm-k-value">{valeur(k)}</div>
                <div style={{ paddingBottom: 3 }}><Trend cur={valeur(k)} prev={precedent(k)} /></div>
              </div>
              {precedent(k) !== undefined && <div className="dm-k-prev">Préc. : {precedent(k)}</div>}
              {k.id === 'prez' && pending.length > 0 && <div className="mk-badge">⏳ {pending.length} sans retour ({FENETRE_SEMAINES} sem.)</div>}
              {k.id === 'pam' && selectedWeek > 1 && <div className="dm-k-prev">→ prez attendues S{selectedWeek + 1}</div>}
            </div>
          </div>
        ))}
      </div>
      {open && (
        <KpiDrawer k={open} onClose={() => setOpen(null)} iaList={iaList} iaId={iaId} inScope={inScope}
          weekData={weekData} prevData={prevData} selectedWeek={selectedWeek} annee={annee}
          value={valeur(open)} previous={precedent(open)} rdvProg={rdvProg} validP1={validP1} recurringP1Ids={recurringP1Ids}
          pending={pending} onPendingChange={() => setTick(t => t + 1)} />
      )}
    </>
  )
}

function KpiDrawer({ k, onClose, iaList, iaId, inScope, weekData, prevData, selectedWeek, annee, value, previous, rdvProg, validP1, recurringP1Ids, pending, onPendingChange }) {
  const [rows, setRows] = useState(null)
  const [statuts, setStatuts] = useState({})

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (k.detail === 'rdv') {
        let q = supabase.from('rdv_details').select('*, ia(nom)').eq('annee', annee).eq('semaine', selectedWeek).order('date_meeting')
        if (iaId) q = q.eq('ia_id', iaId)
        const { data } = await q
        if (!cancelled) setRows((data || []).filter(d => inScope(d.ia_id)))
      } else if (['presentation', 'signature', 'demarrage', 'fin_mission'].includes(k.detail)) {
        let q = supabase.from('details_resultats').select('*, ia(nom)').eq('annee', annee).eq('semaine', selectedWeek).eq('type', k.detail).order('date')
        if (iaId) q = q.eq('ia_id', iaId)
        const { data } = await q
        if (!cancelled) setRows((data || []).filter(d => inScope(d.ia_id)))
      } else setRows([])
    }
    load()
    return () => { cancelled = true }
  }, [k, annee, selectedWeek, iaId, inScope])

  const changeStatut = async (d, statut_suivi) => {
    setStatuts(s => ({ ...s, [d.id]: statut_suivi }))
    const { error } = await supabase.from('details_resultats').update({ statut_suivi }).eq('id', d.id)
    if (error) { alert('Statut non enregistré : ' + error.message); setStatuts(s => { const c = { ...s }; delete c[d.id]; return c }) }
    else onPendingChange()
  }
  const statutDe = (d) => statuts[d.id] || d.statut_suivi || 'en_attente'

  // Répartition par commercial
  const commerciaux = (iaList || []).filter(i => inScope(i.id) && i.nom !== 'Anthony' && !i.nom.toLowerCase().includes('p1'))
  const champs = k.fields || (k.field ? [[k.field, k.label]] : null)
  const parIa = champs ? commerciaux.map(i => {
    const cur = weekData.filter(s => s.ia_id === i.id), prev = prevData.filter(s => s.ia_id === i.id)
    const parts = champs.map(([f]) => cur.reduce((a, s) => a + (s[f] || 0), 0))
    return { id: i.id, nom: i.nom, parts, total: parts.reduce((a, b) => a + b, 0), prev: champs.reduce((a, [f]) => a + prev.reduce((x, s) => x + (s[f] || 0), 0), 0) }
  }).sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom)) : []
  const maxIa = Math.max(1, ...parIa.map(r => r.total))
  const aZero = parIa.filter(r => r.total === 0).length

  const enAttenteSemaine = (rows || []).filter(d => k.detail === 'presentation' && statutOuvert(statutDe(d))).length
  const pendingVisible = pending.filter(d => statutOuvert(statutDe(d)))

  return (
    <div className="mk-overlay" onClick={onClose}>
      <div className="mk-drawer" onClick={e => e.stopPropagation()}>
        <div className="mk-head" style={{ '--accent': k.color }}>
          <button className="mk-close" onClick={onClose} aria-label="Fermer">×</button>
          <div className="mk-eyebrow">Semaine S{selectedWeek} · {annee}{iaId ? ' · ' + ((iaList || []).find(i => i.id === iaId)?.nom || '') : ' · Équipe'}</div>
          <h3>{k.label.replace('🎯 ', '')}</h3>
          <div className="mk-stats">
            <div><small>Cette semaine</small><b>{value}</b></div>
            {previous !== undefined && <div><small>Semaine précédente</small><b>{previous}</b></div>}
            {champs && !iaId && <div><small>Commerciaux à 0</small><b>{aZero}</b></div>}
            {k.detail === 'presentation' && <div><small>Sans retour (S{selectedWeek - FENETRE_SEMAINES} → S{selectedWeek - 1})</small><b>{pendingVisible.length}</b></div>}
          </div>
        </div>

        <div className="mk-body">
          {/* Présentations : suivi des retours */}
          {k.detail === 'presentation' && (
            <div className="mk-card" style={{ '--accent': '#B45309' }}>
              <h4>⏳ Toujours sans retour — {FENETRE_SEMAINES} semaines précédentes <small>passe en « Signé » ou « Mort » pour la sortir de la liste</small></h4>
              {pendingVisible.length === 0 ? <div className="mk-empty">Aucune présentation en attente de retour sur S{selectedWeek - FENETRE_SEMAINES} → S{selectedWeek - 1}. 👌</div>
                : pendingVisible.map(d => {
                  const age = absWeek(annee, selectedWeek) - absWeek(d.annee, d.semaine)
                  return (
                    <div key={d.id} className="mk-item old">
                      <div style={{ minWidth: 0 }}>
                        <div className="t">{d.nom_prenom || '—'} <span style={{ fontWeight: 600, color: '#667085', fontSize: 13 }}>· {d.ia?.nom}</span></div>
                        <div className="s">{d.client && <span>🏢 {d.client}</span>}{d.date && <span>📅 présenté le {fmtD(d.date)}</span>}<span>S{d.semaine}</span></div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                        <span className={'mk-age' + (age >= 3 ? ' hot' : '')}>il y a {age} sem.</span>
                        <StatutSelect value={statutDe(d)} onChange={v => changeStatut(d, v)} />
                      </div>
                    </div>
                  )
                })}
            </div>
          )}

          {/* Détail saisi de la semaine */}
          {k.detail && k.detail !== 'rdvprog' && k.detail !== 'p1' && (
            <div className="mk-card">
              <h4>{k.detail === 'rdv' ? '📅 RDV de la semaine' : k.detail === 'presentation' ? '🎤 Présentations de la semaine' : '📋 Détail de la semaine'}
                <small>{rows === null ? 'chargement…' : `${rows.length} ligne${rows.length > 1 ? 's' : ''} détaillée${rows.length > 1 ? 's' : ''}${k.detail === 'presentation' && rows.length ? ` · ${enAttenteSemaine} en attente` : ''}`}</small></h4>
              {rows === null ? null : rows.length === 0 ? <div className="mk-empty">Aucun détail saisi cette semaine{value > 0 ? ` (${value} déclaré${value > 1 ? 's' : ''} au compteur)` : ''}.</div>
                : rows.map(d => k.detail === 'rdv' ? (
                  <div key={d.id} className="mk-item">
                    <div style={{ minWidth: 0 }}>
                      <div className="t">{[d.prenom, (d.nom || '').toUpperCase()].filter(Boolean).join(' ') || '—'} <span style={{ fontWeight: 600, color: '#667085', fontSize: 13 }}>· {d.ia?.nom}</span></div>
                      <div className="s">{d.client && <span>🏢 {d.client}</span>}{d.fonction && <span>💼 {d.fonction}</span>}{d.date_meeting && <span>📅 {fmtD(d.date_meeting)}</span>}{d.objet_meeting && <span>🏷️ {OBJETS[d.objet_meeting] || d.objet_meeting}</span>}</div>
                      {d.compte_rendu && <div className="cr">{d.compte_rendu}</div>}
                    </div>
                  </div>
                ) : (
                  <div key={d.id} className="mk-item">
                    <div style={{ minWidth: 0 }}>
                      <div className="t">{d.nom_prenom || '—'} <span style={{ fontWeight: 600, color: '#667085', fontSize: 13 }}>· {d.ia?.nom}</span></div>
                      <div className="s">
                        {d.client && <span>🏢 {d.client}</span>}
                        {d.tjm && <span>💰 {d.tjm}</span>}
                        {d.date_signature && <span>✍️ signé le {fmtD(d.date_signature)}</span>}
                        {d.date && <span>📅 {k.detail === 'signature' ? 'démarrage envisagé ' : ''}{fmtD(d.date)}</span>}
                      </div>
                    </div>
                    {k.detail === 'presentation' && <StatutSelect value={statutDe(d)} onChange={v => changeStatut(d, v)} />}
                  </div>
                ))}
            </div>
          )}

          {k.detail === 'rdvprog' && (
            <div className="mk-card">
              <h4>🗓️ RDV programmés dans les 14 prochains jours <small>{rdvProg.length} RDV</small></h4>
              {rdvProg.length === 0 ? <div className="mk-empty">Aucun RDV programmé.</div>
                : [...rdvProg].sort((a, b) => (a.date_rdv + (a.heure_rdv || '')).localeCompare(b.date_rdv + (b.heure_rdv || ''))).map(r => (
                  <div key={r.id} className="mk-item">
                    <div style={{ minWidth: 0 }}>
                      <div className="t">{[r.prenom, (r.nom || '').toUpperCase()].filter(Boolean).join(' ') || '—'} <span style={{ fontWeight: 600, color: '#667085', fontSize: 13 }}>· {r.ia?.nom}</span></div>
                      <div className="s">{r.client && <span>🏢 {r.client}</span>}{r.fonction && <span>💼 {r.fonction}</span>}{r.objet_meeting && <span>🏷️ {OBJETS[r.objet_meeting] || r.objet_meeting}</span>}</div>
                    </div>
                    <span className="mk-age" style={{ background: '#EFF8FF', color: '#175CD3' }}>{fmtD(r.date_rdv)}{r.heure_rdv ? ' · ' + r.heure_rdv.slice(0, 5) : ''}</span>
                  </div>
                ))}
            </div>
          )}

          {k.detail === 'p1' && (
            <div className="mk-card">
              <h4>🎯 P1 actifs de la semaine <small>{validP1.length} P1</small></h4>
              {validP1.length === 0 ? <div className="mk-empty">Aucun P1 déclaré cette semaine.</div> : validP1.map(p => (
                <div key={p.id} className="mk-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{p.profil || p.description || '—'}</div>
                    <div className="s">{p.client && <span>🏢 {p.client}</span>}{p.ia?.nom && <span>👤 {p.ia.nom}</span>}</div>
                  </div>
                  {recurringP1Ids?.has(p.id) && <span className="mk-age">🔁 récurrent</span>}
                </div>
              ))}
            </div>
          )}

          {/* Répartition par commercial (tous les compteurs) */}
          {champs && !iaId && (
            <div className="mk-card" style={{ '--accent': k.color }}>
              <h4>👥 Par commercial <small>{aZero > 0 ? `${aZero} à 0 cette semaine` : 'tout le monde a contribué'}</small></h4>
              <table className="mk-table">
                <thead><tr><th>Commercial</th>{champs.length > 1 && champs.map(([f, l]) => <th key={f}>{l}</th>)}<th>S{selectedWeek}</th><th>S{selectedWeek - 1}</th><th style={{ width: '28%' }}></th></tr></thead>
                <tbody>
                  {parIa.map(r => (
                    <tr key={r.id} className={r.total === 0 ? 'zero' : ''}>
                      <td style={{ fontWeight: 700 }}>{r.nom}</td>
                      {champs.length > 1 && r.parts.map((v, i) => <td key={i}>{v}</td>)}
                      <td style={{ fontWeight: 800, color: '#0B1023' }}>{r.total} <Trend cur={r.total} prev={selectedWeek > 1 ? r.prev : undefined} /></td>
                      <td>{selectedWeek > 1 ? r.prev : '—'}</td>
                      <td><div className="mk-bar"><div style={{ width: Math.round(r.total * 100 / maxIa) + '%' }} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {k.id === 'pipe' && <div className="mk-note">Le pipe n'a pas de détail ligne à ligne : il vient des compteurs saisis par chaque commercial.</div>}
          {['cv', 'besoins', 'pam'].includes(k.id) && <div className="mk-note">Ces chiffres viennent des compteurs saisis par chaque commercial (pas de détail ligne à ligne).</div>}
        </div>
      </div>
    </div>
  )
}
