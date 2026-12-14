// One place for all calls to the Flask API
export async function getJson(name) {
  const res = await fetch(`/api/${name}`)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error || `Failed to load ${name}`)
  return body
}

// Times come in UTC; the shift team works in India time
export function toIST(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}
