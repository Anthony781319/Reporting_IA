import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { PremiumStyles, PremiumPanel, PremiumSectionHeader } from '../styles/PremiumUI'

const currentWeek = () => {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 1)
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7)
}

// Date du jour au format attendu par <input type="date"> (yyyy-mm-dd)
const todayISO = () => new Date().toISOString().slice(0, 10)

// Eclaircit une couleur hexa vers du pastel (pour du texte lisible sur fond sombre)
const lighten = (hex, amt) => {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const mix = c => Math.round(c + (255 - c) * amt)
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`
}

const TEXT_STRONG = '#101828'
const TEXT_MUTED = '#ACA9BA'

const Section = ({ title, color, bg, icon, plain, children }) => (
  <div style={{ marginBottom: 28 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
      {icon && (
        <div style={{ width: 28, height: 28, borderRadius: 9, background: color + '30', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <i className={`ti ${icon}`} style={{ fontSize: 16, color: lighten(color, 0.3) }} aria-hidden="true" />
        </div>
      )}
      <div style={{ fontSize: 15, fontWeight: 700, color: lighten(color, 0.35), textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</div>
    </div>
    {plain ? (
      <div>{children}</div>
    ) : (
      <div style={{ background: bg || (color + '12'), border: '1.5px solid ' + color + '40', borderRadius: 18, padding: 20, boxShadow: '0 6px 24px rgba(0,0,0,0.3)' }}>
        {children}
      </div>
    )}
  </div>
)

// Rendu "premium clair" : boutons -/+ à contour d'accent (var(--accent) héritée du .ui-panel parent),
// valeur en anthracite, libellé gris — utilisé par Gestion du Pipe et Résultats.
const Counter = ({ label, value, onChange }) => (
  <div className="ui-counter-tile">
    <span style={{ fontSize: 13, fontWeight: 600, color: RDV_TEXT, textAlign: 'center' }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <button className="ui-counter-btn" onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <span style={{ fontSize: 19, fontWeight: 800, minWidth: 26, textAlign: 'center', color: RDV_TITLE }}>{value}</span>
      <button className="ui-counter-btn" onClick={() => onChange(value + 1)}>+</button>
    </div>
  </div>
)

// Footer léger (fine séparation + bandeau très clair) pour le total automatique d'une carte de compteurs
const TotalField = ({ label, value, color }) => (
  <div className="ui-total-footer">
    <div className="ui-total-strip">
      <span className="ui-total-label">{label}</span>
      <span className="ui-total-value" style={{ color }}>{value}</span>
    </div>
  </div>
)

// Champs par type
const DETAIL_FIELDS = {
  signature:    [{ key: 'nom_prenom', label: 'Nom / Prénom', placeholder: 'Ex: Jean Dupont' }, { key: 'client', label: 'Client', placeholder: 'Nom du client' }, { key: 'tjm', label: 'TJM', placeholder: 'Ex: 550€' }, { key: 'date_signature', label: 'Date de signature', type: 'date' }, { key: 'date', label: 'Date de démarrage envisagée', type: 'date' }],
  presentation: [{ key: 'nom_prenom', label: 'Nom / Prénom', placeholder: 'Ex: Jean Dupont' }, { key: 'client', label: 'Client', placeholder: 'Nom du client' }, { key: 'date', label: 'Date de présentation', type: 'date' }],
  demarrage:    [{ key: 'nom_prenom', label: 'Nom / Prénom', placeholder: 'Ex: Jean Dupont' }, { key: 'client', label: 'Client', placeholder: 'Nom du client' }, { key: 'tjm', label: 'TJM', placeholder: 'Ex: 550€' }, { key: 'date', label: 'Date de démarrage', type: 'date' }],
  fin_mission:  [{ key: 'nom_prenom', label: 'Nom / Prénom', placeholder: 'Ex: Jean Dupont' }, { key: 'client', label: 'Client', placeholder: 'Nom du client' }, { key: 'date', label: 'Date de fin de mission', type: 'date' }],
}

// color = teinte claire (texte/icônes sur fond sombre), fill = teinte saturée (pastilles pleines + texte blanc), bg = fond sombre de la ligne/du header
const DETAIL_CONFIG = {
  signature:    { label: 'Signatures',       color: '#BE185D', fill: '#BE185D', bg: '#FDF2F8', icon: '✍️' },
  presentation: { label: 'Présentations',    color: '#1D4ED8', fill: '#1D4ED8', bg: '#EFF6FF', icon: '📋' },
  demarrage:    { label: 'Démarrages',       color: '#047857', fill: '#047857', bg: '#ECFDF5', icon: '🚀' },
  fin_mission:  { label: 'Fins de mission',  color: '#B45309', fill: '#B45309', bg: '#FFFBEB', icon: '🏁' },
}

const DetailAccordion = ({ type, count, iaId, semaine, annee, onCompletionChange }) => {
  const [open, setOpen] = useState(count > 0)
  const [details, setDetails] = useState([])
  const [form, setForm] = useState({})
  const [savedId, setSavedId] = useState(null)
  const [saveState, setSaveState] = useState('idle') // 'idle' | 'saving' | 'saved' | 'error'
  const [error, setError] = useState('')
  const saveTimeout = useRef(null)
  const prevCount = useRef(count)
  const cfg = DETAIL_CONFIG[type]
  const fields = DETAIL_FIELDS[type]

  // Garde-fou n°1 : le détail ne doit pas rester caché derrière un clic. Dès que le compteur augmente
  // (0 → 1, ou 1 → 2, etc.), on ouvre l'accordéon automatiquement pour que le formulaire soit visible
  // tout de suite, sans obliger à cliquer sur l'en-tête pour le découvrir.
  useEffect(() => {
    if (count > prevCount.current) setOpen(true)
    prevCount.current = count
  }, [count])

  useEffect(() => {
    if (count > 0) fetchDetails()
  }, [count, semaine])

  // Sécurité : en mode manager, on peut changer de semaine ou d'IA sans démonter ce composant. Une fiche
  // en cours de saisie (savedId) ne doit jamais continuer à être mise à jour une fois qu'on a changé de
  // contexte, sinon on écrirait la saisie de la semaine/IA suivante sur la fiche de la précédente.
  useEffect(() => {
    setForm({})
    setSavedId(null)
    setSaveState('idle')
    if (saveTimeout.current) { clearTimeout(saveTimeout.current); saveTimeout.current = null }
  }, [semaine, iaId, type])

  useEffect(() => () => { if (saveTimeout.current) clearTimeout(saveTimeout.current) }, [])

  const fetchDetails = async () => {
    const { data } = await supabase.from('details_resultats').select('*').eq('ia_id', iaId).eq('semaine', semaine).eq('annee', annee).eq('type', type).order('created_at')
    if (data) setDetails(data)
  }

  // Garde-fou : ce qui est tapé s'enregistre tout seul, plus besoin de cliquer sur un bouton. Dès que
  // Nom/Prénom + Client sont renseignés, la fiche est créée en base ; toute modification d'un champ
  // ensuite (y compris après avoir quitté puis rouvert la page) met à jour cette même fiche. Si le
  // commercial ferme la page sans rien valider, ce qu'il a déjà tapé est déjà enregistré.
  const persist = async (currentForm, id) => {
    if (id) {
      setSaveState('saving')
      const { error: err } = await supabase.from('details_resultats').update(currentForm).eq('id', id)
      setSaveState(err ? 'error' : 'saved')
      if (err) setError(err.message ? `Erreur d'enregistrement : ${err.message}` : "Erreur d'enregistrement, réessaie ou préviens ton manager.")
      return
    }
    const required = fields.filter(f => f.key === 'nom_prenom' || f.key === 'client')
    if (required.some(f => !currentForm[f.key]?.trim())) return
    setSaveState('saving')
    setError('')
    const { data, error: err } = await supabase.from('details_resultats').insert({ ia_id: iaId, semaine, annee, type, ...currentForm }).select().single()
    if (data) {
      setSavedId(data.id)
      setSaveState('saved')
    } else {
      setSaveState('error')
      setError(err?.message ? `Erreur d'enregistrement : ${err.message}` : "Erreur d'enregistrement, réessaie ou préviens ton manager.")
    }
  }

  const handleFieldChange = (key, value) => {
    const next = { ...form, [key]: value }
    setForm(next)
    setSaveState('idle')
    if (saveTimeout.current) clearTimeout(saveTimeout.current)
    saveTimeout.current = setTimeout(() => persist(next, savedId), 700)
  }

  const handleFieldBlur = () => {
    if (saveTimeout.current) { clearTimeout(saveTimeout.current); saveTimeout.current = null }
    persist(form, savedId)
  }

  // Purement local : une fois la fiche déjà enregistrée (savedId), on la fait passer dans la liste
  // affichée et on repart sur un formulaire vierge pour la suivante — aucune donnée n'est perdue si
  // ce bouton n'est jamais cliqué, la fiche reste enregistrée telle quelle.
  const finishEntry = () => {
    if (!savedId) return
    setDetails(d => [...d, { id: savedId, ia_id: iaId, semaine, annee, type, ...form }])
    setForm({})
    setSavedId(null)
    setSaveState('idle')
  }

  const removeDetail = async (id) => {
    await supabase.from('details_resultats').delete().eq('id', id)
    setDetails(d => d.filter(x => x.id !== id))
    if (id === savedId) { setSavedId(null); setForm({}); setSaveState('idle') }
  }

  const savedCount = details.length + (savedId ? 1 : 0)

  // Garde-fou n°2 : le parent (bouton "Enregistrer la semaine") est informé en direct de la complétude
  // de ce type de détail, pour pouvoir bloquer l'enregistrement tant qu'il manque une fiche.
  useEffect(() => {
    if (onCompletionChange) onCompletionChange(type, savedCount >= count)
  }, [savedCount, count, type])

  if (count === 0) return null

  return (
    <div style={{ marginTop: 12, borderRadius: 18, overflow: 'hidden', border: `1px solid ${cfg.color}30`, boxShadow: '0 1px 2px rgba(16,24,40,0.04), 0 12px 32px -14px rgba(16,24,40,0.12)' }}>
      {/* Header accordion */}
      <div onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: cfg.bg, cursor: 'pointer' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16 }}>{cfg.icon}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: cfg.color }}>Détail {cfg.label}</span>
          <span style={{ padding: '2px 8px', borderRadius: 20, background: cfg.fill, color: '#fff', fontSize: 12, fontWeight: 700 }}>
            {savedCount}/{count}
          </span>
        </div>
        <span style={{ fontSize: 18, color: cfg.color, fontWeight: 700 }}>{open ? '▲' : '▼'}</span>
      </div>

      {open && (
        <div style={{ background: cfg.bg, padding: 14 }}>

          {/* Liste des détails existants */}
          {details.map(d => (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: '#fff', border: '1px solid #EEF0F5', borderRadius: 12, marginBottom: 6 }}>
              <i className="ti ti-user" style={{ fontSize: 16, color: cfg.color, flexShrink: 0 }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, color: TEXT_STRONG, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.nom_prenom || '—'}</div>
                <div style={{ display: 'flex', gap: 10, marginTop: 3, flexWrap: 'wrap' }}>
                  {d.client && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: cfg.color, opacity: 0.85 }}><i className="ti ti-building" style={{ fontSize: 13 }} aria-hidden="true" />{d.client}</span>}
                  {d.tjm && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: cfg.color, opacity: 0.85 }}><i className="ti ti-coin" style={{ fontSize: 13 }} aria-hidden="true" />{d.tjm}</span>}
                  {d.date_signature && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: cfg.color, opacity: 0.85 }}><i className="ti ti-signature" style={{ fontSize: 13 }} aria-hidden="true" />Signé le {new Date(d.date_signature).toLocaleDateString('fr-FR')}</span>}
                  {d.date && <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: cfg.color, opacity: 0.85 }}><i className="ti ti-calendar" style={{ fontSize: 13 }} aria-hidden="true" />{type === 'signature' ? 'Démarrage envisagé ' : ''}{new Date(d.date).toLocaleDateString('fr-FR')}</span>}
                </div>
              </div>
              <button onClick={() => removeDetail(d.id)}
                style={{ background: '#FEF2F2', border: 'none', borderRadius: 8, padding: '5px 9px', cursor: 'pointer', color: '#D92D20', fontSize: 13, flexShrink: 0 }}>✕</button>
            </div>
          ))}

          {/* Formulaire ajout — enregistrement automatique, pas de bouton "Ajouter" à cliquer.
              Reste affiché tant qu'une fiche est en cours de saisie (savedId), même si le total est déjà
              atteint côté "nom + client", pour laisser remplir les champs optionnels (TJM, dates...). */}
          {(details.length < count || savedId) && (
            <div style={{ background: '#fff', borderRadius: 12, padding: 14, border: `1.5px dashed ${cfg.color}55` }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Fiche {savedCount + 1}/{count}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: cfg.color, opacity: 0.85 }}>
                  {saveState === 'saving' && '⏳ Enregistrement...'}
                  {saveState === 'saved' && '✓ Enregistré'}
                  {saveState === 'error' && '⚠️ Non enregistré'}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: fields.length > 2 ? '1fr 1fr' : '1fr', gap: 8 }}>
                {fields.map(f => (
                  <div key={f.key}>
                    <label style={{ display: 'block', fontSize: 12, color: cfg.color, opacity: 0.9, marginBottom: 4, fontWeight: 500 }}>{f.label}</label>
                    <input type={f.type || 'text'} placeholder={f.placeholder || f.label}
                      value={form[f.key] || ''}
                      onChange={e => handleFieldChange(f.key, e.target.value)}
                      onBlur={handleFieldBlur}
                      style={{ padding: '8px 12px', borderRadius: 8, border: `1.5px solid #EAECF0`, background: '#F9FAFB', color: TEXT_STRONG, fontSize: 14, width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                ))}
              </div>
              {savedId && (
                <button onClick={finishEntry}
                  style={{ marginTop: 10, width: '100%', padding: '9px', background: cfg.fill, color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                  ✓ Fiche suivante
                </button>
              )}
              <div style={{ marginTop: 8, fontSize: 11.5, color: cfg.color, opacity: 0.7, fontStyle: 'italic' }}>
                Ce que tu remplis ici s'enregistre automatiquement, même si tu fermes la page avant d'avoir tout rempli.
              </div>
              {error && (
                <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B42318', fontSize: 13 }}>
                  ⚠️ {error}
                </div>
              )}
            </div>
          )}

          {details.length >= count && details.length > 0 && !savedId && (
            <div style={{ textAlign: 'center', padding: '8px', fontSize: 13, color: cfg.color, fontWeight: 600 }}>
              ✅ Tous les détails sont renseignés
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Habillage "v2" de Ma saisie : cartes blanches flottantes sur fond doux, liseré dégradé de la
// couleur de la section, pastilles d'icône en dégradé, tuile héro colorée, compteurs façon "stepper"
// et barre d'enregistrement collante en verre dépoli. Tout est scopé sous .saisie-v2 : l'espace
// Recrutement (SaisieCR.jsx), qui partage PremiumStyles, n'est pas touché.
export const SaisieV2Styles = () => (
  <style>{`
    .saisie-v2 { --sv-ink: #0B1023; --sv-muted: #667085; --sv-line: #ECEEF4; }
    body:has(.saisie-v2), .app:has(.saisie-v2) { background: #F4F5FA; }
    .saisie-v2 .rdv-panel, .saisie-v2 .ui-panel {
      position: relative; overflow: hidden; background: #fff; border: 1px solid var(--sv-line); border-radius: 22px;
      padding: 22px 24px 24px; box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 18px 40px -22px rgba(16,24,40,0.18);
    }
    .saisie-v2 .rdv-panel::before, .saisie-v2 .ui-panel::before {
      content: ''; position: absolute; inset: 0 0 auto 0; height: 4px;
      background: linear-gradient(90deg, var(--accent, #534AB7), color-mix(in srgb, var(--accent, #534AB7) 35%, #ffffff));
    }
    .saisie-v2 .rdv-section-header, .saisie-v2 .ui-section-header { margin-bottom: 16px; gap: 12px; }
    .saisie-v2 .rdv-section-icon, .saisie-v2 .ui-section-icon {
      width: 38px; height: 38px; border-radius: 12px;
      background: linear-gradient(135deg, var(--accent, #534AB7), color-mix(in srgb, var(--accent, #534AB7) 70%, #000000));
      box-shadow: 0 8px 16px -8px var(--accent, #534AB7);
    }
    .saisie-v2 .rdv-section-icon i, .saisie-v2 .ui-section-icon i { color: #fff !important; font-size: 18px !important; }
    .saisie-v2 .rdv-section-title, .saisie-v2 .ui-section-title { font-size: 19px; font-weight: 800; text-transform: none; letter-spacing: -0.015em; color: var(--sv-ink); }

    .saisie-v2 .rdv-add-btn, .saisie-v2 .ui-add-btn {
      border-radius: 999px; padding: 10px 18px 10px 14px;
      background: linear-gradient(135deg, var(--accent, #534AB7), color-mix(in srgb, var(--accent, #534AB7) 72%, #000000));
      box-shadow: 0 10px 20px -10px var(--accent, #534AB7); transition: transform .15s ease, box-shadow .15s ease;
    }
    .saisie-v2 .rdv-add-btn:hover, .saisie-v2 .ui-add-btn:hover { filter: none; transform: translateY(-1px); box-shadow: 0 14px 24px -10px var(--accent, #534AB7); }

    .saisie-v2 .rdv-stat-row { gap: 12px; margin-bottom: 18px; }
    .saisie-v2 .rdv-stat-tile {
      width: 140px; min-height: 72px; border-radius: 16px; background: #F8F9FC; border: 1px solid var(--sv-line);
      box-shadow: none; padding: 12px 16px; transition: transform .15s ease, box-shadow .15s ease;
    }
    .saisie-v2 .rdv-stat-tile:hover { transform: translateY(-2px); box-shadow: 0 10px 20px -14px rgba(16,24,40,0.35); }
    .saisie-v2 .rdv-stat-tile .v { font-size: 26px; letter-spacing: -0.02em; }
    .saisie-v2 .rdv-stat-tile.hero {
      border: none; color: #fff;
      background: radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent, #534AB7) 55%, #ffffff) 0%, var(--accent, #534AB7) 45%, color-mix(in srgb, var(--accent, #534AB7) 60%, #000000) 100%);
      box-shadow: 0 14px 26px -14px var(--accent, #534AB7);
    }
    .saisie-v2 .rdv-stat-tile.hero .v, .saisie-v2 .rdv-stat-tile.hero .l { color: #fff; }
    .saisie-v2 .rdv-stat-arrow { color: #D0D5DD; }

    .saisie-v2 .rdv-list-title { text-transform: none; letter-spacing: 0; font-size: 13px; color: var(--sv-muted); margin: 6px 0 10px; }
    .saisie-v2 .rdv-card2 { background: #FBFBFD; border: 1px solid var(--sv-line); box-shadow: none; border-radius: 14px; padding: 12px 14px; transition: box-shadow .15s ease, transform .15s ease, background .15s ease; }
    .saisie-v2 .rdv-card2:hover { background: #fff; transform: translateY(-1px); box-shadow: 0 12px 24px -16px rgba(16,24,40,0.35); }
    .saisie-v2 .rdv-empty { border: 1.5px dashed #E4E7EC; border-radius: 16px; background: #FBFBFD; padding: 22px 12px; }

    .saisie-v2 .ui-counter-tile {
      background: #F8F9FC; border: 1px solid var(--sv-line); border-radius: 18px; box-shadow: none; padding: 16px 10px 14px; gap: 10px;
      transition: border-color .15s ease, background .15s ease, box-shadow .15s ease;
    }
    .saisie-v2 .ui-counter-tile:hover { background: #fff; border-color: color-mix(in srgb, var(--accent) 40%, #ffffff); box-shadow: 0 12px 24px -18px var(--accent); }
    .saisie-v2 .ui-counter-btn {
      width: 34px; height: 34px; border-radius: 11px; border: none; background: var(--accent-light); color: var(--accent);
      font-size: 18px; transition: background .15s ease, color .15s ease, transform .05s ease;
    }
    .saisie-v2 .ui-counter-btn:hover { background: var(--accent); color: #fff; }
    .saisie-v2 .ui-counter-btn:active { transform: scale(0.92); }
    .saisie-v2 .ui-total-footer { border-top: none; padding-top: 4px; }
    .saisie-v2 .rdv-card2-client { font-size: 15.5px; letter-spacing: -0.01em; }
    .saisie-v2 .rdv-card2-meta, .saisie-v2 .rdv-card2-cr { font-size: 13.5px; }
    .saisie-v2 .rdv-card2-pill { font-size: 11px; padding: 3px 9px; }
    .saisie-v2 .rdv-stat-tile .l { font-size: 12.5px; }
    .saisie-v2 .rdv-stat-tile { width: auto; min-width: 140px; }
    .saisie-v2 .rdv-list-title { font-size: 14px; font-weight: 700; }
    .saisie-v2 .rdv-empty { font-size: 14px; }
    .saisie-v2 .rdv-add-btn, .saisie-v2 .ui-add-btn { font-size: 14px; }
    .saisie-v2 .ui-total-label { font-size: 14px; }
    .saisie-v2 .ui-total-value { font-size: 24px; }
    .saisie-v2 .rdv-field-label, .saisie-v2 .ui-field-label { font-size: 13px; }
    .saisie-v2 .rdv-input, .saisie-v2 .ui-input { font-size: 14.5px; }
    .saisie-v2 .ui-total-strip { background: linear-gradient(90deg, var(--accent-light), #ffffff); border: 1px solid var(--sv-line); border-radius: 14px; padding: 12px 16px; }

    .sv-hero {
      position: relative; overflow: hidden; border-radius: 24px; padding: 24px 26px; margin-bottom: 22px; color: #fff;
      background: radial-gradient(90% 140% at 100% 0%, #7C3AED 0%, rgba(124,58,237,0) 55%), linear-gradient(135deg, #111436 0%, #2E2A7A 55%, #534AB7 100%);
      box-shadow: 0 24px 48px -28px rgba(46,42,122,0.8);
    }
    .sv-hero::after { content: ''; position: absolute; width: 260px; height: 260px; right: -70px; bottom: -120px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.14), rgba(255,255,255,0) 70%); }
    .sv-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; position: relative; z-index: 1; }
    .sv-hero-hello { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; }
    .sv-hero-sub { font-size: 14.5px; color: rgba(255,255,255,0.7); margin-top: 4px; }
    .sv-week { appearance: none; -webkit-appearance: none; background: rgba(255,255,255,0.12); color: #fff; border: 1px solid rgba(255,255,255,0.25); border-radius: 999px; padding: 9px 36px 9px 16px; font-size: 14px; font-weight: 700; cursor: pointer; backdrop-filter: blur(6px);
      background-image: linear-gradient(45deg, transparent 50%, #fff 50%), linear-gradient(135deg, #fff 50%, transparent 50%); background-position: calc(100% - 18px) 55%, calc(100% - 13px) 55%; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
    .sv-week option { color: #101828; }
    .sv-hero-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 20px; position: relative; z-index: 1; }
    .sv-hero-stat { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); border-radius: 16px; padding: 12px 14px; backdrop-filter: blur(6px); }
    .sv-hero-stat .v { font-size: 32px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; }
    .sv-hero-stat .l { font-size: 13px; color: rgba(255,255,255,0.72); margin-top: 3px; font-weight: 600; }
    @media (max-width: 640px) { .sv-hero-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } .sv-hero-hello { font-size: 20px; } }

    .sv-savebar { position: sticky; bottom: 14px; z-index: 30; margin-top: 8px; padding: 10px; border-radius: 20px; background: rgba(255,255,255,0.78); border: 1px solid var(--sv-line); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 18px 40px -18px rgba(16,24,40,0.35); }
    .sv-save-btn { width: 100%; height: 52px; border: none; border-radius: 14px; color: #fff; font-size: 16px; font-weight: 800; letter-spacing: -0.01em; cursor: pointer;
      background: linear-gradient(135deg, #534AB7 0%, #6D28D9 100%); box-shadow: 0 12px 24px -12px #534AB7; transition: transform .1s ease, filter .15s ease, background .3s ease; }
    .sv-save-btn:hover:not(:disabled) { filter: brightness(1.06); }
    .sv-save-btn:active:not(:disabled) { transform: scale(0.99); }
    .sv-save-btn.saved { background: linear-gradient(135deg, #0F6E56 0%, #12A37F 100%); box-shadow: 0 12px 24px -12px #0F6E56; }
  `}</style>
)

const emptyForm = {
  besoins_detectes: 0, rdv_candidats: 0, cv_envoyes: 0,
  attente_retour: 0, attente_retour_prez: 0, besoins_sans_solution: 0,
  signatures: 0, demarrages: 0, fins_de_mission: 0, presentations_a_monter: 0,
  presentations_semaine_prochaine: 0,
}

const RDV_OBJET_OPTIONS = [
  { value: 'prospect',     label: 'Prospect' },
  { value: 'decouverte',   label: 'Découverte' },
  { value: 'client',       label: 'Client' },
  { value: 'presentation', label: 'Présentation' },
]
const OBJET_COLORS = { prospect: '#534AB7', decouverte: '#0F6E56', client: '#BA7517', presentation: '#993556' }

// Comparaison souple de noms de client ("BPCE IT" ~ "bpce", "Rexel " ~ "REXEL") pour le garde-fou homonymes
const normClient = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
const memeClientTest = (a, b) => {
  const x = normClient(a), y = normClient(b)
  return !!x && !!y && (x.startsWith(y) || y.startsWith(x))
}

const emptyRdv = { client: '', entite: '', nom: '', prenom: '', fonction: '', date_meeting: '', objet_meeting: '', compte_rendu: '', email: '', telephone: '' }

const RDV_COLOR = '#534AB7'
const RDV_ACCENT_LIGHT = '#EEEDFE'
// Palette "SaaS premium" (texte foncé sur fond clair) pour toute la section RDV Commerciaux —
// distincte de TEXT_STRONG/TEXT_MUTED qui servent au reste de la page (texte clair sur fond sombre).
const RDV_TITLE = '#101828'
const RDV_TEXT = '#344054'
const RDV_TEXT_SECONDARY = '#667085'
const RDV_BORDER = '#EAECF0'

// Styles de la section "RDV Commerciaux" / "RDV programmés" / "Gestion du Pipe" / "Résultats" :
// désormais dans src/styles/PremiumUI.jsx (PremiumStyles / PremiumPanel / PremiumSectionHeader),
// importés en haut de ce fichier — extrait de là pour être réutilisé tel quel par SaisieCR.jsx
// (espace Recrutement) sans dupliquer ~160 lignes de CSS à deux endroits.

// Ligne de stats (total + répartition par objet), alimentée par des counts déjà calculés. Toutes les
// tuiles ont strictement la même taille (.rdv-stat-tile, largeur fixe) — seule la tuile du total
// ("hero") a un liseré pour se distinguer un peu, une flèche la sépare visuellement des 4 tuiles de
// détail qui, elles, portent chacune la pastille de couleur (OBJET_COLORS) reprise sur les cartes de
// liste correspondantes, pour que le code couleur reste cohérent entre le résumé et le détail.
// totalLabel paramétrable pour être réutilisé tel quel par RDV Commerciaux ET RDV programmés (seul le
// libellé du total change, le calcul par type est identique).
const RdvKpiRow = ({ total, totalLabel = 'RDV cette semaine', counts }) => (
  <div className="rdv-stat-row">
    <div className="rdv-stat-tile hero">
      <div className="v-row"><span className="v">{total}</span></div>
      <div className="l">{totalLabel}</div>
    </div>
    <div className="rdv-stat-arrow">→</div>
    <div className="rdv-stat-tile">
      <div className="v-row"><span className="dot" style={{ background: OBJET_COLORS.decouverte }} /><span className="v">{counts.decouvertes}</span></div>
      <div className="l">Découvertes</div>
    </div>
    <div className="rdv-stat-tile">
      <div className="v-row"><span className="dot" style={{ background: OBJET_COLORS.prospect }} /><span className="v">{counts.prospects}</span></div>
      <div className="l">Prospects</div>
    </div>
    <div className="rdv-stat-tile">
      <div className="v-row"><span className="dot" style={{ background: OBJET_COLORS.client }} /><span className="v">{counts.clients}</span></div>
      <div className="l">Clients</div>
    </div>
    <div className="rdv-stat-tile">
      <div className="v-row"><span className="dot" style={{ background: OBJET_COLORS.presentation }} /><span className="v">{counts.presentations}</span></div>
      <div className="l">{counts.presentations > 1 ? 'Présentations' : 'Présentation'}</div>
    </div>
  </div>
)

// Liste compacte des RDV déjà enregistrés (remplace l'ancien tableau) : mini-cards, la plus récente en premier
const RdvRecentList = ({ list, onRemove }) => {
  if (list.length === 0) {
    return (
      <div className="rdv-empty">
        <div style={{ fontSize: 14, fontWeight: 600, color: RDV_TEXT }}>Aucun rendez-vous enregistré cette semaine</div>
        <div style={{ fontSize: 13, marginTop: 2 }}>Ajoutez votre premier rendez-vous ci-dessus.</div>
      </div>
    )
  }
  const sorted = [...list].sort((a, b) => new Date(b.date_meeting || 0) - new Date(a.date_meeting || 0))
  return (
    <div>
      {sorted.map(r => {
        const color = OBJET_COLORS[r.objet_meeting] || RDV_COLOR
        const objetLabel = RDV_OBJET_OPTIONS.find(o => o.value === r.objet_meeting)?.label || r.objet_meeting
        const contact = [r.prenom, r.nom].filter(Boolean).join(' ')
        return (
          <div key={r.id} className="rdv-card2">
            <span className="rdv-card2-bar" style={{ background: color }} />
            <div className="rdv-card2-main">
              <span className="rdv-card2-client">{r.client || '—'}</span>
              <span className="rdv-card2-pill" style={{ background: color + '1A', color }}>{objetLabel}</span>
              <div className="rdv-card2-meta">
                {r.date_meeting ? new Date(r.date_meeting).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'}
                {(contact || r.fonction || r.entite) ? ' · ' : ''}
                {contact}{r.fonction ? ' · ' + r.fonction : ''}{r.entite ? ' · ' + r.entite : ''}
              </div>
              {r.compte_rendu && <div className="rdv-card2-cr">{r.compte_rendu}</div>}
            </div>
            {onRemove && <button className="rdv-card2-trash" onClick={() => onRemove(r.id)} title="Supprimer"><i className="ti ti-trash" aria-hidden="true" /></button>}
          </div>
        )
      })}
    </div>
  )
}

// ─────────────────────────────────────────────
// RDV PROGRAMMÉS (rendez-vous à venir, 2 prochaines semaines)
// Reporting hebdo de chaque IA : distinct de "RDV Commerciaux" (rétrospectif, rdv_details)
// et de la saisie "Prospection du lundi" (séance live 16h-18h, rdv_programmes aussi mais
// filtrée par created_at) — ici chaque IA déclare au fil de l'eau les RDV déjà pris pour les
// 2 prochaines semaines, visibles ensuite côté manager (carte "RDV programmés 14j").
// ─────────────────────────────────────────────
const RDVPROG_COLOR = '#2563EB'
const RDVPROG_ACCENT_LIGHT = '#EAF1FD'
const RDVPROG_ACCENT_RING = 'rgba(37,99,235,0.18)'

const emptyRdvProgramme = { nom: '', prenom: '', fonction: '', client: '', objet_meeting: '', date_rdv: '', heure_rdv: '', modalite: 'physique' }

function RdvProgrammesPanel({ iaId }) {
  const [list, setList] = useState([])
  const [form, setForm] = useState(emptyRdvProgramme)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  // Même principe que addRdvOpen côté RDV Commerciaux : la fenêtre ne se ferme jamais toute seule
  // après un enregistrement réussi, pour pouvoir enchaîner plusieurs RDV sans la rouvrir à chaque fois.
  const [addOpen, setAddOpen] = useState(false)

  const load = async () => {
    const today = todayISO()
    const in14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
    const { data } = await supabase.from('rdv_programmes').select('*').eq('ia_id', iaId)
      .gte('date_rdv', today).lte('date_rdv', in14).order('date_rdv').order('heure_rdv')
    setList(data || [])
    setLoaded(true)
  }

  useEffect(() => { if (iaId) load() }, [iaId])

  const complete = form.nom.trim() && form.prenom.trim() && form.client.trim() && form.objet_meeting && form.date_rdv && form.heure_rdv && form.modalite

  const submit = async () => {
    if (!complete) return
    setSaving(true)
    setError('')
    const { data, error: err } = await supabase.from('rdv_programmes').insert({
      ia_id: iaId,
      nom: form.nom.trim(),
      prenom: form.prenom.trim(),
      fonction: form.fonction.trim() || null,
      client: form.client.trim(),
      objet_meeting: form.objet_meeting,
      date_rdv: form.date_rdv,
      heure_rdv: form.heure_rdv,
      modalite: form.modalite,
    }).select().single()
    if (data) {
      setList(l => [...l, data].sort((a, b) => (a.date_rdv + a.heure_rdv).localeCompare(b.date_rdv + b.heure_rdv)))
      setForm(emptyRdvProgramme)
    } else {
      setError(err?.message || "Erreur d'enregistrement, réessaie.")
    }
    setSaving(false)
  }

  const remove = async (id) => {
    await supabase.from('rdv_programmes').delete().eq('id', id)
    setList(l => l.filter(r => r.id !== id))
  }

  const progCounts = {
    decouvertes:   list.filter(r => r.objet_meeting === 'decouverte').length,
    prospects:     list.filter(r => r.objet_meeting === 'prospect').length,
    clients:       list.filter(r => r.objet_meeting === 'client').length,
    presentations: list.filter(r => r.objet_meeting === 'presentation').length,
  }

  return (
    <PremiumPanel accent={RDVPROG_COLOR} accentLight={RDVPROG_ACCENT_LIGHT} accentRing={RDVPROG_ACCENT_RING}>
      <PremiumSectionHeader icon="ti-calendar-time" title="RDV programmés — 2 prochaines semaines" action={
        <button className="ui-add-btn" onClick={() => setAddOpen(true)}><i className="ti ti-plus" aria-hidden="true" /> Ajouter un RDV</button>
      } />

      {loaded && <RdvKpiRow total={list.length} totalLabel="RDV programmés (14j)" counts={progCounts} />}

      <div className="rdv-list-title">RDV programmés{loaded ? ` (${list.length})` : ''}</div>
      {loaded && list.length === 0 && (
        <div className="rdv-empty">
          <div style={{ fontSize: 14, fontWeight: 600, color: RDV_TEXT }}>Aucun RDV programmé sur les 2 prochaines semaines</div>
          <div style={{ fontSize: 13, marginTop: 2 }}>Ajoutez votre premier RDV ci-dessus.</div>
        </div>
      )}
      {list.map(r => {
        const color = OBJET_COLORS[r.objet_meeting] || RDVPROG_COLOR
        const objetLabel = RDV_OBJET_OPTIONS.find(o => o.value === r.objet_meeting)?.label || r.objet_meeting
        const contact = [r.prenom, r.nom].filter(Boolean).join(' ')
        return (
          <div key={r.id} className="rdv-card2">
            <span className="rdv-card2-bar" style={{ background: color }} />
            <div className="rdv-card2-main">
              <span className="rdv-card2-client">{r.client || '—'}</span>
              <span className="rdv-card2-pill" style={{ background: color + '1A', color }}>{objetLabel}</span>
              <div className="rdv-card2-meta">
                {r.date_rdv ? new Date(r.date_rdv + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—'} à {r.heure_rdv?.slice(0, 5)} · {r.modalite === 'teams' ? '💻 Teams' : '🤝 Physique'}
                {(contact || r.fonction) ? ' · ' : ''}
                {contact}{r.fonction ? ' · ' + r.fonction : ''}
              </div>
            </div>
            <button className="rdv-card2-trash" onClick={() => remove(r.id)} title="Supprimer"><i className="ti ti-trash" aria-hidden="true" /></button>
          </div>
        )
      })}

      {/* Fenêtre "Ajouter un RDV à venir" — même formulaire/logique qu'avant, juste déplacé derrière le
          bouton du header plutôt que toujours ouvert en haut du panneau. */}
      {addOpen && (
        <div className="rdv-modal-overlay" onClick={() => setAddOpen(false)}>
          <div className="rdv-modal" onClick={e => e.stopPropagation()}>
            <div className="ui-card-header" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div className="ui-card-icon"><i className="ti ti-plus" aria-hidden="true" /></div>
                <div className="ui-card-title">Ajouter un RDV à venir</div>
              </div>
              <button className="rdv-modal-close" onClick={() => setAddOpen(false)} aria-label="Fermer"><i className="ti ti-x" aria-hidden="true" /></button>
            </div>

            <div className="ui-grid-2">
              <div className="ui-field">
                <label className="ui-field-label">Nom *</label>
                <input className="ui-input" type="text" placeholder="Dupont" value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} />
              </div>
              <div className="ui-field">
                <label className="ui-field-label">Prénom *</label>
                <input className="ui-input" type="text" placeholder="Jean" value={form.prenom} onChange={e => setForm(f => ({ ...f, prenom: e.target.value }))} />
              </div>
            </div>

            <div className="ui-grid-2">
              <div className="ui-field">
                <label className="ui-field-label">Fonction</label>
                <input className="ui-input" type="text" placeholder="DRH, Directeur IT..." value={form.fonction} onChange={e => setForm(f => ({ ...f, fonction: e.target.value }))} />
              </div>
              <div className="ui-field">
                <label className="ui-field-label">Client *</label>
                <input className="ui-input" type="text" placeholder="Raison sociale" value={form.client} onChange={e => setForm(f => ({ ...f, client: e.target.value }))} />
              </div>
            </div>

            <div className="ui-grid-3">
              <div className="ui-field">
                <label className="ui-field-label">Typologie *</label>
                <select className="ui-input" value={form.objet_meeting} onChange={e => setForm(f => ({ ...f, objet_meeting: e.target.value }))}>
                  <option value="">Choisir...</option>
                  {RDV_OBJET_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="ui-field">
                <label className="ui-field-label">Date *</label>
                <input className="ui-input" type="date" value={form.date_rdv} onChange={e => setForm(f => ({ ...f, date_rdv: e.target.value }))} />
              </div>
              <div className="ui-field">
                <label className="ui-field-label">Heure *</label>
                <input className="ui-input" type="time" value={form.heure_rdv} onChange={e => setForm(f => ({ ...f, heure_rdv: e.target.value }))} />
              </div>
            </div>

            <div className="ui-grid-2">
              <div className="ui-field">
                <label className="ui-field-label">Modalité *</label>
                <select className="ui-input" value={form.modalite} onChange={e => setForm(f => ({ ...f, modalite: e.target.value }))}>
                  <option value="physique">🤝 Physique</option>
                  <option value="teams">💻 Teams</option>
                </select>
              </div>
            </div>

            <div className="ui-cta-row">
              <span className="rdv-required-note">* Champs obligatoires</span>
              <button className="ui-btn-primary" onClick={submit} disabled={saving || !complete}>
                {saving ? 'Enregistrement...' : 'Enregistrer le RDV'}
              </button>
            </div>
            {error && (
              <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 13 }}>
                ⚠️ {error}
              </div>
            )}
          </div>
        </div>
      )}
    </PremiumPanel>
  )
}

// Accents "Gestion du Pipe" (teal) et "Résultats" (bordeaux) : un accent + un fond très léger + une
// couleur de halo de focus, posés en variables CSS sur .ui-panel.
const PIPE_COLOR = '#2F8F83'
const PIPE_ACCENT_LIGHT = '#EFF8F6'
const PIPE_ACCENT_RING = 'rgba(47,143,131,0.18)'

const RESULTATS_COLOR = '#A4556A'
const RESULTATS_ACCENT_LIGHT = '#FBF2F4'
const RESULTATS_ACCENT_RING = 'rgba(164,85,106,0.18)'

// "Priorités de recrutement (P1)" : même violet que RDV Commerciaux, pour rester cohérent avec la
// couleur déjà utilisée par la page "P1 of the Week" (pages/P1Page.jsx) côté recrutement, qui affiche
// ce que les commerciaux saisissent ici. La table p1 (ia_id, semaine, annee, profil, client, experience,
// salaire_max, technologies, langues, lieu, description) existe déjà et est lue telle quelle par cette
// page — on écrit dedans sans rien changer à son schéma.
const P1_COLOR = '#534AB7'
const P1_ACCENT_LIGHT = '#EEEDFE'
const P1_ACCENT_RING = 'rgba(83,74,183,0.18)'

const emptyP1 = () => ({ type: 'profil', profil: '', client: '', experience: '', salaire_max: '', technologies: '', langues: '', lieu: '', description: '' })

// Rendu simplifié d'une carte P1 déjà saisie, aligné sur P1Card (pages/P1Page.jsx) : une carte "note
// libre" (bandeau violet seul) si pas de profil, sinon une carte détaillée avec les tuiles renseignées.
const P1EntryCard = ({ p, onRemove }) => {
  if (!p.profil && p.description) {
    return (
      <div style={{ borderRadius: 12, overflow: 'hidden', border: `1.5px solid ${P1_COLOR}`, marginBottom: 8 }}>
        <div style={{ background: P1_COLOR, padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 15 }}>🎯</span>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>{p.description}</span>
          </div>
          {onRemove && <button onClick={onRemove} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.75)', fontSize: 15, lineHeight: 1, padding: 0, flexShrink: 0 }}>✕</button>}
        </div>
      </div>
    )
  }
  const tiles = [
    p.experience && ['📅 Expérience', p.experience],
    p.salaire_max && ['💰 Salaire max', p.salaire_max],
    p.technologies && ['💻 Technologies', p.technologies],
    p.langues && ['🌍 Langues', p.langues],
    p.lieu && ['📍 Lieu', p.lieu],
  ].filter(Boolean)
  return (
    <div style={{ borderRadius: 12, overflow: 'hidden', border: `1.5px solid ${P1_COLOR}`, marginBottom: 8, background: '#fff' }}>
      <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#26215C' }}>{p.profil}</div>
          {p.client && <div style={{ fontSize: 13, color: P1_COLOR, fontWeight: 600, marginTop: 2 }}>🏢 {p.client}</div>}
        </div>
        {onRemove && <button onClick={onRemove} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#98A2B3', fontSize: 15, lineHeight: 1, padding: 0, flexShrink: 0 }}>✕</button>}
      </div>
      {tiles.length > 0 && (
        <div style={{ padding: '0 14px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {tiles.map(([label, value]) => (
            <div key={label} style={{ background: P1_ACCENT_LIGHT, borderRadius: 8, padding: '7px 10px', gridColumn: label.includes('Technologies') ? 'span 2' : undefined }}>
              <div style={{ fontSize: 11, color: '#7F77DD', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#3C3489', marginTop: 2 }}>{value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const DECISIONS_COLOR = '#0E7490'
const DECISIONS_ACCENT_LIGHT = '#E0F2FE'
const DECISIONS_ACCENT_RING = 'rgba(14,116,144,0.18)'

// Bloc "Mes décisions" : les décisions prises en réunion d'agence (module "Préparer la réunion",
// rôle "Push décision") et rattachées à cette personne (ou collectives, remontées à toute l'équipe)
// apparaissent ici tant qu'elles sont "en_attente", pour que chacun puisse dire si son engagement a
// été tenu. Dès que la personne clique Fait/Pas fait, la décision sort de cette liste (demande d'Antho).
function MesDecisions({ iaId }) {
  const [decisions, setDecisions] = useState([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)

  useEffect(() => {
    if (!iaId) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const { data } = await supabase
        .from('decisions_reunion')
        .select('*')
        .or(`ia_id.eq.${iaId},type.eq.collective`)
        .eq('statut', 'en_attente')
        .order('annee')
        .order('semaine')
      if (!cancelled) { setDecisions(data || []); setLoading(false) }
    }
    load()
    return () => { cancelled = true }
  }, [iaId])

  const updateStatut = async (id, statut) => {
    setUpdatingId(id)
    await supabase.from('decisions_reunion').update({ statut }).eq('id', id)
    setDecisions(d => d.filter(x => x.id !== id))
    setUpdatingId(null)
  }

  if (loading || decisions.length === 0) return null

  return (
    <div style={{ marginBottom: 24 }}>
      <PremiumPanel accent={DECISIONS_COLOR} accentLight={DECISIONS_ACCENT_LIGHT} accentRing={DECISIONS_ACCENT_RING}>
        <PremiumSectionHeader icon="ti-notes" title="Mes décisions (réunion d'agence)" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 2px 2px' }}>
          {decisions.map(d => (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', background: DECISIONS_ACCENT_LIGHT, borderRadius: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>
                  {d.type === 'collective' && <span style={{ fontSize: 12, fontWeight: 700, color: DECISIONS_COLOR, marginRight: 6 }}>👥 ÉQUIPE</span>}
                  {d.texte}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Semaine {d.semaine} — {d.annee}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button disabled={updatingId === d.id} onClick={() => updateStatut(d.id, 'fait')} style={{ fontSize: 13, fontWeight: 600, padding: '6px 10px', borderRadius: 8, border: 'none', background: '#DCFCE7', color: '#15803D', cursor: 'pointer' }}>✅ Fait</button>
                <button disabled={updatingId === d.id} onClick={() => updateStatut(d.id, 'pas_fait')} style={{ fontSize: 13, fontWeight: 600, padding: '6px 10px', borderRadius: 8, border: 'none', background: '#FEE2E2', color: '#B91C1C', cursor: 'pointer' }}>❌ Pas fait</button>
              </div>
            </div>
          ))}
        </div>
      </PremiumPanel>
    </div>
  )
}

export default function Saisie({ iaId, iaName, managerMode = false }) {
  const semaine = currentWeek()
  const annee = new Date().getFullYear()
  const allowedWeeks = managerMode
  ? Array.from({ length: semaine }, (_, i) => ({ value: semaine - i, label: semaine - i === semaine ? 'Semaine ' + semaine + ' (en cours)' : 'Semaine ' + (semaine - i) }))
  : semaine > 1
    ? [{ value: semaine, label: 'Semaine ' + semaine + ' (en cours)' }, { value: semaine - 1, label: 'Semaine ' + (semaine - 1) + ' (precedente)' }]
    : [{ value: semaine, label: 'Semaine ' + semaine + ' (en cours)' }]

  const [selectedWeek, setSelectedWeek] = useState(semaine)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  // Garde-fou : chaque DetailAccordion (présentations / signatures / démarrages / fins de mission)
  // signale ici s'il est complet (autant de fiches "nom + client" que le compteur affiché) ; "Enregistrer
  // la semaine" refuse de partir tant qu'il en manque, pour ne plus se retrouver avec un total déclaré
  // sans aucun détail derrière.
  const [detailComplete, setDetailComplete] = useState({})
  const [saveBlockedMsg, setSaveBlockedMsg] = useState('')
  const handleDetailCompletion = (detailType, complete) => {
    setDetailComplete(d => (d[detailType] === complete ? d : { ...d, [detailType]: complete }))
  }
  // Le message de blocage disparaît tout seul dès que tout redevient complet (pas besoin de recliquer sur "Enregistrer").
  useEffect(() => {
    if (saveBlockedMsg && Object.values(detailComplete).every(Boolean)) setSaveBlockedMsg('')
  }, [detailComplete])
  const [rdvList, setRdvList] = useState([])
  const [newRdv, setNewRdv] = useState(emptyRdv)
  const [savingRdv, setSavingRdv] = useState(false)
  const [errorRdv, setErrorRdv] = useState('')
  const [contactSuggestions, setContactSuggestions] = useState([])
  const [selectedContactId, setSelectedContactId] = useState(null)
  // Fenêtre "Ajouter un rendez-vous" : volontairement indépendante de rdvComplete/savingRdv — elle ne
  // se ferme jamais toute seule après un enregistrement réussi (addRdv vide déjà newRdv), pour pouvoir
  // enchaîner plusieurs RDV sans rouvrir la fenêtre à chaque fois. Seule une fermeture explicite (✕ ou
  // clic sur le fond) la referme.
  const [addRdvOpen, setAddRdvOpen] = useState(false)

  const [p1List, setP1List] = useState([])
  const [newP1, setNewP1] = useState(emptyP1())
  const [savingP1, setSavingP1] = useState(false)
  const [errorP1, setErrorP1] = useState('')
  const [addP1Open, setAddP1Open] = useState(false)

  const rdvCounts = {
    decouvertes:   rdvList.filter(r => r.objet_meeting === 'decouverte').length,
    prospects:     rdvList.filter(r => r.objet_meeting === 'prospect').length,
    clients:       rdvList.filter(r => r.objet_meeting === 'client').length,
    presentations: rdvList.filter(r => r.objet_meeting === 'presentation').length,
  }
  const totalRdv = rdvList.length
  const totalPipe = form.besoins_sans_solution + form.attente_retour_prez + form.attente_retour
  // Pour un nouveau contact (pas encore rattaché), on exige au moins un email ou un téléphone
  const needsContactInfo = !selectedContactId && !newRdv.email.trim() && !newRdv.telephone.trim()
  const rdvComplete = newRdv.client.trim() && newRdv.nom.trim() && newRdv.prenom.trim() && newRdv.date_meeting && newRdv.objet_meeting && newRdv.compte_rendu.trim() && !needsContactInfo

  // Débloque la largeur du conteneur global (par défaut limité à 480px, pensé pour mobile)
  useEffect(() => {
    const app = document.querySelector('.app')
    if (app) app.classList.add('wide')
    return () => { if (app) app.classList.remove('wide') }
  }, [])

  useEffect(() => {
    if (!iaId) return
    const load = async () => {
      setLoading(true)
      const [{ data }, { data: rdvData }, { data: p1Data }] = await Promise.all([
        supabase.from('saisies').select('*').eq('ia_id', iaId).eq('semaine', selectedWeek).eq('annee', annee).single(),
        supabase.from('rdv_details').select('*').eq('ia_id', iaId).eq('semaine', selectedWeek).eq('annee', annee).order('created_at'),
        supabase.from('p1').select('*').eq('ia_id', iaId).eq('semaine', selectedWeek).eq('annee', annee).order('created_at'),
      ])
      if (data) {
        setForm({
          besoins_detectes: data.besoins_detectes || 0, rdv_candidats: data.rdv_candidats || 0,
          cv_envoyes: data.cv_envoyes || 0, attente_retour: data.attente_retour || 0,
          attente_retour_prez: data.attente_retour_prez || 0, besoins_sans_solution: data.besoins_sans_solution || 0,
          signatures: data.signatures || 0, demarrages: data.demarrages || 0,
          fins_de_mission: data.fins_de_mission || 0, presentations_a_monter: data.presentations_a_monter || 0,
          presentations_semaine_prochaine: data.presentations_semaine_prochaine || 0,
        })
      } else { setForm(emptyForm) }
      setRdvList(rdvData || [])
      setNewRdv(emptyRdv)
      setSelectedContactId(null)
      setContactSuggestions([])
      setP1List(p1Data || [])
      setNewP1(emptyP1())
      setLoading(false)
    }
    load()
  }, [iaId, selectedWeek])

  // Recherche de contacts existants pendant la saisie du nom (avec un petit délai pour ne pas spammer la base).
  // Garde-fou homonymes : les contacts déjà vus chez le client saisi remontent en premier ; les homonymes
  // vus chez un autre client restent visibles mais grisés, et les choisir demande une confirmation.
  useEffect(() => {
    const term = newRdv.nom.trim()
    if (selectedContactId || term.length < 2) { setContactSuggestions([]); return }
    const timeout = setTimeout(async () => {
      const { data: matches } = await supabase.from('contacts').select('*').ilike('nom', `%${term}%`).limit(10)
      if (!matches || matches.length === 0) { setContactSuggestions([]); return }
      const ids = matches.map(c => c.id)
      const { data: history } = await supabase.from('rdv_details').select('contact_id, client, date_meeting').in('contact_id', ids).order('date_meeting', { ascending: false })
      const clientSaisi = newRdv.client
      const withHistory = matches.map(c => {
        const rdvs = (history || []).filter(h => h.contact_id === c.id)
        const last = rdvs[0]
        const clients = [...new Set(rdvs.map(h => (h.client || '').trim()).filter(Boolean))]
        const memeClient = !normClient(clientSaisi) || clients.length === 0 || clients.some(cl => memeClientTest(cl, clientSaisi))
        return { ...c, lastClient: last?.client, lastDate: last?.date_meeting, clients, memeClient }
      })
      withHistory.sort((x, y) => (y.memeClient ? 1 : 0) - (x.memeClient ? 1 : 0))
      setContactSuggestions(withHistory)
    }, 300)
    return () => clearTimeout(timeout)
  }, [newRdv.nom, newRdv.client, selectedContactId])

  const [pendingContact, setPendingContact] = useState(null)

  const applyContact = (c) => {
    setSelectedContactId(c.id)
    setNewRdv(r => ({ ...r, nom: c.nom, prenom: c.prenom || '', email: c.email || '', telephone: c.telephone || '' }))
    setContactSuggestions([])
    setPendingContact(null)
  }

  const pickContact = (c) => {
    // Contact vu uniquement chez un autre client : on demande confirmation avant de lier l'historique
    if (!c.memeClient) { setPendingContact(c); return }
    applyContact(c)
    requestRdvAdvance(true)
  }

  // Saisie guidée "Ajouter un rendez-vous" : les blocs s'ouvrent un par un (1 client → 2 objet/date →
  // 3 contact → 4 compte rendu). Le bloc suivant s'ouvre dès que le bloc en cours est complet :
  //  - tout de suite sur Entrée, choix d'un objet, date complète ou choix d'un contact (et le curseur y saute) ;
  //  - sinon après une courte pause de frappe (sans voler le curseur au champ en cours).
  // Les blocs déjà ouverts restent ouverts.
  const [rdvStep, setRdvStep] = useState(1)
  const [rdvAdvance, setRdvAdvance] = useState({ n: 0, focus: false })
  const [rdvFocus, setRdvFocus] = useState({ n: 0, step: 1 })
  const requestRdvAdvance = (focus = false) => setRdvAdvance(a => ({ n: a.n + 1, focus: focus === true }))
  const rdvStepDone = (step) => {
    if (step === 1) return !!newRdv.client.trim()
    if (step === 2) return !!(newRdv.objet_meeting && newRdv.date_meeting)
    if (step === 3) return !!(newRdv.nom.trim() && newRdv.prenom.trim() && !needsContactInfo && !pendingContact)
    return false
  }
  const rdvFurthestStep = () => { let st = 1; while (st < 4 && rdvStepDone(st)) st++; return st }
  useEffect(() => {
    if (rdvAdvance.n === 0) return
    const target = rdvFurthestStep()
    if (target > rdvStep) {
      setRdvStep(target)
      if (rdvAdvance.focus) setRdvFocus(f => ({ n: f.n + 1, step: target }))
    }
  }, [rdvAdvance])
  // Ouverture automatique après une courte pause de frappe
  useEffect(() => {
    if (!addRdvOpen) return
    const t = setTimeout(() => requestRdvAdvance(false), 600)
    return () => clearTimeout(t)
  }, [newRdv, selectedContactId, pendingContact, addRdvOpen])
  // À l'ouverture de la fenêtre, on rouvre directement jusqu'où le formulaire est déjà rempli
  useEffect(() => {
    if (!addRdvOpen) return
    const st = rdvFurthestStep()
    setRdvStep(st)
    setRdvFocus(f => ({ n: f.n + 1, step: st }))
  }, [addRdvOpen])
  // Le curseur saute dans le premier champ du bloc demandé
  useEffect(() => {
    if (!addRdvOpen || rdvFocus.n === 0) return
    const t = setTimeout(() => document.querySelector(`[data-rdv-step-first="${rdvFocus.step}"]`)?.focus(), 60)
    return () => clearTimeout(t)
  }, [rdvFocus])
  const rdvValidateKey = (e) => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); requestRdvAdvance(true) } }
  // Une date n'est "complète" qu'avec une année plausible (évite de sauter pendant la frappe de l'année)
  const rdvDateComplete = (v) => /^(19|20)\d{2}-\d{2}-\d{2}$/.test(v || '')

  const set = key => val => setForm(f => ({ ...f, [key]: val }))

  const DETAIL_TYPE_LABELS = { presentation: 'Présentations', signature: 'Signatures', demarrage: 'Démarrages', fin_mission: 'Fins de mission' }

  const handleSave = async () => {
    // Garde-fou : on refuse d'enregistrer la semaine tant qu'un compteur (présentations, signatures,
    // démarrages, fins de mission) n'a pas sa fiche détail (nom + client) correspondante — sinon on se
    // retrouve avec un total sans aucun nom derrière, comme ça arrivait avant.
    const missing = Object.entries(detailComplete).filter(([, ok]) => ok === false).map(([t]) => DETAIL_TYPE_LABELS[t] || t)
    if (missing.length > 0) {
      setSaveBlockedMsg(`Complète d'abord le détail (nom + client) de : ${missing.join(', ')} — ouvre la section correspondante ci-dessus.`)
      return
    }
    setSaveBlockedMsg('')
    setSaving(true)
    await supabase.from('saisies').upsert(
      { ia_id: iaId, semaine: selectedWeek, annee, ...form,
        decouvertes: rdvCounts.decouvertes, prospects: rdvCounts.prospects, clients: rdvCounts.clients, presentations: rdvCounts.presentations,
        total_rdv: totalRdv, presentation_planifiee: totalPipe },
      { onConflict: 'ia_id,semaine,annee' }
    )
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const addRdv = async () => {
    if (!rdvComplete) return
    setSavingRdv(true)
    setErrorRdv('')

    // Si on n'a pas cliqué sur un contact existant, on en crée un nouveau (identité = nom + prénom, avec un email et/ou un téléphone)
    let contactId = selectedContactId
    if (!contactId) {
      const { data: newContact, error: contactErr } = await supabase.from('contacts')
        .insert({ nom: newRdv.nom.trim(), prenom: newRdv.prenom.trim() || null, email: newRdv.email.trim() || null, telephone: newRdv.telephone.trim() || null })
        .select().single()
      if (contactErr) {
        setErrorRdv(`Erreur contact : ${contactErr.message}`)
        setSavingRdv(false)
        return
      }
      contactId = newContact.id
    }
    // Contact existant sans prénom : on complète sa fiche avec le prénom saisi (sans écraser un prénom déjà renseigné)
    if (selectedContactId && newRdv.prenom.trim()) {
      await supabase.from('contacts').update({ prenom: newRdv.prenom.trim() }).eq('id', selectedContactId).or('prenom.is.null,prenom.eq.')
    }

    // email/telephone ne concernent que le contact, pas la table rdv_details
    const { email, telephone, ...rdvFields } = newRdv
    const { data, error: err } = await supabase.from('rdv_details').insert({ ia_id: iaId, semaine: selectedWeek, annee, ...rdvFields, contact_id: contactId }).select().single()
    if (data) {
      setRdvList(l => [...l, data])
      setNewRdv(emptyRdv)
      setSelectedContactId(null)
      setRdvStep(1)
    } else {
      setErrorRdv(err?.message ? `Erreur d'enregistrement : ${err.message}` : "Erreur d'enregistrement, réessaie ou préviens ton manager.")
    }
    setSavingRdv(false)
  }

  const removeRdv = async (id) => {
    await supabase.from('rdv_details').delete().eq('id', id)
    setRdvList(l => l.filter(r => r.id !== id))
  }

  // Un P1 est valide soit comme "profil précis" (TOUS les champs obligatoires, demande d'Antho — pas
  // seulement le profil), soit comme "note libre" (description seule, rendue en bandeau sans sous-carte
  // côté P1Page).
  const p1Complete = newP1.type === 'note'
    ? newP1.description.trim()
    : newP1.profil.trim() && newP1.client.trim() && newP1.experience.trim() && newP1.salaire_max.trim() && newP1.technologies.trim() && newP1.langues.trim() && newP1.lieu.trim()

  const addP1 = async () => {
    if (!p1Complete) return
    setSavingP1(true)
    setErrorP1('')
    const payload = newP1.type === 'note'
      ? { description: newP1.description.trim() }
      : {
          profil: newP1.profil.trim(),
          client: newP1.client.trim(),
          experience: newP1.experience.trim(),
          salaire_max: newP1.salaire_max.trim(),
          technologies: newP1.technologies.trim(),
          langues: newP1.langues.trim(),
          lieu: newP1.lieu.trim(),
        }
    const { data, error: err } = await supabase.from('p1').insert({ ia_id: iaId, semaine: selectedWeek, annee, ...payload }).select().single()
    if (data) {
      setP1List(l => [...l, data])
      setNewP1(emptyP1())
    } else {
      setErrorP1(err?.message ? `Erreur d'enregistrement : ${err.message}` : "Erreur d'enregistrement, réessaie ou préviens Anthony.")
    }
    setSavingP1(false)
  }

  const removeP1 = async (id) => {
    await supabase.from('p1').delete().eq('id', id)
    setP1List(l => l.filter(p => p.id !== id))
  }

  if (!iaId) return (
    <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 15 }}>
      Va dans l'onglet <strong>Admin</strong> et selectionne ton nom pour commencer.
    </div>
  )

  return (
    <div className="saisie-v2" style={{ padding: '16px', maxWidth: 1240, margin: '0 auto' }}>
      <SaisieV2Styles />
      <div className="sv-hero">
        <div className="sv-hero-top">
          <div>
            <div className="sv-hero-hello">Bonjour {iaName} 👋</div>
            <div className="sv-hero-sub">Ta semaine en un coup d'œil · {annee}</div>
          </div>
          <select className="sv-week" value={selectedWeek} onChange={e => setSelectedWeek(parseInt(e.target.value))}>
            {allowedWeeks.map(w => <option key={w.value} value={w.value}>{w.label}</option>)}
          </select>
        </div>
        <div className="sv-hero-stats">
          <div className="sv-hero-stat"><div className="v">{totalRdv}</div><div className="l">RDV cette semaine</div></div>
          <div className="sv-hero-stat"><div className="v">{totalPipe}</div><div className="l">Pipe en cours</div></div>
          <div className="sv-hero-stat"><div className="v">{form.signatures}</div><div className="l">Signatures</div></div>
          <div className="sv-hero-stat"><div className="v">{form.demarrages}</div><div className="l">Démarrages</div></div>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', padding: 24 }}>Chargement...</div>
      ) : (
        <div>
          <div style={{ marginBottom: 24 }}>
            <PremiumStyles />
            {!managerMode && <MesDecisions iaId={iaId} />}
            <div className="rdv-panel" style={{ '--accent': RDV_COLOR }}>
              <div className="rdv-section-header" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="rdv-section-icon"><i className="ti ti-calendar-event" style={{ fontSize: 14, color: RDV_COLOR }} aria-hidden="true" /></div>
                  <div className="rdv-section-title">RDV Commerciaux</div>
                </div>
                <button className="rdv-add-btn" onClick={() => setAddRdvOpen(true)}>
                  <i className="ti ti-plus" aria-hidden="true" /> Ajouter un rendez-vous
                </button>
              </div>
              <RdvKpiRow total={totalRdv} counts={rdvCounts} />

              <div className="rdv-list-title">Rendez-vous de la semaine{rdvList.length > 0 ? ` (${rdvList.length})` : ''}</div>
              <RdvRecentList list={rdvList} onRemove={removeRdv} />
            </div>

            {/* Fenêtre "Ajouter un rendez-vous" — même formulaire/logique qu'avant (autosave inchangé,
                recherche de contact existant, validation), juste déplacé derrière le bouton du
                header plutôt que toujours ouvert en haut de page. */}
            {addRdvOpen && (
              <div className="rdv-modal-overlay" onClick={() => setAddRdvOpen(false)}>
                <div className="rdv-modal" onClick={e => e.stopPropagation()}>
                  <div className="rdv-card-header" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <div className="rdv-card-icon"><i className="ti ti-plus" style={{ fontSize: 15, color: RDV_COLOR }} aria-hidden="true" /></div>
                      <div className="rdv-card-title">Ajouter un rendez-vous</div>
                    </div>
                    <button className="rdv-modal-close" onClick={() => setAddRdvOpen(false)} aria-label="Fermer"><i className="ti ti-x" aria-hidden="true" /></button>
                  </div>

                  <style>{`
                    @keyframes rdvReveal { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
                    .rdv-reveal { animation: rdvReveal 0.35s ease-out both; }
                    .rdv-step-hint { font-size: 11.5px; color: #9CA3AF; margin: 2px 0 4px; }
                  `}</style>

                  {/* Bloc 1 : client */}
                  <div className="rdv-grid-3" style={{ marginBottom: 12 }}>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Client *</label>
                      <input className="rdv-input" data-rdv-step-first="1" type="text" placeholder="Ex: BNP Paribas, RATP (raison sociale)" value={newRdv.client}
                        onChange={e => setNewRdv(r => ({ ...r, client: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                    </div>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Entité / BU</label>
                      <input className="rdv-input" type="text" placeholder="Ex: ITGP, TSI..." value={newRdv.entite}
                        onChange={e => setNewRdv(r => ({ ...r, entite: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                    </div>
                  </div>
                  {rdvStep === 1 && <div className="rdv-step-hint">Renseigne le client : la suite s'affiche automatiquement (ou appuie sur Entrée).</div>}

                  {/* Bloc 2 : objet + date */}
                  {rdvStep >= 2 && (
                  <div className="rdv-grid-3 rdv-reveal" style={{ marginBottom: 12 }}>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Objet du meeting *</label>
                      <select className="rdv-input" data-rdv-step-first="2" value={newRdv.objet_meeting}
                        onChange={e => { setNewRdv(r => ({ ...r, objet_meeting: e.target.value })); requestRdvAdvance(true) }} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey}>
                        <option value="">Choisir...</option>
                        {RDV_OBJET_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Date du meeting *</label>
                      <input className="rdv-input" type="date" value={newRdv.date_meeting}
                        onChange={e => { const v = e.target.value; setNewRdv(r => ({ ...r, date_meeting: v })); if (rdvDateComplete(v)) requestRdvAdvance(true) }} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                    </div>
                  </div>
                  )}

                  {/* Bloc 3 : identité du contact */}
                  {rdvStep >= 3 && (<div className="rdv-reveal">
                  <div className="rdv-grid-2">
                    <div className="rdv-field">
                      <label className="rdv-field-label">Nom *</label>
                      <input className="rdv-input" data-rdv-step-first="3" type="text" placeholder="Nom" value={newRdv.nom} autoComplete="off" onKeyDown={rdvValidateKey}
                        onChange={e => { setNewRdv(r => ({ ...r, nom: e.target.value })); setSelectedContactId(null); setPendingContact(null) }} />
                      {selectedContactId && (
                        <div style={{ fontSize: 11.5, color: '#0F6E56', marginTop: 5, fontWeight: 600 }}>✓ Contact déjà connu, historique lié</div>
                      )}
                      {!selectedContactId && pendingContact && (
                        <div style={{ marginTop: 6, padding: '10px 12px', borderRadius: 8, background: '#FFF7ED', border: '1px solid #FDBA74', fontSize: 13, color: '#7C2D12' }}>
                          <div style={{ fontWeight: 600, marginBottom: 6 }}>
                            {[pendingContact.prenom, pendingContact.nom].filter(Boolean).join(' ')} a été vu chez {pendingContact.clients.join(', ')}, tu saisis un RDV chez {newRdv.client.trim()}. C'est la même personne ?
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => { applyContact(pendingContact); requestRdvAdvance(true) }} style={{ fontSize: 13, fontWeight: 600, padding: '5px 10px', borderRadius: 6, border: '1px solid #FDBA74', background: '#fff', color: '#7C2D12', cursor: 'pointer' }}>Oui, il a changé de société</button>
                            <button type="button" onClick={() => { setPendingContact(null); setContactSuggestions([]) }} style={{ fontSize: 13, fontWeight: 600, padding: '5px 10px', borderRadius: 6, border: 'none', background: '#0F6E56', color: '#fff', cursor: 'pointer' }}>Non, nouveau contact</button>
                          </div>
                        </div>
                      )}
                      {!selectedContactId && !pendingContact && contactSuggestions.length > 0 && (
                        <div className="rdv-suggestions">
                          {contactSuggestions.map(c => (
                            <div key={c.id} className="rdv-suggestion-item" onClick={() => pickContact(c)} style={c.memeClient ? undefined : { opacity: 0.55 }}>
                              <div style={{ fontWeight: 600, color: RDV_TITLE }}>
                                {[c.prenom, (c.nom || '').toUpperCase()].filter(Boolean).join(' ')}{c.lastClient ? ' · ' + c.lastClient.trim() : ''}
                              </div>
                              {c.lastClient && (
                                <div style={{ fontSize: 12, color: c.memeClient ? '#9CA3AF' : '#B45309', marginTop: 2 }}>
                                  {c.memeClient ? 'déjà vu' : '⚠ autre client — vu'} chez {c.clients.join(', ')}{c.lastDate ? ' (dernier RDV le ' + new Date(c.lastDate).toLocaleDateString('fr-FR') + ')' : ''}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Prénom *</label>
                      <input className="rdv-input" type="text" placeholder="Prénom" value={newRdv.prenom} onChange={e => setNewRdv(r => ({ ...r, prenom: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                    </div>
                    <div className="rdv-field">
                      <label className="rdv-field-label">Fonction</label>
                      <input className="rdv-input" type="text" placeholder="Ex: DRH, Directeur IT..." value={newRdv.fonction} onChange={e => setNewRdv(r => ({ ...r, fonction: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                    </div>
                  </div>

                  {/* Nouveau contact — coordonnées (zone légèrement teintée plutôt qu'un gros bandeau) */}
                  <div className="rdv-contact-zone">
                    <div className="rdv-contact-zone-title" style={{ color: !selectedContactId ? '#0F6E56' : '#9CA3AF' }}>
                      {selectedContactId ? 'Coordonnées du contact' : 'Nouveau contact — coordonnées *'}
                    </div>
                    <div className="rdv-grid-3">
                      <div className="rdv-field">
                        <label className="rdv-field-label">Email</label>
                        <input className="rdv-input" type="email" placeholder="prenom.nom@client.com" value={newRdv.email} onChange={e => setNewRdv(r => ({ ...r, email: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                      </div>
                      <div className="rdv-field">
                        <label className="rdv-field-label">Téléphone</label>
                        <input className="rdv-input" type="tel" placeholder="06 12 34 56 78" value={newRdv.telephone} onChange={e => setNewRdv(r => ({ ...r, telephone: e.target.value }))} onBlur={() => requestRdvAdvance(false)} onKeyDown={rdvValidateKey} />
                      </div>
                    </div>
                    {needsContactInfo && newRdv.nom.trim() && (
                      <div style={{ fontSize: 12.5, color: '#B45309', fontWeight: 600, marginTop: 10 }}>
                        ⚠️ Renseigne au moins un email ou un téléphone pour ce nouveau contact.
                      </div>
                    )}
                  </div>

                  </div>)}

                  {/* Bloc 4 : compte rendu + enregistrement */}
                  {rdvStep >= 4 && (<div className="rdv-reveal">
                  <label className="rdv-field-label">Compte rendu du RDV *</label>
                  <textarea className="rdv-input" data-rdv-step-first="4" placeholder="Résumé rapide du rendez-vous, besoin identifié, prochaine étape…" value={newRdv.compte_rendu} onChange={e => setNewRdv(r => ({ ...r, compte_rendu: e.target.value }))} rows={3} />

                  <div className="rdv-cta-row">
                    <span className="rdv-required-note">* Champs obligatoires</span>
                    <button className="rdv-btn-primary" onClick={addRdv} disabled={savingRdv || !rdvComplete}>
                      {savingRdv ? 'Enregistrement...' : 'Enregistrer le RDV'}
                    </button>
                  </div>
                  </div>)}
                  {errorRdv && (
                    <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 13 }}>
                      ⚠️ {errorRdv}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Accordion détail présentations (candidat présenté), toujours liée aux RDV de type Présentation — hors du panneau clair, comme avant */}
            <DetailAccordion type="presentation" count={rdvCounts.presentations} iaId={iaId} semaine={selectedWeek} annee={annee} onCompletionChange={handleDetailCompletion} />
          </div>

          <div style={{ marginBottom: 24 }}>
            <RdvProgrammesPanel iaId={iaId} />
          </div>

          {/* Le panneau "Positionnement collaborateur ITC" (push/besoin) a déménagé vers le portail
              dédié "Challenge ITC" (voir ChallengeItc.jsx) pour ne pas faire doublon avec son propre
              formulaire + classement. */}

          <div style={{ marginBottom: 24 }}>
            <PremiumPanel accent={P1_COLOR} accentLight={P1_ACCENT_LIGHT} accentRing={P1_ACCENT_RING}>
              <PremiumSectionHeader icon="ti-target" title="Priorités de recrutement (P1)" action={
                <button className="ui-add-btn" onClick={() => setAddP1Open(true)}><i className="ti ti-plus" aria-hidden="true" /> Ajouter un P1</button>
              } />
              {p1List.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '14px 8px', color: '#344054', fontSize: 13.5 }}>Aucun P1 saisi pour cette semaine.</div>
              ) : p1List.map(p => <P1EntryCard key={p.id} p={p} onRemove={() => removeP1(p.id)} />)}
            </PremiumPanel>

            {addP1Open && (
              <div className="rdv-modal-overlay" onClick={() => setAddP1Open(false)}>
                <div className="rdv-modal" onClick={e => e.stopPropagation()}>
                  <div className="rdv-card-header" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <div className="rdv-card-icon"><i className="ti ti-target" style={{ fontSize: 15, color: P1_COLOR }} aria-hidden="true" /></div>
                      <div className="rdv-card-title">Ajouter un P1</div>
                    </div>
                    <button className="rdv-modal-close" onClick={() => setAddP1Open(false)} aria-label="Fermer"><i className="ti ti-x" aria-hidden="true" /></button>
                  </div>

                  <div className="ui-toggle-row" style={{ marginBottom: 14 }}>
                    <div className={`ui-toggle-item${newP1.type === 'profil' ? ' checked' : ''}`} style={newP1.type === 'profil' ? { borderColor: P1_COLOR, background: P1_ACCENT_LIGHT, color: P1_COLOR } : {}} onClick={() => setNewP1(p => ({ ...p, type: 'profil' }))}>Profil précis</div>
                    <div className={`ui-toggle-item${newP1.type === 'note' ? ' checked' : ''}`} style={newP1.type === 'note' ? { borderColor: P1_COLOR, background: P1_ACCENT_LIGHT, color: P1_COLOR } : {}} onClick={() => setNewP1(p => ({ ...p, type: 'note' }))}>Note libre</div>
                  </div>

                  {newP1.type === 'note' ? (
                    <div className="rdv-field">
                      <label className="rdv-field-label">Priorité (texte libre) *</label>
                      <textarea className="rdv-input" placeholder="Ex: Prioriser les profils déjà en short-list sur RATP / Regarder le profil de M. X déjà repéré" value={newP1.description} onChange={e => setNewP1(p => ({ ...p, description: e.target.value }))} rows={3} />
                    </div>
                  ) : (
                    <>
                      <div className="rdv-grid-2">
                        <div className="rdv-field">
                          <label className="rdv-field-label">Profil recherché *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: Ingénieur réseau confirmé, Chef de projet Cloud..." value={newP1.profil} onChange={e => setNewP1(p => ({ ...p, profil: e.target.value }))} />
                        </div>
                        <div className="rdv-field">
                          <label className="rdv-field-label">Client *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: RATP, SNCF..." value={newP1.client} onChange={e => setNewP1(p => ({ ...p, client: e.target.value }))} />
                        </div>
                      </div>
                      <div className="rdv-grid-2">
                        <div className="rdv-field">
                          <label className="rdv-field-label">Expérience *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: 5 ans+" value={newP1.experience} onChange={e => setNewP1(p => ({ ...p, experience: e.target.value }))} />
                        </div>
                        <div className="rdv-field">
                          <label className="rdv-field-label">Salaire max *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: 55K€" value={newP1.salaire_max} onChange={e => setNewP1(p => ({ ...p, salaire_max: e.target.value }))} />
                        </div>
                        <div className="rdv-field">
                          <label className="rdv-field-label">Lieu *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: Paris, Levallois..." value={newP1.lieu} onChange={e => setNewP1(p => ({ ...p, lieu: e.target.value }))} />
                        </div>
                      </div>
                      <div className="rdv-grid-2">
                        <div className="rdv-field">
                          <label className="rdv-field-label">Technologies *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: Kubernetes, Terraform, Cisco..." value={newP1.technologies} onChange={e => setNewP1(p => ({ ...p, technologies: e.target.value }))} />
                        </div>
                        <div className="rdv-field">
                          <label className="rdv-field-label">Langues *</label>
                          <input className="rdv-input" type="text" placeholder="Ex: Anglais courant" value={newP1.langues} onChange={e => setNewP1(p => ({ ...p, langues: e.target.value }))} />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="rdv-cta-row">
                    <span className="rdv-required-note">{newP1.type === 'note' ? '* Champ obligatoire' : '* Tous les champs sont obligatoires'}</span>
                    <button className="rdv-btn-primary" style={{ background: P1_COLOR }} onClick={addP1} disabled={savingP1 || !p1Complete}>
                      {savingP1 ? 'Enregistrement...' : 'Enregistrer le P1'}
                    </button>
                  </div>
                  {errorP1 && (
                    <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 13 }}>
                      ⚠️ {errorP1}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div style={{ marginBottom: 24 }}>
            <PremiumPanel accent={PIPE_COLOR} accentLight={PIPE_ACCENT_LIGHT} accentRing={PIPE_ACCENT_RING}>
              <PremiumSectionHeader icon="ti-filter" title="Gestion du Pipe" />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
                <Counter label="Besoins détectés"       value={form.besoins_detectes}      onChange={set('besoins_detectes')} />
                <Counter label="RDV candidat"           value={form.rdv_candidats}         onChange={set('rdv_candidats')} />
                <Counter label="Solutions envoyées"     value={form.cv_envoyes}            onChange={set('cv_envoyes')} />
                <Counter label="Attente réponse client" value={form.attente_retour}        onChange={set('attente_retour')} />
                <Counter label="Attente retour prez"    value={form.attente_retour_prez}   onChange={set('attente_retour_prez')} />
                <Counter label="Besoins sans solution"  value={form.besoins_sans_solution} onChange={set('besoins_sans_solution')} />
              </div>
              <TotalField label="Total Pipe (automatique)" value={totalPipe} color={PIPE_COLOR} />
            </PremiumPanel>
          </div>

          <div style={{ marginBottom: 24 }}>
            <PremiumPanel accent={RESULTATS_COLOR} accentLight={RESULTATS_ACCENT_LIGHT} accentRing={RESULTATS_ACCENT_RING}>
              <PremiumSectionHeader icon="ti-trophy" title="Résultats" />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
                <Counter label="Signatures"              value={form.signatures}                      onChange={set('signatures')} />
                <Counter label="Démarrages"               value={form.demarrages}                      onChange={set('demarrages')} />
                <Counter label="Fins de mission"          value={form.fins_de_mission}                 onChange={set('fins_de_mission')} />
                <Counter label="Présentations prog. S+1"  value={form.presentations_semaine_prochaine} onChange={set('presentations_semaine_prochaine')} />
                <Counter label="Ambition de présentation" value={form.presentations_a_monter}          onChange={set('presentations_a_monter')} />
              </div>
            </PremiumPanel>
            {/* Accordions détails résultats — hors du panneau clair, comme pour RDV Commerciaux */}
            <DetailAccordion type="signature"   count={form.signatures}      iaId={iaId} semaine={selectedWeek} annee={annee} onCompletionChange={handleDetailCompletion} />
            <DetailAccordion type="demarrage"   count={form.demarrages}      iaId={iaId} semaine={selectedWeek} annee={annee} onCompletionChange={handleDetailCompletion} />
            <DetailAccordion type="fin_mission" count={form.fins_de_mission} iaId={iaId} semaine={selectedWeek} annee={annee} onCompletionChange={handleDetailCompletion} />
          </div>

          {saveBlockedMsg && (
            <div style={{ marginBottom: 10, padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B42318', fontSize: 13.5, fontWeight: 600 }}>
              ⚠️ {saveBlockedMsg}
            </div>
          )}
          <div className="sv-savebar">
            <button onClick={handleSave} disabled={saving} className={`sv-save-btn${saved ? ' saved' : ''}`}>
              {saving ? 'Enregistrement...' : saved ? '✓ Semaine enregistrée !' : 'Enregistrer la semaine ' + selectedWeek}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
