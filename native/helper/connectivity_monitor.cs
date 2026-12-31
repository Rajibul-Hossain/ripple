using System;
using System.Collections.Generic;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace RippleHelper {
  internal sealed class ConnectivityMonitor {
    private const uint CrSuccess = 0;
    private const uint CmFilterEnumeratorPresent = 0x00000101;
    private const int WlanOpCodeCurrentConnection = 7;
    private const int WlanOpCodeRssi = 8;
    private const int WlanStateConnected = 1;

    private static readonly DEVPROPKEY DevPkeyFriendlyName = new DEVPROPKEY {
      fmtid = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),
      pid = 14
    };
    private static readonly DEVPROPKEY DevPkeyDeviceDesc = new DEVPROPKEY {
      fmtid = new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),
      pid = 2
    };
    private static readonly DEVPROPKEY DevPkeyIsConnected = new DEVPROPKEY {
      fmtid = new Guid("83DA6326-97A6-4088-9453-A1923F573B29"),
      pid = 15
    };
    private static readonly DEVPROPKEY DevPkeyBtBattery = new DEVPROPKEY {
      fmtid = new Guid("104EA319-6EE2-4701-BD47-8DDBF425BBE5"),
      pid = 2
    };
    private static readonly DEVPROPKEY DevPkeyBtAddress = new DEVPROPKEY {
      fmtid = new Guid("2BD67D8B-8BEB-48D5-87E0-6CDA3428040A"),
      pid = 1
    };

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WLAN_INTERFACE_INFO {
      public Guid InterfaceGuid;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
      public string strInterfaceDescription;
      public int isState;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct DOT11_SSID {
      public uint uSSIDLength;
      [MarshalAs(UnmanagedType.ByValArray, SizeConst = 32)]
      public byte[] ucSSID;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct WLAN_ASSOCIATION_ATTRIBUTES {
      public DOT11_SSID dot11Ssid;
      public int dot11BssType;
      [MarshalAs(UnmanagedType.ByValArray, SizeConst = 6)]
      public byte[] dot11Bssid;
      public int dot11PhyType;
      public uint uDot11PhyIndex;
      public uint wlanSignalQuality;
      public uint ulRxRate;
      public uint ulTxRate;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WLAN_CONNECTION_ATTRIBUTES {
      public int isState;
      public int wlanConnectionMode;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
      public string strProfileName;
      public WLAN_ASSOCIATION_ATTRIBUTES wlanAssociationAttributes;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BLUETOOTH_FIND_RADIO_PARAMS {
      public uint dwSize;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BLUETOOTH_DEVICE_SEARCH_PARAMS {
      public uint dwSize;
      [MarshalAs(UnmanagedType.Bool)] public bool fReturnAuthenticated;
      [MarshalAs(UnmanagedType.Bool)] public bool fReturnRemembered;
      [MarshalAs(UnmanagedType.Bool)] public bool fReturnUnknown;
      [MarshalAs(UnmanagedType.Bool)] public bool fReturnConnected;
      [MarshalAs(UnmanagedType.Bool)] public bool fIssueInquiry;
      public byte cTimeoutMultiplier;
      public IntPtr hRadio;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct SYSTEMTIME {
      public ushort Year;
      public ushort Month;
      public ushort DayOfWeek;
      public ushort Day;
      public ushort Hour;
      public ushort Minute;
      public ushort Second;
      public ushort Milliseconds;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct BLUETOOTH_DEVICE_INFO {
      public uint dwSize;
      public ulong Address;
      public uint ulClassofDevice;
      [MarshalAs(UnmanagedType.Bool)] public bool fConnected;
      [MarshalAs(UnmanagedType.Bool)] public bool fRemembered;
      [MarshalAs(UnmanagedType.Bool)] public bool fAuthenticated;
      public SYSTEMTIME stLastSeen;
      public SYSTEMTIME stLastUsed;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 248)]
      public string szName;
    }

    [DllImport("wlanapi.dll")]
    private static extern uint WlanOpenHandle(
      uint dwClientVersion,
      IntPtr pReserved,
      out uint pdwNegotiatedVersion,
      out IntPtr phClientHandle
    );

    [DllImport("wlanapi.dll")]
    private static extern uint WlanCloseHandle(IntPtr hClientHandle, IntPtr pReserved);

    [DllImport("wlanapi.dll")]
    private static extern uint WlanEnumInterfaces(
      IntPtr hClientHandle,
      IntPtr pReserved,
      out IntPtr ppInterfaceList
    );

    [DllImport("wlanapi.dll")]
    private static extern uint WlanQueryInterface(
      IntPtr hClientHandle,
      ref Guid pInterfaceGuid,
      int OpCode,
      IntPtr pReserved,
      out uint pdwDataSize,
      out IntPtr ppData,
      IntPtr pWlanOpcodeValueType
    );

    [DllImport("wlanapi.dll")]
    private static extern void WlanFreeMemory(IntPtr pMemory);

    [DllImport("bthprops.cpl", SetLastError = true)]
    private static extern IntPtr BluetoothFindFirstRadio(
      ref BLUETOOTH_FIND_RADIO_PARAMS pbtfrp,
      out IntPtr phRadio
    );

    [DllImport("bthprops.cpl", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool BluetoothFindNextRadio(IntPtr hFind, out IntPtr phRadio);

    [DllImport("bthprops.cpl", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool BluetoothFindRadioClose(IntPtr hFind);

    [DllImport("bthprops.cpl", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool BluetoothIsConnectable(IntPtr hRadio);

    [DllImport("bthprops.cpl", SetLastError = true)]
    private static extern IntPtr BluetoothFindFirstDevice(
      ref BLUETOOTH_DEVICE_SEARCH_PARAMS pbtsp,
      ref BLUETOOTH_DEVICE_INFO pbtdi
    );

    [DllImport("bthprops.cpl", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool BluetoothFindNextDevice(
      IntPtr hFind,
      ref BLUETOOTH_DEVICE_INFO pbtdi
    );

    [DllImport("bthprops.cpl", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool BluetoothFindDeviceClose(IntPtr hFind);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_ID_List_SizeW(out uint len, string filter, uint flags);

    [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
    private static extern uint CM_Get_Device_ID_ListW(string filter, [Out] char[] buffer, uint bufferLen, uint flags);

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

    private sealed class NetState {
      public bool Connected;
      public string Kind = "none";
      public string Ssid = string.Empty;
      public int Signal = 0;
    }

    private sealed class BtDevice {
      public string Name = string.Empty;
      public string Addr = string.Empty;
      public string Kind = "other";
      public int Battery = -1;
    }

    private sealed class BtState {
      public bool On;
      public List<BtDevice> Devices = new List<BtDevice>();
    }

    private static readonly string[] IgnoredAdapterTokens = new string[] {
      "virtual",
      "vmware",
      "virtualbox",
      "hyper-v",
      "vethernet",
      "wsl",
      "loopback",
      "tailscale",
      "wireguard",
      "zerotier",
      "bluetooth",
      "tap-windows",
      "wintun",
      "hamachi",
      "radmin"
    };

    private readonly Action<string> _emit;
    private readonly AutoResetEvent _wake = new AutoResetEvent(false);

    private volatile bool _running = true;
    private volatile bool _enabled;
    private string _lastJson = string.Empty;

    public ConnectivityMonitor(Action<string> emit) {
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
      if (enabled) {
        _lastJson = string.Empty;
      }
      _wake.Set();
    }

    public void Shutdown() {
      _running = false;
      _enabled = false;
      _wake.Set();
    }

    private static bool IsIgnoredAdapter(NetworkInterface ni) {
      string text = ((ni.Name ?? string.Empty) + " " + (ni.Description ?? string.Empty)).ToLowerInvariant();
      for (int i = 0; i < IgnoredAdapterTokens.Length; i++) {
        if (text.Contains(IgnoredAdapterTokens[i])) return true;
      }
      return false;
    }

    private static bool HasUsableIp(NetworkInterface ni) {
      try {
        IPInterfaceProperties props = ni.GetIPProperties();
        if (props == null) return false;
        UnicastIPAddressInformationCollection addrs = props.UnicastAddresses;
        for (int i = 0; i < addrs.Count; i++) {
          var addr = addrs[i].Address;
          if (addr == null) continue;
          if (addr.AddressFamily == AddressFamily.InterNetwork) {
            byte[] b = addr.GetAddressBytes();
            if (b.Length == 4 && !(b[0] == 169 && b[1] == 254) && b[0] != 127) {
              return true;
            }
          } else if (addr.AddressFamily == AddressFamily.InterNetworkV6 && !addr.IsIPv6LinkLocal) {
            return true;
          }
        }
      } catch { }
      return false;
    }

    private static int RssiToPercent(int rssi) {
      if (rssi <= -100) return 0;
      if (rssi >= -50) return 100;
      return (rssi + 100) * 2;
    }

    private static NetState QueryNetwork() {
      NetState result = new NetState();

      IntPtr wlanHandle = IntPtr.Zero;
      IntPtr listPtr = IntPtr.Zero;
      try {
        uint negotiated;
        if (WlanOpenHandle(2, IntPtr.Zero, out negotiated, out wlanHandle) == 0 && wlanHandle != IntPtr.Zero) {
          if (WlanEnumInterfaces(wlanHandle, IntPtr.Zero, out listPtr) == 0 && listPtr != IntPtr.Zero) {
            int count = Marshal.ReadInt32(listPtr, 0);
            int infoSize = Marshal.SizeOf(typeof(WLAN_INTERFACE_INFO));
            long baseAddr = listPtr.ToInt64() + 8;

            for (int i = 0; i < count; i++) {
              IntPtr itemPtr = new IntPtr(baseAddr + (long)i * infoSize);
              WLAN_INTERFACE_INFO info =
                (WLAN_INTERFACE_INFO)Marshal.PtrToStructure(itemPtr, typeof(WLAN_INTERFACE_INFO));

              if (info.isState != WlanStateConnected) continue;

              result.Connected = true;
              result.Kind = "wifi";
              result.Signal = -1;

              Guid guid = info.InterfaceGuid;
              uint dataSize;
              IntPtr dataPtr = IntPtr.Zero;
              try {
                if (WlanQueryInterface(
                      wlanHandle,
                      ref guid,
                      WlanOpCodeCurrentConnection,
                      IntPtr.Zero,
                      out dataSize,
                      out dataPtr,
                      IntPtr.Zero
                    ) == 0 && dataPtr != IntPtr.Zero) {
                  int minSize = Marshal.SizeOf(typeof(WLAN_CONNECTION_ATTRIBUTES));
                  if (dataSize >= (uint)minSize) {
                    WLAN_CONNECTION_ATTRIBUTES attr =
                      (WLAN_CONNECTION_ATTRIBUTES)Marshal.PtrToStructure(
                        dataPtr,
                        typeof(WLAN_CONNECTION_ATTRIBUTES)
                      );
                    int ssidLen = (int)attr.wlanAssociationAttributes.dot11Ssid.uSSIDLength;
                    byte[] ssidBytes = attr.wlanAssociationAttributes.dot11Ssid.ucSSID;
                    if (ssidLen > 0 && ssidBytes != null && ssidLen <= ssidBytes.Length) {
                      result.Ssid = Encoding.UTF8.GetString(ssidBytes, 0, ssidLen).Trim();
                    } else if (!string.IsNullOrWhiteSpace(attr.strProfileName)) {
                      result.Ssid = attr.strProfileName.Trim();
                    }
                    int qual = (int)attr.wlanAssociationAttributes.wlanSignalQuality;
                    if (qual >= 0 && qual <= 100) {
                      result.Signal = qual;
                    }
                  }
                }
              } finally {
                if (dataPtr != IntPtr.Zero) WlanFreeMemory(dataPtr);
              }

              if (result.Signal < 0) {
                uint rssiSize;
                IntPtr rssiPtr = IntPtr.Zero;
                try {
                  if (WlanQueryInterface(
                        wlanHandle,
                        ref guid,
                        WlanOpCodeRssi,
                        IntPtr.Zero,
                        out rssiSize,
                        out rssiPtr,
                        IntPtr.Zero
                      ) == 0 && rssiPtr != IntPtr.Zero && rssiSize >= 4) {
                    int rssi = Marshal.ReadInt32(rssiPtr);
                    result.Signal = RssiToPercent(rssi);
                  }
                } finally {
                  if (rssiPtr != IntPtr.Zero) WlanFreeMemory(rssiPtr);
                }
              }

              break;
            }
          }
        }
      } catch {
      } finally {
        if (listPtr != IntPtr.Zero) WlanFreeMemory(listPtr);
        if (wlanHandle != IntPtr.Zero) WlanCloseHandle(wlanHandle, IntPtr.Zero);
      }

      if (result.Connected) {
        if (string.IsNullOrEmpty(result.Ssid)) result.Ssid = "Wi-Fi";
        return result;
      }

      try {
        NetworkInterface[] nics = NetworkInterface.GetAllNetworkInterfaces();
        bool foundEth = false;
        for (int i = 0; i < nics.Length; i++) {
          NetworkInterface ni = nics[i];
          if (ni.OperationalStatus != OperationalStatus.Up) continue;
          if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
              ni.NetworkInterfaceType == NetworkInterfaceType.Tunnel) {
            continue;
          }
          if (IsIgnoredAdapter(ni)) continue;
          if (!HasUsableIp(ni)) continue;

          if (ni.NetworkInterfaceType == NetworkInterfaceType.Wireless80211) {
            result.Connected = true;
            result.Kind = "wifi";
            result.Ssid = "Wi-Fi";
            result.Signal = -1;
            return result;
          }

          if (ni.NetworkInterfaceType == NetworkInterfaceType.Ethernet ||
              ni.NetworkInterfaceType == NetworkInterfaceType.GigabitEthernet ||
              ni.NetworkInterfaceType == NetworkInterfaceType.FastEthernetT) {
            foundEth = true;
          }
        }

        if (foundEth) {
          result.Connected = true;
          result.Kind = "ethernet";
          result.Ssid = "Ethernet";
          result.Signal = 100;
        }
      } catch { }

      return result;
    }

    private static string ClassifyBtDevice(uint cod) {
      uint major = (cod >> 8) & 0x1F;
      if (major == 4) return "audio";
      if (major == 5) return "input";
      if (major == 2) return "phone";
      return "other";
    }

    private static string ReadDevNodeString(uint devInst, DEVPROPKEY propKey) {
      byte[] buf = new byte[512];
      uint size = (uint)buf.Length;
      uint propType;
      DEVPROPKEY key = propKey;
      if (CM_Get_DevNode_PropertyW(devInst, ref key, out propType, buf, ref size, 0) != CrSuccess || size < 2) {
        return string.Empty;
      }
      return Encoding.Unicode.GetString(buf, 0, (int)size).TrimEnd('\0').Trim();
    }

    private static int ReadDevNodeByte(uint devInst, DEVPROPKEY propKey) {
      byte[] buf = new byte[8];
      uint size = (uint)buf.Length;
      uint propType;
      DEVPROPKEY key = propKey;
      if (CM_Get_DevNode_PropertyW(devInst, ref key, out propType, buf, ref size, 0) != CrSuccess || size < 1) {
        return -1;
      }
      return buf[0];
    }

    private static string NormalizeMac(string raw) {
      if (string.IsNullOrEmpty(raw)) return string.Empty;
      StringBuilder sb = new StringBuilder(12);
      for (int i = 0; i < raw.Length; i++) {
        char c = raw[i];
        if ((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
          sb.Append(char.ToUpperInvariant(c));
        }
      }
      return sb.Length == 12 ? sb.ToString() : string.Empty;
    }

    private static void ScanBtPnp(
      string enumerator,
      Dictionary<string, int> batteryByMac,
      List<BtDevice> bleConnected
    ) {
      try {
        uint len;
        if (CM_Get_Device_ID_List_SizeW(out len, enumerator, CmFilterEnumeratorPresent) != CrSuccess || len <= 1) {
          return;
        }
        char[] buf = new char[len];
        if (CM_Get_Device_ID_ListW(enumerator, buf, len, CmFilterEnumeratorPresent) != CrSuccess) {
          return;
        }

        string[] ids = new string(buf, 0, (int)len).Split(new char[] { '\0' }, StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < ids.Length; i++) {
          uint devInst;
          if (CM_Locate_DevNodeW(out devInst, ids[i], 0) != CrSuccess) continue;

          string mac = NormalizeMac(ReadDevNodeString(devInst, DevPkeyBtAddress));
          int batt = ReadDevNodeByte(devInst, DevPkeyBtBattery);
          if (mac.Length == 12 && batt >= 0 && batt <= 100) {
            int existing;
            if (!batteryByMac.TryGetValue(mac, out existing) || batt > existing) {
              batteryByMac[mac] = batt;
            }
          }

          if (bleConnected != null) {
            int isConn = ReadDevNodeByte(devInst, DevPkeyIsConnected);
            if (isConn > 0) {
              string name = ReadDevNodeString(devInst, DevPkeyFriendlyName);
              if (string.IsNullOrEmpty(name)) {
                name = ReadDevNodeString(devInst, DevPkeyDeviceDesc);
              }
              if (!string.IsNullOrEmpty(name) &&
                  !name.StartsWith("Bluetooth", StringComparison.OrdinalIgnoreCase) &&
                  !name.StartsWith("Generic Attribute", StringComparison.OrdinalIgnoreCase)) {
                BtDevice dev = new BtDevice();
                dev.Name = name;
                dev.Addr = mac;
                dev.Kind = "other";
                dev.Battery = (batt >= 0 && batt <= 100) ? batt : -1;
                bleConnected.Add(dev);
              }
            }
          }
        }
      } catch { }
    }

    private static BtState QueryBluetooth() {
      BtState state = new BtState();
      Dictionary<string, int> batteryByMac = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
      List<BtDevice> bleConnected = new List<BtDevice>();
      HashSet<string> seenKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

      ScanBtPnp("BTHENUM", batteryByMac, null);
      ScanBtPnp("BTHLE", batteryByMac, bleConnected);
      ScanBtPnp("BTHLEDEVICE", batteryByMac, null);

      List<IntPtr> radios = new List<IntPtr>();
      try {
        BLUETOOTH_FIND_RADIO_PARAMS rParams = new BLUETOOTH_FIND_RADIO_PARAMS();
        rParams.dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_FIND_RADIO_PARAMS));

        IntPtr hRadio;
        IntPtr hFindRadio = BluetoothFindFirstRadio(ref rParams, out hRadio);
        if (hFindRadio != IntPtr.Zero) {
          try {
            do {
              if (hRadio != IntPtr.Zero) {
                radios.Add(hRadio);
                if (BluetoothIsConnectable(hRadio)) {
                  state.On = true;
                }
              }
            } while (BluetoothFindNextRadio(hFindRadio, out hRadio));
          } finally {
            BluetoothFindRadioClose(hFindRadio);
          }
        }

        if (radios.Count > 0) {
          BLUETOOTH_DEVICE_SEARCH_PARAMS dParams = new BLUETOOTH_DEVICE_SEARCH_PARAMS();
          dParams.dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_DEVICE_SEARCH_PARAMS));
          dParams.fReturnAuthenticated = true;
          dParams.fReturnRemembered = true;
          dParams.fReturnUnknown = false;
          dParams.fReturnConnected = true;
          dParams.fIssueInquiry = false;
          dParams.cTimeoutMultiplier = 0;
          dParams.hRadio = IntPtr.Zero;

          BLUETOOTH_DEVICE_INFO dInfo = new BLUETOOTH_DEVICE_INFO();
          dInfo.dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_DEVICE_INFO));

          IntPtr hFindDev = BluetoothFindFirstDevice(ref dParams, ref dInfo);
          if (hFindDev != IntPtr.Zero) {
            try {
              do {
                if (!dInfo.fConnected) continue;
                string name = (dInfo.szName ?? string.Empty).Trim();
                if (name.Length == 0) name = "Bluetooth Device";
                string addrHex = dInfo.Address.ToString("X12");
                string key = addrHex != "000000000000" ? addrHex : name;
                if (!seenKeys.Add(key)) continue;

                BtDevice dev = new BtDevice();
                dev.Name = name;
                dev.Addr = addrHex;
                dev.Kind = ClassifyBtDevice(dInfo.ulClassofDevice);
                int batt;
                if (batteryByMac.TryGetValue(addrHex, out batt)) {
                  dev.Battery = batt;
                }
                state.Devices.Add(dev);
                state.On = true;
              } while (BluetoothFindNextDevice(hFindDev, ref dInfo));
            } finally {
              BluetoothFindDeviceClose(hFindDev);
            }
          }
        }
      } catch {
      } finally {
        for (int i = 0; i < radios.Count; i++) {
          CloseHandle(radios[i]);
        }
      }

      if (state.On) {
        for (int i = 0; i < bleConnected.Count; i++) {
          BtDevice ble = bleConnected[i];
          string key = ble.Addr.Length == 12 ? ble.Addr : ble.Name;
          if (!seenKeys.Add(key)) continue;
          if (ble.Battery < 0 && ble.Addr.Length == 12) {
            int batt;
            if (batteryByMac.TryGetValue(ble.Addr, out batt)) {
              ble.Battery = batt;
            }
          }
          state.Devices.Add(ble);
        }
      }

      state.Devices.Sort(delegate(BtDevice a, BtDevice b) {
        return string.Compare(a.Name, b.Name, StringComparison.OrdinalIgnoreCase);
      });

      if (state.Devices.Count > 8) {
        state.Devices.RemoveRange(8, state.Devices.Count - 8);
      }

      return state;
    }

    private static string BuildJson(NetState net, BtState bt) {
      StringBuilder sb = new StringBuilder(256);
      sb.Append("{\"type\":\"connectivity\",\"wifi\":{\"connected\":");
      sb.Append(net.Connected ? "true" : "false");
      sb.Append(",\"kind\":\"").Append(JsonUtil.Escape(net.Kind));
      sb.Append("\",\"ssid\":\"").Append(JsonUtil.Escape(net.Ssid));
      sb.Append("\",\"signal\":").Append(net.Signal);
      sb.Append("},\"bt\":{\"on\":");
      sb.Append(bt.On ? "true" : "false");
      sb.Append(",\"devices\":[");
      for (int i = 0; i < bt.Devices.Count; i++) {
        if (i > 0) sb.Append(',');
        BtDevice d = bt.Devices[i];
        sb.Append("{\"name\":\"").Append(JsonUtil.Escape(d.Name));
        sb.Append("\",\"kind\":\"").Append(JsonUtil.Escape(d.Kind));
        sb.Append("\",\"battery\":").Append(d.Battery).Append('}');
      }
      sb.Append("]}}");
      return sb.ToString();
    }

    private void Loop() {
      while (_running) {
        if (!_enabled) {
          _wake.WaitOne(1000);
          continue;
        }

        try {
          NetState net = QueryNetwork();
          BtState bt = QueryBluetooth();
          string json = BuildJson(net, bt);
          if (!string.Equals(json, _lastJson, StringComparison.Ordinal)) {
            _lastJson = json;
            _emit(json);
          }
        } catch { }

        _wake.WaitOne(2500);
      }
    }
  }
}