import { useState, useEffect } from 'react'
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import { fetchForecastHistory, fetchForecastRun } from '../services/weatherApi'
import { useTheme } from '../ThemeContext'

function fmtHour(ts) {
  return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function parseRunDateTime(run) {
  let d = null
  const ts = run.created_at || run.timestamp || run.run_time
  if (ts) { d = new Date(ts) }

  if (!d || isNaN(d)) {
    const id = String(run.run_id || run.id || '')
    const mu = id.match(/^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/)
    if (mu) d = new Date(`${mu[1]}-${mu[2]}-${mu[3]}T${mu[4]}:${mu[5]}:${mu[6]}`)
    if (!d || isNaN(d)) {
      const m14 = id.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/)
      if (m14) d = new Date(`${m14[1]}-${m14[2]}-${m14[3]}T${m14[4]}:${m14[5]}:${m14[6]}`)
    }
    if (!d || isNaN(d)) {
      const m8 = id.match(/^(\d{4})(\d{2})(\d{2})$/)
      if (m8) d = new Date(`${m8[1]}-${m8[2]}-${m8[3]}`)
    }
  }

  if (!d || isNaN(d)) return { time: null, date: null }

  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const yy = d.getFullYear()
  return { time: `${hh}:${mm}:${ss}`, date: `${dd}/${mo}/${yy}` }
}

