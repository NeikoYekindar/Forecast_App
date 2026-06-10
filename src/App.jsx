import { useEffect, useState, useCallback, useRef } from 'react'
import NavBar from './components/NavBar'
import Dashboard from './components/Dashboard'
import SimulationEditor from './components/SimulationEditor'
import WeatherTimeline from './components/WeatherTimeline'
import DashboardPage from './pages/DashboardPage'
import HistoryPage from './pages/HistoryPage'
import { fetchForecast24h, fetchLatestInputData, submitCustomForecast } from './services/weatherApi'
import { unitySocket } from './services/unitySocket'
import { conditionToWeatherMode } from './services/weatherApi'
import { useTheme } from './ThemeContext'

const POLL_INTERVAL = 1 * 60 * 1000
const TIME_MULTIPLIER_STEP = 30
const TIME_MULTIPLIER_MIN = 0
const TIME_MULTIPLIER_MAX = 600

export default function App() {
  const { theme: t } = useTheme()
  const [activeScreen, setActiveScreen] = useState('simulation')

  const handleScreenChange = useCallback((screen) => {
    setActiveScreen(screen)
    if (window.electronAPI?.setUnityVisible) {
      window.electronAPI.setUnityVisible(screen === 'simulation')
    }
  }, [])
  const [forecast, setForecast] = useState([])
  const [selectedHour, setSelectedHour] = useState(0)
  const [unityStatus, setUnityStatus] = useState(null)
  const [unityConnected, setUnityConnected] = useState(false)
  const [timeMultiplier, setTimeMultiplier] = useState(null)
  const [apiConnected, setApiConnected] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)

  // Custom simulation state
  const [editMode, setEditMode] = useState(false)
  const [inputData, setInputData] = useState([])
  const [customForecast, setCustomForecast] = useState(null)
  const [customLoading, setCustomLoading] = useState(false)
  const [customError, setCustomError] = useState(null)
  const firstLoadRef      = useRef(true)
  const initializedRef    = useRef(false)
  const unityConnectedRef = useRef(false)

  // Find first forecast step that is in the future (>= now)
  const findNearestRealTimeIndex = useCallback((steps) => {
    if (!steps.length) return 0
    const now = Date.now()
    const idx = steps.findIndex(s => new Date(s.timestamp).getTime() >= now)
    return idx >= 0 ? idx : 0
  }, [])

  const loadForecast = useCallback(async () => {
    try {
      const data = await fetchForecast24h()
      const steps = data.forecast || []
      setForecast(steps)
      setApiConnected(true)
      setLastUpdated(new Date())
      // On first load only: jump to nearest real-time step
      if (firstLoadRef.current && steps.length) {
        firstLoadRef.current = false
        const idx = findNearestRealTimeIndex(steps)
        setSelectedHour(idx)
      }
    } catch {
      setApiConnected(false)
    }
  }, [findNearestRealTimeIndex])

  const findClosestForecastIndex = useCallback((hours, minutes) => {
    if (!forecast.length) return 0
    const targetMinutes = (hours * 60) + minutes
    let bestIndex = 0
    let bestDiff = Number.POSITIVE_INFINITY
    forecast.forEach((step, index) => {
      const date = new Date(step.timestamp)
      const stepMinutes = (date.getHours() * 60) + date.getMinutes()
      const diff = Math.abs(stepMinutes - targetMinutes)
      if (diff < bestDiff) {
        bestDiff = diff
        bestIndex = index
      }
    })
    return bestIndex
  }, [forecast])

  const applyForecastToUnity = useCallback((step, setTime) => {
    if (!step) return
    const mode = conditionToWeatherMode(step.condition)
    unitySocket.setWeather(mode)
    if (setTime) {
      const date = new Date(step.timestamp)
      const hours = date.getHours() + date.getMinutes() / 60
      unitySocket.setTime(hours)
    }
    if (typeof step.wind_speed === 'number' && typeof step.cloud === 'number' && typeof step.rain_probability === 'number') {
      unitySocket.setCloudWind(step.wind_speed, step.cloud, step.rain_probability)
    }
    if (typeof step.wind_direction === 'number') {
      unitySocket.setDirection(step.wind_direction)
    }
  }, [])

  useEffect(() => { unityConnectedRef.current = unityConnected }, [unityConnected])

  useEffect(() => {
    unitySocket.connect()
    const onConnection = (connected) => setUnityConnected(connected)
    const onMessage = (data) => {
      if (data.type === 'STATUS') {
        setUnityStatus(data)
if (typeof data.timeMultiplier === 'number') {
          setTimeMultiplier(data.timeMultiplier)
        }
      }
    }
    unitySocket.on('connection', onConnection)
    unitySocket.on('message', onMessage)
    return () => {
      unitySocket.off('connection', onConnection)
      unitySocket.off('message', onMessage)
      unitySocket.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!unityConnected) return
    setTimeMultiplier(1)
    unitySocket.setTimeMultiplier(1)
    unitySocket.getStatus()
    const timer = setInterval(() => unitySocket.getStatus(), 1000)
    return () => clearInterval(timer)
  }, [unityConnected])

  // One-time init: set Unity clock to nearest real-time forecast step
  useEffect(() => {
    if (!unityConnected || !forecast.length || initializedRef.current) return
    initializedRef.current = true
    const idx = findNearestRealTimeIndex(forecast)
    setSelectedHour(idx)
    applyForecastToUnity(forecast[idx], true)
  }, [unityConnected, forecast, findNearestRealTimeIndex, applyForecastToUnity])

  // Ongoing sync: Unity game time → forecast selection (only AFTER init)
  useEffect(() => {
    if (!unityStatus || !forecast.length || !initializedRef.current) return
    const h = unityStatus.timeHours || 0
    const m = unityStatus.timeMinutes || 0
    const nextIndex = findClosestForecastIndex(h, m)
    if (nextIndex !== selectedHour) {
      setSelectedHour(nextIndex)
      applyForecastToUnity(forecast[nextIndex], false)
    }
  }, [unityStatus, forecast, selectedHour, findClosestForecastIndex, applyForecastToUnity])

  // Push updated weather to Unity whenever forecast OR selectedHour changes
  useEffect(() => {
    if (!forecast.length || !unityConnectedRef.current || !initializedRef.current) return
    applyForecastToUnity(forecast[selectedHour] ?? forecast[0], false)
  }, [forecast, selectedHour, applyForecastToUnity])

  useEffect(() => {
    loadForecast()
    const timer = setInterval(loadForecast, POLL_INTERVAL)
    return () => clearInterval(timer)
  }, [loadForecast])

  const handleSelectHour = useCallback((index) => {
    setSelectedHour(index)
    const step = forecast[index]
    applyForecastToUnity(step, true)
  }, [forecast, applyForecastToUnity])

  const displayForecast = customForecast ?? forecast
  const selectedData = displayForecast[selectedHour] || null
  const timeLabel = unityStatus?.isNight ? 'Night' : 'Day'

  const changeTimeMultiplier = useCallback((delta) => {
    const current = typeof timeMultiplier === 'number' ? timeMultiplier : 0
    const next = Math.min(TIME_MULTIPLIER_MAX, Math.max(TIME_MULTIPLIER_MIN, current + delta))
    setTimeMultiplier(next)
    unitySocket.setTimeMultiplier(next)
    unitySocket.getStatus()
  }, [timeMultiplier])

  const handleOpenEdit = useCallback(async () => {
    setCustomError(null)
    setCustomLoading(true)
    try {
      const result = await fetchLatestInputData()
      setInputData(result.rows || [])
      setEditMode(true)
    } catch (err) {
      setCustomError('Cannot load input data: ' + err.message)
    } finally {
      setCustomLoading(false)
    }
  }, [])

  const handleCancelEdit = useCallback(() => {
    setEditMode(false)
    setCustomError(null)
  }, [])

  const handleSubmitCustom = useCallback(async (editedData) => {
    setCustomLoading(true)
    setCustomError(null)
    try {
      const result = await submitCustomForecast(editedData)
      setCustomForecast(result.forecast || [])
      setEditMode(false)
    } catch (err) {
      setCustomError(err.message)
    } finally {
      setCustomLoading(false)
    }
  }, [])

  const handleResetToStandard = useCallback(() => {
    setCustomForecast(null)
    setEditMode(false)
    setCustomError(null)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: t.bg }}>

      <NavBar
        active={activeScreen}
        onChange={handleScreenChange}
        apiConnected={apiConnected}
        unityConnected={unityConnected}
      />

      {/* ── Dashboard Analytics ────────────────────────── */}
      {activeScreen === 'dashboard' && (
        <DashboardPage forecast={forecast} />
      )}

      {/* ── Simulation 3D ──────────────────────────────── */}
      {activeScreen === 'simulation' && (
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Left panel */}
          <div style={{
            width: 340, minWidth: 300, display: 'flex', flexDirection: 'column',
            background: t.bgCard, borderRight: `1px solid ${t.border}`, overflow: 'hidden',
          }}>
            {lastUpdated && (
              <div style={{
                padding: '6px 20px', borderBottom: `1px solid ${t.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div style={{ fontSize: 10, color: t.textTiny, letterSpacing: 0.5 }}>LAST UPDATE</div>
                <div style={{ fontSize: 10, color: t.textFaint, fontVariantNumeric: 'tabular-nums' }}>
                  {lastUpdated.toLocaleTimeString()}
                </div>
              </div>
            )}

            {unityStatus && (
              <div style={{
                padding: '10px 20px', borderBottom: `1px solid ${t.border}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <div style={{ fontSize: 11, color: t.textMuted }}>GAME TIME</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: t.accent, fontVariantNumeric: 'tabular-nums' }}>
                  {String(unityStatus.timeHours).padStart(2, '0')}:
                  {String(unityStatus.timeMinutes).padStart(2, '0')}
                </div>
                <div style={{ fontSize: 11, color: t.textSecondary }}>{timeLabel}</div>
              </div>
            )}

            {unityStatus && (
              <div style={{ padding: '10px 20px', borderBottom: `1px solid ${t.border}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ fontSize: 11, color: t.textMuted }}>TIME SPEED</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      onClick={() => changeTimeMultiplier(-TIME_MULTIPLIER_STEP)}
                      style={{
                        width: 26, height: 22, borderRadius: 6, border: `1px solid ${t.borderLight}`,
                        background: t.bgInner, color: t.textSecondary, cursor: 'pointer', fontSize: 14,
                      }}
                    >−</button>
                    <div style={{ fontSize: 12, color: t.textPrimary, minWidth: 64, textAlign: 'center' }}>
                      {timeMultiplier != null ? `${timeMultiplier.toFixed(0)}x` : '—'}
                    </div>
                    <button
                      onClick={() => changeTimeMultiplier(TIME_MULTIPLIER_STEP)}
                      style={{
                        width: 26, height: 22, borderRadius: 6, border: `1px solid ${t.borderLight}`,
                        background: t.bgInner, color: t.textSecondary, cursor: 'pointer', fontSize: 14,
                      }}
                    >+</button>
                  </div>
                </div>
              </div>
            )}

            {/* Custom mode banner */}
            {customForecast && !editMode && (
              <div style={{
                padding: '8px 16px', borderBottom: `1px solid ${t.border}`,
                background: t.name === 'dark' ? '#1a1200' : '#fffbeb',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div style={{ fontSize: 11, color: t.data.warning, fontWeight: 700, letterSpacing: 1 }}>
                  CUSTOM SIMULATION
                </div>
                <button
                  onClick={handleResetToStandard}
                  style={{
                    fontSize: 10, padding: '3px 10px', borderRadius: 5,
                    border: '1px solid #78350f',
                    background: t.name === 'dark' ? '#292110' : '#fef3c7',
                    color: t.data.warning, cursor: 'pointer',
                  }}
                >
                  Reset to Standard
                </button>
              </div>
            )}

            <div style={{
              padding: '14px 16px',
              ...(editMode
                ? { flex: 1, overflowY: 'auto' }
                : { borderBottom: `1px solid ${t.border}` }),
            }}>
              {/* Section title row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 10, color: t.textFaint, letterSpacing: 1.5, textTransform: 'uppercase' }}>
                  {editMode ? 'CUSTOM SIMULATION — EDIT INPUT DATA' : 'CURRENT CONDITIONS'}
                </div>
                {!editMode && (
                  <button
                    onClick={handleOpenEdit}
                    disabled={customLoading}
                    style={{
                      fontSize: 10, padding: '3px 10px', borderRadius: 5,
                      border: `1px solid ${t.borderLight}`, background: t.bgStat,
                      color: customLoading ? t.textTiny : t.textSecondary,
                      cursor: customLoading ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {customLoading ? 'Loading...' : 'Edit'}
                  </button>
                )}
              </div>

              {editMode ? (
                <SimulationEditor
                  inputRows={inputData}
                  onSubmit={handleSubmitCustom}
                  onCancel={handleCancelEdit}
                  loading={customLoading}
                  error={customError}
                />
              ) : (
                <Dashboard data={selectedData} />
              )}
            </div>

            {!editMode && (
              <div style={{ flex: 1, padding: '14px 16px', overflowY: 'auto' }}>
                <div style={{ fontSize: 10, color: t.textFaint, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10 }}>
                  24H FORECAST
                </div>
                <WeatherTimeline
                  forecast={displayForecast}
                  selectedHour={selectedHour}
                  onSelectHour={handleSelectHour}
                />
              </div>
            )}
          </div>

          {/* Right: Unity area */}
          <div style={{ flex: 1, background: t.bgDeep, position: 'relative' }}>
            {!unityConnected && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 8,
              }}>
                <div style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: '#ef4444', boxShadow: '0 0 8px #ef4444',
                }} />
                <div style={{ fontSize: 13, color: t.textFaint }}>Waiting for Unity...</div>
                <div style={{ fontSize: 11, color: t.textTiny }}>ws://localhost:8080</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── History ────────────────────────────────────── */}
      {activeScreen === 'history' && (
        <HistoryPage />
      )}

      {/* ── Live Monitor ───────────────────────────────── */}
      {activeScreen === 'live' && (
        <PlaceholderPage icon="⚡" title="Live Monitor" desc="Real-time weather tracking" />
      )}

    </div>
  )
}

function PlaceholderPage({ icon, title, desc }) {
  const { theme: t } = useTheme()
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: t.textFaint, gap: 12 }}>
      <div style={{ fontSize: 56 }}>{icon}</div>
      <div style={{ fontSize: 20, fontWeight: 600, color: t.textMuted }}>{title}</div>
      <div style={{ fontSize: 13 }}>{desc}</div>
      <div style={{ fontSize: 11, color: t.textTiny, marginTop: 4 }}>Coming soon...</div>
    </div>
  )
}
