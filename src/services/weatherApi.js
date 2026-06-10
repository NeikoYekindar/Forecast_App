const BASE_URL = 'http://15.135.202.222:5000'

export async function fetchForecast24h() {
  const res = await fetch(`${BASE_URL}/api/forecast`)
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`)
  return res.json()
}

export async function fetchLatestForecast() {
  const res = await fetch(`${BASE_URL}/api/forecast/latest`)
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`)
  return res.json()
}

export async function fetchStatus() {
  const res = await fetch(`${BASE_URL}/api/status`)
  if (!res.ok) throw new Error(`API status error: ${res.status}`)
  return res.json()
}

export async function fetchForecastHistory() {
  const res = await fetch(`${BASE_URL}/api/forecast/history`)
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`)
  return res.json()
}

export async function fetchForecastRun(runId) {
  const res = await fetch(`${BASE_URL}/api/forecast/history/${runId}`)
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`)
  return res.json()
}

// Returns { rows: [...], count: N } — all rows from last.csv
export async function fetchLatestInputData() {
  const res = await fetch(`${BASE_URL}/api/data/rows`)
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

// Sends modified rows back; server saves as custom_YYYYMMDD_HHMMSS.csv
export async function submitCustomForecast(rows) {
  const res = await fetch(`${BASE_URL}/api/forecast/custom`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows }),
  })
  if (!res.ok) throw new Error(`Custom forecast error: ${res.status}`)
  return res.json()
}

// Map condition string from API → WeatherMode for Unity
export function conditionToWeatherMode(condition = '') {
  const c = condition.toLowerCase()
  if (c.includes('torrential') || c.includes('heavy rain'))  return 'Torrential_rain'
  if (c.includes('moderate rain'))                           return 'Moderate_rain'
  if (c.includes('light rain') || c.includes('drizzle'))    return 'Light_rain'
  if (c.includes('rain') || c.includes('patchy rain'))       return 'No_rain'
  if (c.includes('thunder') || c.includes('storm'))         return 'Heavy_rain'
  if (c.includes('mist') || c.includes('fog'))              return 'Cloudy'
  if (c.includes('cloud') || c.includes('overcast'))        return 'Cloudy'
  if (c.includes('wind'))                                    return 'Windy'
  return 'Day'
}
