using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace RippleHelper {
  internal sealed class FullscreenMonitor {
    private readonly Action<string> _emit;
    private readonly object _lock = new object();
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private bool _enabled;
    private int _excludePid;
    private long _rippleHwnd;
    private int _last = -1;

    public FullscreenMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(Loop);
      t.IsBackground = true;
      t.Start();
    }

    public void Enable(int excludePid, long rippleHwnd) {
      lock (_lock) {
        _excludePid = excludePid;
        _rippleHwnd = rippleHwnd;
        _last = -1;
        _enabled = true;
      }
      _wake.Set();
    }

    public void Disable() {
      lock (_lock) {
        _enabled = false;
        _last = -1;
      }
      _wake.Set();
    }

    public void Shutdown() {
      _running = false;
      _wake.Set();
    }

    private static bool IsIgnoredClass(string cls) {
      return cls == "Progman" ||
        cls == "WorkerW" ||
        cls == "Shell_TrayWnd" ||
        cls == "Shell_SecondaryTrayWnd" ||
        cls == "NotifyIconOverflowWindow" ||
        cls == "MultitaskingViewFrame" ||
        cls == "Windows.UI.Core.CoreWindow";
    }

    private static bool IsFullscreenOnTarget(int excludePid, long rippleHwndVal) {
      IntPtr fg = Win32Native.GetForegroundWindow();
      if (fg == IntPtr.Zero) return false;

      IntPtr rippleHwnd = new IntPtr(rippleHwndVal);
      if (rippleHwnd != IntPtr.Zero && fg == rippleHwnd) return false;
      if (!Win32Native.IsWindowVisible(fg) || Win32Native.IsIconic(fg)) return false;

      uint pid;
      Win32Native.GetWindowThreadProcessId(fg, out pid);
      if (excludePid > 0 && (int)pid == excludePid) return false;

      StringBuilder sb = new StringBuilder(128);
      Win32Native.GetClassName(fg, sb, sb.Capacity);
      if (IsIgnoredClass(sb.ToString())) return false;

      IntPtr fgMon = Win32Native.MonitorFromWindow(fg, 2);
      if (fgMon == IntPtr.Zero) return false;

      if (rippleHwnd != IntPtr.Zero) {
        IntPtr rippleMon = Win32Native.MonitorFromWindow(rippleHwnd, 2);
        if (rippleMon != IntPtr.Zero && fgMon != rippleMon) return false;
      }

      Win32Native.MONITORINFO mi = new Win32Native.MONITORINFO();
      mi.cbSize = Marshal.SizeOf(typeof(Win32Native.MONITORINFO));
      if (!Win32Native.GetMonitorInfo(fgMon, ref mi)) return false;

      Win32Native.RECT r;
      if (!Win32Native.GetWindowRect(fg, out r)) return false;

      const int tol = 2;
      return r.Left <= mi.rcMonitor.Left + tol &&
        r.Top <= mi.rcMonitor.Top + tol &&
        r.Right >= mi.rcMonitor.Right - tol &&
        r.Bottom >= mi.rcMonitor.Bottom - tol;
    }

    private void Loop() {
      while (_running) {
        bool enabled;
        int excludePid;
        long rippleHwnd;

        lock (_lock) {
          enabled = _enabled;
          excludePid = _excludePid;
          rippleHwnd = _rippleHwnd;
        }

        if (!enabled) {
          _wake.WaitOne(1000);
          continue;
        }

        int val = 0;
        try {
          val = IsFullscreenOnTarget(excludePid, rippleHwnd) ? 1 : 0;
        } catch {
          val = 0;
        }

        bool changed = false;
        lock (_lock) {
          if (_enabled && val != _last) {
            _last = val;
            changed = true;
          }
        }

        if (changed) {
          _emit(
            val == 1
              ? "{\"type\":\"fullscreen\",\"value\":true}"
              : "{\"type\":\"fullscreen\",\"value\":false}"
          );
        }

        _wake.WaitOne(1000);
      }
    }
  }

  internal sealed class DragMonitor {
    private readonly Action<string> _emit;
    private readonly object _lock = new object();
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private bool _enabled;
    private long _rippleHwnd;
    private bool _armed;

    public DragMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(Loop);
      t.IsBackground = true;
      t.Start();
    }

    public void Enable(long rippleHwnd) {
      lock (_lock) {
        _rippleHwnd = rippleHwnd;
        _armed = false;
        _enabled = rippleHwnd != 0;
      }
      _wake.Set();
    }

    public void Disable() {
      bool emitReset;
      lock (_lock) {
        emitReset = _armed;
        _enabled = false;
        _armed = false;
      }
      if (emitReset) {
        _emit("{\"type\":\"drag_arm\",\"active\":false}");
      }
      _wake.Set();
    }

    public void Shutdown() {
      _running = false;
      _wake.Set();
    }

    private static bool IsDragInZone(long rippleHwndVal, bool currentlyArmed) {
      IntPtr rippleHwnd = new IntPtr(rippleHwndVal);
      if (rippleHwnd == IntPtr.Zero) return false;
      if (!Win32Native.IsWindowVisible(rippleHwnd) || Win32Native.IsIconic(rippleHwnd)) {
        return false;
      }

      if ((Win32Native.GetAsyncKeyState(Win32Native.VK_LBUTTON) & 0x8000) == 0) {
        return false;
      }

      if (!currentlyArmed && Win32Native.GetForegroundWindow() == rippleHwnd) {
        return false;
      }

      Win32Native.RECT r;
      if (!Win32Native.GetWindowRect(rippleHwnd, out r)) return false;

      int w = r.Right - r.Left;
      int h = r.Bottom - r.Top;
      if (w <= 0 || h <= 0) return false;

      Win32Native.POINT pt;
      if (!Win32Native.GetCursorPos(out pt)) return false;

      if (currentlyArmed) {
        return pt.X >= r.Left - 24 &&
          pt.X <= r.Right + 24 &&
          pt.Y >= r.Top - 8 &&
          pt.Y <= r.Bottom + 24;
      }

      int padX = w / 8;
      int stripH = Math.Max(56, h / 5);
      return pt.X >= r.Left + padX &&
        pt.X <= r.Right - padX &&
        pt.Y >= r.Top - 4 &&
        pt.Y <= r.Top + stripH;
    }

    private void Loop() {
      while (_running) {
        bool enabled;
        long rippleHwnd;
        bool wasArmed;

        lock (_lock) {
          enabled = _enabled;
          rippleHwnd = _rippleHwnd;
          wasArmed = _armed;
        }

        if (!enabled) {
          _wake.WaitOne(500);
          continue;
        }

        bool nowArmed = false;
        try {
          nowArmed = IsDragInZone(rippleHwnd, wasArmed);
        } catch {
          nowArmed = false;
        }

        bool changed = false;
        lock (_lock) {
          if (_enabled && nowArmed != _armed) {
            _armed = nowArmed;
            changed = true;
          }
        }

        if (changed) {
          _emit(
            nowArmed
              ? "{\"type\":\"drag_arm\",\"active\":true}"
              : "{\"type\":\"drag_arm\",\"active\":false}"
          );
        }

        _wake.WaitOne(40);
      }
    }
  }
}