import { useState } from 'react'
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts'
import { useTheme } from '../ThemeContext'

function fmtHour(ts) {
  return new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function windLabel(deg) {
  const dirs = ['N','NE','E','SE','S','SW','W','NW']
  return dirs[Math.round(deg / 45) % 8]
}

function MiniStat({ label, value, unit, color, sub }) {
  const { theme: t } = useTheme()
  return (
    <div style={{ background: t.bgStat, border: `1px solid ${t.borderLight}`, borderRadius: 8, padding: '10px 14px', flex: 1 }}>
      <div style={{ fontSize: 10, color: t.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color, marginTop: 4 }}>
        {value}<span style={{ fontSize: 12, color: t.textMuted, marginLeft: 3 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 10, color: t.textFaint, marginTop: 2 }}>{sub}</div>}
    </div>
  )
}

function StatCard({ label, value, unit, color, sub }) {
  const { theme: t } = useTheme()
  return (
    <div style={{ background: t.bgCard, border: `1px solid ${t.border}`, borderRadius: 10, padding: '16px 20px', flex: 1 }}>
      <div style={{ fontSize: 11, color: t.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color, marginTop: 6 }}>
        {value}<span style={{ fontSize: 14, color: t.textMuted, marginLeft: 4 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 11, color: t.textFaint, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

export default function DashboardPage({ forecast }) {
  const { theme: t } = useTheme()
  const dc = t.data
  const [activeChart, setActiveChart] = useState('overview')

  if (!forecast?.length) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: t.textFaint }}>
      Loading data...
    </div>
  )

  const data = forecast.map(f => ({ ...f, hour: fmtHour(f.timestamp) }))

  const temps       = data.map(d => d.temperature)
  const maxTemp     = Math.max(...temps).toFixed(1)
  const minTemp     = Math.min(...temps).toFixed(1)
  const avgRain     = (data.reduce((s, d) => s + d.rain_probability, 0) / data.length).toFixed(1)
  const maxWind     = Math.max(...data.map(d => d.wind_speed)).toFixed(1)
  const peakRainHour = data.reduce((a, b) => a.rain_probability > b.rain_probability ? a : b)

  const CHARTS = [
    { id: 'overview', label: 'Overview' },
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
    <div style={{ flex: 1, overflowY: 'auto', background: t.bg, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Summary cards */}
      <div style={{ display: 'flex', gap: 12 }}>
        <StatCard label="Max Temperature" value={maxTemp} unit="°C"   color={dc.temp}     sub={`Min: ${minTemp}°C`} />
        <StatCard label="Avg Rain Chance" value={avgRain} unit="%"    color={dc.rain}     sub={`Peak: ${peakRainHour.rain_probability.toFixed(0)}% at ${peakRainHour.hour}`} />
        <StatCard label="Max Wind Speed"  value={maxWind} unit="km/h" color={dc.wind}     sub={`Direction: ${windLabel(data[0].wind_direction)}`} />
        <StatCard label="Avg Humidity"    value={(data.reduce((s,d) => s+d.humidity,0)/data.length).toFixed(0)} unit="%" color={dc.humidity} sub="Next 24 hours" />
      </div>

      {/* Chart selector */}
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

      {/* ── Overview: 2×2 grid ── */}
      {activeChart === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, flex: 1 }}>
          <div style={card}><TempHumidChart data={data} t={t} dc={dc} title={title} tip={tip} compact /></div>
          <div style={card}><RainCloudChart data={data} t={t} dc={dc} title={title} tip={tip} compact /></div>
          <div style={card}><WindChart      data={data} t={t} dc={dc} title={title} tip={tip} compact /></div>
          <div style={card}><PressureChart  data={data} t={t} dc={dc} title={title} tip={tip} compact /></div>
        </div>
      )}

      {/* ── Temperature & Humidity detail ── */}
      {activeChart === 'temp' && (
        <>
          <div style={{ display: 'flex', gap: 10 }}>
            <MiniStat label="Max Temp"     value={maxTemp} unit="°C" color={dc.temp} />
            <MiniStat label="Min Temp"     value={minTemp} unit="°C" color={dc.temp} />
            <MiniStat label="Avg Temp"     value={(data.reduce((s,d)=>s+d.temperature,0)/data.length).toFixed(1)} unit="°C" color={dc.temp} />
            <MiniStat label="Avg Humidity" value={(data.reduce((s,d)=>s+d.humidity,0)/data.length).toFixed(0)} unit="%" color={dc.humidity} />
            <MiniStat label="Max Humidity" value={Math.max(...data.map(d=>d.humidity)).toFixed(0)} unit="%" color={dc.humidity} sub="Peak moisture" />
          </div>
          <div style={card}>
            <TempHumidChart data={data} t={t} dc={dc} title={title} tip={tip} />
          </div>
          <div style={card}>
            <div style={title}>Temperature Distribution (°C)</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: t.textMuted }} domain={['auto', 'auto']} />
                <Tooltip {...tip} />
                <Bar dataKey="temperature" name="Temperature (°C)" radius={[3,3,0,0]}
                  shape={(props) => {
                    const { x, y, width, height, value } = props
                    const fill = value >= 35 ? dc.error : value >= 28 ? dc.temp : value >= 20 ? dc.visibility : dc.humidity
                    return <rect x={x} y={y} width={width} height={height} fill={fill} rx={3} ry={3} />
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* ── Rain & Cloud detail ── */}
      {activeChart === 'rain' && (
        <>
          <div style={{ display: 'flex', gap: 10 }}>
            <MiniStat label="Max Rain Prob"   value={Math.max(...data.map(d=>d.rain_probability)).toFixed(0)} unit="%" color={dc.rain} sub={`at ${peakRainHour.hour}`} />
            <MiniStat label="Avg Rain Prob"   value={avgRain} unit="%" color={dc.rain} />
            <MiniStat label="Total Precip"    value={data.reduce((s,d)=>s+d.precipitation,0).toFixed(1)} unit="mm" color={dc.precip} />
            <MiniStat label="Avg Cloud Cover" value={(data.reduce((s,d)=>s+d.cloud,0)/data.length).toFixed(0)} unit="%" color={dc.cloud} />
            <MiniStat label="Max Cloud Cover" value={Math.max(...data.map(d=>d.cloud)).toFixed(0)} unit="%" color={dc.cloud} sub="Peak overcast" />
          </div>
          <div style={card}>
            <RainCloudChart data={data} t={t} dc={dc} title={title} tip={tip} />
          </div>
          <div style={card}>
            <div style={title}>Hourly Precipitation (mm)</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: t.textMuted }} />
                <Tooltip {...tip} />
                <ReferenceLine y={0.1} stroke={dc.rain} strokeDasharray="3 2" label={{ value: 'trace', fill: dc.rain, fontSize: 9 }} />
                <Bar dataKey="precipitation" name="Precipitation (mm)" fill={dc.precip} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      {/* ── Wind & Precipitation detail ── */}
      {activeChart === 'wind' && (() => {
        const dirCounts = {}
        data.forEach(d => {
          const dir = windLabel(d.wind_direction)
          dirCounts[dir] = (dirCounts[dir] || 0) + 1
        })
        const dirData = ['N','NE','E','SE','S','SW','W','NW'].map(d => ({ dir: d, count: dirCounts[d] || 0 }))
        return (
          <>
            <div style={{ display: 'flex', gap: 10 }}>
              <MiniStat label="Max Wind"       value={maxWind} unit="km/h" color={dc.wind} />
              <MiniStat label="Avg Wind"       value={(data.reduce((s,d)=>s+d.wind_speed,0)/data.length).toFixed(1)} unit="km/h" color={dc.wind} />
              <MiniStat label="Min Wind"       value={Math.min(...data.map(d=>d.wind_speed)).toFixed(1)} unit="km/h" color={dc.wind} />
              <MiniStat label="Total Precip"   value={data.reduce((s,d)=>s+d.precipitation,0).toFixed(1)} unit="mm" color={dc.precip} />
              <MiniStat label="Dom. Direction" value={windLabel(data.reduce((a,b)=>a.wind_speed>b.wind_speed?a:b).wind_direction)} unit="" color={dc.windDir} sub="at peak wind" />
            </div>
            <div style={card}>
              <WindChart data={data} t={t} dc={dc} title={title} tip={tip} />
            </div>
            <div style={card}>
              <div style={title}>Wind Direction Distribution</div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={dirData} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                  <XAxis dataKey="dir" tick={{ fontSize: 11, fill: t.textMuted }} />
                  <YAxis tick={{ fontSize: 11, fill: t.textMuted }} allowDecimals={false} label={{ value: 'hours', angle: -90, position: 'insideLeft', fill: t.textMuted, fontSize: 10 }} />
                  <Tooltip {...tip} formatter={(v) => [`${v} hrs`, 'Count']} />
                  <Bar dataKey="count" name="Hours" fill={dc.wind} radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )
      })()}

      {/* ── Pressure & Visibility detail ── */}
      {activeChart === 'pressure' && (
        <>
          <div style={{ display: 'flex', gap: 10 }}>
            <MiniStat label="Max Pressure"  value={Math.max(...data.map(d=>d.pressure)).toFixed(0)} unit="hPa" color={dc.pressure} />
            <MiniStat label="Min Pressure"  value={Math.min(...data.map(d=>d.pressure)).toFixed(0)} unit="hPa" color={dc.pressure} sub={`Δ ${(Math.max(...data.map(d=>d.pressure))-Math.min(...data.map(d=>d.pressure))).toFixed(1)} hPa`} />
            <MiniStat label="Max Visibility" value={Math.max(...data.map(d=>d.visibility)).toFixed(1)} unit="km" color={dc.visibility} />
            <MiniStat label="Min Visibility" value={Math.min(...data.map(d=>d.visibility)).toFixed(1)} unit="km" color={dc.visibility} sub="Lowest clarity" />
            <MiniStat label="Avg Visibility" value={(data.reduce((s,d)=>s+d.visibility,0)/data.length).toFixed(1)} unit="km" color={dc.visibility} />
          </div>
          <div style={card}>
            <PressureChart data={data} t={t} dc={dc} title={title} tip={tip} />
          </div>
          <div style={card}>
            <div style={title}>Hourly Detail — Pressure & Visibility</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr>
                    {['Time','Pressure (hPa)','Change','Visibility (km)','Wind (km/h)','Condition'].map(h => (
                      <th key={h} style={{
                        textAlign: 'left', padding: '6px 12px',
                        borderBottom: `1px solid ${t.border}`,
                        color: t.textFaint, fontWeight: 500, whiteSpace: 'nowrap', fontSize: 11,
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.map((d, i) => {
                    const prev       = data[i - 1]
                    const delta      = prev ? (d.pressure - prev.pressure).toFixed(1) : null
                    const deltaColor = delta == null ? t.textFaint : delta > 0 ? dc.pressure : delta < 0 ? dc.error : t.textFaint
                    return (
                      <tr key={i} style={{ borderBottom: `1px solid ${t.bg}` }}>
                        <td style={{ padding: '5px 12px', color: t.textSecondary, fontVariantNumeric: 'tabular-nums' }}>{d.hour}</td>
                        <td style={{ padding: '5px 12px', color: dc.pressure, fontVariantNumeric: 'tabular-nums' }}>{d.pressure?.toFixed(1)}</td>
                        <td style={{ padding: '5px 12px', color: deltaColor, fontVariantNumeric: 'tabular-nums' }}>
                          {delta != null ? (delta > 0 ? `+${delta}` : delta) : '—'}
                        </td>
                        <td style={{ padding: '5px 12px', color: dc.visibility, fontVariantNumeric: 'tabular-nums' }}>{d.visibility?.toFixed(1)}</td>
                        <td style={{ padding: '5px 12px', color: dc.wind, fontVariantNumeric: 'tabular-nums' }}>{d.wind_speed?.toFixed(1)}</td>
                        <td style={{ padding: '5px 12px', color: t.textMuted, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.condition}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Hourly condition timeline */}
      <div style={card}>
        <div style={title}>Hourly Weather Conditions</div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
          {data.map((d, i) => (
            <div key={i} style={{
              minWidth: 70, textAlign: 'center', padding: '8px 4px',
              background: t.bg, borderRadius: 8,
              border: `1px solid ${t.border}`, flexShrink: 0,
            }}>
              <div style={{ fontSize: 10, color: t.textMuted }}>{d.hour}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: dc.temp, margin: '4px 0' }}>
                {d.temperature.toFixed(0)}°C
              </div>
              <div style={{ fontSize: 10, color: dc.rain }}>
                {d.rain_probability.toFixed(0)}%
              </div>
              <div style={{
                fontSize: 9, color: t.textFaint, marginTop: 4,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 68,
              }}>
                {d.condition}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function TempHumidChart({ data, t, dc, title, tip, compact }) {
  return (
    <>
      <div style={title}>Temperature (°C) & Humidity (%)</div>
      <ResponsiveContainer width="100%" height={compact ? 180 : 280}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis yAxisId="l" tick={{ fontSize: 11, fill: t.textMuted }} domain={['auto', 'auto']} />
          <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: t.textMuted }} domain={[0, 100]} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Line yAxisId="l" type="monotone" dataKey="temperature" name="Temperature (°C)" stroke={dc.temp}     strokeWidth={2} dot={false} />
          <Line yAxisId="r" type="monotone" dataKey="humidity"    name="Humidity (%)"     stroke={dc.humidity} strokeWidth={2} dot={false} strokeDasharray="5 3" />
        </LineChart>
      </ResponsiveContainer>
    </>
  )
}

function RainCloudChart({ data, t, dc, title, tip, compact }) {
  return (
    <>
      <div style={title}>Rain Probability (%) & Cloud Cover (%)</div>
      <ResponsiveContainer width="100%" height={compact ? 180 : 280}>
        <AreaChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.rain}  stopOpacity={0.3} />
              <stop offset="95%" stopColor={dc.rain}  stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.cloud} stopOpacity={0.2} />
              <stop offset="95%" stopColor={dc.cloud} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis tick={{ fontSize: 11, fill: t.textMuted }} domain={[0, 100]} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <ReferenceLine y={50} stroke={dc.error} strokeDasharray="4 2" label={{ value: 'Rain Threshold', fill: dc.error, fontSize: 10 }} />
          <Area type="monotone" dataKey="cloud"            name="Cloud Cover (%)"     stroke={dc.cloud} fill="url(#cg)" strokeWidth={1.5} dot={false} />
          <Area type="monotone" dataKey="rain_probability" name="Rain Probability (%)" stroke={dc.rain}  fill="url(#rg)" strokeWidth={2}   dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </>
  )
}

function WindChart({ data, t, dc, title, tip, compact }) {
  return (
    <>
      <div style={title}>Wind Speed (km/h) & Precipitation (mm)</div>
      <ResponsiveContainer width="100%" height={compact ? 180 : 280}>
        <AreaChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="dwg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={dc.wind} stopOpacity={0.3} />
              <stop offset="95%" stopColor={dc.wind} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis tick={{ fontSize: 11, fill: t.textMuted }} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Area type="monotone" dataKey="wind_speed"    name="Wind Speed (km/h)"  stroke={dc.wind}   fill="url(#dwg)" strokeWidth={2}   dot={false} />
          <Area type="monotone" dataKey="precipitation" name="Precipitation (mm)" stroke={dc.precip} fill="none"      strokeWidth={1.5} dot={false} strokeDasharray="5 3" />
        </AreaChart>
      </ResponsiveContainer>
    </>
  )
}

function PressureChart({ data, t, dc, title, tip, compact }) {
  return (
    <>
      <div style={title}>Pressure (hPa) & Visibility (km)</div>
      <ResponsiveContainer width="100%" height={compact ? 180 : 280}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 11, fill: t.textMuted }} interval={3} />
          <YAxis yAxisId="l" tick={{ fontSize: 11, fill: t.textMuted }} domain={['auto', 'auto']} />
          <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: t.textMuted }} domain={[0, 'auto']} />
          <Tooltip {...tip} />
          <Legend wrapperStyle={{ fontSize: 12, color: t.textSecondary }} />
          <Line yAxisId="l" type="monotone" dataKey="pressure"   name="Pressure (hPa)"  stroke={dc.pressure}   strokeWidth={2} dot={false} />
          <Line yAxisId="r" type="monotone" dataKey="visibility" name="Visibility (km)"  stroke={dc.visibility} strokeWidth={2} dot={false} strokeDasharray="5 3" />
        </LineChart>
      </ResponsiveContainer>
    </>
  )
}
