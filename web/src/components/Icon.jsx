// Small inline icons (no icon library needed)
const PATHS = {
  overview: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  incidents: 'M12 2L1 21h22L12 2zm0 4.8L19.5 19h-15L12 6.8zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z',
  map: 'M3 3h4v4H3V3zm7 0h4v4h-4V3zm7 0h4v4h-4V3zM3 10h4v4H3v-4zm7 0h4v4h-4v-4zm7 0h4v4h-4v-4zM3 17h4v4H3v-4zm7 0h4v4h-4v-4zm7 0h4v4h-4v-4z',
  sleeping: 'M12 3a9 9 0 109 9c0-.46-.04-.92-.1-1.36A5.39 5.39 0 0114.4 2.1 9.1 9.1 0 0012 3z',
  pipeline: 'M4 6h16v2H4V6zm0 5h10v2H4v-2zm0 5h16v2H4v-2zm14-5l4 2-4 2v-4z',
  traffic: 'M3 17l6-6 4 4 8-8v4h2V3h-8v2h4l-6 6-4-4-8 8z',
  check: 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z',
  spark: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z',
  arrow: 'M8.6 16.6L13.2 12 8.6 7.4 10 6l6 6-6 6z',
  users: 'M16 11a3 3 0 100-6 3 3 0 000 6zm-8 0a3 3 0 100-6 3 3 0 000 6zm0 2c-2.7 0-8 1.3-8 4v3h16v-3c0-2.7-5.3-4-8-4zm8 0c-.3 0-.7 0-1.1.1 1.2.9 2.1 2 2.1 3.9v3h7v-3c0-2.7-5.3-4-8-4z',
  gauge: 'M12 4a10 10 0 00-8.7 15h17.4A10 10 0 0012 4zm1 11.7a2 2 0 11-2.6-2.6L16 9l-3 6.7z',
}

export default function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