export default function HistoryPage() {
  const { theme: t } = useTheme()
  const dc = t.data
  const [runs, setRuns]               = useState([])
  const [selectedRun, setSelectedRun] = useState(null)
  const [runData, setRunData]         = useState(null)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState(null)
  const [activeChart, setActiveChart] = useState('temp')

  useEffect(() => {
    fetchForecastHistory()
      .then(data => {
        const list = Array.isArray(data) ? data : (data.runs || data.history || [])
        setRuns(list)
        if (list.length > 0) setSelectedRun(list[0])
      })
      .catch(() => setError('Could not load forecast history. Is the API server running?'))
  }, [])

  useEffect(() => {
    if (!selectedRun) return
    setLoading(true)
    setRunData(null)
    const id = selectedRun.run_id || selectedRun.id || selectedRun
    fetchForecastRun(id)
      .then(data => {
        const forecast = Array.isArray(data) ? data : (data.forecast || data.data || [])
        setRunData(forecast.map(f => ({ ...f, hour: fmtHour(f.timestamp) })))
        setLoading(false)
      })
      .catch(() => {
        setError('Could not load run details.')
        setLoading(false)
      })
  }, [selectedRun])

  const CHARTS = [
    { id: 'temp',     label: 'Temperature & Humidity' },
    { id: 'rain',     label: 'Rain & Cloud' },
    { id: 'wind',     label: 'Wind & Precipitation' },
    { id: 'pressure', label: 'Pressure & Visibility' },
  ]

  const card  = { background: t.bgCard, border: `1px solid ${t.border}`, borderRadius: 10, padding: '16px 20px' }
  const title = { fontSize: 11, color: t.textFaint, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 14 }
  const tip   = {
    contentStyle: { background: t.bgStat, border: `1px solid ${t.borderLight}`, borderRadius: 8, fontSize: 12, color: t.textPrimary },
    labelStyle: { color: t.textSecondary },
    itemStyle: { color: t.textPrimary },
  }

  return (
    <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: t.bg }}>

      {/* Left: run list */}
      <div style={{
        width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column',
        background: t.bgDark, borderRight: `1px solid ${t.border}`, overflowY: 'auto',
      }}>
        <div style={{ padding: '16px 16px 10px', borderBottom: `1px solid ${t.border}` }}>
          <div style={{ fontSize: 11, color: t.textFaint, letterSpacing: 1.2, textTransform: 'uppercase' }}>
            Forecast Runs
          </div>
          <div style={{ fontSize: 11, color: t.textTiny, marginTop: 4 }}>
            {runs.length} records
          </div>
        </div>

        {error && (
          <div style={{ padding: 16, color: '#ef4444', fontSize: 12 }}>{error}</div>
        )}

        {runs.length === 0 && !error && (
          <div style={{ padding: 20, color: t.textFaint, fontSize: 12, textAlign: 'center' }}>
            Loading history...
          </div>
        )}

        {runs.map((run, i) => {
          const id    = run.run_id || run.id || run
          const sel   = selectedRun && (selectedRun.run_id || selectedRun.id || selectedRun) === id
          const model = run.model || run.model_type || null
          const { time, date } = parseRunDateTime(run)
          return (
            <div key={id || i} onClick={() => setSelectedRun(run)} style={{
              padding: '12px 16px', cursor: 'pointer',
              background: sel ? t.bgStat : 'transparent',
              borderLeft: `3px solid ${sel ? t.accent : 'transparent'}`,
              borderBottom: `1px solid ${t.bg}`,
              transition: 'all 0.1s',
            }}>
              <div style={{ fontSize: 12, color: sel ? t.textPrimary : t.textSecondary, fontWeight: sel ? 600 : 400 }}>
                Run #{runs.length - i}
                {time && <span style={{ color: t.textMuted, fontWeight: 400, marginLeft: 6 }}>{time}</span>}
              </div>
              <div style={{ fontSize: 10, color: t.textFaint, marginTop: 3 }}>
                {date || String(id)}{model ? ` · ${model}` : ''}
              </div>
            </div>
          )
        })}
      </div>

      {/* Right: run details */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>

        {!selectedRun && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.textTiny }}>
            Select a forecast run from the left panel
          </div>
        )}

        {loading && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.textFaint }}>
            Loading run data...
          </div>
        )}

        {runData && !loading && (
          <>
            <RunSummaryCards data={runData} run={selectedRun} />

            <div style={{ display: 'flex', gap: 8 }}>
              {CHARTS.map(c => (
                <button key={c.id} onClick={() => setActiveChart(c.id)} style={{
                  padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 12,
                  background: activeChart === c.id ? t.accentDark : t.bgStat,
                  color: activeChart === c.id ? '#fff' : t.textMuted,
                  border: `1px solid ${activeChart === c.id ? t.accent : t.borderLight}`,
                }}>
                  {c.label}
                </button>
              ))}
            </div>

            <div style={{ ...card, flex: 1 }}>
              {activeChart === 'temp'     && <TempChart     data={runData} t={t} dc={dc} title={title} tip={tip} />}
              {activeChart === 'rain'     && <RainChart     data={runData} t={t} dc={dc} title={title} tip={tip} />}
              {activeChart === 'wind'     && <WindChart     data={runData} t={t} dc={dc} title={title} tip={tip} />}
              {activeChart === 'pressure' && <PressureChart data={runData} t={t} dc={dc} title={title} tip={tip} />}
            </div>

            {/* Hourly table */}
            <div style={card}>
              <div style={title}>Hourly Detail</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ color: t.textFaint }}>
                      {['Time','Temp °C','Humidity %','Rain %','Wind km/h','Pressure hPa','Visibility km','Condition'].map(h => (
                        <th key={h} style={{
                          textAlign: 'left', padding: '6px 10px',
                          borderBottom: `1px solid ${t.border}`, fontWeight: 500, whiteSpace: 'nowrap',
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {runData.map((d, i) => (
                      <tr key={i} style={{ borderBottom: `1px solid ${t.bg}` }}>
                        <td style={{ padding: '6px 10px', color: t.textSecondary }}>{d.hour}</td>
                        <td style={{ padding: '6px 10px', color: dc.temp     }}>{d.temperature?.toFixed(1)}</td>
                        <td style={{ padding: '6px 10px', color: dc.humidity }}>{d.humidity?.toFixed(0)}</td>
                        <td style={{ padding: '6px 10px', color: dc.rain     }}>{d.rain_probability?.toFixed(0)}</td>
                        <td style={{ padding: '6px 10px', color: dc.wind     }}>{d.wind_speed?.toFixed(1)}</td>
                        <td style={{ padding: '6px 10px', color: dc.pressure }}>{d.pressure?.toFixed(0)}</td>
                        <td style={{ padding: '6px 10px', color: dc.visibility }}>{d.visibility?.toFixed(1)}</td>
                        <td style={{ padding: '6px 10px', color: t.textMuted }}>{d.condition}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function RunSummaryCards({ data, run }) {
  const { theme: t } = useTheme()
  const dc    = t.data
  const temps   = data.map(d => d.temperature)
  const maxTemp = Math.max(...temps).toFixed(1)
  const minTemp = Math.min(...temps).toFixed(1)
  const avgRain = (data.reduce((s, d) => s + d.rain_probability, 0) / data.length).toFixed(1)
  const maxWind = Math.max(...data.map(d => d.wind_speed)).toFixed(1)
  const id      = run?.run_id || run?.id || run

  const cards = [
    { label: 'Max Temp',        value: maxTemp,      unit: '°C',   color: dc.temp,     sub: `Min ${minTemp}°C` },
    { label: 'Avg Rain Chance', value: avgRain,      unit: '%',    color: dc.rain,     sub: '24-hour average' },
    { label: 'Max Wind',        value: maxWind,      unit: 'km/h', color: dc.wind,     sub: 'Peak gust' },
    { label: 'Data Points',     value: data.length,  unit: 'h',    color: dc.pressure, sub: `Run ${String(id).slice(0,8)}` },
  ]

  return (
    <div style={{ display: 'flex', gap: 12 }}>
      {cards.map(c => (
        <div key={c.label} style={{
          background: t.bgCard, border: `1px solid ${t.border}`, borderRadius: 10, padding: '16px 20px', flex: 1,
        }}>
          <div style={{ fontSize: 11, color: t.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>{c.label}</div>
          <div style={{ fontSize: 26, fontWeight: 700, color: c.color, marginTop: 6 }}>
            {c.value}<span style={{ fontSize: 13, color: t.textMuted, marginLeft: 4 }}>{c.unit}</span>
          </div>
          <div style={{ fontSize: 11, color: t.textFaint, marginTop: 4 }}>{c.sub}</div>
        </div>
      ))}
    </div>
  )
}

function TempChart({ data, t, dc, title, tip }) {
  return (
    <>
      <div style={title}>Temperature (°C) & Humidity (%)</div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis yAxisId="l" tick={{ fontSize: 11, fill: t.textMuted }} domain={['auto','auto']} />
          <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: t.textMuted }} domain={[0,100]} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Line yAxisId="l" type="monotone" dataKey="temperature" name="Temperature (°C)" stroke={dc.temp}     strokeWidth={2} dot={false} />
          <Line yAxisId="r" type="monotone" dataKey="humidity"    name="Humidity (%)"     stroke={dc.humidity} strokeWidth={2} dot={false} strokeDasharray="5 3" />
        </LineChart>
      </ResponsiveContainer>
    </>
  )
}

function RainChart({ data, t, dc, title, tip }) {
  return (
    <>
      <div style={title}>Rain Probability (%) & Cloud Cover (%)</div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="hrg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.rain}  stopOpacity={0.3} />
              <stop offset="95%" stopColor={dc.rain}  stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="hcg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.cloud} stopOpacity={0.2} />
              <stop offset="95%" stopColor={dc.cloud} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis tick={{ fontSize: 11, fill: t.textMuted }} domain={[0,100]} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Area type="monotone" dataKey="cloud"            name="Cloud Cover (%)"     stroke={dc.cloud} fill="url(#hcg)" strokeWidth={1.5} dot={false} />
          <Area type="monotone" dataKey="rain_probability" name="Rain Probability (%)" stroke={dc.rain}  fill="url(#hrg)" strokeWidth={2}   dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </>
  )
}

function WindChart({ data, t, dc, title, tip }) {
  return (
    <>
      <div style={title}>Wind Speed (km/h)</div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="hwg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.wind} stopOpacity={0.3} />
              <stop offset="95%" stopColor={dc.wind} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis tick={{ fontSize: 11, fill: t.textMuted }} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Area type="monotone" dataKey="wind_speed"    name="Wind Speed (km/h)"  stroke={dc.wind}   fill="url(#hwg)" strokeWidth={2}   dot={false} />
          <Area type="monotone" dataKey="precipitation" name="Precipitation (mm)" stroke={dc.precip} fill="none"      strokeWidth={1.5} dot={false} strokeDasharray="5 3" />
        </AreaChart>
      </ResponsiveContainer>
    </>
  )
}

function PressureChart({ data, t, dc, title, tip }) {
  return (
    <>
      <div style={title}>Pressure (hPa) & Visibility (km)</div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis yAxisId="l" tick={{ fontSize: 11, fill: t.textMuted }} domain={['auto','auto']} />
          <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: t.textMuted }} domain={[0,'auto']} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Line yAxisId="l" type="monotone" dataKey="pressure"   name="Pressure (hPa)"  stroke={dc.pressure}   strokeWidth={2} dot={false} />
          <Line yAxisId="r" type="monotone" dataKey="visibility" name="Visibility (km)"  stroke={dc.visibility} strokeWidth={2} dot={false} strokeDasharray="5 3" />
        </LineChart>
      </ResponsiveContainer>
    </>
  )
}
