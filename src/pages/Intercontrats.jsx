import { useState, useEffect } from 'react'
import { supabase } from '../supabase'
import FicheItcList, { buildPositionnementStats, FAMILLES_METIER } from '../components/FicheItcList'

const ACCENT = '#0F766E'
const BORDER = '#E5E1DC'
const TITLE_COLOR = '#2B2A28'
const TEXT_SECONDARY = '#6B6A66'

// Même mot de passe que l'espace Admin (voir ADMIN_PASSWORD dans App.js) : à garder en synchro si l'un
// des deux change. Dupliqué ici plutôt qu'importé car cette page n'est pas protégée en amont par
// App.js/Login.jsx comme Admin — le "cadenas" se déverrouille directement sur cette page (demande
// d'Antho : gérer les collaborateurs ITC "à partir de cette page directement, sans passer par Admin").
const ADMIN_PASSWORD = 'go'

// Mot de passe de Céline : même cadenas 🔐 qu'Anthony, mais ce mot de passe-ci ne déverrouille que
// l'affichage du détail (client, contact visé, date, statut) sur chaque fiche -- jamais la gestion
// (ajout/modification/archivage, salaire, notes internes), qui reste réservée au mot de passe d'Anthony
// ci-dessus. Même convention que le reste de l'appli (mot de passe = prénom, insensible à la casse).
const CELINE_PASSWORD = 'celine'

// Même fenêtre que le Challenge ITC (voir ChallengeItc.jsx) : les compteurs par collaborateur
// restent cohérents entre les deux écrans.
const CHALLENGE_START = '2026-11-01'
const CHALLENGE_END = '2026-12-31'

// Habillage v2 (même direction artistique que Ma saisie / Mon dashboard / Prod 2027)
const ITC_CSS = `
  body:has(.itc-v2), .app:has(.itc-v2) { background: #F4F5FA; }
  .itc-v2 { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 8px 20px 34px; max-width: 1600px; margin: 0 auto; }
  .itc-v2 button, .itc-v2 input, .itc-v2 select, .itc-v2 textarea { font-family: inherit; }
  .itc-hero { position: relative; overflow: hidden; border-radius: 26px; padding: 24px 26px; margin-bottom: 18px; color: #fff;
    background: radial-gradient(90% 140% at 100% 0%, #7C3AED 0%, rgba(124,58,237,0) 55%), linear-gradient(135deg, #111436 0%, #2E2A7A 55%, #534AB7 100%);
    box-shadow: 0 24px 48px -28px rgba(46,42,122,0.8); }
  .itc-hero::after { content: ''; position: absolute; width: 300px; height: 300px; right: -90px; bottom: -170px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,0.14), rgba(255,255,255,0) 70%); pointer-events: none; }
  .itc-hero > * { position: relative; z-index: 1; }
  .itc-eyebrow { font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.65); }
  .itc-title { font-size: 32px; font-weight: 800; letter-spacing: -0.03em; margin-top: 4px; }
  .itc-sub { font-size: 14.5px; color: rgba(255,255,255,0.72); margin-top: 4px; }
  .itc-lock { border: 1px solid rgba(255,255,255,0.22); background: rgba(255,255,255,0.10); color: #fff; border-radius: 999px; padding: 9px 14px; font-size: 14px; font-weight: 800; cursor: pointer; }
  .itc-lock:hover { background: rgba(255,255,255,0.18); }
  .itc-lock.on { background: #fff; color: #0F6E56; border-color: #fff; }
  .itc-pwd { display: flex; gap: 6px; align-items: center; }
  .itc-pwd input { width: 150px; padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.3); background: rgba(255,255,255,0.12); color: #fff; font-size: 14px; outline: none; }
  .itc-pwd input::placeholder { color: rgba(255,255,255,0.6); }
  .itc-pwd button { border: none; background: #fff; color: #534AB7; border-radius: 999px; padding: 9px 14px; font-size: 14px; font-weight: 800; cursor: pointer; }
  .itc-pwd button.x { background: transparent; color: #fff; padding: 9px 8px; }
  .itc-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 20px; }
  .itc-kpi { border-radius: 18px; padding: 14px 16px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); }
  .itc-kpi .l { display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 700; color: rgba(255,255,255,0.78); }
  .itc-kpi .dot { width: 9px; height: 9px; border-radius: 50%; }
  .itc-kpi .v { font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; margin-top: 6px; }
  .itc-kpi .s { font-size: 12.5px; color: rgba(255,255,255,0.62); margin-top: 2px; }
  .itc-error { margin-bottom: 16px; padding: 12px 16px; border-radius: 16px; background: #FEF3F2; border: 1px solid #FECDCA; color: #B42318; font-size: 14px; font-weight: 700; }
  .itc-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; padding: 10px; background: #fff; border: 1px solid #ECEEF4; border-radius: 20px; box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 14px 30px -24px rgba(16,24,40,.25); }
  .itc-primary { border: none; border-radius: 12px; padding: 11px 18px; font-size: 14.5px; font-weight: 800; color: #fff; cursor: pointer; background: linear-gradient(135deg, #6D63D8, #534AB7 55%, #3B3487); box-shadow: 0 10px 20px -10px #534AB7; }
  .itc-ghost { border: 1.5px solid #ECEEF4; background: #fff; border-radius: 12px; padding: 10px 14px; font-size: 14px; font-weight: 700; color: #475467; cursor: pointer; }
  .itc-card { background: #fff; border: 1px solid #ECEEF4; border-radius: 20px; padding: 18px 20px; box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 14px 30px -24px rgba(16,24,40,.25); }
  .itc-modal label { font-size: 13px !important; font-weight: 700; color: #475467 !important; }
  .itc-modal input, .itc-modal select, .itc-modal textarea { border: 1.5px solid #ECEEF4 !important; background: #F8F9FC; border-radius: 12px !important; padding: 10px 12px !important; font-size: 14.5px !important; outline: none; }
  .itc-modal input:focus, .itc-modal select:focus, .itc-modal textarea:focus { border-color: #534AB7 !important; background: #fff; box-shadow: 0 0 0 3px #EEEDFE; }
  @media (max-width: 900px) { .itc-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`

