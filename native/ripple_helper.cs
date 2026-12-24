using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Automation.Text;
using System.Windows.Forms;
using Windows.Foundation;
using Windows.Graphics.Imaging;
using Windows.Media.Control;
using Windows.Media.Ocr;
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
    public const int WM_INPUT = 0x00FF;
    public const uint RID_INPUT = 0x10000003;
    public const uint RIDEV_INPUTSINK = 0x00000100;
    public const uint RIDEV_REMOVE = 0x00000001;
    public const uint RIM_TYPEHID = 2;
    public const uint RIDI_PREPARSEDDATA = 0x20000005;
    public const uint RIDI_DEVICEINFO = 0x2000000b;
    public const int HIDP_STATUS_SUCCESS = 0x00110000;

    public const int WH_KEYBOARD_LL = 13;
    public const uint LLKHF_INJECTED = 0x00000010;
    public const int WM_KEYDOWN = 0x0100;
    public const int WM_KEYUP = 0x0101;
    public const int WM_SYSKEYDOWN = 0x0104;
    public const int WM_SYSKEYUP = 0x0105;

    public const int VK_LBUTTON = 0x01;
    public const int VK_RBUTTON = 0x02;
    public const int VK_CONTROL = 0x11;
    public const int VK_MENU = 0x12;
    public const int VK_SPACE = 0x20;
    public const int VK_C = 0x43;
    public const int VK_LSHIFT = 0xA0;
    public const int VK_RSHIFT = 0xA1;
    public const int VK_LCONTROL = 0xA2;
    public const int VK_RCONTROL = 0xA3;
    public const int VK_LMENU = 0xA4;
    public const int VK_RMENU = 0xA5;

    public const int SM_XVIRTUALSCREEN = 76;
    public const int SM_YVIRTUALSCREEN = 77;
    public const int SM_CXVIRTUALSCREEN = 78;
    public const int SM_CYVIRTUALSCREEN = 79;

    public const uint GA_ROOT = 2;
    public const uint INPUT_KEYBOARD = 1;
    public const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    public const uint KEYEVENTF_KEYUP = 0x0002;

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

    [StructLayout(LayoutKind.Sequential)]
    public struct RAWINPUTDEVICE {
      public ushort usUsagePage;
      public ushort usUsage;
      public uint dwFlags;
      public IntPtr hwndTarget;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RAWINPUTDEVICELIST {
      public IntPtr hDevice;
      public uint dwType;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RAWINPUTHEADER {
      public uint dwType;
      public uint dwSize;
      public IntPtr hDevice;
      public IntPtr wParam;
    }

    [StructLayout(LayoutKind.Explicit, Size = 32)]
    public struct RID_DEVICE_INFO {
      [FieldOffset(0)] public uint cbSize;
      [FieldOffset(4)] public uint dwType;
      [FieldOffset(8)] public uint dwVendorId;
      [FieldOffset(12)] public uint dwProductId;
      [FieldOffset(16)] public uint dwVersionNumber;
      [FieldOffset(20)] public ushort usUsagePage;
      [FieldOffset(22)] public ushort usUsage;
    }

    [StructLayout(LayoutKind.Explicit, Size = 64)]
    public struct HIDP_CAPS {
      [FieldOffset(0)] public ushort Usage;
      [FieldOffset(2)] public ushort UsagePage;
      [FieldOffset(4)] public ushort InputReportByteLength;
      [FieldOffset(44)] public ushort NumberLinkCollectionNodes;
      [FieldOffset(46)] public ushort NumberInputButtonCaps;
      [FieldOffset(48)] public ushort NumberInputValueCaps;
    }

    [StructLayout(LayoutKind.Explicit, Size = 72)]
    public struct HIDP_VALUE_CAPS {
      [FieldOffset(0)] public ushort UsagePage;
      [FieldOffset(2)] public byte ReportID;
      [FieldOffset(6)] public ushort LinkCollection;
      [FieldOffset(8)] public ushort LinkUsage;
      [FieldOffset(10)] public ushort LinkUsagePage;
      [FieldOffset(12)] public byte IsRange;
      [FieldOffset(18)] public ushort BitSize;
      [FieldOffset(20)] public ushort ReportCount;
      [FieldOffset(40)] public int LogicalMin;
      [FieldOffset(44)] public int LogicalMax;
      [FieldOffset(56)] public ushort UsageMin;
      [FieldOffset(58)] public ushort UsageMax;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct KBDLLHOOKSTRUCT {
      public uint vkCode;
      public uint scanCode;
      public uint flags;
      public uint time;
      public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit, Size = 40)]
    public struct INPUT_KEY {
      [FieldOffset(0)] public uint type;
      [FieldOffset(8)] public ushort wVk;
      [FieldOffset(10)] public ushort wScan;
      [FieldOffset(12)] public uint dwFlags;
      [FieldOffset(16)] public uint time;
      [FieldOffset(24)] public IntPtr dwExtraInfo;
    }

    public delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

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

    [DllImport("user32.dll")]
    public static extern uint MapVirtualKey(uint uCode, uint uMapType);

    [DllImport("user32.dll")]
    public static extern int GetSystemMetrics(int nIndex);

    [DllImport("user32.dll")]
    public static extern IntPtr WindowFromPoint(POINT Point);

    [DllImport("user32.dll")]
    public static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool RegisterRawInputDevices(
      RAWINPUTDEVICE[] pRawInputDevices,
      uint uiNumDevices,
      uint cbSize
    );

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint GetRawInputDeviceList(
      IntPtr pRawInputDeviceList,
      ref uint puiNumDevices,
      uint cbSize
    );

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint GetRawInputDeviceInfo(
      IntPtr hDevice,
      uint uiCommand,
      IntPtr pData,
      ref uint pcbSize
    );

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint GetRawInputData(
      IntPtr hRawInput,
      uint uiCommand,
      IntPtr pData,
      ref uint pcbSize,
      uint cbSizeHeader
    );

    [DllImport("hid.dll")]
    public static extern int HidP_GetCaps(IntPtr PreparsedData, out HIDP_CAPS Capabilities);

    [DllImport("hid.dll")]
    public static extern int HidP_GetValueCaps(
      int ReportType,
      [Out] HIDP_VALUE_CAPS[] ValueCaps,
      ref ushort ValueCapsLength,
      IntPtr PreparsedData
    );

    [DllImport("hid.dll")]
    public static extern int HidP_GetUsageValue(
      int ReportType,
      ushort UsagePage,
      ushort LinkCollection,
      ushort Usage,
      out uint UsageValue,
      IntPtr PreparsedData,
      byte[] Report,
      uint ReportLength
    );

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SetWindowsHookEx(
      int idHook,
      LowLevelKeyboardProc lpfn,
      IntPtr hMod,
      uint dwThreadId
    );

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr CallNextHookEx(
      IntPtr hhk,
      int nCode,
      IntPtr wParam,
      IntPtr lParam
    );

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint nInputs, INPUT_KEY[] pInputs, int cbSize);
  }

  internal static class AsyncUtil {
    public static T AwaitOp<T>(IAsyncOperation<T> op, int timeoutMs) {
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
  }

  internal static class JsonUtil {
    public static string Escape(string s) {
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

    public static string Float(double v) {
      return v.ToString("0.###", CultureInfo.InvariantCulture);
    }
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
    public static bool IsDragInZone(long rippleHwndVal, bool currentlyArmed) {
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
  }

  internal static class SelectionCapture {
    private static Win32Native.INPUT_KEY MakeKey(ushort vk, bool keyUp) {
      Win32Native.INPUT_KEY inp = new Win32Native.INPUT_KEY();
      inp.type = Win32Native.INPUT_KEYBOARD;
      inp.wVk = vk;
      inp.wScan = (ushort)Win32Native.MapVirtualKey(vk, 0);
      uint flags = keyUp ? Win32Native.KEYEVENTF_KEYUP : 0;
      if (vk == Win32Native.VK_RCONTROL || vk == Win32Native.VK_RMENU) {
        flags |= Win32Native.KEYEVENTF_EXTENDEDKEY;
      }
      inp.dwFlags = flags;
      return inp;
    }

    private static void SendKeys(params Win32Native.INPUT_KEY[] keys) {
      if (keys == null || keys.Length == 0) return;
      Win32Native.SendInput(
        (uint)keys.Length,
        keys,
        Marshal.SizeOf(typeof(Win32Native.INPUT_KEY))
      );
    }

    public static string CaptureJson(long excludeHwndVal) {
      Win32Native.POINT cursor;
      Win32Native.GetCursorPos(out cursor);

      string text = string.Empty;
      bool hasRect = false;
      int rx = cursor.X;
      int ry = cursor.Y;
      int rw = 0;
      int rh = 0;
      string source = "none";

      try {
        IntPtr fg = Win32Native.GetForegroundWindow();
        IntPtr excludeHwnd = new IntPtr(excludeHwndVal);
        if (fg != IntPtr.Zero && (excludeHwnd == IntPtr.Zero || fg != excludeHwnd)) {
          AutomationElement el = AutomationElement.FocusedElement;
          for (int hop = 0; hop < 3 && el != null && string.IsNullOrEmpty(text); hop++) {
            object patternObj;
            if (el.TryGetCurrentPattern(TextPattern.Pattern, out patternObj)) {
              TextPattern tp = patternObj as TextPattern;
              if (tp != null) {
                TextPatternRange[] ranges = tp.GetSelection();
                if (ranges != null && ranges.Length > 0) {
                  for (int i = 0; i < ranges.Length; i++) {
                    string raw = ranges[i].GetText(500);
                    if (string.IsNullOrWhiteSpace(raw)) continue;
                    text = raw.Trim();
                    source = "uia";
                    try {
                      System.Windows.Rect[] rects = ranges[i].GetBoundingRectangles();
                      if (rects != null && rects.Length > 0) {
                        for (int j = 0; j < rects.Length; j++) {
                          System.Windows.Rect b = rects[j];
                          if (!b.IsEmpty &&
                              !double.IsNaN(b.X) &&
                              !double.IsInfinity(b.X) &&
                              b.Width > 0 &&
                              b.Height > 0) {
                            rx = (int)Math.Round(b.X);
                            ry = (int)Math.Round(b.Y);
                            rw = (int)Math.Round(b.Width);
                            rh = (int)Math.Round(b.Height);
                            hasRect = true;
                            break;
                          }
                        }
                      }
                    } catch { }
                    break;
                  }
                }
              }
            }
            if (string.IsNullOrEmpty(text)) {
              try {
                el = TreeWalker.RawViewWalker.GetParent(el);
              } catch {
                el = null;
              }
            }
          }
        }
      } catch {
        source = "none";
      }

      StringBuilder sb = new StringBuilder(192 + text.Length);
      sb.Append("{\"type\":\"lookup_capture\",\"text\":\"").Append(JsonUtil.Escape(text));
      sb.Append("\",\"has_rect\":").Append(hasRect ? "true" : "false");
      sb.Append(",\"x\":").Append(rx);
      sb.Append(",\"y\":").Append(ry);
      sb.Append(",\"w\":").Append(rw);
      sb.Append(",\"h\":").Append(rh);
      sb.Append(",\"cursor_x\":").Append(cursor.X);
      sb.Append(",\"cursor_y\":").Append(cursor.Y);
      sb.Append(",\"source\":\"").Append(source).Append("\"}");
      return sb.ToString();
    }

    public static bool SendCleanCopy() {
      try {
        bool lAlt = (Win32Native.GetAsyncKeyState(Win32Native.VK_LMENU) & 0x8000) != 0;
        bool rAlt = (Win32Native.GetAsyncKeyState(Win32Native.VK_RMENU) & 0x8000) != 0;
        bool lShift = (Win32Native.GetAsyncKeyState(Win32Native.VK_LSHIFT) & 0x8000) != 0;
        bool rShift = (Win32Native.GetAsyncKeyState(Win32Native.VK_RSHIFT) & 0x8000) != 0;
        bool ctrlDown = (Win32Native.GetAsyncKeyState(Win32Native.VK_CONTROL) & 0x8000) != 0;

        List<Win32Native.INPUT_KEY> releaseMods = new List<Win32Native.INPUT_KEY>(4);
        if (lAlt) releaseMods.Add(MakeKey(Win32Native.VK_LMENU, true));
        if (rAlt) releaseMods.Add(MakeKey(Win32Native.VK_RMENU, true));
        if (lShift) releaseMods.Add(MakeKey(Win32Native.VK_LSHIFT, true));
        if (rShift) releaseMods.Add(MakeKey(Win32Native.VK_RSHIFT, true));

        if (releaseMods.Count > 0) {
          SendKeys(releaseMods.ToArray());
          Thread.Sleep(12);
        }

        if (!ctrlDown) {
          SendKeys(MakeKey(Win32Native.VK_LCONTROL, false));
          Thread.Sleep(16);
        }

        SendKeys(MakeKey(Win32Native.VK_C, false));
        Thread.Sleep(18);
        SendKeys(MakeKey(Win32Native.VK_C, true));
        Thread.Sleep(16);

        if (!ctrlDown) {
          SendKeys(MakeKey(Win32Native.VK_LCONTROL, true));
        }

        List<Win32Native.INPUT_KEY> restoreMods = new List<Win32Native.INPUT_KEY>(4);
        if (lAlt) restoreMods.Add(MakeKey(Win32Native.VK_LMENU, false));
        if (rAlt) restoreMods.Add(MakeKey(Win32Native.VK_RMENU, false));
        if (lShift) restoreMods.Add(MakeKey(Win32Native.VK_LSHIFT, false));
        if (rShift) restoreMods.Add(MakeKey(Win32Native.VK_RSHIFT, false));

        if (restoreMods.Count > 0) {
          Thread.Sleep(10);
          SendKeys(restoreMods.ToArray());
        }

        return true;
      } catch {
        return false;
      }
    }
  }

  internal static class ScreenInspector {
    private static readonly object InitLock = new object();
    private static OcrEngine _ocrEngine;
    private static bool _ocrInitAttempted;
    private static ImageCodecInfo _jpegCodec;
    private static bool _jpegInitAttempted;

    private static OcrEngine GetOcrEngine() {
      lock (InitLock) {
        if (_ocrInitAttempted) return _ocrEngine;
        _ocrInitAttempted = true;
        try {
          _ocrEngine = OcrEngine.TryCreateFromUserProfileLanguages();
          if (_ocrEngine == null) {
            IReadOnlyList<Windows.Globalization.Language> langs = OcrEngine.AvailableRecognizerLanguages;
            if (langs != null && langs.Count > 0) {
              _ocrEngine = OcrEngine.TryCreateFromLanguage(langs[0]);
            }
          }
        } catch {
          _ocrEngine = null;
        }
        return _ocrEngine;
      }
    }

    private static ImageCodecInfo GetJpegCodec() {
      lock (InitLock) {
        if (_jpegInitAttempted) return _jpegCodec;
        _jpegInitAttempted = true;
        try {
          ImageCodecInfo[] codecs = ImageCodecInfo.GetImageEncoders();
          for (int i = 0; i < codecs.Length; i++) {
            if (codecs[i].MimeType == "image/jpeg") {
              _jpegCodec = codecs[i];
              break;
            }
          }
        } catch {
          _jpegCodec = null;
        }
        return _jpegCodec;
      }
    }

    private static Bitmap CaptureRegion(int centerX, int centerY, int width, int height, out int left, out int top) {
      int vx = Win32Native.GetSystemMetrics(Win32Native.SM_XVIRTUALSCREEN);
      int vy = Win32Native.GetSystemMetrics(Win32Native.SM_YVIRTUALSCREEN);
      int vw = Math.Max(320, Win32Native.GetSystemMetrics(Win32Native.SM_CXVIRTUALSCREEN));
      int vh = Math.Max(200, Win32Native.GetSystemMetrics(Win32Native.SM_CYVIRTUALSCREEN));

      int cw = Math.Min(width, vw);
      int ch = Math.Min(height, vh);
      left = Math.Max(vx, Math.Min(centerX - cw / 2, vx + vw - cw));
      top = Math.Max(vy, Math.Min(centerY - ch / 2, vy + vh - ch));

      Bitmap bmp = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
      using (Graphics g = Graphics.FromImage(bmp)) {
        g.CopyFromScreen(left, top, 0, 0, new System.Drawing.Size(cw, ch), CopyPixelOperation.SourceCopy);
      }
      return bmp;
    }

    private static OcrResult RunOcr2x(Bitmap src) {
      OcrEngine engine = GetOcrEngine();
      if (engine == null || src == null) return null;

      byte[] bmpBytes;
      using (Bitmap scaled = new Bitmap(src.Width * 2, src.Height * 2, PixelFormat.Format32bppArgb)) {
        using (Graphics g = Graphics.FromImage(scaled)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.DrawImage(src, 0, 0, scaled.Width, scaled.Height);
        }
        using (MemoryStream ms = new MemoryStream()) {
          scaled.Save(ms, ImageFormat.Bmp);
          bmpBytes = ms.ToArray();
        }
      }

      InMemoryRandomAccessStream ras = null;
      SoftwareBitmap softBmp = null;
      try {
        ras = new InMemoryRandomAccessStream();
        using (DataWriter writer = new DataWriter(ras.GetOutputStreamAt(0))) {
          writer.WriteBytes(bmpBytes);
          AsyncUtil.AwaitOp<uint>(writer.StoreAsync(), 1200);
          writer.DetachStream();
        }
        ras.Seek(0);
        BitmapDecoder decoder = AsyncUtil.AwaitOp<BitmapDecoder>(BitmapDecoder.CreateAsync(ras), 1500);
        if (decoder == null) return null;
        softBmp = AsyncUtil.AwaitOp<SoftwareBitmap>(
          decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied),
          1500
        );
        if (softBmp == null) return null;
        return AsyncUtil.AwaitOp<OcrResult>(engine.RecognizeAsync(softBmp), 1800);
      } catch {
        return null;
      } finally {
        if (softBmp != null) {
          try { softBmp.Dispose(); } catch { }
        }
        if (ras != null) {
          try { ras.Dispose(); } catch { }
        }
      }
    }

    private static string EncodePreviewDataUrl(Bitmap src, int maxW, int maxH) {
      double scale = Math.Min(1.0, Math.Min((double)maxW / src.Width, (double)maxH / src.Height));
      int tw = Math.Max(1, (int)Math.Round(src.Width * scale));
      int th = Math.Max(1, (int)Math.Round(src.Height * scale));

      using (Bitmap thumb = new Bitmap(tw, th, PixelFormat.Format24bppRgb)) {
        using (Graphics g = Graphics.FromImage(thumb)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.DrawImage(src, 0, 0, tw, th);
        }
        using (MemoryStream ms = new MemoryStream()) {
          ImageCodecInfo jpeg = GetJpegCodec();
          if (jpeg != null) {
            using (EncoderParameters ep = new EncoderParameters(1))
            using (EncoderParameter qualityParam = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 82L)) {
              ep.Param[0] = qualityParam;
              thumb.Save(ms, jpeg, ep);
            }
            return "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray());
          }
          thumb.Save(ms, ImageFormat.Png);
          return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
        }
      }
    }

    private static List<string> ExtractPalette(Bitmap bmp, out bool isFlat) {
      Dictionary<int, int> buckets = new Dictionary<int, int>();
      int stepX = Math.Max(1, bmp.Width / 24);
      int stepY = Math.Max(1, bmp.Height / 16);

      int minLum = 255;
      int maxLum = 0;

      for (int y = 0; y < bmp.Height; y += stepY) {
        for (int x = 0; x < bmp.Width; x += stepX) {
          System.Drawing.Color c = bmp.GetPixel(x, y);
          int lum = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;

          int qr = Math.Min(255, (c.R / 24) * 24 + 12);
          int qg = Math.Min(255, (c.G / 24) * 24 + 12);
          int qb = Math.Min(255, (c.B / 24) * 24 + 12);
          int key = (qr << 16) | (qg << 8) | qb;
          int count;
          buckets.TryGetValue(key, out count);
          buckets[key] = count + 1;
        }
      }

      isFlat = (maxLum - minLum) < 18 && buckets.Count <= 2;

      List<KeyValuePair<int, int>> sorted = new List<KeyValuePair<int, int>>(buckets);
      sorted.Sort(delegate(KeyValuePair<int, int> a, KeyValuePair<int, int> b) {
        return b.Value.CompareTo(a.Value);
      });

      List<int> picked = new List<int>(4);
      for (int i = 0; i < sorted.Count && picked.Count < 4; i++) {
        int rgb = sorted[i].Key;
        int r = (rgb >> 16) & 255;
        int g = (rgb >> 8) & 255;
        int b = rgb & 255;

        bool tooClose = false;
        for (int j = 0; j < picked.Count; j++) {
          int pr = (picked[j] >> 16) & 255;
          int pg = (picked[j] >> 8) & 255;
          int pb = picked[j] & 255;
          int dist = Math.Abs(r - pr) + Math.Abs(g - pg) + Math.Abs(b - pb);
          if (dist < 72) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) picked.Add(rgb);
      }

      List<string> hexes = new List<string>(picked.Count);
      for (int i = 0; i < picked.Count; i++) {
        hexes.Add(string.Format("#{0:X6}", picked[i]));
      }
      return hexes;
    }

    private static bool IsDesktopOrTaskbarAt(int cx, int cy) {
      try {
        Win32Native.POINT pt = new Win32Native.POINT { X = cx, Y = cy };
        IntPtr hwnd = Win32Native.WindowFromPoint(pt);
        if (hwnd == IntPtr.Zero) return false;
        IntPtr root = Win32Native.GetAncestor(hwnd, Win32Native.GA_ROOT);
        if (root != IntPtr.Zero) hwnd = root;
        StringBuilder sb = new StringBuilder(128);
        Win32Native.GetClassName(hwnd, sb, sb.Capacity);
        string cls = sb.ToString();
        return cls == "Progman" ||
          cls == "WorkerW" ||
          cls == "Shell_TrayWnd" ||
          cls == "Shell_SecondaryTrayWnd";
      } catch {
        return false;
      }
    }

    private static bool IsCenterRichVisual(Bitmap crop) {
      int w = Math.Min(96, crop.Width);
      int h = Math.Min(96, crop.Height);
      int sx = (crop.Width - w) / 2;
      int sy = (crop.Height - h) / 2;

      HashSet<int> buckets = new HashSet<int>();
      int minLum = 255;
      int maxLum = 0;

      for (int y = sy; y < sy + h; y += 4) {
        for (int x = sx; x < sx + w; x += 4) {
          System.Drawing.Color c = crop.GetPixel(x, y);
          int lum = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
          int key = ((c.R >> 4) << 8) | ((c.G >> 4) << 4) | (c.B >> 4);
          buckets.Add(key);
        }
      }

      return buckets.Count >= 14 && (maxLum - minLum) >= 34;
    }

    public static string InspectJson(int cx, int cy, bool allowVisualFallback) {
      bool isImageEl = false;
      string altText = string.Empty;

      try {
        AutomationElement el = AutomationElement.FromPoint(new System.Windows.Point(cx, cy));
        for (int hop = 0; hop < 2 && el != null && !isImageEl; hop++) {
          if (el.Current.ControlType == ControlType.Image) {
            isImageEl = true;
            string name = el.Current.Name;
            if (!string.IsNullOrWhiteSpace(name)) {
              altText = name.Trim();
              if (altText.Length > 120) altText = altText.Substring(0, 120);
            }
          } else {
            el = TreeWalker.RawViewWalker.GetParent(el);
          }
        }
      } catch { }

      int stripLeft, stripTop;
      string allOcrText = string.Empty;
      try {
        using (Bitmap strip = CaptureRegion(cx, cy, 480, 160, out stripLeft, out stripTop)) {
          OcrResult ocr = RunOcr2x(strip);
          if (ocr != null && ocr.Lines != null && ocr.Lines.Count > 0) {
            allOcrText = (ocr.Text ?? string.Empty).Trim();
            if (allOcrText.Length > 260) allOcrText = allOcrText.Substring(0, 260);

            double lx = (cx - stripLeft) * 2.0;
            double ly = (cy - stripTop) * 2.0;
            const double pad = 20.0;

            string bestWord = string.Empty;
            string bestLine = string.Empty;
            Windows.Foundation.Rect bestRect = new Windows.Foundation.Rect();
            double bestDist = double.MaxValue;

            for (int i = 0; i < ocr.Lines.Count; i++) {
              OcrLine line = ocr.Lines[i];
              if (line == null || line.Words == null) continue;
              for (int j = 0; j < line.Words.Count; j++) {
                OcrWord w = line.Words[j];
                if (w == null || string.IsNullOrWhiteSpace(w.Text)) continue;
                Windows.Foundation.Rect r = w.BoundingRect;
                if (lx >= r.X - pad &&
                    lx <= r.X + r.Width + pad &&
                    ly >= r.Y - pad &&
                    ly <= r.Y + r.Height + pad) {
                  double dcx = (r.X + r.Width * 0.5) - lx;
                  double dcy = (r.Y + r.Height * 0.5) - ly;
                  double d = dcx * dcx + dcy * dcy;
                  if (d < bestDist) {
                    bestDist = d;
                    bestWord = w.Text.Trim();
                    bestLine = (line.Text ?? string.Empty).Trim();
                    bestRect = r;
                  }
                }
              }
            }

            if (!string.IsNullOrEmpty(bestWord)) {
              int wx = stripLeft + (int)Math.Round(bestRect.X / 2.0);
              int wy = stripTop + (int)Math.Round(bestRect.Y / 2.0);
              int ww = Math.Max(8, (int)Math.Round(bestRect.Width / 2.0));
              int wh = Math.Max(8, (int)Math.Round(bestRect.Height / 2.0));

              StringBuilder sb = new StringBuilder(220 + bestWord.Length + bestLine.Length);
              sb.Append("{\"type\":\"lookup_screen\",\"mode\":\"ocr_word\"");
              sb.Append(",\"word\":\"").Append(JsonUtil.Escape(bestWord));
              sb.Append("\",\"line\":\"").Append(JsonUtil.Escape(bestLine));
              sb.Append("\",\"x\":").Append(wx);
              sb.Append(",\"y\":").Append(wy);
              sb.Append(",\"w\":").Append(ww);
              sb.Append(",\"h\":").Append(wh);
              sb.Append("}");
              return sb.ToString();
            }
          }
        }
      } catch { }

      if (!IsDesktopOrTaskbarAt(cx, cy)) {
        try {
          int vLeft, vTop;
          using (Bitmap crop = CaptureRegion(cx, cy, 320, 210, out vLeft, out vTop)) {
            bool isFlat;
            List<string> colors = ExtractPalette(crop, out isFlat);
            bool richCenter = IsCenterRichVisual(crop);
            if (isImageEl || richCenter || (allowVisualFallback && !isFlat)) {
              string preview = EncodePreviewDataUrl(crop, 260, 172);
              StringBuilder sb = new StringBuilder(256 + preview.Length + allOcrText.Length);
              sb.Append("{\"type\":\"lookup_screen\",\"mode\":\"visual\"");
              sb.Append(",\"preview\":\"").Append(JsonUtil.Escape(preview));
              sb.Append("\",\"alt_text\":\"").Append(JsonUtil.Escape(altText));
              sb.Append("\",\"ocr_text\":\"").Append(JsonUtil.Escape(allOcrText));
              sb.Append("\",\"colors\":[");
              for (int i = 0; i < colors.Count; i++) {
                if (i > 0) sb.Append(',');
                sb.Append('"').Append(colors[i]).Append('"');
              }
              sb.Append("],\"x\":").Append(cx);
              sb.Append(",\"y\":").Append(cy);
              sb.Append(",\"w\":").Append(crop.Width);
              sb.Append(",\"h\":").Append(crop.Height);
              sb.Append("}");
              return sb.ToString();
            }
          }
        } catch { }
      }

      return "{\"type\":\"lookup_screen\",\"mode\":\"none\"}";
    }
  }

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

    public void StartOnThread() {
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

          if (cc == 0) continue;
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

    private static LookupEngine _lookup;

    private static GlobalSystemMediaTransportControlsSessionManager _mgr;
    private static string _lastTrackKey = string.Empty;
    private static string _lastArt = string.Empty;

    private static void WriteLineSafe(string json) {
      lock (OutLock) {
        Console.Out.WriteLine(json);
        Console.Out.Flush();
      }
    }

    private static GlobalSystemMediaTransportControlsSessionManager GetManager() {
      if (_mgr != null) return _mgr;
      try {
        _mgr = AsyncUtil.AwaitOp<GlobalSystemMediaTransportControlsSessionManager>(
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
        stream = AsyncUtil.AwaitOp<IRandomAccessStreamWithContentType>(thumbRef.OpenReadAsync(), 2500);
        if (stream == null || stream.Size == 0 || stream.Size > 350000) {
          return string.Empty;
        }
        uint size = (uint)stream.Size;
        reader = new DataReader(stream.GetInputStreamAt(0));
        uint loaded = AsyncUtil.AwaitOp<uint>(reader.LoadAsync(size), 2500);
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

        GlobalSystemMediaTransportControlsSessionMediaProperties props =
          AsyncUtil.AwaitOp<GlobalSystemMediaTransportControlsSessionMediaProperties>(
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
      sb.Append(",\"title\":\"").Append(JsonUtil.Escape(entry.Title));
      sb.Append("\",\"artist\":\"").Append(JsonUtil.Escape(entry.Artist));
      sb.Append("\",\"album\":\"").Append(JsonUtil.Escape(entry.Album));
      sb.Append("\",\"app\":\"").Append(JsonUtil.Escape(entry.App));
      sb.Append("\",\"art\":\"").Append(JsonUtil.Escape(_lastArt));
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
              AsyncUtil.AwaitOp<bool>(target.Session.TryTogglePlayPauseAsync(), 1500);
              Thread.Sleep(60);
            } else if (action == "next") {
              AsyncUtil.AwaitOp<bool>(target.Session.TrySkipNextAsync(), 1500);
              Thread.Sleep(80);
            } else if (action == "prev") {
              AsyncUtil.AwaitOp<bool>(target.Session.TrySkipPreviousAsync(), 1500);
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

      _lookup = new LookupEngine(WriteLineSafe);
      Thread lookupThread = new Thread(_lookup.StartOnThread);
      lookupThread.SetApartmentState(ApartmentState.STA);
      lookupThread.IsBackground = true;
      lookupThread.Start();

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
          continue;
        }

        if (line.StartsWith("lookup:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          long hwnd = 0;
          if (parts.Length >= 2) long.TryParse(parts[1], out hwnd);
          _lookup.Enable(hwnd);
          continue;
        }

        if (line == "lookup:off") {
          _lookup.Disable();
          continue;
        }

        if (line == "lookup:reset") {
          _lookup.RequestReset();
          continue;
        }

        if (line == "lookup:dismiss_on") {
          _lookup.SetDismissWatch(true);
          continue;
        }

        if (line == "lookup:dismiss_off") {
          _lookup.SetDismissWatch(false);
          continue;
        }

        if (line.StartsWith("lookup:capture", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          long excludeHwnd = 0;
          if (parts.Length >= 2) long.TryParse(parts[1], out excludeHwnd);
          ThreadPool.QueueUserWorkItem(delegate {
            WriteLineSafe(SelectionCapture.CaptureJson(excludeHwnd));
          });
          continue;
        }

        if (line == "lookup:send_copy") {
          ThreadPool.QueueUserWorkItem(delegate {
            bool ok = SelectionCapture.SendCleanCopy();
            WriteLineSafe(ok
              ? "{\"type\":\"lookup_copy\",\"ok\":true}"
              : "{\"type\":\"lookup_copy\",\"ok\":false}");
          });
          continue;
        }

        if (line.StartsWith("lookup:screen", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          int sx = 0, sy = 0;
          bool hasCoords = parts.Length >= 3 &&
            int.TryParse(parts[1], out sx) &&
            int.TryParse(parts[2], out sy);
          if (!hasCoords) {
            Win32Native.POINT curPt;
            Win32Native.GetCursorPos(out curPt);
            sx = curPt.X;
            sy = curPt.Y;
          }
          bool allowVisual = parts.Length >= 4 && parts[3] == "1";
          ThreadPool.QueueUserWorkItem(delegate {
            WriteLineSafe(ScreenInspector.InspectJson(sx, sy, allowVisual));
          });
        }
      }

      _running = false;
      _lookup.Shutdown();
      FsWake.Set();
      DragWake.Set();
    }
  }
}