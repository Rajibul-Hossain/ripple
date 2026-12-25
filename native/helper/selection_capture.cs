using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Automation.Text;

namespace RippleHelper {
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
}