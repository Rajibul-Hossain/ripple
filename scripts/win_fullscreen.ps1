param(
  [int]$ExcludePid = 0,
  [long]$RippleHwnd = 0, [int]$IntervalMs = 1000
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class RippleFullscreenProbe {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT {
    public int Left;
    public int Top;
    public int Right;
    public int Bottom;
  }

  [StructLayout(LayoutKind.Sequential)]
  public struct MONITORINFO {
    public int cbSize;
    public RECT rcMonitor;
    public RECT rcWork;
    public uint dwFlags;
  }

  [DllImport("user32.dll")]
  private static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll")]
  private static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern bool IsIconic(IntPtr hWnd);

  [DllImport("user32.dll")]
  private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

  [DllImport("user32.dll")]
  private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

  [DllImport("user32.dll")]
  private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

  [DllImport("user32.dll")]
  private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

  private static bool IsIgnoredClass(string cls) {
    return cls == "Progman" ||
      cls == "WorkerW" ||
      cls == "Shell_TrayWnd" ||
      cls == "Shell_SecondaryTrayWnd" ||
      cls == "NotifyIconOverflowWindow" ||
      cls == "MultitaskingViewFrame" ||
      cls == "Windows.UI.Core.CoreWindow";
  }

  public static bool IsFullscreenOnTarget(int excludePid, long rippleHwndVal) {
    IntPtr fg = GetForegroundWindow();
    if (fg == IntPtr.Zero) return false;

    IntPtr rippleHwnd = new IntPtr(rippleHwndVal);
    if (rippleHwnd != IntPtr.Zero && fg == rippleHwnd) return false;
    if (!IsWindowVisible(fg) || IsIconic(fg)) return false;

    uint pid;
    GetWindowThreadProcessId(fg, out pid);
    if (excludePid > 0 && (int)pid == excludePid) return false;

    StringBuilder sb = new StringBuilder(128);
    GetClassName(fg, sb, sb.Capacity);
    if (IsIgnoredClass(sb.ToString())) return false;

    IntPtr fgMon = MonitorFromWindow(fg, 2);
    if (fgMon == IntPtr.Zero) return false;

    if (rippleHwnd != IntPtr.Zero) {
      IntPtr rippleMon = MonitorFromWindow(rippleHwnd, 2);
      if (rippleMon != IntPtr.Zero && fgMon != rippleMon) return false;
    }

    MONITORINFO mi = new MONITORINFO();
    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    if (!GetMonitorInfo(fgMon, ref mi)) return false;

    RECT r;
    if (!GetWindowRect(fg, out r)) return false;

    const int tol = 2;
    return r.Left <= mi.rcMonitor.Left + tol &&
      r.Top <= mi.rcMonitor.Top + tol &&
      r.Right >= mi.rcMonitor.Right - tol &&
      r.Bottom >= mi.rcMonitor.Bottom - tol;
  }
}
"@

$last =$null
while ($true) {
  try {
    $is_fs = [RippleFullscreenProbe]::IsFullscreenOnTarget($ExcludePid,$RippleHwnd)
    $val = if ($is_fs) { '1' } else { '0' }
    if ($val -ne$last) {
      $last =$val
      [Console]::Out.WriteLine($val)
      [Console]::Out.Flush()
    }
  } catch {
    if ($last -ne '0') {$last = '0'
      [Console]::Out.WriteLine('0')
      [Console]::Out.Flush()
    }
  }
  Start-Sleep -Milliseconds $IntervalMs
}