const emptyForm = () => ({ nom: '', prenom: '', nom_famille: '', habite: '', disponibilite: '', fonction: '', famille_metier: '', a_retenir: '', notes_internes: '', salaire: '', statut: 'actif', commentaire_indispo: '' })

// Portail public "Intercontrats disponibles (ITC actuel et à venir)" : accessible en un clic depuis
// l'écran de connexion INFRA, sans sélection de prénom ni mot de passe (demande d'Antho — aucune
// friction pour que n'importe quel commercial la consulte). Reprend les mêmes données que l'onglet
// "Fiche ITC" du Challenge ITC (fiche + compteurs de positionnements). Lecture seule par défaut.
//
// Accès privilégié (🔐, réservé à Anthony — même mot de passe que l'espace Admin) : un petit cadenas
// discret en haut de la page déverrouille, sur cette même page, un mode gestion complet des
// collaborateurs ITC (ajout, modification de toute la fiche y compris salaire/notes internes,
// archivage/réactivation) — ce qui remplace entièrement l'ancienne liste "Collaborateurs ITC" de
// l'espace Admin (jugée peu pratique, supprimée de cet écran). Tant que ce n'est pas déverrouillé, la
// page ne charge jamais salaire/notes_internes : seules les colonnes déjà publiques sont en mémoire.
//
// Par défaut (personne n'a tapé de mot de passe) → FicheItcList affiche les compteurs de push/besoins
// mais jamais le détail dépliable (client, contact visé, date, statut), commercialement sensible.
// Céline tape son propre mot de passe sur ce même cadenas 🔐 (voir CELINE_PASSWORD ci-dessus) : elle
// n'a pas de carte ni de connexion dédiée, elle vient sur cette page comme tout le monde et débloque
// juste le détail, en lecture seule -- jamais la gestion, qui reste au mot de passe d'Anthony.
export default function Intercontrats() {
  const [collaborateurs, setCollaborateurs] = useState([])
  const [positionnementStats, setPositionnementStats] = useState(new Map())
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [editUnlocked, setEditUnlocked] = useState(false)
  // Détail dépliable (client, contact visé, date, statut) débloqué -- vrai aussi quand editUnlocked
  // l'est (Anthony voit forcément le détail), mais peut être vrai seul (Céline : détail sans gestion).
  const [detailUnlocked, setDetailUnlocked] = useState(false)
  const [pwdPromptOpen, setPwdPromptOpen] = useState(false)
  const [pwdInput, setPwdInput] = useState('')
  const [pwdError, setPwdError] = useState(false)

  const [itcAnciens, setItcAnciens] = useState([])
  const [showAnciens, setShowAnciens] = useState(false)

  // Fiche en cours d'édition dans la modale "✎ Gérer" (objet complet venant de la base), ou un objet
  // { id: null, ... } pour une création. null = modale fermée.
  const [managingCard, setManagingCard] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [manageSaving, setManageSaving] = useState(false)
  const [manageMsg, setManageMsg] = useState('')

  // Requête "publique" : jamais salaire/notes_internes, c'est celle qui tourne par défaut pour tout le
  // monde (y compris Anthony tant qu'il n'a pas déverrouillé). On récupère aussi les "retenu"/
  // "arret_maladie" (provisoirement indisponibles) : FicheItcList se charge de les cacher de la liste
  // par défaut et de ne les ressortir qu'à la recherche explicite d'un nom, avec le commentaire d'Anthony.
  // tjm_cible est une colonne calculée côté base (voir la migration SQL) : elle dérive du salaire mais
  // n'expose jamais le salaire lui-même, donc elle peut sortir ici sans rien casser de la confidentialité.
  const loadPublic = async () => {
    const { data, error } = await supabase.from('collaborateurs_itc')
      .select('id, nom, prenom, nom_famille, habite, disponibilite, fonction, a_retenir, statut, commentaire_indispo, famille_metier, tjm_cible')
      .in('statut', ['actif', 'retenu', 'arret_maladie']).order('nom')
    if (error) { setLoadError(`Erreur de chargement : ${error.message}`); return }
    setCollaborateurs(data || [])
  }

  // Requête "privilégiée" : tous les champs (dont salaire/notes_internes), appelée uniquement après
  // déverrouillage par mot de passe — jamais chargée pour un visiteur public.
  const loadFull = async () => {
    const { data, error } = await supabase.from('collaborateurs_itc').select('*')
      .in('statut', ['actif', 'retenu', 'arret_maladie']).order('nom')
    if (error) { setLoadError(`Erreur de chargement : ${error.message}`); return }
    setCollaborateurs(data || [])
  }

  const loadAnciens = async () => {
    const { data } = await supabase.from('collaborateurs_itc').select('*').eq('statut', 'ancien').order('nom')
    setItcAnciens(data || [])
  }

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setLoadError('')
      const [, { data: pos, error: posErr }, { data: iaRows }] = await Promise.all([
        loadPublic(),
        // Pour les compteurs "push / besoin / présenté" par collaborateur, et le détail (client, contact
        // visé, date, statut) affiché au dépli de chaque carte, sur la fenêtre du challenge.
        supabase.from('positionnements').select('id, collaborateur_itc, type_positionnement, statut, ia_id, client, nom, prenom, fonction, date_push')
          .gte('date_push', CHALLENGE_START).lte('date_push', CHALLENGE_END),
        supabase.from('ia').select('id, entite'),
      ])
      if (posErr) setLoadError(`Erreur de chargement : ${posErr.message}`)
      // On exclut l'entité de Sandra (SOL (AS), challenge étanche réservé à l'équipe INFRA d'Anthony) —
      // même principe que ChallengeItc.jsx.
      const sandraIds = new Set((iaRows || []).filter(i => i.entite === 'sandra').map(i => i.id))
      setPositionnementStats(buildPositionnementStats((pos || []).filter(p => !sandraIds.has(p.ia_id))))
      setLoading(false)
    }
    load()
  }, [])

  const tryUnlock = async () => {
    if (pwdInput === ADMIN_PASSWORD) {
      setPwdPromptOpen(false); setPwdInput(''); setPwdError(false)
      setEditUnlocked(true)
      setDetailUnlocked(true)
      await loadFull()
      return
    }
    if (pwdInput.toLowerCase() === CELINE_PASSWORD) {
      setPwdPromptOpen(false); setPwdInput(''); setPwdError(false)
      setDetailUnlocked(true)
      return
    }
    setPwdError(true)
  }

  const lock = async () => {
    const wasEditing = editUnlocked
    setEditUnlocked(false)
    setDetailUnlocked(false)
    setShowAnciens(false)
    setManagingCard(null)
    // On repasse sur la requête publique pour purger salaire/notes_internes de la mémoire du navigateur
    // -- uniquement si on avait chargé la version complète (mot de passe d'Anthony). Le mot de passe de
    // Céline ne charge jamais ces champs, donc rien à purger dans son cas.
    if (wasEditing) await loadPublic()
  }

  // Classe/reclasse la famille de métier en un clic depuis la grille (même principe que le Dashboard du
  // Challenge ITC), sans ouvrir la modale complète.
  const updateFamilleMetier = async (id, famille_metier) => {
    const { error } = await supabase.from('collaborateurs_itc').update({ famille_metier: famille_metier || null }).eq('id', id)
    if (error) { setLoadError(`La famille ne s'est pas enregistrée : ${error.message}`); return }
    setCollaborateurs(l => l.map(c => c.id === id ? { ...c, famille_metier } : c))
  }

  // Bouton "✅ Remettre disponible" sur une carte "retenu"/"arret_maladie".
  const updateDisponibilite = async (id, statut) => {
    const { error } = await supabase.from('collaborateurs_itc').update({ statut, commentaire_indispo: null }).eq('id', id)
    if (error) { setLoadError(`La disponibilité ne s'est pas enregistrée : ${error.message}`); return }
    setCollaborateurs(l => l.map(c => c.id === id ? { ...c, statut, commentaire_indispo: null } : c))
  }

  const openManage = (c) => {
    setManagingCard(c)
    setForm({
      nom: c.nom || '', prenom: c.prenom || '', nom_famille: c.nom_famille || '', habite: c.habite || '',
      disponibilite: c.disponibilite || '', fonction: c.fonction || '', famille_metier: c.famille_metier || '', a_retenir: c.a_retenir || '',
      notes_internes: c.notes_internes || '', salaire: c.salaire ?? '',
      statut: ['retenu', 'arret_maladie'].includes(c.statut) ? c.statut : 'actif', commentaire_indispo: c.commentaire_indispo || '',
    })
    setManageMsg('')
  }

  const openAddNew = () => { setManagingCard({ id: null }); setForm(emptyForm()); setManageMsg('') }
  const closeManage = () => { setManagingCard(null); setManageMsg('') }

  const refreshAfterChange = async () => {
    await loadFull()
    if (showAnciens) await loadAnciens()
  }

  const saveManage = async () => {
    if (!form.nom.trim()) return setManageMsg('Nom requis')
    setManageSaving(true)
    const payload = {
      nom: form.nom.trim(),
      prenom: form.prenom.trim() || null,
      nom_famille: form.nom_famille.trim() || null,
      habite: form.habite.trim() || null,
      disponibilite: form.disponibilite.trim() || null,
      fonction: form.fonction.trim() || null,
      famille_metier: form.famille_metier || null,
      a_retenir: form.a_retenir.trim() || null,
      notes_internes: form.notes_internes.trim() || null,
      salaire: form.salaire === '' ? null : Number(form.salaire),
      statut: form.statut,
      // On ne garde le commentaire que si la fiche est bien marquée "retenu" ou "arret_maladie" :
      // repasser en "Disponible" efface le commentaire pour ne pas laisser traîner une raison obsolète.
      commentaire_indispo: (form.statut === 'retenu' || form.statut === 'arret_maladie') ? (form.commentaire_indispo.trim() || null) : null,
    }
    const { error } = managingCard.id
      ? await supabase.from('collaborateurs_itc').update(payload).eq('id', managingCard.id)
      : await supabase.from('collaborateurs_itc').insert(payload)
    if (error) { setManageMsg('Erreur : ' + error.message); setManageSaving(false); return }
    await refreshAfterChange()
    setManageSaving(false)
    closeManage()
  }

  // Archiver : le collaborateur n'est plus en intercontrat / a quitté. Il disparaît de la grille, mais
  // l'historique de ses positionnements passés est conservé (le champ est du texte, pas une clé étrangère).
  const archiveManage = async () => {
    if (!managingCard?.id) return
    await supabase.from('collaborateurs_itc').update({ statut: 'ancien' }).eq('id', managingCard.id)
    await refreshAfterChange()
    closeManage()
  }

  const reactivateAncien = async (id) => {
    await supabase.from('collaborateurs_itc').update({ statut: 'actif' }).eq('id', id)
    await loadFull()
    await loadAnciens()
  }

  const removeAncien = async (id) => {
    if (!window.confirm('Supprimer définitivement ce collaborateur ? Cette action est irréversible.')) return
    await supabase.from('collaborateurs_itc').delete().eq('id', id)
    await loadAnciens()
  }

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center', color: TEXT_SECONDARY }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
      Chargement...
    </div>
  )

  // Chiffres du bandeau
  const dispos = collaborateurs.filter(c => c.statut === 'actif')
  const indispos = collaborateurs.filter(c => c.statut === 'retenu' || c.statut === 'arret_maladie')
  const statsOf = (c) => positionnementStats.get((c.nom || '').trim().toLowerCase())
  const positionnes = dispos.filter(c => (statsOf(c)?.total || 0) > 0).length
  const familles = new Set(dispos.map(c => FAMILLES_METIER.includes(c.famille_metier) ? c.famille_metier : 'Non classé')).size

  return (
    <div className="itc-v2 md-root">
      <style>{ITC_CSS}</style>
      <div className="itc-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="itc-eyebrow">ITC actuel et à venir</div>
            <div className="itc-title">Intercontrats disponibles</div>
            <div className="itc-sub">Collaborateurs disponibles à positionner — fiches tenues à jour par Anthony</div>
          </div>
          {editUnlocked || detailUnlocked ? (
            <button className="itc-lock on" onClick={lock}>🔓 {editUnlocked ? 'Mode édition' : 'Détail activé'} — Verrouiller</button>
          ) : pwdPromptOpen ? (
            <form className="itc-pwd" onSubmit={e => { e.preventDefault(); tryUnlock() }}>
              <input type="password" autoFocus value={pwdInput} onChange={e => { setPwdInput(e.target.value); setPwdError(false) }} placeholder="Mot de passe"
                style={pwdError ? { borderColor: '#FDA29B' } : undefined} />
              <button type="submit">OK</button>
              <button type="button" className="x" onClick={() => { setPwdPromptOpen(false); setPwdInput(''); setPwdError(false) }}>✕</button>
            </form>
          ) : (
            <button className="itc-lock" onClick={() => setPwdPromptOpen(true)} title="Accès gestion">🔐</button>
          )}
        </div>
        {pwdError && <div style={{ fontSize: 13, color: '#FECDCA', fontWeight: 700, marginTop: 8, textAlign: 'right' }}>Mot de passe incorrect.</div>}
        <div className="itc-kpis">
          <div className="itc-kpi"><div className="l"><span className="dot" style={{ background: '#34D399' }} />Disponibles</div><div className="v">{dispos.length}</div><div className="s">dans {familles} famille{familles > 1 ? 's' : ''} de métier</div></div>
          <div className="itc-kpi"><div className="l"><span className="dot" style={{ background: '#60A5FA' }} />Déjà positionnés</div><div className="v">{positionnes}</div><div className="s">push ou besoin sur le challenge</div></div>
          <div className="itc-kpi"><div className="l"><span className="dot" style={{ background: '#F472B6' }} />Jamais positionnés</div><div className="v">{dispos.length - positionnes}</div><div className="s">à pousser en priorité</div></div>
          <div className="itc-kpi"><div className="l"><span className="dot" style={{ background: '#FBBF24' }} />Indisponibles</div><div className="v">{indispos.length}</div><div className="s">retenus ou en arrêt</div></div>
        </div>
      </div>

      {loadError && <div className="itc-error">⚠️ {loadError}</div>}

      {editUnlocked && (
        <div className="itc-toolbar">
          <button className="itc-primary" onClick={openAddNew}>+ Ajouter un collaborateur</button>
          <button className="itc-ghost" onClick={() => { if (!showAnciens) loadAnciens(); setShowAnciens(s => !s) }}>
            🗄️ {showAnciens ? 'Masquer les anciens' : 'Voir les anciens'}{itcAnciens.length > 0 ? ` (${itcAnciens.length})` : ''}
          </button>
        </div>
      )}

      {editUnlocked && showAnciens && (
        <div className="itc-card" style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#0B1023', marginBottom: 10 }}>Collaborateurs archivés {itcAnciens.length > 0 && `(${itcAnciens.length})`}</div>
          {itcAnciens.length === 0 ? (
            <div style={{ fontSize: 14, color: '#667085' }}>Aucun collaborateur archivé pour le moment.</div>
          ) : itcAnciens.map((c, i) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px', borderTop: i === 0 ? 'none' : '1px solid #F2F4F7' }}>
              <span style={{ flex: 1, fontSize: 14.5, fontWeight: 600, color: '#344054' }}>{c.nom}</span>
              <button className="itc-ghost" style={{ padding: '6px 12px', color: '#534AB7', borderColor: '#534AB755' }} onClick={() => reactivateAncien(c.id)}>↩️ Réactiver</button>
              <button onClick={() => removeAncien(c.id)} title="Supprimer définitivement" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, fontSize: 15 }}>🗑️</button>
            </div>
          ))}
        </div>
      )}

      <FicheItcList collaborateurs={collaborateurs} positionnementStats={positionnementStats} allowDetail={detailUnlocked}
        editable={editUnlocked} onFamilleChange={editUnlocked ? updateFamilleMetier : undefined}
        onDisponibiliteChange={editUnlocked ? updateDisponibilite : undefined} onManage={editUnlocked ? openManage : undefined}
        accent={ACCENT} border={BORDER} titleColor={TITLE_COLOR} textSecondary={TEXT_SECONDARY} v2 />

      {managingCard && (
        <div onClick={closeManage} style={{ position: 'fixed', inset: 0, background: 'rgba(16,24,40,0.5)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}>
          <div className="itc-modal" onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 24, padding: 24, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', boxSizing: 'border-box', boxShadow: '0 30px 60px -20px rgba(16,24,40,0.5)' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#0B1023', letterSpacing: '-0.02em', marginBottom: 8 }}>
              {managingCard.id ? `✎ Modifier la fiche — ${form.nom || '...'}` : '+ Ajouter un collaborateur ITC'}
            </div>
            <div style={{ fontSize: 11, color: TEXT_SECONDARY, marginBottom: 10 }}>
              Nom, prénom, fonction et lieu d'habitation sont visibles par tous les commerciaux. Salaire et notes internes restent réservés à cet accès.
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Nom affiché (ce que les commerciaux saisissent) *</label>
                <input type="text" value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} placeholder="ex: Jean Dupont" style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Fonction</label>
                <input type="text" value={form.fonction} onChange={e => setForm(f => ({ ...f, fonction: e.target.value }))} placeholder="ex: Chef de Projet" style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Prénom</label>
                <input type="text" value={form.prenom} onChange={e => setForm(f => ({ ...f, prenom: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Nom de famille</label>
                <input type="text" value={form.nom_famille} onChange={e => setForm(f => ({ ...f, nom_famille: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Lieu d'habitation</label>
                <input type="text" value={form.habite} onChange={e => setForm(f => ({ ...f, habite: e.target.value }))} placeholder="ex: MAUREPAS (78)" style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Disponibilité</label>
                <input type="text" value={form.disponibilite} onChange={e => setForm(f => ({ ...f, disponibilite: e.target.value }))} placeholder="ex: Immédiate" style={{ width: '100%', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Famille de métier</label>
              <select value={form.famille_metier} onChange={e => setForm(f => ({ ...f, famille_metier: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box' }}>
                <option value="">Non classé</option>
                {FAMILLES_METIER.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Disponibilité pour le challenge</label>
              <select value={form.statut} onChange={e => setForm(f => ({ ...f, statut: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box' }}>
                <option value="actif">✅ Disponible (visible par tous dans la liste)</option>
                <option value="retenu">🔶 Retenu sur une mission (caché de la liste, visible si un commercial recherche son nom)</option>
                <option value="arret_maladie">🤒 En arrêt maladie (caché de la liste, visible si un commercial recherche son nom)</option>
              </select>
            </div>
            {(form.statut === 'retenu' || form.statut === 'arret_maladie') && (
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>Commentaire (visible par les commerciaux qui recherchent ce nom)</label>
                <textarea value={form.commentaire_indispo} onChange={e => setForm(f => ({ ...f, commentaire_indispo: e.target.value }))} rows={2}
                  placeholder={form.statut === 'arret_maladie' ? 'ex: Retour prévu le 02/12' : 'ex: Retenu sur mission Renault, démarrage prévu le 15/12'}
                  style={{ width: '100%', fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 8, border: `0.5px solid ${BORDER}`, boxSizing: 'border-box' }} />
              </div>
            )}
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>À retenir (compétences, visible par les commerciaux)</label>
              <textarea value={form.a_retenir} onChange={e => setForm(f => ({ ...f, a_retenir: e.target.value }))} rows={3} style={{ width: '100%', fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 8, border: `0.5px solid ${BORDER}`, boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>🔒 Notes internes (jamais visibles des commerciaux)</label>
              <textarea value={form.notes_internes} onChange={e => setForm(f => ({ ...f, notes_internes: e.target.value }))} rows={2} style={{ width: '100%', fontFamily: 'inherit', fontSize: 13, padding: 8, borderRadius: 8, border: `0.5px solid ${BORDER}`, boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 4 }}>🔒 Salaire (jamais visible des commerciaux)</label>
              <input type="number" value={form.salaire} onChange={e => setForm(f => ({ ...f, salaire: e.target.value }))} placeholder="ex: 45000" style={{ width: '100%', boxSizing: 'border-box' }} />
            </div>

            {manageMsg && (
              <div style={{ fontSize: 12, marginBottom: 10, color: manageMsg.includes('Erreur') ? '#A32D2D' : '#0F6E56', padding: '6px 10px', background: manageMsg.includes('Erreur') ? '#FCEBEB' : '#E1F5EE', borderRadius: 6 }}>
                {manageMsg}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={closeManage}
                style={{ padding: '0 14px', background: 'none', border: `1.5px solid ${BORDER}`, color: TEXT_SECONDARY, borderRadius: 10, fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>
                Annuler
              </button>
              {managingCard.id && managingCard.statut !== 'ancien' && (
                <button onClick={archiveManage} title="N'est plus en intercontrat"
                  style={{ padding: '0 14px', background: 'none', border: '1.5px solid #FDBA74', color: '#B45309', borderRadius: 10, fontSize: 13.5, fontWeight: 600, cursor: 'pointer' }}>
                  🗄️ Archiver
                </button>
              )}
              <button onClick={saveManage} disabled={manageSaving}
                style={{ flex: 1, padding: 13, background: 'linear-gradient(135deg, #6D63D8, #534AB7 55%, #3B3487)', color: '#fff', border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 800, cursor: 'pointer', boxShadow: '0 10px 20px -10px #534AB7' }}>
                {manageSaving ? 'Enregistrement...' : managingCard.id ? 'Enregistrer' : '+ Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
