import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { LineChart, Line, BarChart, Bar, Legend, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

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

const Trend = ({ current, previous }) => {
  if (previous === undefined || previous === null) return null
  const diff = current - previous
  if (diff === 0) return <span style={{ fontSize: 11, color: '#888780' }}>—</span>
  const up = diff > 0
  return <span style={{ fontSize: 12, fontWeight: 700, color: up ? '#065F46' : '#991B1B' }}>{up ? '↑ +' : '↓ '}{diff}</span>
}

const KpiCard = ({ label, value, color, bg, previous }) => (
  <div style={{ background: bg || color + '12', borderRadius: 12, padding: '12px 14px' }}>
    <div style={{ fontSize: 11, color, fontWeight: 600, opacity: 0.75, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
      <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
      <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>
    </div>
    {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 4 }}>Préc. : {previous}</div>}
  </div>
)

const KpiCardDetail = ({ label, value, color, bg, previous, type, semaine, annee, iaId, allYear = false }) => {
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setOpen(false)
    setDetails([])
  }, [semaine, iaId])

  const handleClick = async () => {
    if (value === 0) return
    if (!loaded) {
      let query = supabase.from('details_resultats').select('*, ia(nom)').eq('annee', annee).eq('type', type).order('date')
      if (iaId) query = query.eq('ia_id', iaId)
      if (!allYear && semaine) query = query.eq('semaine', semaine)
      const { data } = await query
      setDetails(data || [])
      setLoaded(true)
    }
    setOpen(o => !o)
  }

  return (
    <div>
      <div onClick={handleClick}
        style={{ background: bg, borderRadius: open ? '12px 12px 0 0' : 12, padding: '12px 14px', cursor: value > 0 ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color, fontWeight: 600, opacity: 0.75, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <div style={{ fontSize: 26, fontWeight: 800, color, letterSpacing: '-0.5px', lineHeight: 1 }}>{value}</div>
            <div style={{ paddingBottom: 3 }}><Trend current={value} previous={previous} /></div>
          </div>
          {previous !== undefined && <div style={{ fontSize: 10, color, opacity: 0.55, marginTop: 4 }}>Préc. : {previous}</div>}
        </div>
        {value > 0 && <span style={{ fontSize: 13, color, fontWeight: 700, marginLeft: 8 }}>{open ? '▲' : '▼'}</span>}
      </div>
      {open && (
        <div style={{ background: 'rgba(255,255,255,0.9)', border: `1.5px solid ${color}20`, borderTop: 'none', borderRadius: '0 0 12px 12px', padding: 12 }}>
          {details.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 12, color, opacity: 0.6, padding: '8px 0', fontStyle: 'italic' }}>Aucun détail renseigné</div>
          ) : details.map(d => (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: bg, borderRadius: 10, marginBottom: 6 }}>
              <i className="ti ti-user" style={{ fontSize: 16, color, flexShrink: 0 }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color, display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</span>
                  {d.ia?.nom && <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.6, flexShrink: 0 }}>· {d.ia.nom}</span>}
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 3, flexWrap: 'wrap' }}>
                  {d.client && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color, opacity: 0.7 }}><i className="ti ti-building" style={{ fontSize: 12 }} aria-hidden="true" />{d.client}</span>}
                  {d.tjm && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color, opacity: 0.7 }}><i className="ti ti-coin" style={{ fontSize: 12 }} aria-hidden="true" />{d.tjm}</span>}
                  {d.date_signature && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color, opacity: 0.7 }}><i className="ti ti-signature" style={{ fontSize: 12 }} aria-hidden="true" />Signé le {new Date(d.date_signature).toLocaleDateString('fr-FR')}</span>}
                  {d.date && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, color, opacity: 0.7 }}><i className="ti ti-calendar" style={{ fontSize: 12 }} aria-hidden="true" />{type === 'signature' ? 'Démarrage envisagé ' : ''}{new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const SectionHeader = ({ title, subtitle, color, icon }) => (
  <div style={{ marginBottom: 12, marginTop: 12 }}>
    <div style={{ fontSize: 17, fontWeight: 800, color, display: 'flex', alignItems: 'center', gap: 8, letterSpacing: '-0.3px' }}>
      <span style={{ fontSize: 18 }}>{icon}</span>{title}
    </div>
    {subtitle && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 3, fontWeight: 500 }}>{subtitle}</div>}
  </div>
)

