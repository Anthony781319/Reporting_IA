import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const PORTALS = [
  { id: 'ia',           icon: '💼', label: "Le Commerce",       desc: 'Accès à ton espace reporting',    bg: '#EEEDFE', color: '#534AB7' },
  { id: 'recrutement',  icon: '👥', label: 'Recrutement',       desc: 'Accès à ton espace recrutement',  bg: '#E1F5EE', color: '#0F6E56' },
  { id: 'manager',      icon: '🎯', label: 'Manager',           desc: 'Accès dashboard & pilotage',      bg: '#FAEEDA', color: '#BA7517' },
  { id: 'prospection',  icon: '🏆', label: 'Prospection du lundi', desc: 'Séance de prospection en direct', bg: '#DCFCE7', color: '#16A34A' },
  { id: 'challenge-itc', icon: '🚀', label: 'Challenge ITC',    desc: '1er nov → 31 déc : positionnements & push ITC', bg: '#FFF7ED', color: '#C2410C' },
  { id: 'intercontrats', icon: '📋', label: 'Intercontrats disponibles', desc: 'ITC actuel et à venir — ouverture directe, sans mot de passe', bg: '#CCFBF1', color: '#0F766E' },
  { id: 'reunion',      icon: '🗓️', label: 'Préparer la réunion', desc: 'Rôles, décisions & synthèse équipe — ouverture directe, sans mot de passe', bg: '#FFE4F3', color: '#9D174D' },
  { id: 'prod-2027',    icon: '📈', label: 'Prod 2027',         desc: 'Effectif 2027 — statuts & historique', bg: '#E0E7FF', color: '#4338CA' },
  { id: 'admin',        icon: '⚙️', label: 'Admin',             desc: "Gestion de l'équipe",              bg: '#F3E8FF', color: '#7C3AED' },
]

const MANAGER_OPTIONS = [
  { id: 'commerce', icon: '📊', label: 'Dashboard Anthony',  desc: 'Commerce + Recrutement réunis',        bg: '#DBEAFE', color: '#2563EB', darkColor: '#1E3A8A' },
  { id: 'romain',   icon: '🎯', label: 'Dashboard Romain',   desc: 'Équipe Luxhana, Virginie, Andrea, Laila', bg: '#FEF3C7', color: '#B45309', darkColor: '#78350F' },
  { id: 'stephane', icon: '📈', label: 'Dashboard Stéphane', desc: 'Équipe Antoine, Nassim, Karim, Sarah',  bg: '#EDE9FE', color: '#6D28D9', darkColor: '#4C1D95' },
  { id: 'contacts', icon: '📇', label: 'Base Contacts',      desc: 'Répertoire clients & prospects',        bg: '#FCE7F3', color: '#BE185D', darkColor: '#831843' },
  { id: 'rh',       icon: '👥', label: 'Dashboard RH',       desc: 'Suivi recrutement & candidats',         bg: '#DCFCE7', color: '#16A34A', darkColor: '#14532D' },
]

const CARD_COLORS = [
  { bg: '#EEEDFE', border: '#534AB7', avatarBg: '#534AB7', avatarText: '#EEEDFE', nameColor: '#3C3489' },
  { bg: '#E1F5EE', border: '#0F6E56', avatarBg: '#0F6E56', avatarText: '#E1F5EE', nameColor: '#085041' },
  { bg: '#FAEEDA', border: '#BA7517', avatarBg: '#BA7517', avatarText: '#FAEEDA', nameColor: '#633806' },
  { bg: '#FBEAF0', border: '#993556', avatarBg: '#993556', avatarText: '#FBEAF0', nameColor: '#72243E' },
  { bg: '#E6F1FB', border: '#185FA5', avatarBg: '#185FA5', avatarText: '#E6F1FB', nameColor: '#0C447C' },
  { bg: '#EAF3DE', border: '#3B6D11', avatarBg: '#3B6D11', avatarText: '#EAF3DE', nameColor: '#27500A' },
  { bg: '#F1EFE8', border: '#5F5E5A', avatarBg: '#5F5E5A', avatarText: '#F1EFE8', nameColor: '#444441' },
]

