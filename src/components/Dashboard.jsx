import { useTheme } from '../ThemeContext'

export default function Dashboard({ data }) {
  const { theme: t } = useTheme()
  const d = t.data

  if (!data) return (
    <div style={{ color: t.textMuted, textAlign: 'center', padding: 20 }}>
      No data available...
    </div>
  )

  const stats = [
    { label: 'Temperature',   value: data.temperature?.toFixed(1),      unit: '°C',   color: d.temp     },
    { label: 'Humidity',      value: data.humidity?.toFixed(1),         unit: '%',    color: d.humidity },
    { label: 'Wind Speed',    value: data.wind_speed?.toFixed(1),       unit: 'km/h', color: d.wind     },
    { label: 'Pressure',      value: data.pressure?.toFixed(1),         unit: 'hPa',  color: d.pressure },
    { label: 'Visibility',    value: data.visibility?.toFixed(1),       unit: 'km',   color: d.visibility},
    { label: 'Rain Chance',   value: data.rain_probability?.toFixed(1), unit: '%',    color: d.rain     },
    { label: 'Cloud Cover',   value: data.cloud?.toFixed(1),            unit: '%',    color: d.cloud    },
    { label: 'Precipitation', value: data.precipitation?.toFixed(2),    unit: 'mm',   color: d.precip   },
  ]

  return (
    <div>
      <div style={{
        fontSize: 12, color: t.textSecondary, marginBottom: 10,
        padding: '5px 10px', background: t.bg, borderRadius: 6,
        border: `1px solid ${t.border}`, letterSpacing: 0.3,
      }}>
        {data.condition || '—'}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {stats.map(s => (
          <div key={s.label} style={{
            background: t.bgStat, border: `1px solid ${t.borderLight}`, borderRadius: 8, padding: '12px 16px',
          }}>
            <div style={{ fontSize: 11, color: t.textMuted, textTransform: 'uppercase', letterSpacing: 1 }}>
              {s.label}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: t.textPrimary, marginTop: 4 }}>
              <span style={{ color: s.color }}>{s.value ?? '—'}</span>
              <span style={{ fontSize: 13, color: t.textSecondary, marginLeft: 4 }}>{s.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
