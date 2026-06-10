const WS_URL = 'ws://localhost:8080'

class UnitySocketService {
  constructor() {
    this.ws = null
    this.listeners = []
    this.reconnectTimer = null
    this.connected = false
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return

    try {
      this.ws = new WebSocket(WS_URL)

      this.ws.onopen = () => {
        this.connected = true
        console.log('[Unity WS] Connected')
        this.emit('connection', true)
        this.send({ type: 'GET_STATUS' })
      }

      this.ws.onclose = () => {
        this.connected = false
        console.log('[Unity WS] Disconnected — retrying in 3s')
        this.emit('connection', false)
        this.reconnectTimer = setTimeout(() => this.connect(), 3000)
      }

      this.ws.onerror = () => {
        this.connected = false
      }

      this.ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data)
          this.emit('message', data)
        } catch { }
      }
    } catch (err) {
      console.warn('[Unity WS] Could not connect:', err.message)
    }
  }

  disconnect() {
    clearTimeout(this.reconnectTimer)
    this.ws?.close()
  }

  send(payload) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload))
    }
  }

  // Commands
  setTime(hours) { this.send({ type: 'SET_TIME', value: hours }) }
  setTimeMultiplier(value) { this.send({ type: 'SET_TIME_MULTIPLIER', value }) }
  setWeather(mode) { this.send({ type: 'SET_WEATHER', mode }) }
  setCloudWind(windSpeed, cloud, rainChance) { this.send({ type: 'SET_CLOUD_WIND', windSpeed, cloud, rainChance }) }
  toggleRain() { this.send({ type: 'TOGGLE_RAIN' }) }
  getStatus() { this.send({ type: 'GET_STATUS' }) }
  setDirection(direction) {
    this.send({ type: 'SET_DIRECTION', windRotationY: direction })
  }

  // Event system
  on(event, fn) { this.listeners.push({ event, fn }) }
  off(event, fn) { this.listeners = this.listeners.filter(l => !(l.event === event && l.fn === fn)) }
  emit(event, data) { this.listeners.filter(l => l.event === event).forEach(l => l.fn(data)) }
}

export const unitySocket = new UnitySocketService()
