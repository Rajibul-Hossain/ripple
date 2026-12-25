using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace RippleHelper {
  internal sealed class LookupEngine : NativeWindow {
    private sealed class PadMeta {
      public IntPtr Preparsed;
      public ushort PressureCol;
      public ushort WidthCol;
      public ushort HeightCol;
      public ushort ContactCountCol;
      public ushort ContactIdCol;
      public ushort XCol;
      public ushort YCol;
      public bool HasPressure;
      public bool HasWidth;
      public bool HasHeight;
      public bool HasContactCount;
      public bool HasContactId;
      public int PressureMax;
      public int WidthMax;
      public int HeightMax;
      public int XMax;
      public int YMax;
    }

    private const long TouchpadDeadzoneMs = 220;
    private const long TouchpadRampMs = 880;
    private const long TouchpadReleaseDebounceMs = 120;
    private const long TouchpadPacketTimeoutMs = 160;
    private const long HotkeyDeadzoneMs = 90;
    private const long HotkeyRampMs = 850;

    private readonly Action<string> _emit;
    private readonly Dictionary<IntPtr, PadMeta> _pads = new Dictionary<IntPtr, PadMeta>();
    private readonly Stopwatch _clock = Stopwatch.StartNew();

    private System.Windows.Forms.Timer _tickTimer;
    private Win32Native.LowLevelKeyboardProc _kbProc;
    private IntPtr _kbHook = IntPtr.Zero;
    private bool _rawInputRegistered;

    private volatile bool _enabled;
    private volatile bool _hotkeyDown;
    private volatile bool _resetRequested;
    private volatile bool _dismissWatch;
    private volatile bool _shutdownRequested;
    private bool _dismissPrevActive;
    private bool _wasMouseBtnDown;
    private long _rippleHwnd;

    private bool _hasPrecisionPad;
    private bool _hasPressureCap;
    private bool _hasAreaCap;
    private volatile bool _capsDirty;

    private bool _tpHolding;
    private bool _tpCancelled;
    private long _tpDownMs;
    private long _tpLastThreeMs;
    private long _tpLastPacketMs;
    private uint _tpAnchorContactId;
    private uint _tpAnchorX;
    private uint _tpAnchorY;
    private int _tpMaxDriftX = 280;
    private int _tpMaxDriftY = 150;
    private double _tpBaselineForce;
    private double _tpSmoothedForce;
    private bool _tpHasBaseline;
    private bool _tpForceMode;

    private bool _hkTracking;
    private long _hkDownMs;

    private bool _sessionActive;
    private string _sessionTrigger = string.Empty;
    private double _sessionDepth;
    private double _lastEmittedDepth = -1;

    public LookupEngine(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(StartOnThread);
      t.SetApartmentState(ApartmentState.STA);
      t.IsBackground = true;
      t.Start();
    }

    private void StartOnThread() {
      CreateHandle(new CreateParams { Caption = "RippleLookupSink" });
      EnumeratePads();

      _kbProc = KeyboardHookCallback;
      _tickTimer = new System.Windows.Forms.Timer();
      _tickTimer.Interval = 30;
      _tickTimer.Tick += OnTick;
      _tickTimer.Start();

      Application.Run();
    }

    public void Enable(long rippleHwnd) {
      Interlocked.Exchange(ref _rippleHwnd, rippleHwnd);
      _enabled = true;
      _capsDirty = true;
      _resetRequested = true;
    }

    public void Disable() {
      _enabled = false;
      _dismissWatch = false;
      _resetRequested = true;
    }

    public void RequestReset() {
      _resetRequested = true;
    }

    public void SetDismissWatch(bool watch) {
      _dismissWatch = watch;
    }

    public void Shutdown() {
      _enabled = false;
      _dismissWatch = false;
      _shutdownRequested = true;
    }

    private void FreePads() {
      foreach (KeyValuePair<IntPtr, PadMeta> kv in _pads) {
        if (kv.Value != null && kv.Value.Preparsed != IntPtr.Zero) {
          Marshal.FreeHGlobal(kv.Value.Preparsed);
          kv.Value.Preparsed = IntPtr.Zero;
        }
      }
      _pads.Clear();
    }

    private void SyncHooks(bool wantActive) {
      if (wantActive) {
        if (_kbHook == IntPtr.Zero) {
          try {
            using (Process cur = Process.GetCurrentProcess())
            using (ProcessModule mod = cur.MainModule) {
              IntPtr hMod = mod != null ? Win32Native.GetModuleHandle(mod.ModuleName) : IntPtr.Zero;
              _kbHook = Win32Native.SetWindowsHookEx(Win32Native.WH_KEYBOARD_LL, _kbProc, hMod, 0);
            }
          } catch {
            _kbHook = IntPtr.Zero;
          }
        }

        if (!_rawInputRegistered) {
          Win32Native.RAWINPUTDEVICE[] rid = new Win32Native.RAWINPUTDEVICE[1];
          rid[0].usUsagePage = 0x0D;
          rid[0].usUsage = 0x05;
          rid[0].dwFlags = Win32Native.RIDEV_INPUTSINK;
          rid[0].hwndTarget = this.Handle;
          _rawInputRegistered = Win32Native.RegisterRawInputDevices(
            rid,
            1,
            (uint)Marshal.SizeOf(typeof(Win32Native.RAWINPUTDEVICE))
          );
        }
      } else {
        if (_kbHook != IntPtr.Zero) {
          Win32Native.UnhookWindowsHookEx(_kbHook);
          _kbHook = IntPtr.Zero;
        }

        if (_rawInputRegistered) {
          Win32Native.RAWINPUTDEVICE[] rid = new Win32Native.RAWINPUTDEVICE[1];
          rid[0].usUsagePage = 0x0D;
          rid[0].usUsage = 0x05;
          rid[0].dwFlags = Win32Native.RIDEV_REMOVE;
          rid[0].hwndTarget = IntPtr.Zero;
          Win32Native.RegisterRawInputDevices(
            rid,
            1,
            (uint)Marshal.SizeOf(typeof(Win32Native.RAWINPUTDEVICE))
          );
          _rawInputRegistered = false;
        }
      }
    }

    private IntPtr KeyboardHookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
      if (nCode >= 0 && _enabled) {
        Win32Native.KBDLLHOOKSTRUCT info = (Win32Native.KBDLLHOOKSTRUCT)Marshal.PtrToStructure(
          lParam,
          typeof(Win32Native.KBDLLHOOKSTRUCT)
        );
        if ((info.flags & Win32Native.LLKHF_INJECTED) != 0) {
          return Win32Native.CallNextHookEx(_kbHook, nCode, wParam, lParam);
        }

        int msg = wParam.ToInt32();
        int vk = (int)info.vkCode;

        if (msg == Win32Native.WM_KEYDOWN || msg == Win32Native.WM_SYSKEYDOWN) {
          if (vk == Win32Native.VK_SPACE) {
            bool ctrl = (Win32Native.GetAsyncKeyState(Win32Native.VK_CONTROL) & 0x8000) != 0;
            bool alt = (Win32Native.GetAsyncKeyState(Win32Native.VK_MENU) & 0x8000) != 0;
            if (ctrl && alt) {
              _hotkeyDown = true;
              return (IntPtr)1;
            }
          }
        } else if (msg == Win32Native.WM_KEYUP || msg == Win32Native.WM_SYSKEYUP) {
          if (vk == Win32Native.VK_SPACE && _hotkeyDown) {
            _hotkeyDown = false;
            return (IntPtr)1;
          }
          if (vk == Win32Native.VK_LCONTROL ||
              vk == Win32Native.VK_RCONTROL ||
              vk == Win32Native.VK_LMENU ||
              vk == Win32Native.VK_RMENU) {
            _hotkeyDown = false;
          }
        }
      }
      return Win32Native.CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    private static bool CapMatches(Win32Native.HIDP_VALUE_CAPS c, ushort page, ushort usage) {
      if (c.UsagePage != page) return false;
      if (c.IsRange != 0) return usage >= c.UsageMin && usage <= c.UsageMax;
      return c.UsageMin == usage;
    }

    private PadMeta InspectPad(IntPtr hDevice) {
      PadMeta existing;
      if (_pads.TryGetValue(hDevice, out existing)) return existing;

      uint ppSize = 0;
      Win32Native.GetRawInputDeviceInfo(hDevice, Win32Native.RIDI_PREPARSEDDATA, IntPtr.Zero, ref ppSize);
      if (ppSize == 0) return null;

      IntPtr pp = Marshal.AllocHGlobal((int)ppSize);
      if (Win32Native.GetRawInputDeviceInfo(hDevice, Win32Native.RIDI_PREPARSEDDATA, pp, ref ppSize) == 0xFFFFFFFF) {
        Marshal.FreeHGlobal(pp);
        return null;
      }

      Win32Native.HIDP_CAPS caps;
      if (Win32Native.HidP_GetCaps(pp, out caps) != Win32Native.HIDP_STATUS_SUCCESS) {
        Marshal.FreeHGlobal(pp);
        return null;
      }

      ushort count = caps.NumberInputValueCaps;
      Win32Native.HIDP_VALUE_CAPS[] vcaps = new Win32Native.HIDP_VALUE_CAPS[count];
      Win32Native.HidP_GetValueCaps(0, vcaps, ref count, pp);

      PadMeta meta = new PadMeta();
      meta.Preparsed = pp;

      for (int i = 0; i < count; i++) {
        Win32Native.HIDP_VALUE_CAPS c = vcaps[i];
        if (!meta.HasPressure && CapMatches(c, 0x0D, 0x30)) {
          meta.HasPressure = true;
          meta.PressureCol = c.LinkCollection;
          meta.PressureMax = Math.Max(1, c.LogicalMax);
        }
        if (!meta.HasWidth && CapMatches(c, 0x0D, 0x48)) {
          meta.HasWidth = true;
          meta.WidthCol = c.LinkCollection;
          meta.WidthMax = Math.Max(1, c.LogicalMax);
        }
        if (!meta.HasHeight && CapMatches(c, 0x0D, 0x49)) {
          meta.HasHeight = true;
          meta.HeightCol = c.LinkCollection;
          meta.HeightMax = Math.Max(1, c.LogicalMax);
        }
        if (!meta.HasContactCount && CapMatches(c, 0x0D, 0x54)) {
          meta.HasContactCount = true;
          meta.ContactCountCol = c.LinkCollection;
        }
        if (!meta.HasContactId && CapMatches(c, 0x0D, 0x51)) {
          meta.HasContactId = true;
          meta.ContactIdCol = c.LinkCollection;
        }
        if (meta.XCol == 0 && CapMatches(c, 0x01, 0x30)) {
          meta.XCol = c.LinkCollection;
          meta.XMax = Math.Max(100, c.LogicalMax);
        }
        if (meta.YCol == 0 && CapMatches(c, 0x01, 0x31)) {
          meta.YCol = c.LinkCollection;
          meta.YMax = Math.Max(100, c.LogicalMax);
        }
      }

      _hasPrecisionPad = true;
      if (meta.HasPressure) _hasPressureCap = true;
      if (meta.HasWidth && meta.HasHeight) _hasAreaCap = true;

      _pads[hDevice] = meta;
      return meta;
    }

    private void EnumeratePads() {
      uint num = 0;
      uint itemSize = (uint)Marshal.SizeOf(typeof(Win32Native.RAWINPUTDEVICELIST));
      Win32Native.GetRawInputDeviceList(IntPtr.Zero, ref num, itemSize);
      if (num == 0) return;

      IntPtr listBuf = Marshal.AllocHGlobal((int)(num * itemSize));
      try {
        if (Win32Native.GetRawInputDeviceList(listBuf, ref num, itemSize) == 0xFFFFFFFF) return;
        for (int i = 0; i < num; i++) {
          Win32Native.RAWINPUTDEVICELIST entry = (Win32Native.RAWINPUTDEVICELIST)Marshal.PtrToStructure(
            IntPtr.Add(listBuf, i * (int)itemSize),
            typeof(Win32Native.RAWINPUTDEVICELIST)
          );
          if (entry.dwType != Win32Native.RIM_TYPEHID) continue;

          Win32Native.RID_DEVICE_INFO info = new Win32Native.RID_DEVICE_INFO();
          info.cbSize = (uint)Marshal.SizeOf(typeof(Win32Native.RID_DEVICE_INFO));
          uint infoSize = info.cbSize;
          IntPtr infoBuf = Marshal.AllocHGlobal((int)infoSize);
          try {
            Marshal.StructureToPtr(info, infoBuf, false);
            if (Win32Native.GetRawInputDeviceInfo(entry.hDevice, Win32Native.RIDI_DEVICEINFO, infoBuf, ref infoSize) != 0xFFFFFFFF) {
              info = (Win32Native.RID_DEVICE_INFO)Marshal.PtrToStructure(infoBuf, typeof(Win32Native.RID_DEVICE_INFO));
              if (info.usUsagePage == 0x0D && info.usUsage == 0x05) {
                InspectPad(entry.hDevice);
              }
            }
          } finally {
            Marshal.FreeHGlobal(infoBuf);
          }
        }
      } finally {
        Marshal.FreeHGlobal(listBuf);
      }
    }

    protected override void WndProc(ref Message m) {
      if (m.Msg == Win32Native.WM_INPUT && _enabled) {
        HandleRawInput(m.LParam);
      }
      base.WndProc(ref m);
    }

    private void HandleRawInput(IntPtr hRawInput) {
      uint size = 0;
      uint headerSize = (uint)Marshal.SizeOf(typeof(Win32Native.RAWINPUTHEADER));
      Win32Native.GetRawInputData(hRawInput, Win32Native.RID_INPUT, IntPtr.Zero, ref size, headerSize);
      if (size <= headerSize + 8) return;

      IntPtr buf = Marshal.AllocHGlobal((int)size);
      try {
        if (Win32Native.GetRawInputData(hRawInput, Win32Native.RID_INPUT, buf, ref size, headerSize) != size) return;
        Win32Native.RAWINPUTHEADER hdr = (Win32Native.RAWINPUTHEADER)Marshal.PtrToStructure(
          buf,
          typeof(Win32Native.RAWINPUTHEADER)
        );
        if (hdr.dwType != Win32Native.RIM_TYPEHID) return;

        PadMeta meta = InspectPad(hdr.hDevice);
        if (meta == null) return;

        uint dwSizeHid = (uint)Marshal.ReadInt32(buf, (int)headerSize);
        uint dwCount = (uint)Marshal.ReadInt32(buf, (int)headerSize + 4);
        if (dwSizeHid == 0 || dwCount == 0) return;

        int payloadBytes = (int)size - ((int)headerSize + 8);
        int maxReports = Math.Min((int)dwCount, payloadBytes / (int)dwSizeHid);
        if (maxReports <= 0) return;

        long now = _clock.ElapsedMilliseconds;
        _tpLastPacketMs = now;

        byte[] report = new byte[dwSizeHid];
        for (int r = 0; r < maxReports; r++) {
          Marshal.Copy(
            IntPtr.Add(buf, (int)headerSize + 8 + (r * (int)dwSizeHid)),
            report,
            0,
            (int)dwSizeHid
          );

          uint cc = 0;
          if (meta.HasContactCount) {
            Win32Native.HidP_GetUsageValue(0, 0x0D, meta.ContactCountCol, 0x54, out cc, meta.Preparsed, report, dwSizeHid);
          }

          if (cc < 3) continue;

          uint cid = 0, p = 0, w = 0, h = 0, x = 0, y = 0;
          if (meta.HasContactId) {
            Win32Native.HidP_GetUsageValue(0, 0x0D, meta.ContactIdCol, 0x51, out cid, meta.Preparsed, report, dwSizeHid);
          }
          if (meta.HasPressure) {
            Win32Native.HidP_GetUsageValue(0, 0x0D, meta.PressureCol, 0x30, out p, meta.Preparsed, report, dwSizeHid);
          }
          if (meta.HasWidth) {
            Win32Native.HidP_GetUsageValue(0, 0x0D, meta.WidthCol, 0x48, out w, meta.Preparsed, report, dwSizeHid);
          }
          if (meta.HasHeight) {
            Win32Native.HidP_GetUsageValue(0, 0x0D, meta.HeightCol, 0x49, out h, meta.Preparsed, report, dwSizeHid);
          }
          if (meta.XCol > 0) {
            Win32Native.HidP_GetUsageValue(0, 0x01, meta.XCol, 0x30, out x, meta.Preparsed, report, dwSizeHid);
          }
          if (meta.YCol > 0) {
            Win32Native.HidP_GetUsageValue(0, 0x01, meta.YCol, 0x31, out y, meta.Preparsed, report, dwSizeHid);
          }

          _tpLastThreeMs = now;
          if (!_tpHolding) {
            _tpHolding = true;
            _tpCancelled = false;
            _tpDownMs = now;
            _tpAnchorContactId = cid;
            _tpAnchorX = x;
            _tpAnchorY = y;
            _tpMaxDriftX = Math.Max(180, meta.XMax / 10);
            _tpMaxDriftY = Math.Max(110, meta.YMax / 9);
            _tpHasBaseline = false;
            _tpForceMode = meta.HasPressure || (meta.HasWidth && meta.HasHeight);
          } else if (!_sessionActive && !_tpCancelled) {
            if (!meta.HasContactId || cid == _tpAnchorContactId) {
              long dx = Math.Abs((long)x - (long)_tpAnchorX);
              long dy = Math.Abs((long)y - (long)_tpAnchorY);
              if (dx > _tpMaxDriftX || dy > _tpMaxDriftY) {
                _tpCancelled = true;
              }
            }
          }

          if (_tpForceMode) {
            double rawForce = meta.HasPressure
              ? ((double)p / meta.PressureMax)
              : ((double)(w * h) / Math.Max(1.0, (double)meta.WidthMax * meta.HeightMax));
            if (!_tpHasBaseline) {
              _tpBaselineForce = rawForce;
              _tpSmoothedForce = rawForce;
              _tpHasBaseline = true;
            } else {
              _tpSmoothedForce = _tpSmoothedForce * 0.72 + rawForce * 0.28;
            }
          }
        }
      } finally {
        Marshal.FreeHGlobal(buf);
      }
    }

    private static double EaseDepth(double t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return 1.0 - Math.Pow(1.0 - t, 1.45);
    }

    private void BeginSession(string trigger) {
      Win32Native.POINT pt;
      Win32Native.GetCursorPos(out pt);
      _sessionActive = true;
      _sessionTrigger = trigger;
      _sessionDepth = 0.05;
      _lastEmittedDepth = 0.05;

      _emit(string.Format(
        CultureInfo.InvariantCulture,
        "{{\"type\":\"lookup_start\",\"trigger\":\"{0}\",\"x\":{1},\"y\":{2},\"depth\":{3}}}",
        trigger,
        pt.X,
        pt.Y,
        JsonUtil.Float(_sessionDepth)
      ));
    }

    private void UpdateSessionDepth(double depth) {
      if (depth < 0) depth = 0;
      if (depth > 1) depth = 1;
      _sessionDepth = depth;
      if (Math.Abs(depth - _lastEmittedDepth) < 0.015) return;
      _lastEmittedDepth = depth;

      _emit(string.Format(
        CultureInfo.InvariantCulture,
        "{{\"type\":\"lookup_depth\",\"trigger\":\"{0}\",\"depth\":{1}}}",
        _sessionTrigger,
        JsonUtil.Float(depth)
      ));
    }

    private void EndSession() {
      if (!_sessionActive) return;
      string trig = _sessionTrigger;
      double finalDepth = _sessionDepth;
      _sessionActive = false;
      _sessionTrigger = string.Empty;
      _sessionDepth = 0;
      _lastEmittedDepth = -1;

      _emit(string.Format(
        CultureInfo.InvariantCulture,
        "{{\"type\":\"lookup_end\",\"trigger\":\"{0}\",\"depth\":{1}}}",
        trig,
        JsonUtil.Float(finalDepth)
      ));
    }

    private void OnTick(object sender, EventArgs e) {
      if (_shutdownRequested) {
        SyncHooks(false);
        if (_tickTimer != null) {
          _tickTimer.Stop();
          _tickTimer.Dispose();
          _tickTimer = null;
        }
        FreePads();
        try { DestroyHandle(); } catch { }
        Application.ExitThread();
        return;
      }

      SyncHooks(_enabled);

      if (_capsDirty && _enabled) {
        _capsDirty = false;
        _emit(string.Format(
          "{{\"type\":\"lookup_caps\",\"precision_pad\":{0},\"pressure\":{1},\"area\":{2}}}",
          _hasPrecisionPad ? "true" : "false",
          _hasPressureCap ? "true" : "false",
          _hasAreaCap ? "true" : "false"
        ));
      }

      if (_resetRequested) {
        _resetRequested = false;
        _tpHolding = false;
        _tpCancelled = false;
        _hkTracking = false;
        _hotkeyDown = false;
        if (_sessionActive) {
          if (_enabled) {
            EndSession();
          } else {
            _sessionActive = false;
            _sessionTrigger = string.Empty;
            _sessionDepth = 0;
            _lastEmittedDepth = -1;
          }
        }
      }

      if (!_enabled) return;

      if (_dismissWatch) {
        bool mouseDown =
          (Win32Native.GetAsyncKeyState(Win32Native.VK_LBUTTON) & 0x8000) != 0 ||
          (Win32Native.GetAsyncKeyState(Win32Native.VK_RBUTTON) & 0x8000) != 0;
        if (!_dismissPrevActive) {
          _dismissPrevActive = true;
          _wasMouseBtnDown = mouseDown;
        } else if (mouseDown && !_wasMouseBtnDown) {
          _emit("{\"type\":\"lookup_mouse_down\"}");
        }
        _wasMouseBtnDown = mouseDown;
      } else {
        _dismissPrevActive = false;
        _wasMouseBtnDown = false;
      }

      long now = _clock.ElapsedMilliseconds;

      if (_hotkeyDown) {
        bool ctrl = (Win32Native.GetAsyncKeyState(Win32Native.VK_CONTROL) & 0x8000) != 0;
        if (!ctrl) {
          _hotkeyDown = false;
        }
      }

      if (_tpHolding &&
          ((now - _tpLastThreeMs > TouchpadReleaseDebounceMs) ||
           (now - _tpLastPacketMs > TouchpadPacketTimeoutMs))) {
        _tpHolding = false;
        _tpCancelled = false;
      }

      if (_hotkeyDown) {
        if (!_hkTracking) {
          _hkTracking = true;
          _hkDownMs = now;
        }
        long elapsed = now - _hkDownMs;
        if (elapsed >= HotkeyDeadzoneMs) {
          if (!_sessionActive) {
            BeginSession("hotkey");
          } else if (_sessionTrigger == "hotkey") {
            double progress = (double)(elapsed - HotkeyDeadzoneMs) / HotkeyRampMs;
            UpdateSessionDepth(EaseDepth(progress));
          }
        }
        return;
      } else if (_hkTracking) {
        _hkTracking = false;
        if (_sessionActive && _sessionTrigger == "hotkey") {
          EndSession();
        }
      }

      if (_tpHolding && !_tpCancelled) {
        long elapsed = now - _tpDownMs;
        if (elapsed >= TouchpadDeadzoneMs) {
          if (!_sessionActive) {
            IntPtr fg = Win32Native.GetForegroundWindow();
            long rippleHwnd = Interlocked.Read(ref _rippleHwnd);
            if (rippleHwnd == 0 || fg != new IntPtr(rippleHwnd)) {
              BeginSession("touchpad");
            }
          } else if (_sessionTrigger == "touchpad") {
            double depth;
            if (_tpForceMode && _tpHasBaseline) {
              double span = Math.Max(0.18, 1.0 - _tpBaselineForce);
              depth = (_tpSmoothedForce - _tpBaselineForce) / span;
              double timeFloor = EaseDepth((double)(elapsed - TouchpadDeadzoneMs) / (TouchpadRampMs * 1.6)) * 0.25;
              depth = Math.Max(depth, timeFloor);
            } else {
              double progress = (double)(elapsed - TouchpadDeadzoneMs) / TouchpadRampMs;
              depth = EaseDepth(progress);
            }
            UpdateSessionDepth(depth);
          }
        }
      } else if (_sessionActive && _sessionTrigger == "touchpad") {
        EndSession();
      }
    }
  }
}