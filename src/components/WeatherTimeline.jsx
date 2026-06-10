import {
  AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid
} from 'recharts'
import { useTheme } from '../ThemeContext'

function formatHour(timestamp) {
  return new Date(timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function RainIcon({ prob }) {
  if (prob >= 60) return '🌧️'
  if (prob >= 30) return '🌦️'
  return '☀️'
}

function CustomTooltip({ active, payload, label }) {
  const { theme: t } = useTheme()
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  return (
    <div style={{
      background: t.bgStat, border: `1px solid ${t.borderLight}`,
      borderRadius: 8, padding: '10px 14px', fontSize: 12
    }}>
      <div style={{ color: t.textSecondary, marginBottom: 6 }}>{label}</div>
      <div style={{ color: t.data.temp  }}>🌡 {d?.temperature?.toFixed(1)}°C</div>
      <div style={{ color: t.data.rain  }}>🌧 {d?.rain_probability?.toFixed(0)}%</div>
      <div style={{ color: t.data.wind  }}>💨 {d?.wind_speed?.toFixed(1)} km/h</div>
      <div style={{ color: t.textSecondary, marginTop: 4 }}>{d?.condition}</div>
    </div>
  )
}

export default function WeatherTimeline({ forecast, selectedHour, onSelectHour }) {
  const { theme: t } = useTheme()

  if (!forecast?.length) return (
    <div style={{ color: t.textMuted, textAlign: 'center', padding: 20 }}>
      No forecast data available...
    </div>
  )

  const data = forecast.map(f => ({ ...f, hour: formatHour(f.timestamp) }))

  return (
    <div>
      {/* Hour cards */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, marginBottom: 14 }}>
        {data.map((f, i) => {
          const isSelected = selectedHour === i
          return (
            <div
              key={i}
              onClick={() => onSelectHour(i)}
              style={{
                minWidth: 56, padding: '8px 6px', borderRadius: 8,
                background: isSelected ? t.accentDark : t.bgStat,
                border: `1px solid ${isSelected ? t.accent : t.borderLight}`,
                cursor: 'pointer', textAlign: 'center', flexShrink: 0,
                transition: 'all 0.15s',
              }}
            >
              <div style={{ fontSize: 10, color: t.textSecondary }}>{f.hour}</div>
              <div style={{ fontSize: 16, margin: '4px 0' }}>
                <RainIcon prob={f.rain_probability} />
              </div>
              <div style={{ fontSize: 11, color: isSelected ? '#fff' : t.data.temp, fontWeight: 600 }}>
                {f.temperature?.toFixed(0)}°
              </div>
              <div style={{ fontSize: 10, color: isSelected ? '#bfdbfe' : t.data.rain }}>
                {f.rain_probability?.toFixed(0)}%
              </div>
            </div>
          )
        })}
      </div>

      {/* Chart */}
      <div style={{ fontSize: 11, color: t.textMuted, marginBottom: 6 }}>
        TEMPERATURE & RAIN PROBABILITY
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={t.data.temp} stopOpacity={0.3} />
              <stop offset="95%" stopColor={t.data.temp} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={t.data.rain} stopOpacity={0.3} />
              <stop offset="95%" stopColor={t.data.rain} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
          <XAxis dataKey="hour" tick={{ fontSize: 10, fill: t.textMuted }} interval={3} />
          <YAxis tick={{ fontSize: 10, fill: t.textMuted }} />
          <Tooltip content={<CustomTooltip />} />
          <Area type="monotone" dataKey="temperature"      stroke={t.data.temp} fill="url(#tempGrad)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="rain_probability" stroke={t.data.rain} fill="url(#rainGrad)" strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
