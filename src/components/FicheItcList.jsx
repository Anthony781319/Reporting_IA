import { useState } from 'react'

// Grandes familles de métiers ITC (recrutement IT / Télécom / Cybersécurité) — choisies dans Admin au
// moment de la fiche, et utilisées ici pour regrouper l'annuaire "par grande famille de collaborateurs"
// (demande d'Antho). "Non classé" n'y figure pas volontairement : c'est le groupe de repli pour toute
// fiche sans famille renseignée (ou une valeur devenue obsolète), toujours affiché en dernier.
export const FAMILLES_METIER = [
  'Chef de projet',
  'Coordinateur de projet',
  'Ingénieur Système',
  'Ingénieur réseaux',
  'Ingénieur Cybersécurité',
  'Ingénieur de production',
  'Ingénieur Mainframe',
  'Ingénieur Flux',
  'Ingénieur Telecom',
  'Ingénieur Active Directory',
  'Ingénieur DevOps',
  'Ingénieur Poste de travail',
  'Administrateur IAM',
  'Administrateur (Système, Réseau, Téléphonie, etc.)',
  'Technicien Bureautique',
  'Technicien Réseau Télécom',
  'Profil Fonctionnels / Autres',
]

// Mêmes libellés/couleurs/ordre que POSITIONNEMENT_STATUTS dans ChallengeItc.jsx, dupliqués ici car ce
// composant est aussi utilisé par Intercontrats.jsx, en dehors de tout contexte Challenge ITC — à
// garder en synchro si la liste des statuts change côté ChallengeItc.jsx.
const STATUT_OPTIONS = [
  { value: 'en_attente',             label: 'En attente de retour',   color: '#0369A1' },
  { value: 'presentation_a_prevoir', label: 'Présentation à prévoir', color: '#BA7517' },
  { value: 'presentation_realisee',  label: 'Présentation réalisée',  color: '#1E40AF' },
  { value: 'sans_suite',             label: 'Sans suite',              color: '#9F1239' },
  { value: 'signe',                  label: 'Signé / Démarrage',       color: '#0F6E56' },
]
const STATUT_LABELS = Object.fromEntries(STATUT_OPTIONS.map(s => [s.value, s]))

// Habillage "v2" (page Intercontrats disponibles) : une couleur par famille de métier, cartes arrondies.
const FAMILLE_COLORS = ['#534AB7', '#0E7490', '#7C3AED', '#1D4ED8', '#B42318', '#0F6E56', '#344054', '#9D174D', '#B45309', '#2E7D32', '#0369A1', '#6D28D9', '#C2410C', '#4338CA', '#065F46', '#92400E', '#475467']
export const familleColor = (fam) => { const i = FAMILLES_METIER.indexOf(fam); return i >= 0 ? FAMILLE_COLORS[i % FAMILLE_COLORS.length] : '#98A2B3' }
const initialesItc = (c) => ([c.prenom, c.nom_famille].filter(Boolean).join(' ') || c.nom || '?').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('')

