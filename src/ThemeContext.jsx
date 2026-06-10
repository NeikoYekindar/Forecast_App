import React, { createContext, useContext, useState, useEffect } from 'react'
import { darkTheme, lightTheme } from './theme'

const ThemeContext = createContext({ theme: darkTheme, toggleTheme: () => {} })

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('appTheme') === 'light' ? lightTheme : darkTheme
    } catch {
      return darkTheme
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme.name)
  }, [theme])

  function toggleTheme() {
    setTheme(prev => {
      const next = prev.name === 'dark' ? lightTheme : darkTheme
      try { localStorage.setItem('appTheme', next.name) } catch {}
      return next
    })
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
