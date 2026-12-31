using System;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;

namespace RippleHelper {
  [StructLayout(LayoutKind.Sequential)]
  internal struct PROPERTYKEY {
    public Guid fmtid;
    public uint pid;
  }

  [StructLayout(LayoutKind.Sequential)]
  internal struct AUDIO_VOLUME_NOTIFICATION_DATA {
    public Guid guidEventContext;
    public int bMuted;
    public float fMasterVolume;
    public uint nChannels;
  }

  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  internal class MMDeviceEnumeratorCom { }

  [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IMMDeviceCollection {
    [PreserveSig] int GetCount(out uint deviceCount);
    [PreserveSig] int Item(uint deviceIndex, out IMMDevice device);
  }

  [Guid("7991EEC9-7E89-4D85-8390-6C703CEC60C0"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IMMNotificationClient {
    [PreserveSig] int OnDeviceStateChanged([MarshalAs(UnmanagedType.LPWStr)] string deviceId, uint newState);
    [PreserveSig] int OnDeviceAdded([MarshalAs(UnmanagedType.LPWStr)] string pwstrDeviceId);
    [PreserveSig] int OnDeviceRemoved([MarshalAs(UnmanagedType.LPWStr)] string deviceId);
    [PreserveSig] int OnDefaultDeviceChanged(int flow, int role, [MarshalAs(UnmanagedType.LPWStr)] string defaultDeviceId);
    [PreserveSig] int OnPropertyValueChanged([MarshalAs(UnmanagedType.LPWStr)] string pwstrDeviceId, PROPERTYKEY key);
  }

  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IMMDeviceEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint);
    [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
    [PreserveSig] int RegisterEndpointNotificationCallback(IMMNotificationClient client);
    [PreserveSig] int UnregisterEndpointNotificationCallback(IMMNotificationClient client);
  }

  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    [PreserveSig] int OpenPropertyStore(int stgmAccess, out IntPtr ppProperties);
    [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
    [PreserveSig] int GetState(out int pdwState);
  }

  [Guid("657804FA-D6AD-4496-8A60-352752AF4F89"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioEndpointVolumeCallback {
    [PreserveSig] int OnNotify(IntPtr pNotifyData);
  }

  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioEndpointVolume {
    [PreserveSig] int RegisterControlChangeNotify(IAudioEndpointVolumeCallback pNotify);
    [PreserveSig] int UnregisterControlChangeNotify(IAudioEndpointVolumeCallback pNotify);
    [PreserveSig] int GetChannelCount(out uint pnChannelCount);
    [PreserveSig] int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
    [PreserveSig] int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
    [PreserveSig] int GetMasterVolumeLevel(out float pfLevelDB);
    [PreserveSig] int GetMasterVolumeLevelScalar(out float pfLevel);
    [PreserveSig] int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
    [PreserveSig] int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
    [PreserveSig] int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
    [PreserveSig] int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
    [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
    [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
  }

  [Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IAudioMeterInformation {
    [PreserveSig] int GetPeakValue(out float pfPeak);
    [PreserveSig] int GetMeteringChannelCount(out uint pnChannelCount);
    [PreserveSig] int GetChannelsPeakValues(uint u32ChannelCount, [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 0)] float[] afPeakValues);
    [PreserveSig] int QueryHardwareSupport(out uint pdwHardwareSupportMask);
  }

  internal sealed class AudioMonitor : IMMNotificationClient, IAudioEndpointVolumeCallback {
    private const int ERender = 0;
    private const int EConsole = 0;
    private const int ClsCtxAll = 23;
    private const int DuplicateBurstMs = 35;
    private static readonly Guid IidEndpointVolume = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
    private static readonly Guid IidMeterInfo = new Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064");

    private readonly Action<string> _emit;
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private volatile bool _hudEnabled;
    private volatile bool _meterEnabled;
    private volatile bool _rebindRequested;

    private IMMDeviceEnumerator _enumerator;
    private IMMDevice _device;
    private IAudioEndpointVolume _volume;
    private IAudioMeterInformation _meter;
    private bool _volCallbackRegistered;
    private bool _enumCallbackRegistered;

    private int _lastVolPct = -1;
    private bool _lastMuted;
    private int _lastEmitTick;
    private bool _meterSilentSent = true;

    public AudioMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      Thread t = new Thread(Loop);
      t.SetApartmentState(ApartmentState.MTA);
      t.IsBackground = true;
      t.Start();
    }

    public void SetHudEnabled(bool enabled) {
      _hudEnabled = enabled;
      if (enabled) _rebindRequested = true;
      _wake.Set();
    }

    public void SetMeterEnabled(bool enabled) {
      _meterEnabled = enabled;
      if (enabled && _meter == null) _rebindRequested = true;
      if (!enabled && !_meterSilentSent) {
        _meterSilentSent = true;
        _emit("{\"type\":\"audio_meter\",\"peak\":0,\"left\":0,\"right\":0}");
      }
      _wake.Set();
    }

    public void Shutdown() {
      _running = false;
      _hudEnabled = false;
      _meterEnabled = false;
      _wake.Set();
    }

    private void ReleaseEndpoint() {
      if (_volume != null && _volCallbackRegistered) {
        try { _volume.UnregisterControlChangeNotify(this); } catch { }
        _volCallbackRegistered = false;
      }
      if (_meter != null) {
        try { Marshal.ReleaseComObject(_meter); } catch { }
        _meter = null;
      }
      if (_volume != null) {
        try { Marshal.ReleaseComObject(_volume); } catch { }
        _volume = null;
      }
      if (_device != null) {
        try { Marshal.ReleaseComObject(_device); } catch { }
        _device = null;
      }
    }

    private void ReleaseAll() {
      ReleaseEndpoint();
      if (_enumerator != null) {
        if (_enumCallbackRegistered) {
          try { _enumerator.UnregisterEndpointNotificationCallback(this); } catch { }
          _enumCallbackRegistered = false;
        }
        try { Marshal.ReleaseComObject(_enumerator); } catch { }
        _enumerator = null;
      }
    }

    private void BindDefaultEndpoint() {
      ReleaseEndpoint();
      try {
        if (_enumerator == null) {
          _enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
          if (_enumerator.RegisterEndpointNotificationCallback(this) == 0) {
            _enumCallbackRegistered = true;
          }
        }

        IMMDevice dev;
        if (_enumerator.GetDefaultAudioEndpoint(ERender, EConsole, out dev) != 0 || dev == null) {
          return;
        }
        _device = dev;

        object volObj;
        Guid iidVol = IidEndpointVolume;
        if (_device.Activate(ref iidVol, ClsCtxAll, IntPtr.Zero, out volObj) == 0 && volObj != null) {
          _volume = volObj as IAudioEndpointVolume;
          if (_volume != null) {
            float scalar;
            bool muted;
            if (_volume.GetMasterVolumeLevelScalar(out scalar) == 0 && _volume.GetMute(out muted) == 0) {
              _lastVolPct = (int)Math.Round(scalar * 100.0);
              _lastMuted = muted;
            }
            if (_volume.RegisterControlChangeNotify(this) == 0) {
              _volCallbackRegistered = true;
            }
          }
        }

        object meterObj;
        Guid iidMeter = IidMeterInfo;
        if (_device.Activate(ref iidMeter, ClsCtxAll, IntPtr.Zero, out meterObj) == 0 && meterObj != null) {
          _meter = meterObj as IAudioMeterInformation;
        }
      } catch {
        ReleaseEndpoint();
      }
    }

    private void SampleMeter() {
      if (_meter == null) return;
      try {
        float peak = 0f;
        if (_meter.GetPeakValue(out peak) != 0) return;

        float left = peak;
        float right = peak;
        uint chCount = 0;
        if (_meter.GetMeteringChannelCount(out chCount) == 0 && chCount >= 2 && chCount <= 16) {
          float[] ch = new float[chCount];
          if (_meter.GetChannelsPeakValues(chCount, ch) == 0) {
            left = ch[0];
            right = ch[1];
          }
        }

        if (peak < 0.004f && left < 0.004f && right < 0.004f) {
          if (!_meterSilentSent) {
            _meterSilentSent = true;
            _emit("{\"type\":\"audio_meter\",\"peak\":0,\"left\":0,\"right\":0}");
          }
          return;
        }

        _meterSilentSent = false;
        _emit(string.Format(
          CultureInfo.InvariantCulture,
          "{{\"type\":\"audio_meter\",\"peak\":{0},\"left\":{1},\"right\":{2}}}",
          JsonUtil.Float(peak),
          JsonUtil.Float(left),
          JsonUtil.Float(right)
        ));
      } catch {
        _rebindRequested = true;
      }
    }

    private void Loop() {
      while (_running) {
        bool wantAny = _hudEnabled || _meterEnabled;
        if (!wantAny) {
          if (_device != null) ReleaseEndpoint();
          _wake.WaitOne(1000);
          continue;
        }

        if (_rebindRequested || _device == null) {
          _rebindRequested = false;
          BindDefaultEndpoint();
        }

        if (_meterEnabled) {
          SampleMeter();
          _wake.WaitOne(65);
        } else {
          _wake.WaitOne(1000);
        }
      }

      ReleaseAll();
    }

    int IAudioEndpointVolumeCallback.OnNotify(IntPtr pNotifyData) {
      if (!_hudEnabled || pNotifyData == IntPtr.Zero) return 0;
      try {
        AUDIO_VOLUME_NOTIFICATION_DATA data =
          (AUDIO_VOLUME_NOTIFICATION_DATA)Marshal.PtrToStructure(
            pNotifyData,
            typeof(AUDIO_VOLUME_NOTIFICATION_DATA)
          );
        int pct = Math.Max(0, Math.Min(100, (int)Math.Round(data.fMasterVolume * 100.0)));
        bool muted = data.bMuted != 0;
        int now = Environment.TickCount;
        if (pct == _lastVolPct && muted == _lastMuted && unchecked(now - _lastEmitTick) < DuplicateBurstMs) {
          return 0;
        }
        _lastVolPct = pct;
        _lastMuted = muted;
        _lastEmitTick = now;

        _emit(string.Format(
          CultureInfo.InvariantCulture,
          "{{\"type\":\"hw_hud\",\"kind\":\"volume\",\"value\":{0},\"muted\":{1}}}",
          pct,
          muted ? "true" : "false"
        ));
      } catch { }
      return 0;
    }

    int IMMNotificationClient.OnDefaultDeviceChanged(int flow, int role, string defaultDeviceId) {
      if (flow == ERender && role == EConsole) {
        _rebindRequested = true;
        _wake.Set();
      }
      return 0;
    }

    int IMMNotificationClient.OnDeviceStateChanged(string deviceId, uint newState) { return 0; }
    int IMMNotificationClient.OnDeviceAdded(string pwstrDeviceId) { return 0; }
    int IMMNotificationClient.OnDeviceRemoved(string deviceId) { return 0; }
    int IMMNotificationClient.OnPropertyValueChanged(string pwstrDeviceId, PROPERTYKEY key) { return 0; }
  }
}