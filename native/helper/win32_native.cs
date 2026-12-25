using System;
using System.Runtime.InteropServices;
using System.Text;

namespace RippleHelper {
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
}