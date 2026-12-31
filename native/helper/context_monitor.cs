using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace RippleHelper {
  internal sealed class ContextMonitor {
    private const uint EVENT_SYSTEM_FOREGROUND = 0x0003;
    private const uint EVENT_OBJECT_NAMECHANGE = 0x800C;
    private const uint WINEVENT_OUTOFCONTEXT = 0x0000;
    private const uint WINEVENT_SKIPOWNPROCESS = 0x0002;

    private const int OBJID_WINDOW = 0;
    private const int CHILDID_SELF = 0;
    private const uint GA_ROOT = 2;
    private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

    private const uint WM_QUIT = 0x0012;
    private const uint WM_TIMER = 0x0113;
    private const uint WM_APP_SYNC = 0x8001;
    private const uint WM_APP_SNAP = 0x8002;
    private const uint PM_NOREMOVE = 0x0000;

    private const uint DEBOUNCE_NORMAL_MS = 120;
    private const uint DEBOUNCE_DIALOG_MS = 35;

    private static readonly DateTime UnixEpoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private delegate void WinEventDelegate(
      IntPtr hWinEventHook,
      uint eventType,
      IntPtr hwnd,
      int idObject,
      int idChild,
      uint dwEventThread,
      uint dwmsEventTime
    );

    private delegate bool EnumChildProc(IntPtr hwnd, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct NativePoint {
      public int X;
      public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NativeMsg {
      public IntPtr hwnd;
      public uint message;
      public UIntPtr wParam;
      public IntPtr lParam;
      public uint time;
      public NativePoint pt;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr SetWinEventHook(
      uint eventMin,
      uint eventMax,
      IntPtr hmodWinEventProc,
      WinEventDelegate lpfnWinEventProc,
      uint idProcess,
      uint idThread,
      uint dwFlags
    );

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool UnhookWinEvent(IntPtr hWinEventHook);

    [DllImport("user32.dll")]
    private static extern int GetMessage(out NativeMsg lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool PeekMessage(out NativeMsg lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern UIntPtr SetTimer(IntPtr hWnd, UIntPtr nIDEvent, uint uElapse, IntPtr lpTimerFunc);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool KillTimer(IntPtr hWnd, UIntPtr uIDEvent);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern IntPtr GetAncestor(IntPtr hwnd, uint gaFlags);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool EnumChildWindows(IntPtr hWndParent, EnumChildProc lpEnumFunc, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, [MarshalAs(UnmanagedType.Bool)] bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool QueryFullProcessImageName(IntPtr hProcess, int dwFlags, StringBuilder lpExeName, ref int lpdwSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseHandle(IntPtr hObject);

    private readonly Action<string> _emit;
    private readonly object _cfgLock = new object();
    private readonly ManualResetEvent _readyEvent = new ManualResetEvent(false);

    private Thread _thread;
    private uint _threadId;
    private bool _started;
    private bool _shutdown;

    private bool _enabled;
    private uint _excludePid;
    private long _excludeHwnd;

    private WinEventDelegate _hookDelegate;
    private IntPtr _fgHook = IntPtr.Zero;
    private IntPtr _nameHook = IntPtr.Zero;
    private UIntPtr _debounceTimer = UIntPtr.Zero;

    private string _lastKey = string.Empty;
    private string _lastJson = string.Empty;

    public ContextMonitor(Action<string> emit) {
      _emit = emit;
    }

    public void Start() {
      if (_started) return;
      _started = true;
      _thread = new Thread(RunLoop);
      _thread.IsBackground = true;
      _thread.Name = "RippleContextMonitor";
      _thread.Start();
      _readyEvent.WaitOne(1500);
    }

    public void Enable(int excludePid, long excludeHwnd) {
      lock (_cfgLock) {
        _enabled = true;
        _excludePid = excludePid > 0 ? (uint)excludePid : 0;
        _excludeHwnd = excludeHwnd;
      }
      if (_threadId != 0) {
        PostThreadMessage(_threadId, WM_APP_SYNC, IntPtr.Zero, IntPtr.Zero);
      }
    }

    public void Disable() {
      lock (_cfgLock) {
        _enabled = false;
      }
      if (_threadId != 0) {
        PostThreadMessage(_threadId, WM_APP_SYNC, IntPtr.Zero, IntPtr.Zero);
      }
    }

    public void RequestSnapshot() {
      if (_threadId != 0) {
        PostThreadMessage(_threadId, WM_APP_SNAP, IntPtr.Zero, IntPtr.Zero);
      }
    }

    public void Shutdown() {
      if (!_started || _shutdown) return;
      _shutdown = true;
      lock (_cfgLock) {
        _enabled = false;
      }
      if (_threadId != 0) {
        PostThreadMessage(_threadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
      }
      if (_thread != null && _thread.IsAlive) {
        _thread.Join(800);
      }
      _readyEvent.Close();
    }

    private void RunLoop() {
      _threadId = GetCurrentThreadId();
      NativeMsg dummy;
      PeekMessage(out dummy, IntPtr.Zero, 0, 0, PM_NOREMOVE);
      _hookDelegate = new WinEventDelegate(OnWinEvent);
      _readyEvent.Set();

      NativeMsg msg;
      while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) {
        if (msg.message == WM_APP_SYNC) {
          SyncHooks();
          continue;
        }
        if (msg.message == WM_APP_SNAP) {
          EmitCurrent(true);
          continue;
        }
        if (msg.message == WM_TIMER && msg.wParam == _debounceTimer) {
          CancelDebounce();
          EmitCurrent(false);
        }
      }

      CancelDebounce();
      UninstallHooks();
    }

    private void SyncHooks() {
      bool wantEnabled;
      lock (_cfgLock) {
        wantEnabled = _enabled;
      }

      if (wantEnabled) {
        InstallHooks();
        EmitCurrent(true);
      } else {
        CancelDebounce();
        UninstallHooks();
        _lastKey = string.Empty;
      }
    }

    private void InstallHooks() {
      if (_fgHook == IntPtr.Zero) {
        _fgHook = SetWinEventHook(
          EVENT_SYSTEM_FOREGROUND,
          EVENT_SYSTEM_FOREGROUND,
          IntPtr.Zero,
          _hookDelegate,
          0,
          0,
          WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS
        );
      }
      if (_nameHook == IntPtr.Zero) {
        _nameHook = SetWinEventHook(
          EVENT_OBJECT_NAMECHANGE,
          EVENT_OBJECT_NAMECHANGE,
          IntPtr.Zero,
          _hookDelegate,
          0,
          0,
          WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS
        );
      }
    }

    private void UninstallHooks() {
      if (_fgHook != IntPtr.Zero) {
        UnhookWinEvent(_fgHook);
        _fgHook = IntPtr.Zero;
      }
      if (_nameHook != IntPtr.Zero) {
        UnhookWinEvent(_nameHook);
        _nameHook = IntPtr.Zero;
      }
    }

    private void CancelDebounce() {
      if (_debounceTimer != UIntPtr.Zero) {
        KillTimer(IntPtr.Zero, _debounceTimer);
        _debounceTimer = UIntPtr.Zero;
      }
    }

    private void ScheduleDebounce(uint delayMs) {
      CancelDebounce();
      _debounceTimer = SetTimer(IntPtr.Zero, UIntPtr.Zero, delayMs, IntPtr.Zero);
    }

    private void OnWinEvent(
      IntPtr hWinEventHook,
      uint eventType,
      IntPtr hwnd,
      int idObject,
      int idChild,
      uint dwEventThread,
      uint dwmsEventTime
    ) {
      if (hwnd == IntPtr.Zero) return;

      if (eventType == EVENT_OBJECT_NAMECHANGE) {
        if (idObject != OBJID_WINDOW || idChild != CHILDID_SELF) return;
        IntPtr fg = GetForegroundWindow();
        if (fg == IntPtr.Zero) return;
        IntPtr root = GetAncestor(hwnd, GA_ROOT);
        if (root == IntPtr.Zero) root = hwnd;
        if (root != fg) return;
      }

      string cls = ReadClassName(hwnd);
      uint delay = cls == "#32770" ? DEBOUNCE_DIALOG_MS : DEBOUNCE_NORMAL_MS;
      ScheduleDebounce(delay);
    }

    private void EmitCurrent(bool force) {
      IntPtr rawFg = GetForegroundWindow();
      if (rawFg == IntPtr.Zero || !IsWindow(rawFg) || !IsWindowVisible(rawFg)) {
        if (force && _lastJson.Length > 0) {
          _emit(_lastJson);
        }
        return;
      }

      IntPtr root = GetAncestor(rawFg, GA_ROOT);
      if (root == IntPtr.Zero) root = rawFg;

      uint pid;
      GetWindowThreadProcessId(root, out pid);
      long hwndVal = root.ToInt64();

      uint exPid;
      long exHwnd;
      lock (_cfgLock) {
        if (!_enabled) return;
        exPid = _excludePid;
        exHwnd = _excludeHwnd;
      }

      if ((exHwnd != 0 && hwndVal == exHwnd) || (exPid != 0 && pid == exPid)) {
        if (force && _lastJson.Length > 0) {
          _emit(_lastJson);
        }
        return;
      }

      string className = ReadClassName(root);
      string title = ReadWindowText(root);
      string proc = ReadProcessName(pid);

      if (proc == "ripple" || proc == "ripple_helper") {
        if (force && _lastJson.Length > 0) {
          _emit(_lastJson);
        }
        return;
      }

      string dialogKind;
      bool isFileDialog = DetectFileDialog(root, className, title, out dialogKind);

      string key = string.Concat(
        hwndVal.ToString(), "|",
        pid.ToString(), "|",
        proc, "|",
        className, "|",
        isFileDialog ? "1" : "0", "|",
        dialogKind, "|",
        title
      );

      if (!force && key == _lastKey) return;

      long ts = (long)(DateTime.UtcNow - UnixEpoch).TotalMilliseconds;
      string json = BuildJson(hwndVal, pid, proc, title, className, isFileDialog, dialogKind, ts);
      _lastKey = key;
      _lastJson = json;
      _emit(json);
    }

    private static bool DetectFileDialog(IntPtr hwnd, string className, string title, out string dialogKind) {
      dialogKind = string.Empty;
      if (className != "#32770") return false;

      bool hasDuiView = false;
      bool hasShellView = false;
      bool hasComboEx = false;
      bool hasEdit = false;
      bool hasSaveBtn = false;

      EnumChildProc cb = delegate(IntPtr child, IntPtr lParam) {
        string cCls = ReadClassName(child);
        if (cCls == "DUIViewWndClassName") {
          hasDuiView = true;
        } else if (cCls == "SHELLDLL_DefView") {
          hasShellView = true;
        } else if (cCls == "ComboBoxEx32") {
          hasComboEx = true;
        } else if (cCls == "Edit") {
          hasEdit = true;
        } else if (cCls == "Button") {
          string btnText = ReadWindowText(child).Replace("&", string.Empty).Trim().ToLowerInvariant();
          if (btnText == "save" || btnText == "export") {
            hasSaveBtn = true;
          }
        }
        return true;
      };

      try {
        EnumChildWindows(hwnd, cb, IntPtr.Zero);
      } catch {
        return false;
      }

      bool looksLikePicker = hasDuiView || (hasShellView && (hasComboEx || hasEdit));
      if (!looksLikePicker) return false;

      string titleLower = (title ?? string.Empty).ToLowerInvariant();
      if (hasSaveBtn || titleLower.IndexOf("save", StringComparison.Ordinal) >= 0 || titleLower.IndexOf("export", StringComparison.Ordinal) >= 0) {
        dialogKind = "save";
      } else {
        dialogKind = "open";
      }

      return true;
    }

    private static string ReadClassName(IntPtr hwnd) {
      StringBuilder sb = new StringBuilder(128);
      int len = GetClassName(hwnd, sb, sb.Capacity);
      return len > 0 ? sb.ToString(0, len) : string.Empty;
    }

    private static string ReadWindowText(IntPtr hwnd) {
      int len = GetWindowTextLength(hwnd);
      if (len <= 0) return string.Empty;
      if (len > 512) len = 512;
      StringBuilder sb = new StringBuilder(len + 1);
      int read = GetWindowText(hwnd, sb, sb.Capacity);
      return read > 0 ? sb.ToString(0, read).Trim() : string.Empty;
    }

    private static string ReadProcessName(uint pid) {
      if (pid == 0) return string.Empty;
      IntPtr hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
      if (hProc == IntPtr.Zero) return string.Empty;
      try {
        StringBuilder sb = new StringBuilder(512);
        int size = sb.Capacity;
        if (QueryFullProcessImageName(hProc, 0, sb, ref size) && size > 0) {
          string fullPath = sb.ToString(0, size);
          string name = Path.GetFileNameWithoutExtension(fullPath);
          return string.IsNullOrEmpty(name) ? string.Empty : name.ToLowerInvariant();
        }
      } catch {
        return string.Empty;
      } finally {
        CloseHandle(hProc);
      }
      return string.Empty;
    }

    private static string BuildJson(
      long hwnd,
      uint pid,
      string proc,
      string title,
      string className,
      bool isFileDialog,
      string dialogKind,
      long ts
    ) {
      StringBuilder sb = new StringBuilder(256);
      sb.Append("{\"type\":\"os_context\",\"hwnd\":");
      sb.Append(hwnd);
      sb.Append(",\"pid\":");
      sb.Append(pid);
      sb.Append(",\"proc\":\"");
      AppendEscaped(sb, proc);
      sb.Append("\",\"title\":\"");
      AppendEscaped(sb, title);
      sb.Append("\",\"class_name\":\"");
      AppendEscaped(sb, className);
      sb.Append("\",\"is_file_dialog\":");
      sb.Append(isFileDialog ? "true" : "false");
      sb.Append(",\"dialog_kind\":\"");
      AppendEscaped(sb, dialogKind);
      sb.Append("\",\"ts\":");
      sb.Append(ts);
      sb.Append("}");
      return sb.ToString();
    }

    private static void AppendEscaped(StringBuilder sb, string value) {
      if (string.IsNullOrEmpty(value)) return;
      for (int i = 0; i < value.Length; i++) {
        char c = value[i];
        if (c == '\\') {
          sb.Append("\\\\");
        } else if (c == '"') {
          sb.Append("\\\"");
        } else if (c == '\r') {
          sb.Append("\\r");
        } else if (c == '\n') {
          sb.Append("\\n");
        } else if (c == '\t') {
          sb.Append("\\t");
        } else if (c < 0x20) {
          sb.Append("\\u");
          sb.Append(((int)c).ToString("x4"));
        } else {
          sb.Append(c);
        }
      }
    }
  }
}