const FI_CSS = `
  .fi-search { position: relative; margin-bottom: 14px; }
  .fi-search i { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #534AB7; font-size: 18px; }
  .fi-search input { width: 100%; height: 54px; box-sizing: border-box; padding: 0 16px 0 46px; border-radius: 16px; border: 1.5px solid #534AB733;
    background: linear-gradient(135deg, #EEEDFE, #fff); font-size: 15px; font-weight: 600; color: #0B1023; outline: none; font-family: inherit; }
  .fi-search input::placeholder { color: #534AB799; }
  .fi-search input:focus { border-color: #534AB7; background: #fff; box-shadow: 0 0 0 3px #EEEDFE; }
  .fi-chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
  .fi-chip { display: inline-flex; align-items: center; gap: 7px; border: 1.5px solid #ECEEF4; background: #fff; border-radius: 999px; padding: 7px 13px;
    font-size: 13px; font-weight: 700; color: #344054; cursor: pointer; font-family: inherit; transition: all .15s ease; }
  .fi-chip .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
  .fi-chip b { font-weight: 800; color: #98A2B3; }
  .fi-chip:hover { border-color: var(--c); }
  .fi-chip.on { background: var(--c); border-color: var(--c); color: #fff; box-shadow: 0 10px 18px -12px var(--c); }
  .fi-chip.on b { color: rgba(255,255,255,.8); }
  .fi-chip.on .dot { background: #fff; }
  .fi-fam { display: flex; align-items: center; gap: 10px; margin: 4px 0 12px; }
  .fi-fam .bar { width: 6px; height: 22px; border-radius: 4px; background: var(--c); }
  .fi-fam h3 { margin: 0; font-size: 18px; font-weight: 800; color: #0B1023; letter-spacing: -0.015em; }
  .fi-fam span { font-size: 13px; font-weight: 800; color: var(--c); background: color-mix(in srgb, var(--c) 12%, #fff); border-radius: 999px; padding: 2px 10px; }
  .fi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; margin-bottom: 26px; }
  .fi-card { position: relative; overflow: hidden; background: #fff; border: 1px solid #ECEEF4; border-radius: 20px; padding: 18px 18px 16px;
    box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 14px 30px -22px rgba(16,24,40,.25); transition: transform .15s ease, box-shadow .15s ease; display: flex; flex-direction: column; }
  .fi-card::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 4px; background: linear-gradient(90deg, var(--c), color-mix(in srgb, var(--c) 30%, #fff)); }
  .fi-card:hover { transform: translateY(-2px); box-shadow: 0 18px 32px -20px var(--c); }
  .fi-card.held { border-color: #FDBA74; } .fi-card.sick { border-color: #FDA4AF; }
  .fi-head { display: flex; align-items: center; gap: 12px; }
  .fi-av { width: 44px; height: 44px; border-radius: 14px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 15px; font-weight: 800;
    background: linear-gradient(135deg, var(--c), color-mix(in srgb, var(--c) 65%, #000)); box-shadow: 0 8px 16px -8px var(--c); }
  .fi-name { font-size: 16.5px; font-weight: 800; color: #0B1023; letter-spacing: -0.01em; line-height: 1.2; }
  .fi-fn { font-size: 13.5px; font-weight: 700; color: var(--c); margin-top: 2px; white-space: pre-line; }
  .fi-pill { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 800; border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
  .fi-meta { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
  .fi-meta span { font-size: 12.5px; font-weight: 700; color: #475467; background: #F4F5FA; border-radius: 10px; padding: 5px 9px; }
  .fi-meta span.tjm { color: #0F6E56; background: #E1F5EE; }
  .fi-txt { font-size: 13px; color: #475467; margin-top: 12px; line-height: 1.5; white-space: pre-line; }
  .fi-note { font-size: 13px; font-weight: 600; border-radius: 12px; padding: 9px 11px; margin-top: 12px; white-space: pre-line; }
  .fi-stats { margin-top: auto; padding-top: 12px; }
  .fi-stats-in { border-top: 1px dashed #ECEEF4; padding-top: 12px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .fi-empty { font-size: 12.5px; color: #98A2B3; font-style: italic; }
  .fi-btn { border: 1.5px solid #ECEEF4; background: #fff; border-radius: 999px; padding: 4px 10px; font-size: 12px; font-weight: 800; cursor: pointer; font-family: inherit; }
`

