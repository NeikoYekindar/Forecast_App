import { useTheme } from '../ThemeContext'

const TABS = [
  { id: 'dashboard',  label: 'Dashboard'     },
  { id: 'simulation', label: 'Simulation 3D' },
  { id: 'history',    label: 'History'        },
]

export default function NavBar({ active, onChange, apiConnected, unityConnected }) {
  const { theme: t, toggleTheme } = useTheme()

  return (
    <div style={{
      display: 'flex', alignItems: 'center',
      background: t.bgDark, borderBottom: `1px solid ${t.border}`,
      padding: '0 16px', height: 44, gap: 4, flexShrink: 0,
    }}>
      {/* Logo */}
      <span style={{ fontSize: 13, fontWeight: 700, color: t.accent, marginRight: 16 }}>
        🌦 ArcGIS Weather
      </span>

      {/* Tabs */}
      {TABS.map(tab => (
        <button key={tab.id} onClick={() => onChange(tab.id)} style={{
          background: active === tab.id ? t.border : 'transparent',
          border: 'none',
          borderBottom: `2px solid ${active === tab.id ? t.accent : 'transparent'}`,
          color: active === tab.id ? t.textPrimary : t.textMuted,
          padding: '0 14px', height: '100%', cursor: 'pointer',
          fontSize: 13, fontWeight: active === tab.id ? 600 : 400,
          display: 'flex', alignItems: 'center', gap: 6,
          transition: 'all 0.15s',
        }}>
          {tab.label}
        </button>
      ))}

      {/* Right side */}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
        <StatusDot connected={apiConnected}   label="API" />
        <StatusDot connected={unityConnected} label="Unity" />

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          title={`Switch to ${t.name === 'dark' ? 'light' : 'dark'} theme`}
          style={{
            width: 30, height: 22, borderRadius: 5, cursor: 'pointer',
            border: `1px solid ${t.borderLight}`,
            background: t.bgStat, color: t.textMuted,
            fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {t.name === 'dark' ? '☀' : '◑'}
        </button>
      </div>
    </div>
  )
}

function StatusDot({ connected, label }) {
  const { theme: t } = useTheme()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
      <div style={{
        width: 7, height: 7, borderRadius: '50%',
        background: connected ? '#22c55e' : '#ef4444',
        boxShadow: connected ? '0 0 6px #22c55e' : 'none',
      }} />
      <span style={{ color: connected ? t.textSecondary : t.textFaint }}>{label}</span>
    </div>
  )
}
