using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace RippleHelper {
  [StructLayout(LayoutKind.Sequential)]
  internal struct DEVPROPKEY {
    public Guid fmtid;
    public uint pid;
  }

  [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioSessionManager2 {
    [PreserveSig] int GetAudioSessionControl(IntPtr audioSessionGuid, uint streamFlags, out IntPtr sessionControl);
    [PreserveSig] int GetSimpleAudioVolume(IntPtr audioSessionGuid, uint streamFlags, out IntPtr audioVolume);
    [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessionEnum);
    [PreserveSig] int RegisterSessionNotification(IntPtr sessionNotification);
    [PreserveSig] int UnregisterSessionNotification(IntPtr sessionNotification);
    [PreserveSig] int RegisterDuckNotification([MarshalAs(UnmanagedType.LPWStr)] string sessionId, IntPtr duckNotification);
    [PreserveSig] int UnregisterDuckNotification(IntPtr duckNotification);
  }

  [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioSessionEnumerator {
    [PreserveSig] int GetCount(out int sessionCount);
    [PreserveSig] int GetSession(int sessionIndex, out IAudioSessionControl session);
  }

  [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioSessionControl {
    [PreserveSig] int GetState(out int state);
    [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string displayName);
    [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
    [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
    [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
    [PreserveSig] int GetGroupingParam(out Guid groupingParam);
    [PreserveSig] int SetGroupingParam(ref Guid overrideParam, ref Guid eventContext);
    [PreserveSig] int RegisterAudioSessionNotification(IntPtr client);
    [PreserveSig] int UnregisterAudioSessionNotification(IntPtr client);
  }

  [Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioSessionControl2 {
    [PreserveSig] int GetState(out int state);
    [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string displayName);
    [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
    [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
    [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string value, ref Guid eventContext);
    [PreserveSig] int GetGroupingParam(out Guid groupingParam);
    [PreserveSig] int SetGroupingParam(ref Guid overrideParam, ref Guid eventContext);
    [PreserveSig] int RegisterAudioSessionNotification(IntPtr client);
    [PreserveSig] int UnregisterAudioSessionNotification(IntPtr client);
    [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string retVal);
    [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string retVal);
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
    [PreserveSig] int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool optOut);
  }

  internal sealed class PrivacyMonitor {
    private const string StoreRoot = @"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\";
    private const string CameraClassGuid = "{ca3e7ab9-b4c3-4ae6-8251-579ef933890f}";

    private const int ECapture = 1;
    private const int DeviceStateActive = 1;
    private const int ClsCtxAll = 23;
    private const int SessionStateActive = 1;
    private const int PowerDeviceD0 = 1;

    private const uint CrSuccess = 0;
    private const uint CmGetIdListPresentClass = 0x00000300;
    private const uint CmGetInterfaceListPresent = 0;

    private static readonly Guid IidSessionManager2 = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
    private static readonly Guid KsCategoryVideoCamera = new Guid("E5323777-F976-4F5B-9B55-B94699C46E44");
    private static readonly DEVPROPKEY DevPkeyPowerData = new DEVPROPKEY {
      fmtid = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),
      pid = 32
    };
    private static readonly DEVPROPKEY DevPkeyInstanceId = new DEVPROPKEY {
      fmtid = new Guid("78C34FC8-104A-4ACA-9EA4-524D52996E57"),
      pid = 256
    };

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_ID_List_SizeW(out uint len, string filter, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_ID_ListW(string filter, [Out] char[] buffer, uint bufferLen, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_Interface_List_SizeW(out uint len, ref Guid classGuid, string deviceId, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_Interface_ListW(ref Guid classGuid, string deviceId, [Out] char[] buffer, uint bufferLen, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_Interface_PropertyW(
      string deviceInterface,
      ref DEVPROPKEY propertyKey,
      out uint propertyType,
      [Out] byte[] buffer,
      ref uint bufferSize,
      uint flags
    );

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Locate_DevNodeW(out uint devInst, string deviceId, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_DevNode_PropertyW(
      uint devInst,
      ref DEVPROPKEY propertyKey,
      out uint propertyType,
      [Out] byte[] buffer,
      ref uint bufferSize,
      uint flags
    );

    private readonly Action<string> _emit;
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private volatile bool _enabled;
    private bool _hasLast;
    private bool _lastCam;
    private bool _lastMic;
    private string _lastCamApp = string.Empty;
    private string _lastMicApp = string.Empty;

    private IMMDeviceEnumerator _enumerator;

    public PrivacyMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(Loop);
      t.SetApartmentState(ApartmentState.MTA);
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

    private static string NormalizeDisplayName(string raw) {
      if (string.IsNullOrWhiteSpace(raw)) return "App";
      string low = raw.Trim().ToLowerInvariant();
      if (low == "msedge") return "Edge";
      if (low == "chrome") return "Chrome";
      if (low == "firefox") return "Firefox";
      if (low == "brave") return "Brave";
      if (low == "code") return "VS Code";
      if (low == "obs64" || low == "obs32") return "OBS";
      if (low == "windowscamera") return "Camera";
      if (low == "soundrecorder" || low == "windowssoundrecorder" || low == "voicerecorder") return "Sound Recorder";
      if (low == "whatsappdesktop" || low == "whatsapp") return "WhatsApp";
      if (low == "discord") return "Discord";
      if (low == "ms-teams" || low == "teams") return "Teams";
      if (low == "zoom") return "Zoom";
      if (low == "telegram") return "Telegram";

      string clean = raw.Trim();
      if (clean.Length == 1) return clean.ToUpperInvariant();
      return char.ToUpperInvariant(clean[0]) + clean.Substring(1);
    }

    private static string FormatRegistryAppName(string keyName, bool isNonPackaged) {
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
      return NormalizeDisplayName(raw);
    }

    private static bool IsSubkeyActive(RegistryKey key) {
      if (key == null) return false;
      try {
        object startObj = key.GetValue("LastUsedTimeStart");
        if (startObj == null) return false;
        long start = Convert.ToInt64(startObj);
        if (start <= 0) return false;

        object stopObj = key.GetValue("LastUsedTimeStop");
        if (stopObj == null) return true;
        long stop = Convert.ToInt64(stopObj);
        return stop == 0 || stop < start;
      } catch {
        return false;
      }
    }

    private static string ScanHiveCapability(RegistryHive hive, string capability) {
      try {
        using (RegistryKey baseKey = RegistryKey.OpenBaseKey(hive, RegistryView.Registry64))
        using (RegistryKey root = baseKey.OpenSubKey(StoreRoot + capability)) {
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
                      return FormatRegistryAppName(npNames[j], true);
                    }
                  }
                }
              }
            } else {
              using (RegistryKey appKey = root.OpenSubKey(name)) {
                if (IsSubkeyActive(appKey)) {
                  return FormatRegistryAppName(name, false);
                }
              }
            }
          }
        }
      } catch { }
      return string.Empty;
    }

    private static string FindActiveRegistryApp(string capability) {
      string app = ScanHiveCapability(RegistryHive.CurrentUser, capability);
      if (app.Length > 0) return app;
      return ScanHiveCapability(RegistryHive.LocalMachine, capability);
    }

    private static bool IsDevNodePoweredOn(string instanceId) {
      if (string.IsNullOrEmpty(instanceId)) return false;
      uint devInst;
      if (CM_Locate_DevNodeW(out devInst, instanceId, 0) != CrSuccess) {
        return false;
      }

      byte[] buf = new byte[128];
      uint size = (uint)buf.Length;
      uint propType;
      DEVPROPKEY key = DevPkeyPowerData;
      if (CM_Get_DevNode_PropertyW(devInst, ref key, out propType, buf, ref size, 0) != CrSuccess || size < 8) {
        return false;
      }

      int powerState = BitConverter.ToInt32(buf, 4);
      return powerState == PowerDeviceD0;
    }

    private static bool IsCameraClassActive() {
      try {
        uint len;
        if (CM_Get_Device_ID_List_SizeW(out len, CameraClassGuid, CmGetIdListPresentClass) != CrSuccess || len <= 1) {
          return false;
        }

        char[] buf = new char[len];
        if (CM_Get_Device_ID_ListW(CameraClassGuid, buf, len, CmGetIdListPresentClass) != CrSuccess) {
          return false;
        }

        string[] ids = new string(buf, 0, (int)len).Split(new char[] { '\0' }, StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < ids.Length; i++) {
          if (IsDevNodePoweredOn(ids[i])) return true;
        }
      } catch { }
      return false;
    }

    private static bool IsCameraInterfaceActive() {
      try {
        Guid cat = KsCategoryVideoCamera;
        uint len;
        if (CM_Get_Device_Interface_List_SizeW(out len, ref cat, null, CmGetInterfaceListPresent) != CrSuccess || len <= 1) {
          return false;
        }

        char[] buf = new char[len];
        if (CM_Get_Device_Interface_ListW(ref cat, null, buf, len, CmGetInterfaceListPresent) != CrSuccess) {
          return false;
        }

        string[] paths = new string(buf, 0, (int)len).Split(new char[] { '\0' }, StringSplitOptions.RemoveEmptyEntries);
        byte[] idBuf = new byte[512];
        for (int i = 0; i < paths.Length; i++) {
          uint idSize = (uint)idBuf.Length;
          uint propType;
          DEVPROPKEY key = DevPkeyInstanceId;
          if (CM_Get_Device_Interface_PropertyW(paths[i], ref key, out propType, idBuf, ref idSize, 0) != CrSuccess || idSize < 4) {
            continue;
          }
          string instId = Encoding.Unicode.GetString(idBuf, 0, (int)idSize).TrimEnd('\0');
          if (IsDevNodePoweredOn(instId)) return true;
        }
      } catch { }
      return false;
    }

    private static bool IsAnyCameraHardwareActive() {
      if (IsCameraClassActive()) return true;
      return IsCameraInterfaceActive();
    }

    private static string ProbeDeviceSessions(IMMDevice dev) {
      IAudioSessionManager2 mgr = null;
      IAudioSessionEnumerator enumerator = null;
      try {
        object mgrObj;
        Guid iid = IidSessionManager2;
        if (dev.Activate(ref iid, ClsCtxAll, IntPtr.Zero, out mgrObj) != 0 || mgrObj == null) {
          return string.Empty;
        }
        mgr = mgrObj as IAudioSessionManager2;
        if (mgr == null) return string.Empty;

        if (mgr.GetSessionEnumerator(out enumerator) != 0 || enumerator == null) {
          return string.Empty;
        }

        int count;
        if (enumerator.GetCount(out count) != 0 || count <= 0) return string.Empty;

        for (int i = 0; i < count; i++) {
          IAudioSessionControl ctrl = null;
          try {
            if (enumerator.GetSession(i, out ctrl) != 0 || ctrl == null) continue;
            int state;
            if (ctrl.GetState(out state) != 0 || state != SessionStateActive) continue;

            IAudioSessionControl2 ctrl2 = ctrl as IAudioSessionControl2;
            if (ctrl2 != null) {
              if (ctrl2.IsSystemSoundsSession() == 0) continue;
              uint pid;
              if (ctrl2.GetProcessId(out pid) == 0 && pid > 0) {
                try {
                  using (Process proc = Process.GetProcessById((int)pid)) {
                    if (!string.IsNullOrWhiteSpace(proc.ProcessName)) {
                      return NormalizeDisplayName(proc.ProcessName);
                    }
                  }
                } catch { }
              }
            }

            return "App";
          } finally {
            if (ctrl != null) {
              try { Marshal.ReleaseComObject(ctrl); } catch { }
            }
          }
        }
      } catch {
      } finally {
        if (enumerator != null) {
          try { Marshal.ReleaseComObject(enumerator); } catch { }
        }
        if (mgr != null) {
          try { Marshal.ReleaseComObject(mgr); } catch { }
        }
      }
      return string.Empty;
    }

    private string FindActiveCaptureApp() {
      IMMDeviceCollection col = null;
      try {
        if (_enumerator == null) {
          _enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
        }

        if (_enumerator.EnumAudioEndpoints(ECapture, DeviceStateActive, out col) != 0 || col == null) {
          return string.Empty;
        }

        uint count;
        if (col.GetCount(out count) != 0 || count == 0) return string.Empty;

        for (uint i = 0; i < count; i++) {
          IMMDevice dev = null;
          try {
            if (col.Item(i, out dev) != 0 || dev == null) continue;
            string app = ProbeDeviceSessions(dev);
            if (app.Length > 0) return app;
          } finally {
            if (dev != null) {
              try { Marshal.ReleaseComObject(dev); } catch { }
            }
          }
        }
      } catch {
        ReleaseEnumerator();
      } finally {
        if (col != null) {
          try { Marshal.ReleaseComObject(col); } catch { }
        }
      }
      return string.Empty;
    }

    private void ReleaseEnumerator() {
      if (_enumerator != null) {
        try { Marshal.ReleaseComObject(_enumerator); } catch { }
        _enumerator = null;
      }
    }

    private void Loop() {
      while (_running) {
        if (!_enabled) {
          _wake.WaitOne(1000);
          continue;
        }

        string camApp = FindActiveRegistryApp("webcam");
        bool cam = camApp.Length > 0 || IsAnyCameraHardwareActive();

        string micApp = FindActiveCaptureApp();
        if (micApp.Length == 0) {
          micApp = FindActiveRegistryApp("microphone");
        }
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

        _wake.WaitOne(500);
      }

      ReleaseEnumerator();
    }
  }
}