function CollaborateurCardV2({ c, statsProvided, stats, expanded, onToggleExpand, allowDetail, editable, onStatutChange, onFamilleChange, onDisponibiliteChange, onManage, border, titleColor, textSecondary }) {
  const isHeld = c.statut === 'retenu'
  const isSick = c.statut === 'arret_maladie'
  const isUnavailable = isHeld || isSick
  const color = familleColor(c.famille_metier)
  const canExpand = allowDetail && stats && stats.items.length > 0
  return (
    <div className={'fi-card' + (isSick ? ' sick' : isHeld ? ' held' : '')} style={{ '--c': color }}>
      <div className="fi-head">
        <div className="fi-av">{initialesItc(c)}</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="fi-name">{[c.prenom, c.nom_famille].filter(Boolean).join(' ') || c.nom}</div>
          {c.fonction && <div className="fi-fn">{c.fonction}</div>}
        </div>
        {editable && onManage && (
          <button className="fi-btn" style={{ color }} onClick={e => { e.stopPropagation(); onManage(c) }} title="Modifier toute la fiche (nom, salaire, notes internes...)">✎ Gérer</button>
        )}
      </div>
      <div className="fi-meta">
        {isSick ? <span style={{ color: '#9F1239', background: '#FFE4E6' }}>🤒 Arrêt maladie</span>
          : isHeld ? <span style={{ color: '#B45309', background: '#FEF3C7' }}>🔶 Indisponible</span>
          : c.disponibilite && <span style={{ color: '#067647', background: '#DCFAE6' }}>🟢 {c.disponibilite}</span>}
        {c.habite && <span>📍 {c.habite}</span>}
        {c.tjm_cible != null && <span className="tjm">💶 {Number(c.tjm_cible).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €/j</span>}
        {editable && onDisponibiliteChange && isUnavailable && (
          <button className="fi-btn" style={{ color: '#0F6E56', borderColor: '#A6F4C5' }} onClick={e => { e.stopPropagation(); onDisponibiliteChange(c.id, 'actif') }}>✅ Remettre disponible</button>
        )}
      </div>
      {editable && onFamilleChange && (
        <select value={FAMILLES_METIER.includes(c.famille_metier) ? c.famille_metier : ''} onChange={e => onFamilleChange(c.id, e.target.value)} onClick={e => e.stopPropagation()}
          style={{ width: '100%', marginTop: 10, fontSize: 12.5, fontWeight: 700, color, background: color + '10', border: `1.5px solid ${color}55`, borderRadius: 10, padding: '6px 8px', fontFamily: 'inherit', cursor: 'pointer', boxSizing: 'border-box' }}>
          <option value="">Non classé</option>
          {FAMILLES_METIER.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      )}
      {isUnavailable && c.commentaire_indispo && (
        <div className="fi-note" style={{ color: isSick ? '#9F1239' : '#92400E', background: isSick ? '#FFF1F2' : '#FFFBEB', border: `1px solid ${isSick ? '#FECDD3' : '#FDE68A'}` }}>{c.commentaire_indispo}</div>
      )}
      {!isUnavailable && c.a_retenir && <div className="fi-txt">{c.a_retenir}</div>}
      {statsProvided && (
        <div className="fi-stats">
          <div className="fi-stats-in" onClick={canExpand ? onToggleExpand : undefined} style={{ cursor: canExpand ? 'pointer' : 'default' }}>
            {stats && stats.total > 0 ? (
              <>
                {stats.push > 0 && <span className="fi-pill" style={{ color: '#4338CA', background: '#EEF2FF' }}>🚀 Push ×{stats.push}</span>}
                {stats.besoin > 0 && <span className="fi-pill" style={{ color: '#0F6E56', background: '#E1F5EE' }}>🎯 Besoin ×{stats.besoin}</span>}
                {stats.presentations > 0 && <span className="fi-pill" style={{ color: '#1E40AF', background: '#DBEAFE' }}>🎤 Présenté ×{stats.presentations}</span>}
                {stats.sansSuite > 0 && <span className="fi-pill" style={{ color: '#9F1239', background: '#FFE4E6' }}>❌ Sans suite ×{stats.sansSuite}</span>}
                {canExpand && <span style={{ fontSize: 12, color: '#667085', fontWeight: 700, marginLeft: 'auto' }}>{expanded ? '▲ masquer' : '▼ détail'}</span>}
              </>
            ) : <span className="fi-empty">Pas encore positionné sur le challenge</span>}
          </div>
          {canExpand && expanded && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
              {stats.items.map((p, i) => <PositionnementDetailRow key={p.id || i} p={p} border={border} titleColor={titleColor} textSecondary={textSecondary} editable={editable} onStatutChange={onStatutChange} />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Calcule, pour chaque collaborateur ITC (par nom, insensible à la casse), le nombre de push, de
// positionnements sur besoin, de présentations et de "sans suite" qui lui sont associés, ainsi que le
// détail (client, contact visé, date, statut) de chacun des positionnements encore "vivants" — pour
// qu'on puisse non seulement voir "push x6" mais aussi creuser "c'est quoi les 6 pushes" sans ressortir
// le Challenge ITC. La liste de positionnements passée en entrée est déjà filtrée par le parent sur la
// fenêtre du challenge et l'entité souhaitée. Partagé par ChallengeItc.jsx (qui a déjà
// allWindowPositionnements sous la main) et Intercontrats.jsx (qui fait son propre petit fetch dédié).
//
// Un positionnement marqué "sans_suite" est compté (push/besoin/sansSuite) mais jamais ajouté à
// `items` : demande d'Antho — une fois sans suite, on veut garder la trace qu'un collaborateur a bien
// été positionné plusieurs fois sans que ça aboutisse (badge "❌ Sans suite x5"), mais sans polluer le
// détail dépliable d'anciennes tentatives mortes ; seuls les positionnements encore en cours ou
// aboutis (en attente, présentation à prévoir/réalisée, signé) y restent.
export function buildPositionnementStats(positionnements) {
  const stats = new Map()
  for (const p of positionnements || []) {
    if (!p?.collaborateur_itc) continue
    const key = p.collaborateur_itc.trim().toLowerCase()
    if (!stats.has(key)) stats.set(key, { total: 0, push: 0, besoin: 0, presentations: 0, sansSuite: 0, items: [] })
    const s = stats.get(key)
    s.total += 1
    if (p.type_positionnement === 'push') s.push += 1
    if (p.type_positionnement === 'besoin') s.besoin += 1
    if (p.statut === 'presentation_realisee' || p.statut === 'signe') s.presentations += 1
    if (p.statut === 'sans_suite') s.sansSuite += 1
    else s.items.push(p)
  }
  // Les plus récents en premier dans le détail déplié.
  for (const s of stats.values()) s.items.sort((a, b) => (b.date_push || '').localeCompare(a.date_push || ''))
  return stats
}

function StatBadge({ color, bg, children }) {
  return <span style={{ fontSize: 10.5, fontWeight: 700, color, background: bg, borderRadius: 20, padding: '2px 8px', whiteSpace: 'nowrap' }}>{children}</span>
}

// Une ligne de détail pour un push/besoin donné : client, contact visé (nom/prénom + fonction), date
// et statut d'avancement. En mode "editable" (Dashboard du Challenge ITC, protégé par mot de passe),
// le badge de statut devient un menu déroulant : le changer met à jour directement la table
// positionnements via onStatutChange, donc l'info évolue partout ailleurs dans l'app (Ma saisie de
// l'IA concerné, Présentés/Signé, classement) puisque c'est la même ligne en base — rien d'autre à
// synchroniser. Ailleurs (Fiche ITC, Intercontrats disponibles), editable reste false : lecture seule.
function PositionnementDetailRow({ p, border, titleColor, textSecondary, editable, onStatutChange }) {
  const statutCfg = STATUT_LABELS[p.statut] || STATUT_LABELS.en_attente
  const contact = [p.prenom, p.nom].filter(Boolean).join(' ')
  return (
    <div style={{ fontSize: 11, background: '#FAFAF9', border: `1px solid ${border}`, borderRadius: 8, padding: '7px 9px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 700, color: titleColor }}>{p.client || 'Client non précisé'}</span>
        <span style={{ fontSize: 9.5, fontWeight: 700, color: p.type_positionnement === 'push' ? '#4338CA' : '#0F6E56', whiteSpace: 'nowrap' }}>
          {p.type_positionnement === 'push' ? '🚀 Push' : '🎯 Besoin'}
        </span>
      </div>
      {(contact || p.fonction) && (
        <div style={{ color: textSecondary, marginTop: 2 }}>{contact}{contact && p.fonction ? ' — ' : ''}{p.fonction}</div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 6, flexWrap: 'wrap' }}>
        <span style={{ color: textSecondary }}>{p.date_push ? new Date(p.date_push + 'T00:00:00').toLocaleDateString('fr-FR') : ''}</span>
        {editable ? (
          <select value={p.statut} onChange={e => onStatutChange(p.id, e.target.value)} onClick={e => e.stopPropagation()}
            style={{ fontSize: 9.5, fontWeight: 700, color: statutCfg.color, background: statutCfg.color + '14', border: `1.5px solid ${statutCfg.color}60`, borderRadius: 20, padding: '2px 6px', fontFamily: 'inherit', cursor: 'pointer' }}>
            {STATUT_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        ) : (
          <span style={{ fontSize: 9.5, fontWeight: 700, color: statutCfg.color, background: statutCfg.color + '18', borderRadius: 20, padding: '2px 7px', whiteSpace: 'nowrap' }}>{statutCfg.label}</span>
        )}
      </div>
    </div>
  )
}

function CollaborateurCard({ c, statsProvided, stats, expanded, onToggleExpand, allowDetail, editable, onStatutChange, onFamilleChange, onDisponibiliteChange, onManage, accent, border, titleColor, textSecondary }) {
  const isHeld = c.statut === 'retenu'
  const isSick = c.statut === 'arret_maladie'
  const isUnavailable = isHeld || isSick
  return (
    <div style={{ background: '#fff', border: `1.5px solid ${isSick ? '#FDA4AF' : isHeld ? '#FDBA74' : border}`, borderRadius: 12, padding: '12px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: titleColor }}>{[c.prenom, c.nom_famille].filter(Boolean).join(' ') || c.nom}</div>
        {isSick ? (
          <span style={{ fontSize: 10, fontWeight: 700, color: '#9F1239', background: '#FFE4E6', borderRadius: 20, padding: '2px 8px' }}>🤒 Arrêt maladie</span>
        ) : isHeld ? (
          <span style={{ fontSize: 10, fontWeight: 700, color: '#B45309', background: '#FEF3C7', borderRadius: 20, padding: '2px 8px' }}>🔶 Indisponible</span>
        ) : c.disponibilite && (
          <span style={{ fontSize: 10, fontWeight: 700, color: '#0F6E56', background: '#D1FAE5', borderRadius: 20, padding: '2px 8px' }}>{c.disponibilite}</span>
        )}
        {editable && onDisponibiliteChange && isUnavailable && (
          <button onClick={e => { e.stopPropagation(); onDisponibiliteChange(c.id, 'actif') }} title="Remettre disponible"
            style={{ fontSize: 10, fontWeight: 700, color: '#0F6E56', background: '#D1FAE5', border: 'none', borderRadius: 20, padding: '2px 8px', cursor: 'pointer', fontFamily: 'inherit' }}>
            ✅ Remettre disponible
          </button>
        )}
        {editable && onManage && (
          <button onClick={e => { e.stopPropagation(); onManage(c) }} title="Modifier toute la fiche (nom, salaire, notes internes...)"
            style={{ marginLeft: 'auto', background: 'none', border: `1.5px solid ${border}`, borderRadius: 20, padding: '2px 8px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 11, fontWeight: 700, color: accent }}>
            ✎ Gérer
          </button>
        )}
      </div>
      {editable && onFamilleChange && (
        <select value={FAMILLES_METIER.includes(c.famille_metier) ? c.famille_metier : ''}
          onChange={e => onFamilleChange(c.id, e.target.value)} onClick={e => e.stopPropagation()}
          style={{ display: 'block', width: '100%', fontSize: 11, fontWeight: 600, color: accent, background: accent + '0F', border: `1.5px solid ${accent}50`, borderRadius: 8, padding: '4px 6px', marginTop: 6, fontFamily: 'inherit', cursor: 'pointer', boxSizing: 'border-box' }}>
          <option value="">Non classé</option>
          {FAMILLES_METIER.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      )}
      {c.fonction && <div style={{ fontSize: 12.5, color: accent, fontWeight: 600, marginTop: 3, whiteSpace: 'pre-line' }}>{c.fonction}</div>}
      {c.habite && <div style={{ fontSize: 11.5, color: textSecondary, marginTop: 4 }}>📍 {c.habite}</div>}
      {c.tjm_cible != null && (
        // tjm_cible vient d'une colonne calculée côté base à partir du salaire (voir la migration SQL
        // dans Intercontrats.jsx) : le salaire lui-même n'est jamais chargé ici, seul ce résultat l'est,
        // donc cet affichage est sans risque même en lecture publique (demande d'Antho — TJM cible
        // visible par la force commerciale, salaire jamais visible par personne d'autre qu'Anthony).
        <div style={{ fontSize: 11.5, color: accent, fontWeight: 700, marginTop: 4 }}>
          💶 TJM cible : {Number(c.tjm_cible).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €/j
        </div>
      )}
      {isUnavailable && c.commentaire_indispo && (
        <div style={{ fontSize: 11.5, color: isSick ? '#9F1239' : '#92400E', background: isSick ? '#FFF1F2' : '#FFFBEB', border: `1px solid ${isSick ? '#FECDD3' : '#FDE68A'}`, borderRadius: 8, padding: '7px 9px', marginTop: 6, whiteSpace: 'pre-line', fontWeight: 600 }}>
          {c.commentaire_indispo}
        </div>
      )}
      {!isUnavailable && c.a_retenir && <div style={{ fontSize: 11.5, color: textSecondary, marginTop: 6, whiteSpace: 'pre-line' }}>{c.a_retenir}</div>}

      {statsProvided && (
        stats && stats.total > 0 ? (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${border}` }}>
            <div onClick={allowDetail && stats.items.length > 0 ? onToggleExpand : undefined} style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', cursor: allowDetail && stats.items.length > 0 ? 'pointer' : 'default' }}>
              {stats.push > 0 && <StatBadge color="#4338CA" bg="#EEF2FF">🚀 Push ×{stats.push}</StatBadge>}
              {stats.besoin > 0 && <StatBadge color="#0F6E56" bg="#E1F5EE">🎯 Besoin ×{stats.besoin}</StatBadge>}
              {stats.presentations > 0 && <StatBadge color="#1E40AF" bg="#DBEAFE">🎤 Présenté ×{stats.presentations}</StatBadge>}
              {stats.sansSuite > 0 && <StatBadge color="#9F1239" bg="#FFE4E6">❌ Sans suite ×{stats.sansSuite}</StatBadge>}
              {allowDetail && stats.items.length > 0 && <span style={{ fontSize: 10.5, color: textSecondary, fontWeight: 600, marginLeft: 2 }}>{expanded ? '▲ masquer le détail' : '▼ voir le détail'}</span>}
            </div>
            {allowDetail && expanded && stats.items.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                {stats.items.map((p, i) => <PositionnementDetailRow key={p.id || i} p={p} border={border} titleColor={titleColor} textSecondary={textSecondary} editable={editable} onStatutChange={onStatutChange} />)}
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: 10.5, color: '#98A2B3', marginTop: 8, paddingTop: 8, borderTop: `1px solid ${border}`, fontStyle: 'italic' }}>
            Pas encore positionné sur la période du challenge
          </div>
        )
      )}
    </div>
  )
}

// Carte-annuaire des intercontrats (nom/prénom, fonction, lieu d'habitation, disponibilité, à
// retenir, regroupés par grande famille de métier, et un résumé + détail des positionnements en
// cours) — jamais salaire ni notes_internes ici, réservées à Admin (mot de passe). Composant partagé
// entre l'onglet "Fiche ITC" du portail Challenge ITC et le portail public "Intercontrats disponibles"
// (lecture seule, sans mot de passe).
//
// Le parent passe tous les collaborateurs actifs OU "retenus" (jamais les archivés) ; c'est ce
// composant qui décide de la visibilité par défaut : un collaborateur "retenu" (provisoirement
// indisponible — ex: retenu sur une mission chez un client, avec le commentaire d'Anthony expliquant
// pourquoi) n'apparaît PAS dans la liste par défaut, mais reste trouvable si un commercial tape
// explicitement son nom/sa fonction/sa ville dans la recherche — il voit alors le commentaire.
//
// Présentation en grille (plusieurs cartes par ligne selon la largeur) plutôt qu'en liste empilée
// verticale, regroupée par grande famille de métier (FAMILLES_METIER, choisie dans Admin) — demande
// d'Antho ("exploiter davantage l'horizontalité... classer par grande famille de collaborateurs").
// Nécessite que le conteneur parent soit en pleine largeur (classe .wide) pour que ça se voie vraiment.
//
// editable + onStatutChange : réservés au nouvel onglet "Dashboard" du Challenge ITC (protégé par mot
// de passe) — permet de faire évoluer le statut d'un positionnement (signé/présenté/sans suite...)
// directement depuis cette vue groupée par collaborateur, sans ressaisir ni rouvrir "Ma saisie". Le
// changement passe par la même fonction updateStatut que "Ma saisie", donc se répercute partout :
// classement, Présentés/Signé, et l'archivage auto du collaborateur une fois signé (qui le fait
// disparaître d'ici et de la Fiche ITC / Intercontrats disponibles).
//
// onFamilleChange : même principe, toujours réservé au Dashboard — affiche un menu déroulant de
// FAMILLES_METIER sur chaque carte pour classer en un clic les collaborateurs "Non classé" (ou changer
// une famille déjà renseignée), sans repasser par Admin. Le changement met à jour famille_metier
// directement dans collaborateurs_itc et regroupe aussitôt la carte dans sa nouvelle famille.
//
// statut "arret_maladie" : même traitement que "retenu" (caché de la liste par défaut, visible si
// recherche explicite, commentaire optionnel) mais badge distinct "🤒 Arrêt maladie" pour le
// distinguer d'un "retenu sur une mission" en un coup d'œil.
//
// onDisponibiliteChange : bouton "✅ Remettre disponible" sur toute carte "retenu" ou "arret_maladie",
// pour repasser quelqu'un en "actif" en un clic dès qu'il n'est plus indisponible.
//
// onManage : réservé à la vue privilégiée (accès caché 🔐) de la page "Intercontrats disponibles" —
// bouton "✎ Gérer" qui ouvre la fiche complète (nom, salaire, notes internes, archivage...) dans
// Intercontrats.jsx, qui porte toute la logique d'ajout/modification/archivage des collaborateurs ITC
// (la gestion ne se fait plus du tout dans Admin, supprimée de cet écran).
//
// allowDetail (true par défaut) : la page "Intercontrats disponibles" n'ayant aucun mot de passe en
// lecture (accès direct depuis INFRA, voulu sans friction), on n'y affiche jamais le détail des
// push/besoins (client, contact visé, date, statut) — uniquement les compteurs ("🚀 Push ×3"), pour
// montrer qu'un collaborateur est déjà "joué" sans exposer les infos commerciales sensibles. Pour le
// détail complet, direction le Dashboard du Challenge ITC (protégé par mot de passe), qui passe
// allowDetail à true (défaut, inchangé) — voir Intercontrats.jsx pour le choix explicite à false.
//
// tjm_cible (sur chaque collaborateur, si renseigné) : affiché sur toute carte, indépendamment
// d'allowDetail — ce n'est pas une info commercialement sensible comme le détail des push/besoins,
// c'est au contraire une info destinée à toute la force commerciale pour caler son discours client.
// Vient d'une colonne calculée côté base à partir du salaire (le salaire lui-même n'est jamais chargé
// ici) : voir le commentaire sur la requête loadPublic dans Intercontrats.jsx pour la formule exacte.
export default function FicheItcList({ collaborateurs, positionnementStats, editable = false, onStatutChange, onFamilleChange, onDisponibiliteChange, onManage, allowDetail = true, accent = '#C2410C', border = '#E5E1DC', titleColor = '#2B2A28', textSecondary = '#6B6A66', v2 = false }) {
  const [search, setSearch] = useState('')
  const [famFilter, setFamFilter] = useState(null)
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const term = search.trim().toLowerCase()
  // Sans recherche : seuls les "actif" ressortent. Avec une recherche : les "retenu" redeviennent
  // trouvables (mais pas les archivés, déjà exclus en amont par le parent).
  const pool = term ? collaborateurs : collaborateurs.filter(c => c.statut !== 'retenu' && c.statut !== 'arret_maladie')
  const filtered = !term ? pool : pool.filter(c =>
    [c.nom, c.prenom, c.nom_famille, c.fonction, c.habite].filter(Boolean).some(v => v.toLowerCase().includes(term))
  )

  const toggleExpand = (id) => {
    setExpandedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  // En mode editable (Dashboard), le détail est ouvert par défaut pour tout voir d'un coup — le Set ne
  // sert alors qu'à retenir les cartes qu'on a explicitement repliées, l'inverse du mode normal où il
  // retient celles qu'on a explicitement dépliées.
  const isExpanded = (id) => editable ? !expandedIds.has(id) : expandedIds.has(id)

  // Regroupe par grande famille de métier ; "Non classé" en repli pour toute fiche sans famille
  // renseignée (ou une valeur qui ne correspond plus à FAMILLES_METIER), toujours en dernier.
  const groups = new Map()
  for (const c of filtered) {
    const fam = FAMILLES_METIER.includes(c.famille_metier) ? c.famille_metier : 'Non classé'
    if (!groups.has(fam)) groups.set(fam, [])
    groups.get(fam).push(c)
  }
  const orderedFamilies = [...FAMILLES_METIER, 'Non classé'].filter(fam => groups.has(fam))
  const statsProvided = !!positionnementStats

  if (v2) {
    const shown = famFilter && groups.has(famFilter) ? [famFilter] : orderedFamilies
    return (
      <div>
        <style>{FI_CSS}</style>
        <div className="fi-search">
          <i className="ti ti-search" aria-hidden="true"></i>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un collaborateur, une fonction, une ville..." />
        </div>
        {orderedFamilies.length > 1 && (
          <div className="fi-chips">
            <button className={'fi-chip' + (!famFilter ? ' on' : '')} style={{ '--c': '#534AB7' }} onClick={() => setFamFilter(null)}>Toutes les familles <b>{filtered.length}</b></button>
            {orderedFamilies.map(fam => (
              <button key={fam} className={'fi-chip' + (famFilter === fam ? ' on' : '')} style={{ '--c': familleColor(fam) }} onClick={() => setFamFilter(f => f === fam ? null : fam)}>
                <span className="dot" />{fam} <b>{groups.get(fam).length}</b>
              </button>
            ))}
          </div>
        )}
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28, color: '#667085', fontSize: 14.5, background: '#fff', borderRadius: 20, border: '1px solid #ECEEF4' }}>Aucun collaborateur ne correspond à la recherche.</div>
        ) : shown.map(fam => (
          <div key={fam}>
            <div className="fi-fam" style={{ '--c': familleColor(fam) }}><div className="bar" /><h3>{fam}</h3><span>{groups.get(fam).length}</span></div>
            <div className="fi-grid">
              {groups.get(fam).map(c => (
                <CollaborateurCardV2 key={c.id} c={c} statsProvided={statsProvided}
                  stats={positionnementStats?.get((c.nom || '').trim().toLowerCase())}
                  expanded={isExpanded(c.id)} onToggleExpand={() => toggleExpand(c.id)} allowDetail={allowDetail}
                  editable={editable} onStatutChange={onStatutChange} onFamilleChange={onFamilleChange} onDisponibiliteChange={onDisponibiliteChange} onManage={onManage}
                  border={border} titleColor={titleColor} textSecondary={textSecondary} />
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un collaborateur, une fonction, une ville..."
        style={{ width: '100%', height: 42, padding: '0 12px', borderRadius: 9, border: `1.5px solid ${border}`, fontSize: 13.5, boxSizing: 'border-box', marginBottom: 12 }} />
      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 24, color: textSecondary, fontSize: 13 }}>Aucun collaborateur ne correspond à la recherche.</div>
      ) : (
        orderedFamilies.map(fam => (
          <div key={fam} style={{ marginBottom: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: accent, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
              {fam} <span style={{ color: textSecondary, fontWeight: 600, textTransform: 'none' }}>({groups.get(fam).length})</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 10 }}>
              {groups.get(fam).map(c => (
                <CollaborateurCard key={c.id} c={c}
                  statsProvided={statsProvided}
                  stats={positionnementStats?.get((c.nom || '').trim().toLowerCase())}
                  expanded={isExpanded(c.id)}
                  onToggleExpand={() => toggleExpand(c.id)}
                  allowDetail={allowDetail}
                  editable={editable} onStatutChange={onStatutChange} onFamilleChange={onFamilleChange} onDisponibiliteChange={onDisponibiliteChange} onManage={onManage}
                  accent={accent} border={border} titleColor={titleColor} textSecondary={textSecondary} />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
