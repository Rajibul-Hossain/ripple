using System;
using System.Globalization;
using System.Management;

namespace RippleHelper {
  internal sealed class BrightnessMonitor {
    private readonly Action<string> _emit;
    private readonly object _lock = new object();
    private ManagementEventWatcher _watcher;
    private bool _enabled;
    private int _lastLevel = -1;

    public BrightnessMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void SetEnabled(bool enabled) {
      lock (_lock) {
        if (_enabled == enabled) return;
        _enabled = enabled;
        if (enabled) {
          StartWatcher();
        } else {
          StopWatcher();
        }
      }
    }

    public void Shutdown() {
      SetEnabled(false);
    }

    private void StartWatcher() {
      StopWatcher();
      try {
        ManagementScope scope = new ManagementScope(@"\\.\root\wmi");
        scope.Connect();
        WqlEventQuery query = new WqlEventQuery("SELECT * FROM WmiMonitorBrightnessEvent");
        _watcher = new ManagementEventWatcher(scope, query);
        _watcher.EventArrived += OnBrightnessChanged;
        _watcher.Start();
      } catch {
        StopWatcher();
      }
    }

    private void StopWatcher() {
      if (_watcher == null) return;
      try {
        _watcher.EventArrived -= OnBrightnessChanged;
        _watcher.Stop();
        _watcher.Dispose();
      } catch { }
      _watcher = null;
      _lastLevel = -1;
    }

    private void OnBrightnessChanged(object sender, EventArrivedEventArgs e) {
      if (!_enabled || e == null || e.NewEvent == null) return;
      try {
        object raw = e.NewEvent.Properties["Brightness"].Value;
        if (raw == null) return;
        int pct = Math.Max(0, Math.Min(100, Convert.ToInt32(raw)));
        if (pct == _lastLevel) return;
        _lastLevel = pct;

        _emit(string.Format(
          CultureInfo.InvariantCulture,
          "{{\"type\":\"hw_hud\",\"kind\":\"brightness\",\"value\":{0},\"muted\":false}}",
          pct
        ));
      } catch { }
    }
  }
}