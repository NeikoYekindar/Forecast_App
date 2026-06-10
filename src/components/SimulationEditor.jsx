import { useState } from 'react'
import { useTheme } from '../ThemeContext'

function makeFields(dc) {
  return [
    { key: 'temperature',      label: 'Temperature',   unit: '°C',   color: dc.temp,       min: -10,  max: 60,   step: 0.1  },
    { key: 'humidity',         label: 'Humidity',      unit: '%',    color: dc.humidity,   min: 0,    max: 100,  step: 0.1  },
    { key: 'wind_speed',       label: 'Wind Speed',    unit: 'km/h', color: dc.wind,       min: 0,    max: 300,  step: 0.1  },
    { key: 'wind_direction',   label: 'Wind Dir',      unit: '°',    color: dc.windDir,    min: 0,    max: 359,  step: 1    },
    { key: 'pressure',         label: 'Pressure',      unit: 'hPa',  color: dc.pressure,   min: 870,  max: 1084, step: 0.1  },
    { key: 'precipitation',    label: 'Precipitation', unit: 'mm',   color: dc.precip,     min: 0,    max: 500,  step: 0.01 },
    { key: 'rain_probability', label: 'Rain Chance',   unit: '%',    color: dc.rain,       min: 0,    max: 100,  step: 1    },
    { key: 'visibility',       label: 'Visibility',    unit: 'km',   color: dc.visibility, min: 0,    max: 50,   step: 0.1  },
    { key: 'cloud',            label: 'Cloud Cover',   unit: '%',    color: dc.cloud,      min: 0,    max: 100,  step: 0.1  },
  ]
}

function groupByDate(rows) {
  const groups = {}
  rows.forEach((row, idx) => {
    const date = row.timestamp?.split(' ')[0] ?? 'unknown'
    if (!groups[date]) groups[date] = []
    groups[date].push({ row, idx })
  })
  return groups
}

function fmtDate(d) {
  const p = d.split('-')
  return p.length === 3 ? `${p[2]}/${p[1]}` : d
}

