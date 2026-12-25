using System;
using System.IO;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace RippleHelper {
  internal sealed class PrivacyMonitor {
    private const string StoreRoot = @"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\";

    private readonly Action<string> _emit;
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private volatile bool _enabled;
    private bool _hasLast;
    private bool _lastCam;
    private bool _lastMic;
    private string _lastCamApp = string.Empty;
    private string _lastMicApp = string.Empty;

    public PrivacyMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(Loop);
      t.IsBackground = true;
      t.Start();
    }

    public void SetEnabled(bool enabled) {
      _enabled = enabled;
      if (!enabled) {
        if (_hasLast && (_lastCam || _lastMic)) {
          _emit("{\"type\":\"privacy\",\"cam\":false,\"mic\":false,\"cam_app\":\"\",\"mic_app\":\"\"}");
        }
        _hasLast = false;
        _lastCam = false;
        _lastMic = false;
        _lastCamApp = string.Empty;
        _lastMicApp = string.Empty;
      } else {
        _hasLast = false;
      }
      _wake.Set();
    }

    public void Shutdown() {
      _running = false;
      _enabled = false;
      _wake.Set();
    }

    private static string FormatAppName(string keyName, bool isNonPackaged) {
      if (string.IsNullOrEmpty(keyName)) return "App";
      string raw = keyName;
      if (isNonPackaged) {
        string pathLike = raw.Replace('#', '\\');
        raw = Path.GetFileNameWithoutExtension(pathLike);
      } else {
        int under = raw.IndexOf('_');
        if (under > 0) raw = raw.Substring(0, under);
        int dot = raw.LastIndexOf('.');
        if (dot >= 0 && dot + 1 < raw.Length) raw = raw.Substring(dot + 1);
      }

      if (string.IsNullOrWhiteSpace(raw)) return "App";
      string low = raw.ToLowerInvariant();
      if (low == "msedge") return "Edge";
      if (low == "chrome") return "Chrome";
      if (low == "firefox") return "Firefox";
      if (low == "brave") return "Brave";
      if (low == "code") return "VS Code";
      if (low == "obs64" || low == "obs32") return "OBS";
      if (low == "windowscamera") return "Camera";
      if (low == "whatsappdesktop" || low == "whatsapp") return "WhatsApp";

      if (raw.Length == 1) return raw.ToUpperInvariant();
      return char.ToUpperInvariant(raw[0]) + raw.Substring(1);
    }

    private static bool IsSubkeyActive(RegistryKey key) {
      if (key == null) return false;
      try {
        object startObj = key.GetValue("LastUsedTimeStart");
        object stopObj = key.GetValue("LastUsedTimeStop");
        if (startObj == null || stopObj == null) return false;
        long start = Convert.ToInt64(startObj);
        long stop = Convert.ToInt64(stopObj);
        return start > 0 && stop == 0;
      } catch {
        return false;
      }
    }

    private static string FindActiveApp(string capability) {
      try {
        using (RegistryKey root = Registry.CurrentUser.OpenSubKey(StoreRoot + capability)) {
          if (root == null) return string.Empty;
          string[] names = root.GetSubKeyNames();
          for (int i = 0; i < names.Length; i++) {
            string name = names[i];
            if (string.Equals(name, "NonPackaged", StringComparison.OrdinalIgnoreCase)) {
              using (RegistryKey np = root.OpenSubKey(name)) {
                if (np == null) continue;
                string[] npNames = np.GetSubKeyNames();
                for (int j = 0; j < npNames.Length; j++) {
                  using (RegistryKey appKey = np.OpenSubKey(npNames[j])) {
                    if (IsSubkeyActive(appKey)) {
                      return FormatAppName(npNames[j], true);
                    }
                  }
                }
              }
            } else {
              using (RegistryKey appKey = root.OpenSubKey(name)) {
                if (IsSubkeyActive(appKey)) {
                  return FormatAppName(name, false);
                }
              }
            }
          }
        }
      } catch { }
      return string.Empty;
    }

    private void Loop() {
      while (_running) {
        if (!_enabled) {
          _wake.WaitOne(1000);
          continue;
        }

        string camApp = FindActiveApp("webcam");
        string micApp = FindActiveApp("microphone");
        bool cam = camApp.Length > 0;
        bool mic = micApp.Length > 0;

        if (!_hasLast || cam != _lastCam || mic != _lastMic || camApp != _lastCamApp || micApp != _lastMicApp) {
          _hasLast = true;
          _lastCam = cam;
          _lastMic = mic;
          _lastCamApp = camApp;
          _lastMicApp = micApp;

          StringBuilder sb = new StringBuilder(128);
          sb.Append("{\"type\":\"privacy\",\"cam\":").Append(cam ? "true" : "false");
          sb.Append(",\"mic\":").Append(mic ? "true" : "false");
          sb.Append(",\"cam_app\":\"").Append(JsonUtil.Escape(camApp));
          sb.Append("\",\"mic_app\":\"").Append(JsonUtil.Escape(micApp)).Append("\"}");
          _emit(sb.ToString());
        }

        _wake.WaitOne(1000);
      }
    }
  }
}