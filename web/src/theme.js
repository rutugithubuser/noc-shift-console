import { useEffect, useState } from 'react'

// Light / Dark / System. Choice is remembered in this browser (if storage is allowed).
function readChoice() {
  try { return localStorage.getItem('noc-theme') || 'system' } catch { return 'system' }
}

export function useTheme() {
  const [choice, setChoice] = useState(readChoice)

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const mode = choice === 'system' ? (media.matches ? 'dark' : 'light') : choice
      document.documentElement.dataset.theme = mode
    }
    apply()
    try { localStorage.setItem('noc-theme', choice) } catch { /* storage blocked: ignore */ }
    media.addEventListener('change', apply)          // follow the OS when on "system"
    return () => media.removeEventListener('change', apply)
  }, [choice])

  return [choice, setChoice]
}

// Chart colours that read well on both themes
export const CHART = {
  grid: 'rgba(128, 128, 160, 0.18)',
  tick: '#8a8aa3',
  traffic: '#e0a9d0',
  trafficFill: '#c98bb8',
  incident: '#fb7185',
  today: '#e0a9d0',
  yesterday: '#8a8aa3',
}