// Habillage "v2" (fond sombre, cartes en verre dépoli) partagé par la landing INFRA et l'écran Le Commerce
const LP_CSS = `
          .lp-root { min-height: 100vh; position: relative; overflow: hidden; color: #fff; padding: 56px 24px 48px; display: flex; flex-direction: column; align-items: center;
            background: radial-gradient(60% 50% at 85% 0%, rgba(124,58,237,0.55) 0%, rgba(124,58,237,0) 70%), radial-gradient(50% 45% at 0% 100%, rgba(37,99,235,0.35) 0%, rgba(37,99,235,0) 70%), linear-gradient(160deg, #0B0E2A 0%, #17164A 45%, #2E2A7A 100%); }
          .lp-orb { position: absolute; border-radius: 50%; filter: blur(2px); pointer-events: none; }
          .lp-orb.a { width: 420px; height: 420px; right: -140px; top: -160px; background: radial-gradient(circle, rgba(167,139,250,0.35), rgba(167,139,250,0) 70%); animation: lpFloat 12s ease-in-out infinite; }
          .lp-orb.b { width: 360px; height: 360px; left: -120px; bottom: -140px; background: radial-gradient(circle, rgba(96,165,250,0.28), rgba(96,165,250,0) 70%); animation: lpFloat 14s ease-in-out infinite reverse; }
          @keyframes lpFloat { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-18px, 22px); } }
          .lp-head { position: relative; z-index: 1; text-align: center; margin-bottom: 40px; animation: lpIn .5s ease-out both; }
          .lp-badge { display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-radius: 999px; background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.18); font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; backdrop-filter: blur(6px); }
          .lp-badge .dot { width: 8px; height: 8px; border-radius: 50%; background: #34D399; box-shadow: 0 0 0 4px rgba(52,211,153,0.25); }
          .lp-title { font-size: clamp(34px, 5vw, 52px); font-weight: 800; letter-spacing: -0.035em; margin-top: 18px; line-height: 1.05;
            background: linear-gradient(90deg, #FFFFFF 0%, #DDD6FE 60%, #A5B4FC 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
          .lp-sub { font-size: 16px; color: rgba(255,255,255,0.70); margin-top: 12px; font-weight: 500; }
          .lp-grid { position: relative; z-index: 1; width: 100%; max-width: 1040px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
          .lp-card { position: relative; overflow: hidden; display: flex; align-items: center; gap: 16px; padding: 20px 20px; border-radius: 22px; cursor: pointer; text-align: left;
            background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.13); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
            transition: transform .2s ease, background .2s ease, border-color .2s ease, box-shadow .2s ease; animation: lpIn .5s ease-out both; color: #fff; font-family: inherit; }
          .lp-card::before { content: ''; position: absolute; inset: 0; opacity: 0; transition: opacity .2s ease;
            background: radial-gradient(120% 120% at 0% 0%, color-mix(in srgb, var(--c) 45%, transparent), transparent 60%); }
          .lp-card:hover { transform: translateY(-4px); background: rgba(255,255,255,0.11); border-color: color-mix(in srgb, var(--c) 70%, #ffffff); box-shadow: 0 22px 40px -22px var(--c); }
          .lp-card:hover::before { opacity: 1; }
          .lp-card > * { position: relative; }
          .lp-icon { width: 56px; height: 56px; border-radius: 17px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 26px;
            background: linear-gradient(135deg, color-mix(in srgb, var(--c) 80%, #ffffff), var(--c) 50%, color-mix(in srgb, var(--c) 60%, #000000)); box-shadow: 0 12px 22px -10px var(--c), inset 0 1px 0 rgba(255,255,255,0.35); }
          .lp-label { font-size: 17px; font-weight: 800; letter-spacing: -0.015em; line-height: 1.2; }
          .lp-desc { font-size: 13px; color: rgba(255,255,255,0.65); margin-top: 4px; line-height: 1.35; }
          .lp-arrow { margin-left: auto; font-size: 18px; color: rgba(255,255,255,0.35); transition: transform .2s ease, color .2s ease; }
          .lp-card:hover .lp-arrow { color: #fff; transform: translateX(3px); }
          .lp-foot { position: relative; z-index: 1; margin-top: 36px; font-size: 12.5px; color: rgba(255,255,255,0.45); }
          @keyframes lpIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
          @media (max-width: 900px) { .lp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
          @media (max-width: 560px) { .lp-root { padding-top: 36px; } .lp-grid { grid-template-columns: 1fr; } }
          .lp-back { position: absolute; top: 22px; left: 22px; z-index: 2; display: inline-flex; align-items: center; gap: 6px; padding: 9px 16px; border-radius: 999px; cursor: pointer;
            background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); color: rgba(255,255,255,0.85); font-size: 14px; font-weight: 700; font-family: inherit; backdrop-filter: blur(6px); transition: background .15s ease; }
          .lp-back:hover { background: rgba(255,255,255,0.16); color: #fff; }
          .lp-people { position: relative; z-index: 1; width: 100%; max-width: 760px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
          .lp-person { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 22px 10px 18px; border-radius: 22px; cursor: pointer; color: #fff; font-family: inherit;
            background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.13); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
            transition: transform .2s ease, background .2s ease, border-color .2s ease, box-shadow .2s ease; animation: lpIn .5s ease-out both; }
          .lp-person:hover { transform: translateY(-4px); background: rgba(255,255,255,0.11); border-color: color-mix(in srgb, var(--c) 70%, #ffffff); box-shadow: 0 22px 40px -22px var(--c); }
          .lp-person.sel { background: rgba(255,255,255,0.14); border: 1.5px solid color-mix(in srgb, var(--c) 60%, #ffffff); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 35%, transparent), 0 24px 44px -20px var(--c); transform: translateY(-4px); }
          .lp-person.dim { opacity: 0.55; }
          .lp-avatar { width: 58px; height: 58px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 17px; font-weight: 800; letter-spacing: 0.02em; color: #fff;
            background: linear-gradient(135deg, color-mix(in srgb, var(--c) 75%, #ffffff), var(--c) 50%, color-mix(in srgb, var(--c) 60%, #000000)); box-shadow: 0 12px 22px -10px var(--c), inset 0 1px 0 rgba(255,255,255,0.35); }
          .lp-name { font-size: 15.5px; font-weight: 800; letter-spacing: -0.01em; }
          .lp-check { position: absolute; top: 10px; right: 10px; width: 22px; height: 22px; border-radius: 50%; background: #34D399; color: #062; font-size: 13px; font-weight: 900; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 3px rgba(52,211,153,0.3); }
          .lp-panel { position: relative; z-index: 1; width: 100%; max-width: 440px; margin-top: 26px; padding: 18px; border-radius: 22px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); animation: lpIn .35s ease-out both; }
          .lp-panel-label { font-size: 13px; font-weight: 700; color: rgba(255,255,255,0.75); margin-bottom: 8px; }
          .lp-input { width: 100%; box-sizing: border-box; height: 50px; padding: 0 16px; border-radius: 14px; font-size: 15px; font-family: inherit; color: #fff;
            background: rgba(255,255,255,0.08) !important; border: 1.5px solid rgba(255,255,255,0.22) !important; outline: none; transition: border-color .15s ease, box-shadow .15s ease; }
          .lp-input::placeholder { color: rgba(255,255,255,0.45); }
          .lp-input:focus { border-color: color-mix(in srgb, var(--c) 70%, #ffffff) !important; box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 30%, transparent) !important; }
          .lp-submit { width: 100%; height: 52px; margin-top: 12px; border: none; border-radius: 14px; cursor: pointer; color: #fff; font-size: 16px; font-weight: 800; font-family: inherit; letter-spacing: -0.01em;
            background: linear-gradient(135deg, color-mix(in srgb, var(--c) 75%, #ffffff), var(--c) 50%, color-mix(in srgb, var(--c) 65%, #000000)); box-shadow: 0 14px 28px -14px var(--c); transition: transform .1s ease, filter .15s ease; }
          .lp-submit:hover:not(:disabled) { filter: brightness(1.08); }
          .lp-submit:active:not(:disabled) { transform: scale(0.99); }
          .lp-submit:disabled { background: rgba(255,255,255,0.10); color: rgba(255,255,255,0.45); box-shadow: none; cursor: default; }
          .lp-error { margin-top: 10px; padding: 10px 12px; border-radius: 12px; background: rgba(239,68,68,0.15); border: 1px solid rgba(248,113,113,0.4); color: #FECACA; font-size: 13.5px; font-weight: 600; }
          .lp-hint { position: relative; z-index: 1; margin-top: 22px; font-size: 14px; color: rgba(255,255,255,0.55); }
          @media (max-width: 640px) { .lp-people { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          @media (max-width: 420px) { .lp-people { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`

