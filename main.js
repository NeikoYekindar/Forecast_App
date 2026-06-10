const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { spawn } = require('child_process')

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged
const forceUnity = process.argv.includes('--launch-unity')

const UNITY_EXE = path.join(__dirname, '..', 'unity_build', 'arcgis_project.exe')
const PANEL_X = 340   // width of left dashboard panel
const NAVBAR_H = 70    // height of top navigation bar

let unityProcess = null
let mainWin = null
let unityChildHwnd = null   // HWND of the Unity child window after embedding

function launchUnity() {
  if (isDev && !forceUnity) {
    console.log('[Unity] Dev mode — run Unity Editor manually')
    return
  }

  console.log(`[Unity] Launching: ${UNITY_EXE}`)
  unityProcess = spawn(UNITY_EXE, [], { detached: false })

  unityProcess.on('error', err => console.error('[Unity] Launch error:', err.message))
  unityProcess.on('exit', code => { console.log(`[Unity] Exited: ${code}`); unityProcess = null })

  // After Unity starts, embed its window into Electron
  embedUnityAfterReady()
}

function getElectronHwnd() {
  const buf = mainWin.getNativeWindowHandle()
  // On Windows x64, HWND is 8 bytes
  if (buf.length >= 8) return buf.readBigUInt64LE(0).toString()
  return buf.readUInt32LE(0).toString()
}

function runEmbedPS(parentHwnd, x, y, w, h) {
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32 {
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] public static extern int  GetWindowLong(IntPtr h, int n);
    [DllImport("user32.dll")] public static extern int  SetWindowLong(IntPtr h, int n, int v);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
}
"@
# Poll via Get-Process until Unity main window handle is valid (max 60s)
$hwnd = [IntPtr]::Zero
for ($i = 0; $i -lt 60; $i++) {
    $proc = Get-Process -Name "arcgis_project" -ErrorAction SilentlyContinue
    if ($proc -and $proc.MainWindowHandle -ne 0) {
        $hwnd = [IntPtr]$proc.MainWindowHandle
        Write-Host "Found Unity window handle: $hwnd (after $i s)"
        break
    }
    Write-Host "Waiting... ($i)"
    Start-Sleep -Seconds 1
}
if ($hwnd -eq [IntPtr]::Zero) { Write-Host "NOT FOUND after 60s"; exit 1 }
Start-Sleep -Seconds 2
$parent = [IntPtr][long]${parentHwnd}
$style = [Win32]::GetWindowLong($hwnd, -16)
$style = $style -band (-bnot 0x00C00000) -band (-bnot 0x00040000)
[Win32]::SetWindowLong($hwnd, -16, $style) | Out-Null
[Win32]::SetParent($hwnd, $parent) | Out-Null
[Win32]::MoveWindow($hwnd, ${x}, ${y}, ${w}, ${h}, $true) | Out-Null
Write-Host "Embedded successfully"
`
  const ps = spawn('powershell.exe', ['-ExecutionPolicy', 'Bypass', '-Command', script])
  ps.stdout.on('data', d => {
    const line = d.toString().trim()
    console.log('[PS]', line)
    // Parse and store Unity HWND once embedding succeeds
    const m = line.match(/Found Unity window handle:\s*(\d+)/)
    if (m) { unityChildHwnd = m[1]; console.log('[Unity] Stored HWND:', unityChildHwnd) }
  })
  ps.stderr.on('data', d => console.warn('[PS err]', d.toString().trim()))
}

// Fast resize — uses stored HWND, no polling needed
function runMoveWindowPS(x, y, w, h) {
  if (!unityChildHwnd) { console.warn('[Unity] HWND not stored yet, skipping resize'); return }
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32Move {
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
}
"@
[Win32Move]::MoveWindow([IntPtr][long]${unityChildHwnd}, ${x}, ${y}, ${w}, ${h}, $true) | Out-Null
Write-Host "MoveWindow: x=${x} y=${y} w=${w} h=${h}"
`
  const ps = spawn('powershell.exe', ['-ExecutionPolicy', 'Bypass', '-Command', script])
  ps.stdout.on('data', d => console.log('[PS]', d.toString().trim()))
  ps.stderr.on('data', d => console.warn('[PS err]', d.toString().trim()))
}

function runShowHidePS(visible) {
  if (!unityChildHwnd) { console.warn('[Unity] HWND not yet stored, skipping visibility'); return }
  const sw = visible ? 5 : 0
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32Vis {
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@
[Win32Vis]::ShowWindow([IntPtr][long]${unityChildHwnd}, ${sw}) | Out-Null
Write-Host "ShowWindow(${sw}) done"
`
  const ps = spawn('powershell.exe', ['-ExecutionPolicy', 'Bypass', '-Command', script])
  ps.stdout.on('data', d => console.log('[PS]', d.toString().trim()))
  ps.stderr.on('data', d => console.warn('[PS err]', d.toString().trim()))
}

ipcMain.on('unity-visibility', (_event, visible) => {
  console.log(`[Unity] visibility → ${visible}`)
  runShowHidePS(visible)
})

let resizeTimer = null

function scheduleUnityResize() {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    resizeTimer = null
    if (!mainWin) return
    const b = mainWin.getBounds()
    runMoveWindowPS(PANEL_X, NAVBAR_H, b.width - PANEL_X, b.height - NAVBAR_H)
  }, 150)
}

function embedUnityAfterReady() {
  if (!mainWin) return

  // Small delay to ensure Electron window is fully ready
  setTimeout(() => {
    if (!mainWin) return
    const hwnd = getElectronHwnd()
    const bounds = mainWin.getBounds()
    const w = bounds.width - PANEL_X
    const h = bounds.height - NAVBAR_H
    console.log(`[Unity] Embedding — parent HWND=${hwnd} panel x=${PANEL_X} y=${NAVBAR_H} w=${w} h=${h}`)
    runEmbedPS(hwnd, PANEL_X, NAVBAR_H, w, h)

    // Resize Unity whenever the Electron window changes size/state
    mainWin.on('resize', scheduleUnityResize)
    mainWin.on('maximize', () => setTimeout(scheduleUnityResize, 50))
    mainWin.on('unmaximize', () => setTimeout(scheduleUnityResize, 50))
    mainWin.on('enter-full-screen', () => setTimeout(scheduleUnityResize, 50))
    mainWin.on('leave-full-screen', () => setTimeout(scheduleUnityResize, 50))
    mainWin.on('restore', () => setTimeout(scheduleUnityResize, 50))
  }, 2000)
}

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    title: 'ArcGIS Weather Dashboard',
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    mainWin.loadURL('http://localhost:5173')
  } else {
    mainWin.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }

  mainWin.on('closed', () => { mainWin = null })
}

app.whenReady().then(() => {
  createWindow()
  launchUnity()
})

app.on('window-all-closed', () => {
  if (unityProcess) { unityProcess.kill(); unityProcess = null }
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
