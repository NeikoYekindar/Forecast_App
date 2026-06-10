param(
    [string]$ParentHwnd,
    [int]$X,
    [int]$Y,
    [int]$W,
    [int]$H
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class Win32 {
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] public static extern int  GetWindowLong(IntPtr h, int n);
    [DllImport("user32.dll")] public static extern int  SetWindowLong(IntPtr h, int n, int v);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int w, int hh, bool r);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
"@

# Wait until Unity window appears (max 30s)
$hwnd = [IntPtr]::Zero
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    $hwnd = [Win32]::FindWindow($null, "arcgis_project")
    if ($hwnd -ne [IntPtr]::Zero) { break }
}

if ($hwnd -eq [IntPtr]::Zero) {
    Write-Host "Unity window not found"
    exit 1
}

Write-Host "Found Unity window: $hwnd"

$parent = [IntPtr]([long]$ParentHwnd)

# Remove title bar and border (WS_CAPTION | WS_THICKFRAME)
$style = [Win32]::GetWindowLong($hwnd, -16)
$style = $style -band (-bnot 0x00C00000) -band (-bnot 0x00040000)
[Win32]::SetWindowLong($hwnd, -16, $style) | Out-Null

# Embed into Electron window
[Win32]::SetParent($hwnd, $parent) | Out-Null

# Position inside Electron (right panel)
[Win32]::MoveWindow($hwnd, $X, $Y, $W, $H, $true) | Out-Null
[Win32]::ShowWindow($hwnd, 5) | Out-Null

Write-Host "Unity embedded successfully"