const loginWrap = { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, position: 'relative' }
const labelStyle = { fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 10, fontWeight: 500 }

function BackButton({ onClick }) {
  return (
    <button onClick={onClick} style={{ position: 'absolute', top: 24, left: 24, background: 'none', border: 'none', fontSize: 13, color: 'var(--color-text-muted)', cursor: 'pointer' }}>
      ← Retour
    </button>
  )
}

function Header({ icon, title }) {
  return (
    <div style={{ marginBottom: 32, textAlign: 'center' }}>
      <div style={{ fontSize: 36, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 20, fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>Connecte-toi pour accéder à ton espace</div>
    </div>
  )
}

function PasswordField({ show, value, onChange, onEnter }) {
  if (!show) return null
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={labelStyle}>Mot de passe</div>
      <input type="password" value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => e.key === 'Enter' && onEnter()} placeholder="Entre ton mot de passe" style={{ width: '100%' }} autoFocus />
    </div>
  )
}

function SubmitBtn({ disabled, onClick, color }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ width: '100%', padding: 13, background: disabled ? 'var(--color-bg-secondary)' : (color || '#534AB7'), color: disabled ? 'var(--color-text-muted)' : '#ffffff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: disabled ? 'default' : 'pointer', transition: 'all 0.2s' }}>
      Se connecter
    </button>
  )
}

