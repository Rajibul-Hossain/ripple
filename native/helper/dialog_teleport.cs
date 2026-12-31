using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace RippleHelper {
  internal static class DialogTeleport {
    private const uint WM_SETTEXT = 0x000C;
    private const uint WM_GETTEXT = 0x000D;
    private const uint WM_GETTEXTLENGTH = 0x000E;
    private const uint WM_KEYDOWN = 0x0100;
    private const uint WM_KEYUP = 0x0101;
    private const uint BM_CLICK = 0x00F5;
    private const uint EM_SETSEL = 0x00B1;
    private const int VK_RETURN = 0x0D;
    private const int IDOK = 1;
    private const int CMB_FILE_NAME = 1148;
    private const int EDT_FILE_NAME = 1152;
    private const int SW_RESTORE = 9;

    private delegate bool EnumChildProc(IntPtr hwnd, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr SetFocus(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetDlgItem(IntPtr hDlg, int nIDDlgItem);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, [MarshalAs(UnmanagedType.Bool)] bool fAttach);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool EnumChildWindows(IntPtr hWndParent, EnumChildProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, string lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, StringBuilder lParam);

    [DllImport("user32.dll")]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    public static string GetExplorerFoldersJson() {
      List<string> folders = new List<string>();
      Thread sta = new Thread(delegate() {
        CollectExplorerFolders(folders);
      });
      sta.SetApartmentState(ApartmentState.STA);
      sta.IsBackground = true;
      sta.Start();
      sta.Join(1200);

      StringBuilder sb = new StringBuilder(256);
      sb.Append("{\"type\":\"dlg_folders\",\"folders\":[");
      for (int i = 0; i < folders.Count; i++) {
        if (i > 0) sb.Append(',');
        sb.Append('"');
        AppendEscaped(sb, folders[i]);
        sb.Append('"');
      }
      sb.Append("]}");
      return sb.ToString();
    }

    private static void CollectExplorerFolders(List<string> outFolders) {
      object shell = null;
      object windows = null;
      HashSet<string> seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

      try {
        Type shellType = Type.GetTypeFromProgID("Shell.Application");
        if (shellType == null) return;
        shell = Activator.CreateInstance(shellType);
        if (shell == null) return;

        windows = shellType.InvokeMember(
          "Windows",
          BindingFlags.InvokeMethod,
          null,
          shell,
          null
        );
        if (windows == null) return;

        Type winsType = windows.GetType();
        object countObj = winsType.InvokeMember(
          "Count",
          BindingFlags.GetProperty,
          null,
          windows,
          null
        );
        int count = countObj != null ? Convert.ToInt32(countObj) : 0;

        for (int i = 0; i < count; i++) {
          object win = null;
          try {
            win = winsType.InvokeMember(
              "Item",
              BindingFlags.InvokeMethod,
              null,
              windows,
              new object[] { i }
            );
            if (win == null) continue;

            object urlObj = win.GetType().InvokeMember(
              "LocationURL",
              BindingFlags.GetProperty,
              null,
              win,
              null
            );
            string url = urlObj as string;
            if (string.IsNullOrEmpty(url)) continue;
            if (!url.StartsWith("file://", StringComparison.OrdinalIgnoreCase)) continue;

            Uri parsed;
            if (!Uri.TryCreate(url, UriKind.Absolute, out parsed)) continue;
            string localPath = parsed.LocalPath;
            if (string.IsNullOrEmpty(localPath)) continue;

            localPath = localPath.TrimEnd('\\');
            if (localPath.Length == 2 && localPath[1] == ':') {
              localPath += "\\";
            }

            if (Directory.Exists(localPath) && seen.Add(localPath)) {
              outFolders.Add(localPath);
            }
          } catch {
            // Skip non-filesystem shell views (Control Panel, Home, etc.).
          } finally {
            ReleaseComSafe(win);
          }
        }
      } catch {
        // Shell COM unavailable.
      } finally {
        ReleaseComSafe(windows);
        ReleaseComSafe(shell);
      }
    }

    public static string WarpDialogJson(long hwndVal, bool isFile, bool preserveName, string b64Path) {
      string targetPath = DecodeBase64Path(b64Path);
      if (hwndVal == 0 || string.IsNullOrEmpty(targetPath)) {
        return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"invalid_args\"}";
      }

      if (isFile) {
        if (!File.Exists(targetPath)) {
          return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"missing_file\"}";
        }
      } else {
        if (!Directory.Exists(targetPath)) {
          return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"missing_dir\"}";
        }
      }

      IntPtr hwnd = new IntPtr(hwndVal);
      if (!IsWindow(hwnd) || ReadClassName(hwnd) != "#32770") {
        return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"dialog_closed\"}";
      }

      IntPtr editHwnd = FindFileNameEdit(hwnd);
      if (editHwnd == IntPtr.Zero) {
        return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"edit_not_found\"}";
      }

      string prevName = string.Empty;
      if (!isFile && preserveName) {
        string cur = ReadEditText(editHwnd).Trim();
        if (cur.Length > 0 && cur.IndexOf('\\') < 0 && cur.IndexOf('/') < 0) {
          prevName = cur;
        }
      }

      uint dummyPid;
      uint targetTid = GetWindowThreadProcessId(hwnd, out dummyPid);
      uint selfTid = GetCurrentThreadId();
      bool attached = false;

      try {
        if (IsIconic(hwnd)) {
          ShowWindow(hwnd, SW_RESTORE);
        }

        if (targetTid != 0 && targetTid != selfTid) {
          attached = AttachThreadInput(selfTid, targetTid, true);
        }

        SetForegroundWindow(hwnd);
        SetFocus(editHwnd);
        Thread.Sleep(35);

        SendMessage(editHwnd, WM_SETTEXT, IntPtr.Zero, targetPath);
        SendMessage(editHwnd, EM_SETSEL, IntPtr.Zero, new IntPtr(-1));
        Thread.Sleep(25);

        IntPtr okBtn = GetDlgItem(hwnd, IDOK);
        if (okBtn != IntPtr.Zero && IsWindow(okBtn)) {
          SendMessage(okBtn, BM_CLICK, IntPtr.Zero, IntPtr.Zero);
        } else {
          PostMessage(editHwnd, WM_KEYDOWN, new IntPtr(VK_RETURN), IntPtr.Zero);
          PostMessage(editHwnd, WM_KEYUP, new IntPtr(VK_RETURN), IntPtr.Zero);
        }

        if (prevName.Length > 0) {
          Thread.Sleep(180);
          if (IsWindow(hwnd) && IsWindow(editHwnd)) {
            SendMessage(editHwnd, WM_SETTEXT, IntPtr.Zero, prevName);
            SendMessage(editHwnd, EM_SETSEL, IntPtr.Zero, new IntPtr(-1));
          }
        }
      } catch {
        return "{\"type\":\"dlg_warp\",\"ok\":false,\"error\":\"inject_failed\"}";
      } finally {
        if (attached) {
          AttachThreadInput(selfTid, targetTid, false);
        }
      }

      return isFile
        ? "{\"type\":\"dlg_warp\",\"ok\":true,\"mode\":\"file\"}"
        : "{\"type\":\"dlg_warp\",\"ok\":true,\"mode\":\"folder\"}";
    }

    private static IntPtr FindFileNameEdit(IntPtr dialogHwnd) {
      IntPtr combo = GetDlgItem(dialogHwnd, CMB_FILE_NAME);
      if (combo != IntPtr.Zero) {
        if (ReadClassName(combo) == "Edit") return combo;
        IntPtr nestedEdit = FindFirstDescendantByClass(combo, "Edit");
        if (nestedEdit != IntPtr.Zero) return nestedEdit;
      }

      IntPtr classicEdit = GetDlgItem(dialogHwnd, EDT_FILE_NAME);
      if (classicEdit != IntPtr.Zero && ReadClassName(classicEdit) == "Edit") {
        return classicEdit;
      }

      IntPtr fallback = IntPtr.Zero;
      EnumChildProc cb = delegate(IntPtr child, IntPtr lParam) {
        if (ReadClassName(child) == "ComboBoxEx32") {
          IntPtr ed = FindFirstDescendantByClass(child, "Edit");
          if (ed != IntPtr.Zero) {
            fallback = ed;
            return false;
          }
        }
        return true;
      };
      EnumChildWindows(dialogHwnd, cb, IntPtr.Zero);
      return fallback;
    }

    private static IntPtr FindFirstDescendantByClass(IntPtr parent, string className) {
      IntPtr found = IntPtr.Zero;
      EnumChildProc cb = delegate(IntPtr child, IntPtr lParam) {
        if (ReadClassName(child) == className) {
          found = child;
          return false;
        }
        return true;
      };
      EnumChildWindows(parent, cb, IntPtr.Zero);
      return found;
    }

    private static string ReadClassName(IntPtr hwnd) {
      StringBuilder sb = new StringBuilder(128);
      int len = GetClassName(hwnd, sb, sb.Capacity);
      return len > 0 ? sb.ToString(0, len) : string.Empty;
    }

    private static string ReadEditText(IntPtr hwnd) {
      int len = SendMessage(hwnd, WM_GETTEXTLENGTH, IntPtr.Zero, IntPtr.Zero).ToInt32();
      if (len <= 0) return string.Empty;
      if (len > 1024) len = 1024;
      StringBuilder sb = new StringBuilder(len + 1);
      SendMessage(hwnd, WM_GETTEXT, new IntPtr(sb.Capacity), sb);
      return sb.ToString();
    }

    private static string DecodeBase64Path(string b64) {
      if (string.IsNullOrEmpty(b64)) return string.Empty;
      try {
        byte[] bytes = Convert.FromBase64String(b64.Trim());
        return Encoding.UTF8.GetString(bytes).Trim();
      } catch {
        return string.Empty;
      }
    }

    private static void ReleaseComSafe(object obj) {
      if (obj != null && Marshal.IsComObject(obj)) {
        try {
          Marshal.ReleaseComObject(obj);
        } catch { }
      }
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