export default function SimulationEditor({ inputRows, onSubmit, onCancel, loading, error }) {
  const { theme: t } = useTheme()
  const EDITABLE_FIELDS = makeFields(t.data)
  const [selectedIdx, setSelectedIdx] = useState(() => Math.max(0, (inputRows?.length ?? 1) - 1))
  const [overrides, setOverrides] = useState({})
  const [showCsv, setShowCsv] = useState(false)

  const grouped = groupByDate(inputRows || [])
  const dates   = Object.keys(grouped)

  const currentRowDate = inputRows?.[selectedIdx]?.timestamp?.split(' ')[0] ?? dates[0]
  const [selectedDate, setSelectedDate] = useState(currentRowDate)

  const currentRow       = inputRows?.[selectedIdx] || {}
  const currentOverrides = overrides[selectedIdx] || {}
  const mergedRow        = { ...currentRow, ...currentOverrides }

  const modifiedCount = Object.values(overrides).filter(o => Object.keys(o).length > 0).length

  function handleChange(field, rawVal) {
    const num = parseFloat(rawVal)
    setOverrides(prev => ({
      ...prev,
      [selectedIdx]: { ...(prev[selectedIdx] || {}), [field]: isNaN(num) ? rawVal : num },
    }))
  }

  function openCsv() {
    setShowCsv(true)
    window.electronAPI?.setUnityVisible?.(false)
  }

  function closeCsv() {
    setShowCsv(false)
    window.electronAPI?.setUnityVisible?.(true)
  }

  function handleSubmit() {
    const modifiedRows = (inputRows || []).map((row, idx) => ({
      ...row,
      ...(overrides[idx] || {}),
    }))
    onSubmit(modifiedRows)
  }

  if (!inputRows?.length) {
    return (
      <div style={{ textAlign: 'center', color: t.textFaint, padding: '20px 0', fontSize: 12 }}>
        No input data available
      </div>
    )
  }

  return (
    <div>
      {showCsv && <CsvPopup rows={inputRows} onClose={closeCsv} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <div style={{ fontSize: 10, color: t.textFaint, letterSpacing: 1 }}>SELECT ROW TO EDIT</div>
        <button
          onClick={openCsv}
          style={{
            fontSize: 10, padding: '2px 8px', borderRadius: 4,
            border: `1px solid ${t.borderLight}`, background: t.bgStat,
            color: t.textMuted, cursor: 'pointer',
          }}
        >
          View CSV
        </button>
      </div>

      {/* Date tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
        {dates.map(date => {
          const hasModified = (grouped[date] || []).some(({ idx }) =>
            overrides[idx] && Object.keys(overrides[idx]).length > 0
          )
          const isActive = date === selectedDate
          return (
            <button
              key={date}
              onClick={() => setSelectedDate(date)}
              style={{
                padding: '4px 10px', borderRadius: 5, cursor: 'pointer',
                border: `1px solid ${isActive ? t.accent : hasModified ? '#fbbf24' : t.borderLight}`,
                background: isActive ? t.bgStat : hasModified ? (t.name === 'dark' ? '#1a1200' : '#fffbeb') : t.bg,
                color: isActive ? t.textPrimary : hasModified ? '#fbbf24' : t.textMuted,
                fontSize: 11, fontWeight: isActive ? 700 : 400, outline: 'none',
              }}
            >
              {fmtDate(date)}
              {hasModified && !isActive && <span style={{ marginLeft: 3, fontSize: 8 }}>✎</span>}
            </button>
          )
        })}
      </div>

      {/* Hour buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
        {(grouped[selectedDate] || []).map(({ row, idx }) => {
          const isSelected = idx === selectedIdx
          const isModified = overrides[idx] && Object.keys(overrides[idx]).length > 0
          const hour = row.timestamp?.split(' ')[1] ?? ''
          return (
            <button
              key={idx}
              onClick={() => setSelectedIdx(idx)}
              title={row.timestamp}
              style={{
                padding: '3px 7px', borderRadius: 4, cursor: 'pointer',
                border: `1px solid ${isSelected ? t.accent : isModified ? '#fbbf24' : t.borderLight}`,
                background: isSelected ? t.accentDark : isModified ? (t.name === 'dark' ? '#1a1200' : '#fffbeb') : t.bg,
                color: isSelected ? '#fff' : isModified ? '#fbbf24' : t.textMuted,
                fontSize: 10, outline: 'none',
              }}
            >
              {hour}
              {isModified && <span style={{ marginLeft: 2, fontSize: 8 }}>✎</span>}
            </button>
          )
        })}
      </div>

      {/* Editing label */}
      <div style={{
        fontSize: 10, color: t.textMuted, marginBottom: 8,
        padding: '4px 8px', background: t.bg, borderRadius: 4,
        border: `1px solid ${t.border}`,
      }}>
        Editing: <span style={{ color: t.textSecondary, fontVariantNumeric: 'tabular-nums' }}>
          {currentRow.timestamp || '—'}
        </span>
      </div>

      {/* Field inputs — 2-column grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {EDITABLE_FIELDS.slice(0, 8).map(f => (
          <FieldInput
            key={f.key}
            field={f}
            value={mergedRow[f.key] ?? ''}
            isModified={currentOverrides[f.key] !== undefined}
            onChange={handleChange}
          />
        ))}
      </div>
      <div style={{ marginTop: 6 }}>
        <FieldInput
          field={EDITABLE_FIELDS[8]}
          value={mergedRow[EDITABLE_FIELDS[8].key] ?? ''}
          isModified={currentOverrides[EDITABLE_FIELDS[8].key] !== undefined}
          onChange={handleChange}
        />
      </div>

      {error && (
        <div style={{
          marginTop: 8, padding: '6px 10px',
          background: t.name === 'dark' ? '#2d1515' : '#fef2f2',
          border: '1px solid #7f1d1d',
          borderRadius: 6, fontSize: 11, color: '#f87171',
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button
          onClick={handleSubmit}
          disabled={loading || modifiedCount === 0}
          style={{
            flex: 1, padding: '9px 0', borderRadius: 6, border: 'none',
            cursor: (loading || modifiedCount === 0) ? 'not-allowed' : 'pointer',
            background: (loading || modifiedCount === 0) ? t.bgStat : t.accentDark,
            color: (loading || modifiedCount === 0) ? t.textMuted : '#fff',
            fontWeight: 700, fontSize: 12,
          }}
        >
          {loading
            ? 'Running Prediction...'
            : modifiedCount === 0
              ? 'Submit Prediction'
              : `Submit (${modifiedCount} row${modifiedCount !== 1 ? 's' : ''} modified)`}
        </button>
        <button
          onClick={onCancel}
          disabled={loading}
          style={{
            padding: '9px 14px', borderRadius: 6, border: `1px solid ${t.borderLight}`,
            background: t.bgStat, color: t.textSecondary,
            cursor: loading ? 'not-allowed' : 'pointer', fontSize: 12,
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

function FieldInput({ field, value, isModified, onChange }) {
  const { theme: t } = useTheme()
  return (
    <div style={{
      background: t.bgStat,
      border: `1px solid ${isModified ? '#78350f' : t.borderLight}`,
      borderRadius: 8, padding: '8px 10px',
    }}>
      <div style={{
        fontSize: 10, textTransform: 'uppercase', letterSpacing: 1,
        color: isModified ? '#fbbf24' : t.textMuted,
        display: 'flex', justifyContent: 'space-between',
      }}>
        <span>{field.label}</span>
        {isModified && <span style={{ fontSize: 9 }}>✎</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
        <input
          type="number"
          value={value}
          min={field.min}
          max={field.max}
          step={field.step}
          onChange={e => onChange(field.key, e.target.value)}
          style={{
            flex: 1, minWidth: 0, background: t.bg,
            border: `1px solid ${isModified ? '#92400e' : t.border}`,
            borderRadius: 4, color: field.color,
            fontSize: 15, fontWeight: 700,
            padding: '2px 6px', outline: 'none', width: '100%',
          }}
        />
        <span style={{ fontSize: 11, color: t.textFaint, flexShrink: 0 }}>{field.unit}</span>
      </div>
    </div>
  )
}

function CsvPopup({ rows, onClose }) {
  const { theme: t } = useTheme()
  if (!rows?.length) return null
  const columns = Object.keys(rows[0]).filter(c => c !== 'airport_name')

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: t.bgCard, border: `1px solid ${t.border}`, borderRadius: 10,
          width: '90vw', maxHeight: '80vh',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '12px 16px', borderBottom: `1px solid ${t.border}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: t.textPrimary }}>
            last.csv
            <span style={{ fontSize: 10, color: t.textFaint, marginLeft: 8 }}>
              {rows.length} rows · {columns.length} columns
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', color: t.textMuted,
              cursor: 'pointer', fontSize: 16, lineHeight: 1,
            }}
          >✕</button>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto', overflowY: 'auto', flex: 1 }}>
          <table style={{
            borderCollapse: 'collapse', fontSize: 11,
            color: t.textSecondary, width: 'max-content', minWidth: '100%',
          }}>
            <thead>
              <tr style={{ position: 'sticky', top: 0, background: t.bgDark, zIndex: 1 }}>
                {columns.map(col => (
                  <th key={col} style={{
                    padding: '6px 10px', textAlign: 'left', whiteSpace: 'nowrap',
                    borderBottom: `1px solid ${t.border}`, color: t.textFaint,
                    fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase',
                  }}>
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? t.bgCard : t.bg }}>
                  {columns.map(col => (
                    <td key={col} style={{
                      padding: '5px 10px', whiteSpace: 'nowrap',
                      borderBottom: `1px solid ${t.border}`,
                      color: col === 'timestamp' ? t.accent : t.textSecondary,
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      {row[col] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
