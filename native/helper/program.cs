using System;
using System.Text;
using System.Threading;

namespace RippleHelper {
  internal static class Program {
    private static readonly object OutLock = new object();

    private static void WriteLineSafe(string json) {
      lock (OutLock) {
        Console.Out.WriteLine(json);
        Console.Out.Flush();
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

      MediaController media = new MediaController(WriteLineSafe);
      FullscreenMonitor fullscreen = new FullscreenMonitor(WriteLineSafe);
      DragMonitor drag = new DragMonitor(WriteLineSafe);
      LookupEngine lookup = new LookupEngine(WriteLineSafe);
      AudioMonitor audio = new AudioMonitor(WriteLineSafe);
      BrightnessMonitor brightness = new BrightnessMonitor(WriteLineSafe);
      PrivacyMonitor privacy = new PrivacyMonitor(WriteLineSafe);
      ToastMirror toastMirror = new ToastMirror(WriteLineSafe);

      fullscreen.Start();
      drag.Start();
      lookup.Start();
      audio.Start();
      privacy.Start();

      const string visionOcrPrefix = "vision:ocr ";

      while (true) {
        string line = Console.In.ReadLine();
        if (line == null) break;
        line = line.Trim();
        if (line.Length == 0) continue;
        if (line == "quit") break;

        if (line.StartsWith("media:", StringComparison.Ordinal)) {
          media.HandleCommand(line.Substring(6));
          continue;
        }

        if (line == "hw:on") {
          audio.SetHudEnabled(true);
          brightness.SetEnabled(true);
          continue;
        }

        if (line == "hw:off") {
          audio.SetHudEnabled(false);
          brightness.SetEnabled(false);
          continue;
        }

        if (line == "meter:on") {
          audio.SetMeterEnabled(true);
          continue;
        }

        if (line == "meter:off") {
          audio.SetMeterEnabled(false);
          continue;
        }

        if (line == "privacy:on") {
          privacy.SetEnabled(true);
          continue;
        }

        if (line == "privacy:off") {
          privacy.SetEnabled(false);
          continue;
        }

        if (line.StartsWith("toast:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          bool autoDismiss = parts.Length >= 2 && (parts[1] == "1" || string.Equals(parts[1], "dismiss", StringComparison.OrdinalIgnoreCase));
          toastMirror.SetConfig(true, autoDismiss);
          continue;
        }

        if (line == "toast:off") {
          toastMirror.SetConfig(false, false);
          continue;
        }

        if (line.StartsWith("fs:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          int pid = 0;
          long hwnd = 0;
          if (parts.Length >= 2) int.TryParse(parts[1], out pid);
          if (parts.Length >= 3) long.TryParse(parts[2], out hwnd);
          fullscreen.Enable(pid, hwnd);
          continue;
        }

        if (line == "fs:off") {
          fullscreen.Disable();
          continue;
        }

        if (line.StartsWith("drag:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          long hwnd = 0;
          if (parts.Length >= 2) long.TryParse(parts[1], out hwnd);
          drag.Enable(hwnd);
          continue;
        }

        if (line == "drag:off") {
          drag.Disable();
          continue;
        }

        if (line.StartsWith("lookup:on", StringComparison.Ordinal)) {
          string[] parts = line.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
          long hwnd = 0;
          if (parts.Length >= 2) long.TryParse(parts[1], out hwnd);
          lookup.Enable(hwnd);
          continue;
        }

        if (line == "lookup:off") {
          lookup.Disable();
          continue;
        }

        if (line == "lookup:reset") {
          lookup.RequestReset();
          continue;
        }

        if (line == "lookup:dismiss_on") {
          lookup.SetDismissWatch(true);
          continue;
        }

        if (line == "lookup:dismiss_off") {
          lookup.SetDismissWatch(false);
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
          continue;
        }

        if (line.StartsWith(visionOcrPrefix, StringComparison.Ordinal)) {
          string imgPath = line.Substring(visionOcrPrefix.Length).Trim().Trim('"');
          ThreadPool.QueueUserWorkItem(delegate {
            WriteLineSafe(ScreenInspector.OcrFileJson(imgPath));
          });
        }
      }

      toastMirror.Shutdown();
      brightness.Shutdown();
      audio.Shutdown();
      privacy.Shutdown();
      lookup.Shutdown();
      fullscreen.Shutdown();
      drag.Shutdown();
    }
  }
}