using System.Globalization;
using System.Text;
using System.Threading;
using Windows.Foundation;

namespace RippleHelper {
  internal static class AsyncUtil {
    public static T AwaitOp<T>(IAsyncOperation<T> op, int timeoutMs) {
      if (op == null) return default(T);
      if (op.Status == AsyncStatus.Started) {
        using (ManualResetEvent done = new ManualResetEvent(false)) {
          op.Completed = delegate(IAsyncOperation<T> sender, AsyncStatus status) {
            try { done.Set(); } catch { }
          };
          if (op.Status == AsyncStatus.Started) {
            done.WaitOne(timeoutMs);
          }
        }
      }
      if (op.Status == AsyncStatus.Completed) {
        return op.GetResults();
      }
      return default(T);
    }
  }

  internal static class JsonUtil {
    public static string Escape(string s) {
      if (string.IsNullOrEmpty(s)) return string.Empty;
      StringBuilder sb = new StringBuilder(s.Length + 8);
      for (int i = 0; i < s.Length; i++) {
        char c = s[i];
        switch (c) {
          case '"': sb.Append("\\\""); break;
          case '\\': sb.Append("\\\\"); break;
          case '\b': sb.Append("\\b"); break;
          case '\f': sb.Append("\\f"); break;
          case '\n': sb.Append("\\n"); break;
          case '\r': sb.Append("\\r"); break;
          case '\t': sb.Append("\\t"); break;
          default:
            if (c < 0x20) {
              sb.AppendFormat("\\u{0:x4}", (int)c);
            } else {
              sb.Append(c);
            }
            break;
        }
      }
      return sb.ToString();
    }

    public static string Float(double v) {
      return v.ToString("0.###", CultureInfo.InvariantCulture);
    }
  }
}