const WeekSelector = ({ selectedWeek, semaine, onChange }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <button onClick={() => onChange(w => Math.max(1, w - 1))} style={{ background: 'var(--color-background-secondary)', border: '1px solid var(--color-border-tertiary)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: 14 }}>‹</button>
    <select value={selectedWeek} onChange={e => onChange(parseInt(e.target.value))} style={{ fontSize: 12, padding: '6px 10px', borderRadius: 8, fontWeight: 600, border: '1px solid var(--color-border-tertiary)', background: 'var(--color-background-secondary)', color: 'var(--color-text-primary)' }}>
      {Array.from({ length: semaine }, (_, i) => i + 1).reverse().map(w => (
        <option key={w} value={w}>{w === semaine ? 'S' + w + ' (en cours)' : 'Semaine ' + w}</option>
      ))}
    </select>
    <button onClick={() => onChange(w => Math.min(semaine, w + 1))} disabled={selectedWeek === semaine} style={{ background: 'var(--color-background-secondary)', border: '1px solid var(--color-border-tertiary)', borderRadius: 8, padding: '4px 10px', cursor: selectedWeek === semaine ? 'default' : 'pointer', fontSize: 14, opacity: selectedWeek === semaine ? 0.4 : 1 }}>›</button>
  </div>
)

const isValidP1 = p => p.profil && p.profil.trim() || p.description && p.description.trim()

const P1Card = ({ p }) => {
  if (p.description && !p.profil) {
    return (
      <div style={{ borderRadius: 12, overflow: 'hidden', border: '1.5px solid #6D28D9', marginBottom: 10 }}>
        <div style={{ background: '#6D28D9', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14 }}>🎯</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{p.description}</span>
        </div>
      </div>
    )
  }
  return (
    <div style={{ borderRadius: 12, overflow: 'hidden', border: '1.5px solid #6D28D9', marginBottom: 10 }}>
      <div style={{ padding: '12px 14px', background: '#EDE9FE', borderBottom: '1px solid #C4B5FD' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#4C1D95', marginBottom: 3 }}>{p.profil}</div>
        {p.client && <div style={{ fontSize: 12, color: '#6D28D9', fontWeight: 600 }}>🏢 {p.client}</div>}
      </div>
      <div style={{ padding: '10px 12px', background: '#fff', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {p.experience && <div style={{ background: '#F5F4FD', borderRadius: 8, padding: '7px 10px' }}><div style={{ fontSize: 10, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase' }}>📅 Expérience</div><div style={{ fontSize: 12, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{p.experience}</div></div>}
        {p.salaire_max && <div style={{ background: '#F5F4FD', borderRadius: 8, padding: '7px 10px' }}><div style={{ fontSize: 10, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase' }}>💰 Salaire max</div><div style={{ fontSize: 12, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{p.salaire_max}</div></div>}
        {p.technologies && <div style={{ background: '#F5F4FD', borderRadius: 8, padding: '7px 10px', gridColumn: 'span 2' }}><div style={{ fontSize: 10, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase' }}>💻 Technologies</div><div style={{ fontSize: 12, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{p.technologies}</div></div>}
        {p.langues && <div style={{ background: '#F5F4FD', borderRadius: 8, padding: '7px 10px' }}><div style={{ fontSize: 10, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase' }}>🌍 Langues</div><div style={{ fontSize: 12, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{p.langues}</div></div>}
        {p.lieu && <div style={{ background: '#F5F4FD', borderRadius: 8, padding: '7px 10px' }}><div style={{ fontSize: 10, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase' }}>📍 Lieu</div><div style={{ fontSize: 12, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{p.lieu}</div></div>}
      </div>
    </div>
  )
}

function VueEquipe({ saisies, selectedWeek, semaine, annee, p1Data, refreshKey }) {
  const weekData = saisies.filter(s => s.semaine === selectedWeek)
  const prevData = saisies.filter(s => s.semaine === selectedWeek - 1)
  const sum = (data, key) => data.reduce((s, d) => s + (d[key] || 0), 0)

  const weekTrend = Array.from({ length: 6 }, (_, i) => {
    const w = selectedWeek - 5 + i
    const ws = saisies.filter(s => s.semaine === w)
    return { name: 'S' + w, RDV: ws.reduce((s, d) => s + (d.total_rdv || 0), 0), Presentations: ws.reduce((s, d) => s + (d.presentations || 0), 0), Signatures: ws.reduce((s, d) => s + (d.signatures || 0), 0) }
  })

  const p = (key) => selectedWeek > 1 ? sum(prevData, key) : undefined
  const validP1ThisWeek = p1Data.filter(p => p.semaine === selectedWeek && isValidP1(p))

  return (
    <>
      <SectionHeader title="Indicateurs clés" color="#6D28D9" icon="📊" subtitle={'Semaine ' + selectedWeek + (selectedWeek > 1 ? ' — vs S' + (selectedWeek - 1) : '')} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginBottom: 24 }}>
        <KpiCard label="RDV" value={sum(weekData, 'total_rdv')} color="#6D28D9" bg="#EDE9FE" previous={p('total_rdv')} />
        <KpiCard label="Solutions envoyées" value={sum(weekData, 'cv_envoyes')} color="#166534" bg="#DCFCE7" previous={p('cv_envoyes')} />
        <KpiCard label="Besoins détectés" value={sum(weekData, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" previous={p('besoins_detectes')} />
        <KpiCard label="Prés. à monter" value={sum(weekData, 'presentations_a_monter')} color="#374151" bg="#F3F4F6" previous={p('presentations_a_monter')} />
        <KpiCard label="Pipe total" color="#854D0E" bg="#FEF9C3"
          value={sum(weekData, 'besoins_sans_solution') + sum(weekData, 'attente_retour') + sum(weekData, 'attente_retour_prez')}
          previous={selectedWeek > 1 ? sum(prevData, 'besoins_sans_solution') + sum(prevData, 'attente_retour') + sum(prevData, 'attente_retour_prez') : undefined} />
        <KpiCard label="P1 actifs" color="#0369A1" bg="#E0F2FE"
          value={validP1ThisWeek.length}
          previous={p1Data.filter(p => p.semaine === selectedWeek - 1 && isValidP1(p)).length} />
        <KpiCardDetail label="Présentations" value={sum(weekData, 'presentations')} color="#1E40AF" bg="#DBEAFE" previous={p('presentations')} type="presentation" semaine={selectedWeek} annee={annee} key={`presentation-${selectedWeek}-${refreshKey}`} />
        <KpiCardDetail label="Signatures" value={sum(weekData, 'signatures')} color="#9D174D" bg="#FCE7F3" previous={p('signatures')} type="signature" semaine={selectedWeek} annee={annee} key={`signature-${selectedWeek}-${refreshKey}`} />
        <KpiCardDetail label="Démarrages" value={sum(weekData, 'demarrages')} color="#065F46" bg="#D1FAE5" previous={p('demarrages')} type="demarrage" semaine={selectedWeek} annee={annee} key={`demarrage-${selectedWeek}-${refreshKey}`} />
        <KpiCardDetail label="Fins de mission" value={sum(weekData, 'fins_de_mission')} color="#92400E" bg="#FEF3C7" previous={p('fins_de_mission')} type="fin_mission" semaine={selectedWeek} annee={annee} key={`fin_mission-${selectedWeek}-${refreshKey}`} />
      </div>

      <SectionHeader title="Activité commerciale" color="#1E40AF" icon="📈" subtitle={'6 semaines autour de S' + selectedWeek} />
      <div style={{ background: '#DBEAFE', borderRadius: 14, padding: '16px', marginBottom: 24 }}>
        <div style={{ display: 'flex', gap: 14, marginBottom: 12, flexWrap: 'wrap' }}>
          {[['#6D28D9','RDV'],['#1E40AF','Présentations'],['#9D174D','Signatures']].map(([c,l]) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#1E40AF', fontWeight: 600 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: c }}></div>{l}
            </div>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={weekTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#1E40AF' }} />
            <YAxis tick={{ fontSize: 11, fill: '#1E40AF' }} />
            <Tooltip />
            <Line type="monotone" dataKey="RDV" stroke="#6D28D9" strokeWidth={2} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="Presentations" stroke="#1E40AF" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 3" />
            <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="2 2" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Classement semaine avec podium */}
      {(() => {
        const ranking = [...weekData]
          .filter(d => d.ia?.nom && !d.ia.nom.toLowerCase().includes('p1'))
          .map(d => ({ name: d.ia.nom, score: (d.total_rdv || 0) * 0.5 + (d.presentations || 0) * 2 + (d.signatures || 0) * 3 }))
          .filter(d => d.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
        if (ranking.length === 0) return null
        return (
          <>
            <SectionHeader title={'Classement S' + selectedWeek} color="#9D174D" icon="🏆" subtitle="0.5pt RDV · 2pts Prez · 3pts Sign." />
            <PodiumVisuel ranking={ranking} />
          </>
        )
      })()}

      {/* État du pipe */}
      <SectionHeader title="État du pipe" color="#92400E" icon="🎯" subtitle={'Photo de la semaine ' + selectedWeek} />
      <div style={{ borderRadius: 14, overflow: 'hidden', marginBottom: 24 }}>
        {[
          { label: 'Besoins sans solution', key: 'besoins_sans_solution', color: '#6D28D9', bg: '#EDE9FE', icon: '🔍' },
          { label: 'En attente réponse client', key: 'attente_retour', color: '#92400E', bg: '#FEF3C7', icon: '⏳' },
          { label: 'Présentations en attente retour', key: 'attente_retour_prez', color: '#9D174D', bg: '#FCE7F3', icon: '📋' },
        ].map((item) => (
          <div key={item.key} style={{ display: 'flex', alignItems: 'center', padding: '16px 18px', background: item.bg, marginBottom: 8, borderRadius: 14 }}>
            <span style={{ fontSize: 22, marginRight: 14 }}>{item.icon}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: item.color, fontWeight: 600, opacity: 0.8, marginBottom: 4 }}>{item.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ fontSize: 30, fontWeight: 800, color: item.color, letterSpacing: '-1px' }}>{sum(weekData, item.key)}</div>
                {selectedWeek > 1 && <Trend current={sum(weekData, item.key)} previous={sum(prevData, item.key)} />}
              </div>
            </div>
          </div>
        ))}
      </div>

      {validP1ThisWeek.length > 0 && (
        <>
          <SectionHeader title={'Priorités P1 — Semaine ' + selectedWeek} color="#6D28D9" icon="🎯" subtitle={validP1ThisWeek.length + ' priorité(s) active(s)'} />
          <div style={{ background: '#EDE9FE', borderRadius: 14, padding: 16, marginBottom: 24 }}>
            {Object.entries(
              validP1ThisWeek.reduce((acc, p) => {
                const nom = p.ia && p.ia.nom || '?'
                if (!acc[nom]) acc[nom] = []
                acc[nom].push(p)
                return acc
              }, {})
            ).map(([nom, ps]) => (
              <div key={nom} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#6D28D9', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#6D28D9', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700 }}>{nom.slice(0,2).toUpperCase()}</div>
                  {nom}
                </div>
                {ps.map(p => <P1Card key={p.id} p={p} />)}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function VueFocusIA({ saisies, iaList, selectedWeek, semaine, refreshKey }) {
  const annee = new Date().getFullYear()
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

  const p = (key) => selectedWeek > 1 ? sum(iaPrev, key) : undefined
  const couleur = selectedIa ? AVATAR_COLORS[iaIndex % AVATAR_COLORS.length] : null
  const annee_val = new Date().getFullYear()

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        {!selectedIa ? (
          <>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Sélectionne un Ingénieur d'Affaires
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
              {iaList.map((ia, i) => {
                const [bg, fg] = AVATAR_COLORS[i % AVATAR_COLORS.length]
                return (
                  <div key={ia.id} onClick={() => { setSelectedIa(ia); setIaIndex(i) }}
                    style={{ background: bg, borderRadius: 16, padding: '16px 10px', cursor: 'pointer', textAlign: 'center', transition: 'transform 0.15s, box-shadow 0.15s', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.1)' }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.06)' }}
                  >
                    <div style={{ width: 44, height: 44, borderRadius: '50%', background: fg, margin: '0 auto 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14 }}>
                      {ia.nom.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: fg }}>{ia.nom}</div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', background: couleur[0], borderRadius: 16 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: couleur[1], display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 18, flexShrink: 0 }}>
              {selectedIa.nom.slice(0, 2).toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: couleur[1] }}>{selectedIa.nom}</div>
              <div style={{ fontSize: 11, color: couleur[1], opacity: 0.7 }}>Ingénieur d'Affaires</div>
            </div>
            <button onClick={() => setSelectedIa(null)}
              style={{ background: 'none', border: `1.5px solid ${couleur[1]}40`, borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: couleur[1] }}>
              Changer
            </button>
          </div>
        )}
      </div>

      {selectedIa && (
        <>
          <div style={{ display: 'flex', background: 'var(--color-background-secondary)', borderRadius: 12, padding: 4, marginBottom: 20, border: '1px solid var(--color-border-tertiary)' }}>
            {[['semaine', '📅 Semaine'], ['annuel', '📊 Cumulé annuel']].map(([id, label]) => (
              <button key={id} onClick={() => setViewMode(id)} style={{ flex: 1, padding: '10px 0', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: viewMode === id ? 700 : 400, background: viewMode === id ? couleur[1] : 'transparent', color: viewMode === id ? '#fff' : 'var(--color-text-secondary)', cursor: 'pointer', transition: 'all 0.2s' }}>
                {label}
              </button>
            ))}
          </div>

          {viewMode === 'semaine' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginBottom: 24 }}>
                <KpiCard label="RDV" value={sum(iaData, 'total_rdv')} color="#6D28D9" bg="#EDE9FE" previous={p('total_rdv')} />
                <KpiCard label="Solutions" value={sum(iaData, 'cv_envoyes')} color="#166534" bg="#DCFCE7" previous={p('cv_envoyes')} />
                <KpiCard label="Besoins détectés" value={sum(iaData, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" previous={p('besoins_detectes')} />
                <KpiCard label="Pipe total" color="#92400E" bg="#FEF3C7"
                  value={sum(iaData, 'besoins_sans_solution') + sum(iaData, 'attente_retour') + sum(iaData, 'attente_retour_prez')}
                  previous={selectedWeek > 1 ? sum(iaPrev, 'besoins_sans_solution') + sum(iaPrev, 'attente_retour') + sum(iaPrev, 'attente_retour_prez') : undefined} />
                <KpiCard label="Prés. à monter" value={sum(iaData, 'presentations_a_monter')} color="#374151" bg="#F3F4F6" previous={p('presentations_a_monter')} />
                <KpiCard label="Fins de mission" value={sum(iaData, 'fins_de_mission')} color="#92400E" bg="#FEF3C7" previous={p('fins_de_mission')} />

                <KpiCardDetail label="Présentations" value={sum(iaData, 'presentations')} color="#1E40AF" bg="#DBEAFE" previous={p('presentations')} type="presentation" semaine={selectedWeek} annee={annee_val} iaId={selectedIa.id} key={`pres-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
                <KpiCardDetail label="Signatures" value={sum(iaData, 'signatures')} color="#9D174D" bg="#FCE7F3" previous={p('signatures')} type="signature" semaine={selectedWeek} annee={annee_val} iaId={selectedIa.id} key={`sign-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
                <KpiCardDetail label="Démarrages" value={sum(iaData, 'demarrages')} color="#065F46" bg="#D1FAE5" previous={p('demarrages')} type="demarrage" semaine={selectedWeek} annee={annee_val} iaId={selectedIa.id} key={`dem-${selectedWeek}-${selectedIa.id}-${refreshKey}`} />
              </div>

              <SectionHeader title="Évolution RDV & Signatures" color="#1E40AF" icon="📈" subtitle="6 dernières semaines" />
              <div style={{ background: '#DBEAFE', borderRadius: 14, padding: 16, marginBottom: 24 }}>
                <ResponsiveContainer width="100%" height={140}>
                  <LineChart data={iaTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#1E40AF' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#1E40AF' }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="RDV" stroke="#6D28D9" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="2 2" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <SectionHeader title="État du pipe" color="#92400E" icon="🎯" subtitle={'Semaine ' + selectedWeek} />
              <div style={{ borderRadius: 14, overflow: 'hidden', marginBottom: 24 }}>
                {[
                  { label: 'Besoins sans solution', key: 'besoins_sans_solution', color: '#6D28D9', bg: '#EDE9FE', icon: '🔍' },
                  { label: 'En attente réponse client', key: 'attente_retour', color: '#92400E', bg: '#FEF3C7', icon: '⏳' },
                  { label: 'Présentations en attente retour', key: 'attente_retour_prez', color: '#9D174D', bg: '#FCE7F3', icon: '📋' },
                ].map((item) => (
                  <div key={item.key} style={{ display: 'flex', alignItems: 'center', padding: '14px 16px', background: item.bg, marginBottom: 8, borderRadius: 14 }}>
                    <span style={{ fontSize: 20, marginRight: 12 }}>{item.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 11, color: item.color, fontWeight: 600, opacity: 0.8 }}>{item.label}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                        <div style={{ fontSize: 28, fontWeight: 800, color: item.color }}>{sum(iaData, item.key)}</div>
                        {selectedWeek > 1 && <Trend current={sum(iaData, item.key)} previous={sum(iaPrev, item.key)} />}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10, marginBottom: 24 }}>
                <KpiCard label="RDV total" value={sum(iaAnnuel, 'total_rdv')} color="#6D28D9" bg="#EDE9FE" />
                <KpiCard label="Solutions" value={sum(iaAnnuel, 'cv_envoyes')} color="#166534" bg="#DCFCE7" />
                <KpiCard label="Besoins détectés" value={sum(iaAnnuel, 'besoins_detectes')} color="#9F1239" bg="#FFE4E6" />
                <KpiCard label="Pipe total" color="#854D0E" bg="#FEF9C3"
                  value={sum(iaAnnuel, 'besoins_sans_solution') + sum(iaAnnuel, 'attente_retour') + sum(iaAnnuel, 'attente_retour_prez')} />
                <KpiCardDetail label="Présentations" value={sum(iaAnnuel, 'presentations')} color="#1E40AF" bg="#DBEAFE" type="presentation" semaine={null} annee={annee_val} iaId={selectedIa.id} key={`ann-pres-${selectedIa.id}-${refreshKey}`} allYear={true} />
                <KpiCardDetail label="Signatures" value={sum(iaAnnuel, 'signatures')} color="#9D174D" bg="#FCE7F3" type="signature" semaine={null} annee={annee_val} iaId={selectedIa.id} key={`ann-sign-${selectedIa.id}-${refreshKey}`} allYear={true} />
                <KpiCardDetail label="Démarrages" value={sum(iaAnnuel, 'demarrages')} color="#065F46" bg="#D1FAE5" type="demarrage" semaine={null} annee={annee_val} iaId={selectedIa.id} key={`ann-dem-${selectedIa.id}-${refreshKey}`} allYear={true} />
                <KpiCardDetail label="Fins de mission" value={sum(iaAnnuel, 'fins_de_mission')} color="#92400E" bg="#FEF3C7" type="fin_mission" semaine={null} annee={annee_val} iaId={selectedIa.id} key={`ann-fin-${selectedIa.id}-${refreshKey}`} allYear={true} />
              </div>
              <SectionHeader title="Évolution RDV & Signatures" color="#1E40AF" icon="📈" subtitle="6 dernières semaines" />
              <div style={{ background: '#DBEAFE', borderRadius: 14, padding: 16, marginBottom: 24 }}>
                <ResponsiveContainer width="100%" height={140}>
                  <LineChart data={iaTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#1E40AF' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#1E40AF' }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="RDV" stroke="#6D28D9" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Signatures" stroke="#9D174D" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="2 2" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}

function PodiumVisuel({ ranking, subtitle }) {
  if (ranking.length === 0) return (
    <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 13, padding: '40px 0', background: '#FCE7F3', borderRadius: 16, marginBottom: 24 }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>🏆</div>
      Aucune saisie cette semaine
    </div>
  )

  const top3 = ranking.slice(0, 3)
  const rest = ranking.slice(3)
  const maxScore = ranking[0]?.score || 1

  const podiumOrder = [
    { data: top3[1], rank: 2, height: 80, color: '#94A3B8', colorDark: '#475569', medal: '🥈' },
    { data: top3[0], rank: 1, height: 120, color: '#F59E0B', colorDark: '#92400E', medal: '🥇' },
    { data: top3[2], rank: 3, height: 55, color: '#B45309', colorDark: '#78350F', medal: '🥉' },
  ].filter(p => p.data)

  return (
    <div style={{ background: 'linear-gradient(180deg, #FFF1F2 0%, #FCE7F3 100%)', borderRadius: 16, padding: '20px 16px', marginBottom: 24, border: '1px solid #FECDD3' }}>
      {/* Podium visuel */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 10, marginBottom: 24 }}>
        {podiumOrder.map((p) => (
          <div key={p.data.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
            <div style={{ fontSize: 24, marginBottom: 8 }}>{p.medal}</div>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: `linear-gradient(135deg, ${p.color}, ${p.colorDark})`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 16, marginBottom: 8, boxShadow: `0 6px 20px ${p.color}60` }}>
              {p.data.name.slice(0, 2).toUpperCase()}
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: p.colorDark, textAlign: 'center', marginBottom: 2 }}>{p.data.name}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: p.colorDark, opacity: 0.8, marginBottom: 10 }}>{p.data.score % 1 === 0 ? p.data.score : p.data.score.toFixed(1)}pts</div>
            <div style={{ width: '100%', height: p.height, background: `linear-gradient(180deg, ${p.color}CC, ${p.color}44)`, border: `2px solid ${p.color}`, borderBottom: 'none', borderRadius: '10px 10px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 -4px 12px ${p.color}30` }}>
              <span style={{ fontSize: 28, fontWeight: 900, color: '#fff', opacity: 0.8, textShadow: `0 2px 4px ${p.colorDark}60` }}>{p.rank}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Sol du podium */}
      <div style={{ height: 4, background: 'linear-gradient(90deg, #FECDD3, #F9A8D4, #FECDD3)', borderRadius: 2, marginBottom: 16, opacity: 0.6 }} />

      {/* Positions 4 et 5 */}
      {rest.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rest.map((r, i) => (
            <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'rgba(255,255,255,0.7)', borderRadius: 10, border: '1px solid #FECDD3' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#9D174D', width: 20 }}>{i + 4}.</span>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #BE185D, #9D174D)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, color: '#fff', flexShrink: 0 }}>{r.name.slice(0,2).toUpperCase()}</div>
              <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: '#1F2937' }}>{r.name}</span>
              <div style={{ flex: 2, height: 6, background: 'rgba(157,23,77,0.15)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 3, background: 'linear-gradient(90deg, #BE185D, #9D174D)', width: Math.round((r.score / maxScore) * 100) + '%' }} />
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#9D174D', width: 48, textAlign: 'right' }}>{r.score % 1 === 0 ? r.score : r.score.toFixed(1)}pts</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


// Year to Date -- mise en page horizontale (demande d'Antho) : bandeau avec les cumuls de l'année sur une
// ligne, puis podium + évolution mensuelle côte à côte, et le classement complet de l'équipe en tableau.
const YTD_CSS = `
  body:has(.ytd-root), .app:has(.ytd-root) { background: #F4F5FA; }
  .ytd-root { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 8px 20px 34px; max-width: 1600px; margin: 0 auto; }
  .ytd-hero { position: relative; overflow: hidden; border-radius: 26px; padding: 24px 26px; margin-bottom: 18px; color: #fff;
    background: radial-gradient(90% 140% at 100% 0%, #7C3AED 0%, rgba(124,58,237,0) 55%), linear-gradient(135deg, #111436 0%, #2E2A7A 55%, #534AB7 100%);
    box-shadow: 0 24px 48px -28px rgba(46,42,122,0.8); }
  .ytd-hero::after { content: ''; position: absolute; width: 300px; height: 300px; right: -90px; bottom: -170px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.14), rgba(255,255,255,0) 70%); pointer-events: none; }
  .ytd-hero > * { position: relative; z-index: 1; }
  .ytd-eyebrow { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.65); }
  .ytd-title { font-size: 32px; font-weight: 800; letter-spacing: -0.03em; margin-top: 4px; }
  .ytd-sub { font-size: 14.5px; color: rgba(255,255,255,0.72); margin-top: 4px; }
  .ytd-refresh { border: 1px solid rgba(255,255,255,0.22); background: rgba(255,255,255,0.12); color: #fff; border-radius: 999px; padding: 9px 14px; font-size: 14px; font-weight: 700; cursor: pointer; font-family: inherit; }
  .ytd-refresh:hover { background: rgba(255,255,255,0.2); }
  .ytd-kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-top: 20px; }
  .ytd-kpi { border-radius: 18px; padding: 14px 16px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); }
  .ytd-kpi-l { display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 700; color: rgba(255,255,255,0.78); }
  .ytd-kpi-l .dot { width: 9px; height: 9px; border-radius: 50%; }
  .ytd-kpi-v { font-size: 38px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; margin-top: 6px; }
  .ytd-kpi-s { font-size: 12.5px; color: rgba(255,255,255,0.62); margin-top: 2px; }
  .ytd-grid { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.3fr); gap: 16px; margin-bottom: 16px; }
  .ytd-card { position: relative; overflow: hidden; background: #fff; border: 1px solid #ECEEF4; border-radius: 22px; padding: 20px 22px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 18px 40px -26px rgba(16,24,40,0.25); }
  .ytd-card::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px; background: linear-gradient(90deg, var(--accent, #534AB7), color-mix(in srgb, var(--accent, #534AB7) 30%, #ffffff)); }
  .ytd-card-t { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .ytd-card-t b { font-size: 19px; font-weight: 800; color: #0B1023; letter-spacing: -0.015em; }
  .ytd-card-t span { font-size: 13px; color: #667085; font-weight: 600; }
  .ytd-table { width: 100%; border-collapse: collapse; font-size: 14.5px; }
  .ytd-table th { text-align: right; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #667085; padding: 10px 12px; background: #F8F9FC; }
  .ytd-table th:first-child, .ytd-table td:first-child { text-align: left; }
  .ytd-table td { text-align: right; padding: 11px 12px; border-top: 1px solid #F2F4F7; color: #344054; font-variant-numeric: tabular-nums; }
  .ytd-table tr:hover td { background: #FAFAFF; }
  .ytd-bar { height: 6px; background: #F2F4F7; border-radius: 4px; overflow: hidden; min-width: 80px; }
  .ytd-bar > div { height: 100%; border-radius: 4px; background: linear-gradient(90deg, #6D63D8, #534AB7); }
  @media (max-width: 1100px) { .ytd-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } .ytd-grid { grid-template-columns: 1fr; } }
`

function VueYTD({ saisies, annee, onRefresh }) {
  // Grouper par IA sur toute l'année — exclure P1 of the week
  const ytdByIa = {}
  saisies.forEach(s => {
    const nom = s.ia?.nom
    if (!nom || nom.toLowerCase().includes('p1')) return
    if (!ytdByIa[nom]) ytdByIa[nom] = { nom, rdv: 0, prez: 0, sign: 0, dem: 0, fin: 0 }
    ytdByIa[nom].rdv  += s.total_rdv || 0
    ytdByIa[nom].prez += s.presentations || 0
    ytdByIa[nom].sign += s.signatures || 0
    ytdByIa[nom].dem  += s.demarrages || 0
    ytdByIa[nom].fin  += s.fins_de_mission || 0
  })

  // Formule YTD : 0.5pt RDV · 1pt Prez · 2pts Sign. · 4pts Dém.
  const classement = Object.values(ytdByIa)
    .map(ia => ({ name: ia.nom, score: ia.rdv * 0.5 + ia.prez * 1 + ia.sign * 2 + ia.dem * 4, ...ia }))
    .sort((a, b) => b.score - a.score)
  const top5 = classement.filter(ia => ia.score > 0).slice(0, 5)
  const maxScore = classement[0]?.score || 1

  const tot = k => Object.values(ytdByIa).reduce((a, ia) => a + ia[k], 0)
  const totalRdv = tot('rdv'), totalPrez = tot('prez'), totalSign = tot('sign'), totalDem = tot('dem'), totalFin = tot('fin')
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

  // Données mensuelles (via semaine → mois approximatif)
  const monthLabels = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc']
  const monthly = Array.from({ length: 12 }, (_, i) => ({ name: monthLabels[i], Présentations: 0, Signatures: 0, Démarrages: 0, 'Fins mission': 0 }))
  saisies.forEach(s => {
    if (!s.ia?.nom || s.ia.nom.toLowerCase().includes('p1')) return
    const month = Math.min(11, Math.floor(((s.semaine || 1) - 1) / 4.33))
    monthly[month].Présentations += s.presentations || 0
    monthly[month].Signatures += s.signatures || 0
    monthly[month].Démarrages += s.demarrages || 0
    monthly[month]['Fins mission'] += s.fins_de_mission || 0
  })
  const activeMonths = monthly.slice(0, new Date().getMonth() + 1)

  const KPI = [
    { l: 'RDV', v: totalRdv, c: '#A78BFA', s: `${classement.length} commerciaux` },
    { l: 'Présentations', v: totalPrez, c: '#60A5FA', s: `${pct(totalPrez, totalRdv)} % des RDV` },
    { l: 'Signatures', v: totalSign, c: '#F472B6', s: `${pct(totalSign, totalPrez)} % des présentations` },
    { l: 'Démarrages', v: totalDem, c: '#34D399', s: `${totalDem - totalFin >= 0 ? '+' : ''}${totalDem - totalFin} net vs fins de mission` },
    { l: 'Fins de mission', v: totalFin, c: '#FBBF24', s: 'cumul depuis janvier' },
  ]

  return (
    <div className="ytd-root md-root">
      <style>{YTD_CSS}</style>
      <div className="ytd-hero">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="ytd-eyebrow">Cumul équipe {annee}</div>
            <div className="ytd-title">Year to Date</div>
            <div className="ytd-sub">Toute l'activité commerciale depuis le 1er janvier</div>
          </div>
          <button className="ytd-refresh" onClick={onRefresh}>↻ Actualiser</button>
        </div>
        <div className="ytd-kpis">
          {KPI.map(k => (
            <div key={k.l} className="ytd-kpi">
              <div className="ytd-kpi-l"><span className="dot" style={{ background: k.c }} />{k.l}</div>
              <div className="ytd-kpi-v">{k.v}</div>
              <div className="ytd-kpi-s">{k.s}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="ytd-grid">
        <div className="ytd-card" style={{ '--accent': '#BE185D' }}>
          <div className="ytd-card-t"><b>🏆 Top 5 de l'année</b><span>0,5 pt RDV · 1 pt prez · 2 pts sign. · 4 pts dém.</span></div>
          <PodiumVisuel ranking={top5} />
        </div>
        <div className="ytd-card" style={{ '--accent': '#1E40AF' }}>
          <div className="ytd-card-t"><b>📅 Évolution mois par mois</b><span>Présentations, signatures, démarrages, fins de mission</span></div>
          <div style={{ width: '100%', height: 360 }}>
            <ResponsiveContainer>
              <BarChart data={activeMonths} margin={{ top: 6, right: 8, left: -16, bottom: 0 }} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F2F4F7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#667085' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#667085' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 13 }} cursor={{ fill: '#F4F5FA' }} />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Bar dataKey="Présentations" fill="#3B82F6" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Signatures" fill="#DB2777" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Démarrages" fill="#10B981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Fins mission" fill="#F59E0B" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="ytd-card">
        <div className="ytd-card-t"><b>📊 Classement complet de l'équipe</b><span>Cumul {annee} par commercial</span></div>
        <div style={{ overflowX: 'auto' }}>
          <table className="ytd-table">
            <thead>
              <tr><th>#</th><th style={{ textAlign: 'left' }}>Commercial</th><th>RDV</th><th>Présentations</th><th>Signatures</th><th>Démarrages</th><th>Fins de mission</th><th>Prez → sign.</th><th>Score</th><th style={{ width: '18%' }}></th></tr>
            </thead>
            <tbody>
              {classement.map((r, i) => (
                <tr key={r.name}>
                  <td style={{ fontWeight: 800, color: i < 3 ? '#B45309' : '#98A2B3' }}>{['🥇', '🥈', '🥉'][i] || i + 1}</td>
                  <td style={{ textAlign: 'left', fontWeight: 800, color: '#0B1023' }}>{r.name}</td>
                  <td>{r.rdv}</td><td>{r.prez}</td><td>{r.sign}</td><td>{r.dem}</td><td>{r.fin}</td>
                  <td>{r.prez ? pct(r.sign, r.prez) + ' %' : '—'}</td>
                  <td style={{ fontWeight: 800, color: '#534AB7' }}>{r.score % 1 === 0 ? r.score : r.score.toFixed(1)}</td>
                  <td><div className="ytd-bar"><div style={{ width: pct(r.score, maxScore) + '%' }} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard({ ytdOnly = false, scopeMembers = null }) {
  const semaine = currentWeek()
  const annee = new Date().getFullYear()
  const [view, setView] = useState('equipe')
  const [selectedWeek, setSelectedWeek] = useState(semaine)
  const [saisies, setSaisies] = useState([])
  const [iaList, setIaList] = useState([])
  const [p1Data, setP1Data] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const load = async (showLoading = false) => {
    if (showLoading) setLoading(true)
    const [{ data: all }, { data: ia }, { data: p1 }] = await Promise.all([
      supabase.from('saisies').select('*, ia(nom)').eq('annee', annee),
      supabase.from('ia').select('*').order('nom'),
      supabase.from('p1').select('*, ia(nom)').eq('annee', annee)
    ])
    // Le filtrage se fait par id (via scopedIds), pas juste par nom : sinon un homonyme côté entité
    // Sandra (étanche) pourrait se glisser dans la vue restreinte d'un manager comme Stéphane.
    const scopedIaRows = (ia || []).filter(i => i.statut !== 'ancien' && i.type !== 'cr' && (!scopeMembers || (scopeMembers.includes(i.nom) && i.entite !== 'sandra')))
    const scopedIds = new Set(scopedIaRows.map(i => i.id))
    const inScope = iaId => !scopeMembers || scopedIds.has(iaId)
    setSaisies((all || []).filter(s => inScope(s.ia_id)))
    setIaList(scopedIaRows)
    setP1Data((p1 || []).filter(p => inScope(p.ia_id)))
    if (showLoading) setLoading(false)
  }

  useEffect(() => { load(true) }, [])

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
      Chargement...
    </div>
  )

  if (ytdOnly) return <VueYTD saisies={saisies} annee={annee} onRefresh={() => { load(); setRefreshKey(k => k + 1) }} />

  return (
    <div style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text-primary)', letterSpacing: '-0.3px' }}>
          {ytdOnly ? 'Year to Date' : "Vue d'ensemble"}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => { load(); setRefreshKey(k => k + 1) }} style={{ padding: '4px 10px', background: 'var(--color-background-secondary)', border: '1px solid var(--color-border-tertiary)', borderRadius: 8, fontSize: 12, cursor: 'pointer', color: 'var(--color-text-secondary)' }}>
            🔄
          </button>
          {!ytdOnly && <WeekSelector selectedWeek={selectedWeek} semaine={semaine} onChange={setSelectedWeek} />}
        </div>
      </div>

      {ytdOnly ? (
        <VueYTD saisies={saisies} annee={annee} onRefresh={() => { load(); setRefreshKey(k => k + 1) }} />
      ) : (
        <>
          <div style={{ display: 'flex', background: 'var(--color-background-secondary)', borderRadius: 12, padding: 4, marginBottom: 20, border: '1px solid var(--color-border-tertiary)' }}>
            {[['equipe', "📊 Équipe"], ['focus', "👤 Focus IA"]].map(([id, label]) => (
              <button key={id} onClick={() => setView(id)} style={{ flex: 1, padding: '10px 0', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: view === id ? 700 : 400, background: view === id ? '#6D28D9' : 'transparent', color: view === id ? '#fff' : 'var(--color-text-secondary)', cursor: 'pointer', transition: 'all 0.2s' }}>
                {label}
              </button>
            ))}
          </div>
          {view === 'equipe' ? (
            <VueEquipe saisies={saisies} selectedWeek={selectedWeek} setSelectedWeek={setSelectedWeek} semaine={semaine} annee={annee} p1Data={p1Data} refreshKey={refreshKey} />
          ) : (
            <VueFocusIA saisies={saisies} iaList={iaList} selectedWeek={selectedWeek} semaine={semaine} refreshKey={refreshKey} />
          )}
        </>
      )}
    </div>
  )
}