function ErrorMsg({ msg }) {
  return <div style={{ fontSize: 12, color: '#A32D2D', background: '#FCEBEB', padding: '8px 12px', borderRadius: 8, marginBottom: 12 }}>{msg}</div>
}

function Loader() {
  return <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', padding: 20 }}>Chargement...</div>
}

export default function Login({ onLogin }) {
  const [space] = useState('infra')
  const [portal, setPortal] = useState(null)
  const [iaList, setIaList] = useState([])
  const [selected, setSelected] = useState(null)
  const [password, setPassword] = useState('')
  const [rhPassword, setRhPassword] = useState('')
  const [romainPassword, setRomainPassword] = useState('')
  const [stephanePassword, setStephanePassword] = useState('')
  const [contactsPassword, setContactsPassword] = useState('')
  const [showRH, setShowRH] = useState(false)
  const [showRomain, setShowRomain] = useState(false)
  const [showStephane, setShowStephane] = useState(false)
  const [showContacts, setShowContacts] = useState(false)
  const [error, setError] = useState('')
  const [rhError, setRhError] = useState('')
  const [romainError, setRomainError] = useState('')
  const [stephaneError, setStephaneError] = useState('')
  const [contactsError, setContactsError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (portal === 'ia' || portal === 'prospection' || portal === 'recrutement' || portal === 'challenge-itc') {
      setLoading(true)
      supabase.from('ia').select('*').order('nom').then(({ data }) => {
        setIaList(data || [])
        setLoading(false)
      })
    }
  }, [portal])

  const handleBack = () => {
    setPortal(null)
    setSelected(null)
    setPassword('')
    setRhPassword('')
    setRomainPassword('')
    setContactsPassword('')
    setError('')
    setRhError('')
    setRomainError('')
    setContactsError('')
    setShowRH(false)
    setShowRomain(false)
    setShowContacts(false)
  }

  const handleSubmitIA = () => {
    if (!selected) return setError('Sélectionne ton prénom')
    if (!password) return setError('Entre ton mot de passe')
    const ok = onLogin(selected, password)
    if (!ok) setError('Mot de passe incorrect')
  }

  const handleSubmitProspection = () => {
    if (!selected) return setError('Sélectionne ton prénom')
    if (!password) return setError('Entre ton mot de passe')
    const ok = onLogin(selected, password, 'prospection')
    if (!ok) setError('Mot de passe incorrect')
  }

  const handleSubmitChallenge = () => {
    if (!selected) return setError('Sélectionne ton prénom')
    if (selected.id === '__dashboard__') {
      if (!password) return setError('Entre le mot de passe')
      const ok = onLogin({ nom: 'Anthony' }, password, 'challenge-itc-dashboard')
      if (!ok) setError('Mot de passe incorrect')
      return
    }
    onLogin(selected, '', 'challenge-itc')
  }

  const handleSubmitCR = () => {
    if (!selected) return setError('Sélectionne ton prénom')
    if (!password) return setError('Entre ton mot de passe')
    if (selected === 'P1 of the week') {
      const ok = onLogin({ nom: 'P1 of the week' }, password)
      if (!ok) setError('Mot de passe incorrect')
      return
    }
    const ok = onLogin({ nom: selected, type: 'cr' }, password)
    if (!ok) setError('Mot de passe incorrect')
  }

  const handleRHLogin = () => {
    if (!rhPassword) return setRhError('Entre le mot de passe RH')
    const ok = onLogin({ nom: 'RH' }, rhPassword, 'manager-rh')
    if (!ok) setRhError('Mot de passe incorrect')
  }

  const handleRomainLogin = async () => {
    if (!romainPassword) return setRomainError('Entre le mot de passe')
    const { data: iaRecord } = await supabase.from('ia').select('*').eq('nom', 'Romain').maybeSingle()
    const ok = onLogin(iaRecord || { nom: 'Romain' }, romainPassword, 'manager-romain')
    if (!ok) setRomainError('Mot de passe incorrect')
  }

  const handleStephaneLogin = async () => {
    if (!stephanePassword) return setStephaneError('Entre le mot de passe')
    const { data: iaRecord } = await supabase.from('ia').select('*').eq('nom', 'Stéphane').maybeSingle()
    const ok = onLogin(iaRecord || { nom: 'Stéphane' }, stephanePassword, 'manager-stephane')
    if (!ok) setStephaneError('Mot de passe incorrect')
  }

  const handleContactsLogin = () => {
    if (!contactsPassword) return setContactsError('Entre le mot de passe')
    const ok = onLogin({ nom: 'Contacts' }, contactsPassword, 'manager-contacts')
    if (!ok) setContactsError('Mot de passe incorrect')
  }

  const handleManagerLogin = async () => {
    if (!password) return setError('Entre ton mot de passe')
    const { data: iaRecord } = await supabase.from('ia').select('*').eq('nom', 'Anthony').maybeSingle()
    const ok = onLogin(iaRecord || { nom: 'Anthony' }, password, 'manager-commerce')
    if (!ok) setError('Mot de passe incorrect')
  }

  const handleAdminLogin = () => {
    if (!password) return setError('Entre ton mot de passe')
    const ok = onLogin({ nom: 'Anthony' }, password, 'admin')
    if (!ok) setError('Mot de passe incorrect')
  }

  // Portail "Prod 2027" : totalement à part (sa propre tuile, son propre écran mot de passe), même
  // mot de passe que Admin.
  const handleProd2027Login = () => {
    if (!password) return setError('Entre ton mot de passe')
    const ok = onLogin({ nom: 'Anthony' }, password, 'prod-2027')
    if (!ok) setError('Mot de passe incorrect')
  }

  if (space === 'infra' && !portal) {
    const openPortal = (p) => p.id === 'intercontrats' ? onLogin({ nom: 'Intercontrats' }, '', 'intercontrats') : p.id === 'reunion' ? onLogin({ nom: 'Réunion' }, '', 'reunion') : setPortal(p.id)
    const hour = new Date().getHours()
    const hello = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
    return (
      <div className="lp-root">
        <style>{LP_CSS}</style>
        <div className="lp-orb a" />
        <div className="lp-orb b" />
        <div className="lp-head">
          <div className="lp-badge"><span className="dot" /> Infra · Reporting IA</div>
          <div className="lp-title">{hello} 👋<br />Quel est ton espace ?</div>
          <div className="lp-sub">Commerce, recrutement, pilotage : tout ton suivi au même endroit.</div>
        </div>
        <div className="lp-grid">
          {PORTALS.map((p, i) => (
            <button key={p.id} className="lp-card" onClick={() => openPortal(p)} style={{ '--c': p.color, animationDelay: (0.05 + i * 0.04) + 's' }}>
              <div className="lp-icon">{p.icon}</div>
              <div style={{ minWidth: 0 }}>
                <div className="lp-label">{p.label}</div>
                <div className="lp-desc">{p.desc}</div>
              </div>
              <span className="lp-arrow">→</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (portal === 'ia') {
    const filteredList = iaList.filter(ia => ia.nom !== 'Anthony' && ia.nom !== 'P1 of the week' && ia.statut !== 'ancien' && ia.type !== 'cr' && ia.entite !== 'sandra')
    const colorOf = (i) => CARD_COLORS[i % CARD_COLORS.length].border
    const selIndex = selected ? filteredList.findIndex(ia => ia.id === selected.id) : -1
    const selColor = selIndex >= 0 ? colorOf(selIndex) : '#534AB7'
    return (
      <div className="lp-root">
        <style>{LP_CSS}</style>
        <div className="lp-orb a" />
        <div className="lp-orb b" />
        <button className="lp-back" onClick={handleBack}>← Retour</button>
        <div className="lp-head" style={{ marginBottom: 32 }}>
          <div className="lp-badge"><span className="dot" /> 💼 Le Commerce</div>
          <div className="lp-title">Qui es-tu ?</div>
          <div className="lp-sub">Choisis ton prénom, puis entre ton mot de passe.</div>
        </div>
        {loading ? <div className="lp-hint">Chargement…</div> : (
          <div className="lp-people">
            {filteredList.map((ia, i) => {
              const isSelected = selected && selected.id === ia.id
              return (
                <button key={ia.id} className={`lp-person${isSelected ? ' sel' : selected ? ' dim' : ''}`} onClick={() => { setSelected(ia); setError('') }}
                  style={{ '--c': colorOf(i), animationDelay: (0.04 + i * 0.03) + 's' }}>
                  {isSelected && <span className="lp-check">✓</span>}
                  <div className="lp-avatar">{ia.nom.slice(0, 2).toUpperCase()}</div>
                  <div className="lp-name">{ia.nom}</div>
                </button>
              )
            })}
          </div>
        )}
        {selected ? (
          <div className="lp-panel" key={selected.id} style={{ '--c': selColor }}>
            <div className="lp-panel-label">Mot de passe de {selected.nom}</div>
            <input className="lp-input" type="password" value={password} autoFocus placeholder="Entre ton mot de passe"
              onChange={e => { setPassword(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && handleSubmitIA()} />
            {error && <div className="lp-error">⚠️ {error}</div>}
            <button className="lp-submit" onClick={handleSubmitIA}>Se connecter →</button>
          </div>
        ) : (!loading && <div className="lp-hint">👆 Clique sur ton prénom pour commencer</div>)}
      </div>
    )
  }

  if (portal === 'challenge-itc') {
    const filteredList = iaList.filter(ia => ia.nom !== 'Anthony' && ia.nom !== 'P1 of the week' && ia.statut !== 'ancien' && ia.type !== 'cr' && ia.entite !== 'sandra')
    const isDashboardSelected = selected && selected.id === '__dashboard__'
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="🚀" title="Challenge ITC" />
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div style={labelStyle}>Je suis...</div>
          {loading ? <Loader /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 16 }}>
              {filteredList.map((ia, i) => {
                const c = CARD_COLORS[i % CARD_COLORS.length]
                const isSelected = selected && selected.id === ia.id
                return (
                  <div key={ia.id} onClick={() => { setSelected(ia); setError('') }}
                    style={{ borderRadius: 12, padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: c.bg, border: '1.5px solid ' + (isSelected ? c.border : c.bg), outline: isSelected ? '2.5px solid ' + c.border : 'none', transition: 'all 0.15s' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: c.avatarBg, color: c.avatarText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>
                      {ia.nom.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: c.nameColor, textAlign: 'center', lineHeight: 1.2 }}>{ia.nom}</div>
                  </div>
                )
              })}
              <div key="__dashboard__" onClick={() => { setSelected({ id: '__dashboard__', nom: 'Dashboard' }); setError('') }}
                style={{ borderRadius: 12, padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: '#F3E8FF', border: '1.5px solid ' + (isDashboardSelected ? '#7C3AED' : '#F3E8FF'), outline: isDashboardSelected ? '2.5px solid #7C3AED' : 'none', transition: 'all 0.15s' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#7C3AED', color: '#F3E8FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                  🔐
                </div>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#7C3AED', textAlign: 'center', lineHeight: 1.2 }}>Dashboard</div>
              </div>
            </div>
          )}
          <PasswordField show={isDashboardSelected} value={password} onChange={v => { setPassword(v); setError('') }} onEnter={handleSubmitChallenge} />
          {error && <ErrorMsg msg={error} />}
          <SubmitBtn disabled={!selected} onClick={handleSubmitChallenge}
            color={isDashboardSelected ? '#7C3AED' : selected ? CARD_COLORS[filteredList.findIndex(ia => ia.id === (selected && selected.id)) % CARD_COLORS.length]?.border : undefined} />
        </div>
      </div>
    )
  }

  if (portal === 'prospection') {
    const filteredList = iaList.filter(ia => ia.nom !== 'Anthony' && ia.nom !== 'P1 of the week' && ia.statut !== 'ancien' && ia.type !== 'cr' && ia.entite !== 'sandra')
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="🏆" title="Prospection du lundi" />
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div style={labelStyle}>Je suis...</div>
          {loading ? <Loader /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 16 }}>
              {filteredList.map((ia, i) => {
                const c = CARD_COLORS[i % CARD_COLORS.length]
                const isSelected = selected && selected.id === ia.id
                return (
                  <div key={ia.id} onClick={() => { setSelected(ia); setError('') }}
                    style={{ borderRadius: 12, padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: c.bg, border: '1.5px solid ' + (isSelected ? c.border : c.bg), outline: isSelected ? '2.5px solid ' + c.border : 'none', transition: 'all 0.15s' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: c.avatarBg, color: c.avatarText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>
                      {ia.nom.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: c.nameColor, textAlign: 'center', lineHeight: 1.2 }}>{ia.nom}</div>
                  </div>
                )
              })}
            </div>
          )}
          <PasswordField show={!!selected} value={password} onChange={v => { setPassword(v); setError('') }} onEnter={handleSubmitProspection} />
          {error && <ErrorMsg msg={error} />}
          <SubmitBtn disabled={!selected} onClick={handleSubmitProspection} color={selected ? CARD_COLORS[filteredList.findIndex(ia => ia.id === (selected && selected.id)) % CARD_COLORS.length].border : undefined} />
        </div>
      </div>
    )
  }

  if (portal === 'recrutement') {
    const crList = iaList.filter(ia => ia.type === 'cr' && ia.statut !== 'ancien' && ia.entite !== 'sandra').map(ia => ia.nom)
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="👥" title="Recrutement" />
        <div style={{ width: '100%', maxWidth: 640 }}>
          <div style={labelStyle}>Je suis...</div>
          {loading ? <Loader /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10, marginBottom: 16 }}>
              {crList.map((cr, i) => {
                const c = CARD_COLORS[i % CARD_COLORS.length]
                const isSelected = selected === cr
                return (
                  <div key={cr} onClick={() => { setSelected(cr); setError('') }}
                    style={{ borderRadius: 12, padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: c.bg, border: '1.5px solid ' + (isSelected ? c.border : c.bg), outline: isSelected ? '2.5px solid ' + c.border : 'none', transition: 'all 0.15s' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: c.avatarBg, color: c.avatarText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>
                      {cr.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 500, color: c.nameColor, textAlign: 'center', lineHeight: 1.2 }}>{cr}</div>
                  </div>
                )
              })}
              <div onClick={() => { setSelected('P1 of the week'); setError('') }}
                style={{ borderRadius: 12, padding: '16px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer', background: '#F1EFE8', border: '1.5px solid ' + (selected === 'P1 of the week' ? '#5F5E5A' : '#F1EFE8'), outline: selected === 'P1 of the week' ? '2.5px solid #5F5E5A' : 'none', transition: 'all 0.15s' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#5F5E5A', color: '#F1EFE8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>P1</div>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#444441', textAlign: 'center', lineHeight: 1.2 }}>P1 of the week</div>
              </div>
            </div>
          )}
          <PasswordField show={!!selected} value={password} onChange={v => { setPassword(v); setError('') }} onEnter={handleSubmitCR} />
          {error && <ErrorMsg msg={error} />}
          <SubmitBtn disabled={!selected} onClick={handleSubmitCR} />
        </div>
      </div>
    )
  }

  if (portal === 'manager') {
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="🎯" title="Manager" />
        <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {MANAGER_OPTIONS.map(opt => {
            const isSelected = opt.id === 'commerce' ? (selected === 'commerce') : opt.id === 'romain' ? showRomain : opt.id === 'stephane' ? showStephane : opt.id === 'contacts' ? showContacts : opt.id === 'rh' ? showRH : false
            return (
              <div key={opt.id}>
                <div
                  onClick={() => {
                    if (opt.id === 'commerce') { setSelected('commerce'); setShowRH(false); setShowRomain(false); setShowStephane(false); setShowContacts(false); setError('') }
                    else if (opt.id === 'romain') { setShowRomain(true); setShowRH(false); setShowStephane(false); setShowContacts(false); setSelected(null); setRomainError('') }
                    else if (opt.id === 'stephane') { setShowStephane(true); setShowRH(false); setShowRomain(false); setShowContacts(false); setSelected(null); setStephaneError('') }
                    else if (opt.id === 'contacts') { setShowContacts(true); setShowRH(false); setShowRomain(false); setShowStephane(false); setSelected(null); setContactsError('') }
                    else { setShowRH(true); setShowRomain(false); setShowStephane(false); setShowContacts(false); setSelected(null); setRhError('') }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px', borderRadius: 14, cursor: 'pointer', background: opt.bg, border: '2px solid ' + (isSelected ? opt.color : opt.color + '40'), transition: 'all 0.15s' }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: opt.bg, border: '1.5px solid ' + opt.color + '50', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
                    {opt.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: isSelected ? opt.darkColor : 'var(--color-text)' }}>{opt.label}</div>
                    <div style={{ fontSize: 12, color: isSelected ? opt.color : 'var(--color-text-muted)', marginTop: 2 }}>{opt.desc}</div>
                  </div>
                  <div style={{ marginLeft: 'auto', color: isSelected ? opt.color : 'var(--color-text-muted)', fontSize: 18 }}>›</div>
                </div>

                {opt.id === 'commerce' && isSelected && (
                  <div style={{ marginTop: 10 }}>
                    <div style={labelStyle}>Mot de passe</div>
                    <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && handleManagerLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
                    {error && <ErrorMsg msg={error} />}
                    <button onClick={handleManagerLogin} style={{ width: '100%', padding: 13, background: opt.color, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
                      Se connecter
                    </button>
                  </div>
                )}

                {opt.id === 'romain' && isSelected && (
                  <div style={{ marginTop: 10 }}>
                    <div style={labelStyle}>Mot de passe</div>
                    <input type="password" value={romainPassword} onChange={e => { setRomainPassword(e.target.value); setRomainError('') }} onKeyDown={e => e.key === 'Enter' && handleRomainLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
                    {romainError && <ErrorMsg msg={romainError} />}
                    <button onClick={handleRomainLogin} style={{ width: '100%', padding: 13, background: opt.color, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
                      Se connecter
                    </button>
                  </div>
                )}

                {opt.id === 'stephane' && isSelected && (
                  <div style={{ marginTop: 10 }}>
                    <div style={labelStyle}>Mot de passe</div>
                    <input type="password" value={stephanePassword} onChange={e => { setStephanePassword(e.target.value); setStephaneError('') }} onKeyDown={e => e.key === 'Enter' && handleStephaneLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
                    {stephaneError && <ErrorMsg msg={stephaneError} />}
                    <button onClick={handleStephaneLogin} style={{ width: '100%', padding: 13, background: opt.color, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
                      Se connecter
                    </button>
                  </div>
                )}

                {opt.id === 'contacts' && isSelected && (
                  <div style={{ marginTop: 10 }}>
                    <div style={labelStyle}>Mot de passe</div>
                    <input type="password" value={contactsPassword} onChange={e => { setContactsPassword(e.target.value); setContactsError('') }} onKeyDown={e => e.key === 'Enter' && handleContactsLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
                    {contactsError && <ErrorMsg msg={contactsError} />}
                    <button onClick={handleContactsLogin} style={{ width: '100%', padding: 13, background: opt.color, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
                      Se connecter
                    </button>
                  </div>
                )}

                {opt.id === 'rh' && isSelected && (
                  <div style={{ marginTop: 10 }}>
                    <div style={labelStyle}>Mot de passe</div>
                    <input type="password" value={rhPassword} onChange={e => { setRhPassword(e.target.value); setRhError('') }} onKeyDown={e => e.key === 'Enter' && handleRHLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
                    {rhError && <ErrorMsg msg={rhError} />}
                    <button onClick={handleRHLogin} style={{ width: '100%', padding: 13, background: opt.color, color: opt.bg, border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
                      Se connecter
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (portal === 'admin') {
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="⚙️" title="Admin" />
        <div style={{ width: '100%', maxWidth: 360 }}>
          <div style={labelStyle}>Mot de passe</div>
          <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && handleAdminLogin()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
          {error && <ErrorMsg msg={error} />}
          <button onClick={handleAdminLogin} style={{ width: '100%', padding: 13, background: '#7C3AED', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
            Se connecter
          </button>
        </div>
      </div>
    )
  }

  if (portal === 'prod-2027') {
    return (
      <div style={loginWrap}>
        <BackButton onClick={handleBack} />
        <Header icon="📈" title="Prod 2027" />
        <div style={{ width: '100%', maxWidth: 360 }}>
          <div style={labelStyle}>Mot de passe</div>
          <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError('') }} onKeyDown={e => e.key === 'Enter' && handleProd2027Login()} placeholder="Entre ton mot de passe" style={{ width: '100%', marginBottom: 8, boxSizing: 'border-box' }} autoFocus />
          {error && <ErrorMsg msg={error} />}
          <button onClick={handleProd2027Login} style={{ width: '100%', padding: 13, background: '#4338CA', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
            Se connecter
          </button>
        </div>
      </div>
    )
  }

  return null
}
