// Barème unique des classements commerciaux (semaine, Year to Date, dashboards).
// La signature doit primer : 1 signature = 25 pts, soit autant que 50 présentations ou 250 RDV.
// Calibré sur 2026 : le classement annuel suit l'ordre des signatures (Antoine 27, Karim 20, Nassim 12,
// Laila 9, Sarah 8, Stéphane 8, Virginie 7...). L'ancien barème (0,5 RDV · 1 prez · 2 sign. · 4 dém.)
// plaçait Virginie 3e devant Nassim grâce au seul volume de RDV et de présentations.
export const BAREME = [
  { key: 'signatures',    label: 'Signature',    pts: 25 },
  { key: 'demarrages',    label: 'Démarrage',    pts: 5 },
  { key: 'presentations', label: 'Présentation', pts: 0.5 },
  { key: 'total_rdv',     label: 'RDV',          pts: 0.1 },
]

const fr = (n) => String(n).replace('.', ',')
export const BAREME_TXT = BAREME.map(b => `${b.label} ${fr(b.pts)} pt${b.pts >= 2 ? 's' : ''}`).join(' · ')

// s : objet avec les champs de saisie (signatures, demarrages, presentations, total_rdv)
export const scoreCommercial = (s) => Math.round(BAREME.reduce((a, b) => a + (s[b.key] || 0) * b.pts, 0) * 10) / 10

export const fmtPts = (n) => fr(n % 1 === 0 ? n : n.toFixed(1))
