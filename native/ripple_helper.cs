using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace RippleHelper {
  internal sealed class MediaEntry {
    public GlobalSystemMediaTransportControlsSession Session;
    public bool Playing;
    public string Title;
    public string Artist;
    public string Album;
    public string App;
    public IRandomAccessStreamReference Thumb;
  }

  internal static class Win32Native {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
      public int Left;
      public int Top;
      public int Right;
      public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT {
      public int X;
      public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MONITORINFO {
      public int cbSize;
      public RECT rcMonitor;
      public RECT rcWork;
      public uint dwFlags;
    }

    [DllImport("user32.dll")]
    public static extern bool SetProcessDPIAware();

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

    [DllImport("user32.dll")]
    public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);
  }

  internal static class FullscreenProbe {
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
  }

  internal static class DragProbe {
    private const int VK_LBUTTON = 0x01;

    public static bool IsDragInZone(long rippleHwndVal, bool currentlyArmed) {
      IntPtr rippleHwnd = new IntPtr(rippleHwndVal);
      if (rippleHwnd == IntPtr.Zero) return false;
      if (!Win32Native.IsWindowVisible(rippleHwnd) || Win32Native.IsIconic(rippleHwnd)) {
        return false;
      }

      if ((Win32Native.GetAsyncKeyState(VK_LBUTTON) & 0x8000) == 0) {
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
  }

  internal static class Program {
    private static readonly object OutLock = new object();
    private static readonly object FsLock = new object();
    private static readonly object DragLock = new object();
    private static readonly AutoResetEvent FsWake = new AutoResetEvent(false);
    private static readonly AutoResetEvent DragWake = new AutoResetEvent(false);

    private static volatile bool _running = true;
    private static bool _fsEnabled;
    private static int _fsExcludePid;
    private static long _fsRippleHwnd;
    private static int _fsLast = -1;

    private static bool _dragEnabled;
    private static long _dragRippleHwnd;
    private static bool _dragArmed;

    private static GlobalSystemMediaTransportControlsSessionManager _mgr;
    private static string _lastTrackKey = string.Empty;
    private static string _lastArt = string.Empty;

    private static void WriteLineSafe(string json) {
      lock (OutLock) {
        Console.Out.WriteLine(json);
        Console.Out.Flush();
      }
    }

    private static string EscapeJson(string s) {
      if (string.IsNullOrEmpty(s)) return string.Empty;
      StringBuilder sb = new StringBuilder(s.Length + 8);
      for (int i = 0; i < s.Length; i++) {
        char c = s[i];
        switch (c) {
          case '"': sb.Append("\\\""); break;
          case '\\': sb.Append("\\\\"); break;
          case '\b': sb.Append("\\b"); break;
          case '\f': sb.Append("\\f"); break;
          case '\n': sb.Append("\\n"); break;
          case '\r': sb.Append("\\r"); break;
          case '\t': sb.Append("\\t"); break;
          default:
            if (c < 0x20) {
              sb.AppendFormat("\\u{0:x4}", (int)c);
            } else {
              sb.Append(c);
            }
            break;
        }
      }
      return sb.ToString();
    }

    private static T AwaitOp<T>(IAsyncOperation<T> op, int timeoutMs) {
      if (op == null) return default(T);
      if (op.Status == AsyncStatus.Started) {
        using (ManualResetEvent done = new ManualResetEvent(false)) {
          op.Completed = delegate(IAsyncOperation<T> sender, AsyncStatus status) {
            try { done.Set(); } catch { }
          };
          if (op.Status == AsyncStatus.Started) {
            done.WaitOne(timeoutMs);
          }
        }
      }
      if (op.Status == AsyncStatus.Completed) {
        return op.GetResults();
      }
      return default(T);
    }

    private static GlobalSystemMediaTransportControlsSessionManager GetManager() {
      if (_mgr != null) return _mgr;
      try {
        _mgr = AwaitOp(
          GlobalSystemMediaTransportControlsSessionManager.RequestAsync(),
          4000
        );
      } catch {
        _mgr = null;
      }
      return _mgr;
    }

    private static string ReadThumbnail(IRandomAccessStreamReference thumbRef) {
      if (thumbRef == null) return string.Empty;
      IRandomAccessStreamWithContentType stream = null;
      DataReader reader = null;
      try {
        stream = AwaitOp(thumbRef.OpenReadAsync(), 2500);
        if (stream == null || stream.Size == 0 || stream.Size > 350000) {
          return string.Empty;
        }
        uint size = (uint)stream.Size;
        reader = new DataReader(stream.GetInputStreamAt(0));
        uint loaded = AwaitOp(reader.LoadAsync(size), 2500);
        if (loaded == 0) return string.Empty;

        byte[] bytes = new byte[loaded];
        reader.ReadBytes(bytes);
        string mime = string.IsNullOrEmpty(stream.ContentType)
          ? "image/png"
          : stream.ContentType;
        return "data:" + mime + ";base64," + Convert.ToBase64String(bytes);
      } catch {
        return string.Empty;
      } finally {
        if (reader != null) {
          try { reader.Dispose(); } catch { }
        }
        if (stream != null) {
          try { stream.Dispose(); } catch { }
        }
      }
    }

    private static MediaEntry ReadSessionEntry(GlobalSystemMediaTransportControlsSession session) {
      if (session == null) return null;
      try {
        GlobalSystemMediaTransportControlsSessionPlaybackInfo playback = session.GetPlaybackInfo();
        bool playing = playback != null &&
          playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;

        GlobalSystemMediaTransportControlsSessionMediaProperties props = AwaitOp(
          session.TryGetMediaPropertiesAsync(),
          2000
        );

        string title = (props != null && props.Title != null) ? props.Title : string.Empty;
        string artist = (props != null && props.Artist != null) ? props.Artist : string.Empty;
        string album = (props != null && props.AlbumTitle != null) ? props.AlbumTitle : string.Empty;
        string app = session.SourceAppUserModelId ?? string.Empty;

        if (string.IsNullOrEmpty(title) && string.IsNullOrEmpty(artist)) {
          return null;
        }

        MediaEntry entry = new MediaEntry();
        entry.Session = session;
        entry.Playing = playing;
        entry.Title = title;
        entry.Artist = artist;
        entry.Album = album;
        entry.App = app;
        entry.Thumb = props != null ? props.Thumbnail : null;
        return entry;
      } catch {
        return null;
      }
    }

    private static MediaEntry PickSessionEntry(GlobalSystemMediaTransportControlsSessionManager mgr) {
      if (mgr == null) return null;
      MediaEntry curEntry = ReadSessionEntry(mgr.GetCurrentSession());
      if (curEntry != null && curEntry.Playing) {
        return curEntry;
      }

      MediaEntry fallback = curEntry;
      IReadOnlyList<GlobalSystemMediaTransportControlsSession> all = mgr.GetSessions();
      if (all != null) {
        for (int i = 0; i < all.Count; i++) {
          MediaEntry entry = ReadSessionEntry(all[i]);
          if (entry == null) continue;
          if (entry.Playing) return entry;
          if (fallback == null) fallback = entry;
        }
      }

      return fallback;
    }

    private static string BuildEmptyMediaJson() {
      return "{\"type\":\"media\",\"active\":false,\"playing\":false,\"title\":\"\",\"artist\":\"\",\"album\":\"\",\"app\":\"\",\"art\":\"\"}";
    }

    private static string ReadMediaJson(GlobalSystemMediaTransportControlsSessionManager mgr) {
      MediaEntry entry = PickSessionEntry(mgr);
      if (entry == null) {
        _lastTrackKey = string.Empty;
        _lastArt = string.Empty;
        return BuildEmptyMediaJson();
      }

      string trackKey = entry.Title + "|" + entry.Artist + "|" + entry.Album;
      if (trackKey != _lastTrackKey) {
        _lastTrackKey = trackKey;
        _lastArt = ReadThumbnail(entry.Thumb);
      }

      StringBuilder sb = new StringBuilder(256 + _lastArt.Length);
      sb.Append("{\"type\":\"media\",\"active\":true,\"playing\":");
      sb.Append(entry.Playing ? "true" : "false");
      sb.Append(",\"title\":\"").Append(EscapeJson(entry.Title));
      sb.Append("\",\"artist\":\"").Append(EscapeJson(entry.Artist));
      sb.Append("\",\"album\":\"").Append(EscapeJson(entry.Album));
      sb.Append("\",\"app\":\"").Append(EscapeJson(entry.App));
      sb.Append("\",\"art\":\"").Append(EscapeJson(_lastArt));
      sb.Append("\"}");
      return sb.ToString();
    }

    private static void HandleMediaCommand(string action) {
      try {
        GlobalSystemMediaTransportControlsSessionManager mgr = GetManager();
        if (mgr == null) {
          WriteLineSafe(BuildEmptyMediaJson());
          return;
        }

        if (action == "play_pause" || action == "next" || action == "prev") {
          MediaEntry target = PickSessionEntry(mgr);
          if (target != null && target.Session != null) {
            if (action == "play_pause") {
              AwaitOp(target.Session.TryTogglePlayPauseAsync(), 1500);
              Thread.Sleep(60);
            } else if (action == "next") {
              AwaitOp(target.Session.TrySkipNextAsync(), 1500);
              Thread.Sleep(80);
            } else if (action == "prev") {
              AwaitOp(target.Session.TrySkipPreviousAsync(), 1500);
              Thread.Sleep(80);
            }
          }
        }

        WriteLineSafe(ReadMediaJson(mgr));
      } catch {
        _mgr = null;
        WriteLineSafe(BuildEmptyMediaJson());
      }
    }

    private static void FullscreenLoop() {
      while (_running) {
        bool enabled;
        int excludePid;
        long rippleHwnd;

        lock (FsLock) {
          enabled = _fsEnabled;
          excludePid = _fsExcludePid;
          rippleHwnd = _fsRippleHwnd;
        }

        if (!enabled) {
          FsWake.WaitOne(1000);
          continue;
        }

        int val = 0;
        try {
          val = FullscreenProbe.IsFullscreenOnTarget(excludePid, rippleHwnd) ? 1 : 0;
        } catch {
          val = 0;
        }

        bool changed = false;
        lock (FsLock) {
          if (_fsEnabled && val != _fsLast) {
            _fsLast = val;
            changed = true;
          }
        }

        if (changed) {
          WriteLineSafe(
            val == 1
              ? "{\"type\":\"fullscreen\",\"value\":true}"
              : "{\"type\":\"fullscreen\",\"value\":false}"
          );
        }

        FsWake.WaitOne(1000);
      }
    }

    private static void DragLoop() {
      while (_running) {
        bool enabled;
        long rippleHwnd;
        bool wasArmed;

        lock (DragLock) {
          enabled = _dragEnabled;
          rippleHwnd = _dragRippleHwnd;
          wasArmed = _dragArmed;
        }

        if (!enabled) {
          DragWake.WaitOne(500);
          continue;
        }

        bool nowArmed = false;
        try {
          nowArmed = DragProbe.IsDragInZone(rippleHwnd, wasArmed);
        } catch {
          nowArmed = false;
        }

        bool changed = false;
        lock (DragLock) {
          if (_dragEnabled && nowArmed != _dragArmed) {
            _dragArmed = nowArmed;
            changed = true;
          }
        }

        if (changed) {
          WriteLineSafe(
            nowArmed
              ? "{\"type\":\"drag_arm\",\"active\":true}"
              : "{\"type\":\"drag_arm\",\"active\":false}"
          );
        }

        DragWake.WaitOne(40);
      }
    }

    public static void Main(string[] args) {
      try {
        Win32Native.SetProcessDPIAware();
      } catch { }

      try {
        Console.InputEncoding = new UTF8Encoding(false);
        Console.OutputEncoding = new UTF8Encoding(false);
      } catch { }

      Thread fsThread = new Thread(FullscreenLoop);
      fsThread.IsBackground = true;
      fsThread.Start();

      Thread dragThread = new Thread(DragLoop);
      dragThread.IsBackground = true;
      dragThread.Start();

      while (true) {
        string line = Console.In.ReadLine();
        if (line == null) break;
        line = line.Trim();
        if (line.Length == 0) continue;
        if (line == "quit") break;

        if (line.StartsWith("media:", StringComparison.Ordinal)) {
          HandleMediaCommand(line.Substring(6));
          continue;
        }

        if (line.StartsWith("fs:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          int pid = 0;
          long hwnd = 0;
          if (parts.Length >= 2) int.TryParse(parts[1], out pid);
          if (parts.Length >= 3) long.TryParse(parts[2], out hwnd);

          lock (FsLock) {
            _fsExcludePid = pid;
            _fsRippleHwnd = hwnd;
            _fsLast = -1;
            _fsEnabled = true;
          }
          FsWake.Set();
          continue;
        }

        if (line == "fs:off") {
          lock (FsLock) {
            _fsEnabled = false;
            _fsLast = -1;
          }
          FsWake.Set();
          continue;
        }

        if (line.StartsWith("drag:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          long hwnd = 0;
          if (parts.Length >= 2) long.TryParse(parts[1], out hwnd);

          lock (DragLock) {
            _dragRippleHwnd = hwnd;
            _dragArmed = false;
            _dragEnabled = hwnd != 0;
          }
          DragWake.Set();
          continue;
        }

        if (line == "drag:off") {
          bool emitReset = false;
          lock (DragLock) {
            emitReset = _dragArmed;
            _dragEnabled = false;
            _dragArmed = false;
          }
          if (emitReset) {
            WriteLineSafe("{\"type\":\"drag_arm\",\"active\":false}");
          }
          DragWake.Set();
        }
      }

      _running = false;
      FsWake.Set();
      DragWake.Set();
    }
  }
}