using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using System.Windows.Automation;

namespace RippleHelper {
  internal sealed class ToastMirror {
    private readonly Action<string> _emit;
    private readonly object _lock = new object();

    private AutomationEventHandler _openedHandler;
    private bool _subscribed;
    private bool _enabled;
    private bool _autoDismiss;
    private string _lastSignature = string.Empty;
    private long _lastEmitTick;

    public ToastMirror(Action<string> emit) {
      _emit = emit;
    }

    public void SetConfig(bool enabled, bool autoDismiss) {
      lock (_lock) {
        _autoDismiss = autoDismiss;
        if (_enabled == enabled) return;
        _enabled = enabled;
        if (enabled) {
          Subscribe();
        } else {
          Unsubscribe();
        }
      }
    }

    public void Shutdown() {
      SetConfig(false, false);
    }

    private void Subscribe() {
      if (_subscribed) return;
      try {
        if (_openedHandler == null) {
          _openedHandler = new AutomationEventHandler(OnWindowOpened);
        }
        Automation.AddAutomationEventHandler(
          WindowPattern.WindowOpenedEvent,
          AutomationElement.RootElement,
          TreeScope.Subtree,
          _openedHandler
        );
        _subscribed = true;
      } catch {
        _subscribed = false;
      }
    }

    private void Unsubscribe() {
      if (!_subscribed || _openedHandler == null) return;
      try {
        Automation.RemoveAutomationEventHandler(
          WindowPattern.WindowOpenedEvent,
          AutomationElement.RootElement,
          _openedHandler
        );
      } catch { }
      _subscribed = false;
      _lastSignature = string.Empty;
    }

    private static bool IsToastCandidate(AutomationElement el) {
      if (el == null) return false;
      try {
        string autoId = el.Current.AutomationId ?? string.Empty;
        string name = el.Current.Name ?? string.Empty;
        string cls = el.Current.ClassName ?? string.Empty;

        if (string.Equals(autoId, "NormalToastView", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(autoId, "ToastView", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(name, "New notification", StringComparison.OrdinalIgnoreCase)) {
          return true;
        }

        if (cls == "Windows.UI.Core.CoreWindow" &&
            (name.IndexOf("toast", StringComparison.OrdinalIgnoreCase) >= 0 ||
             name.IndexOf("notification", StringComparison.OrdinalIgnoreCase) >= 0)) {
          return true;
        }
      } catch { }
      return false;
    }

    private static void CollectTexts(AutomationElement node, List<string> outTexts, int depth) {
      if (node == null || depth > 6 || outTexts.Count >= 12) return;
      try {
        if (node.Current.ControlType == ControlType.Text) {
          string txt = (node.Current.Name ?? string.Empty).Trim();
          if (txt.Length > 0 &&
              !string.Equals(txt, "New notification", StringComparison.OrdinalIgnoreCase) &&
              !string.Equals(txt, "Dismiss", StringComparison.OrdinalIgnoreCase)) {
            if (!outTexts.Contains(txt)) {
              outTexts.Add(txt);
            }
          }
        }

        TreeWalker walker = TreeWalker.RawViewWalker;
        AutomationElement child = walker.GetFirstChild(node);
        while (child != null && outTexts.Count < 12) {
          CollectTexts(child, outTexts, depth + 1);
          child = walker.GetNextSibling(child);
        }
      } catch { }
    }

    private static void TryDismissToast(AutomationElement toastEl) {
      try {
        Condition btnCond = new PropertyCondition(
          AutomationElement.ControlTypeProperty,
          ControlType.Button
        );
        AutomationElementCollection buttons = toastEl.FindAll(TreeScope.Descendants, btnCond);
        if (buttons == null) return;

        for (int i = 0; i < buttons.Count; i++) {
          AutomationElement btn = buttons[i];
          string bName = btn.Current.Name ?? string.Empty;
          string bId = btn.Current.AutomationId ?? string.Empty;
          if (bName.IndexOf("dismiss", StringComparison.OrdinalIgnoreCase) >= 0 ||
              bName.IndexOf("close", StringComparison.OrdinalIgnoreCase) >= 0 ||
              bId.IndexOf("dismiss", StringComparison.OrdinalIgnoreCase) >= 0) {
            object patObj;
            if (btn.TryGetCurrentPattern(InvokePattern.Pattern, out patObj)) {
              InvokePattern inv = patObj as InvokePattern;
              if (inv != null) {
                inv.Invoke();
                return;
              }
            }
          }
        }
      } catch { }
    }

    private void OnWindowOpened(object sender, AutomationEventArgs e) {
      bool shouldAutoDismiss;
      lock (_lock) {
        if (!_enabled) return;
        shouldAutoDismiss = _autoDismiss;
      }

      AutomationElement el = sender as AutomationElement;
      if (!IsToastCandidate(el)) return;

      ThreadPool.QueueUserWorkItem(delegate {
        try {
          List<string> texts = new List<string>(6);
          CollectTexts(el, texts, 0);
          if (texts.Count == 0) return;

          string app = texts.Count >= 1 ? texts[0] : "Notification";
          string title = texts.Count >= 2 ? texts[1] : app;
          string body = texts.Count >= 3 ? string.Join(" — ", texts.GetRange(2, texts.Count - 2).ToArray()) : string.Empty;

          if (texts.Count == 1) {
            app = "Windows";
            title = texts[0];
            body = string.Empty;
          }

          string sig = app + "|" + title + "|" + body;
          long nowMs = Environment.TickCount & int.MaxValue;
          lock (_lock) {
            if (!_enabled) return;
            if (sig == _lastSignature && Math.Abs(nowMs - _lastEmitTick) < 1200) {
              return;
            }
            _lastSignature = sig;
            _lastEmitTick = nowMs;
          }

          StringBuilder sb = new StringBuilder(220 + app.Length + title.Length + body.Length);
          sb.Append("{\"type\":\"toast\",\"app\":\"").Append(JsonUtil.Escape(app));
          sb.Append("\",\"title\":\"").Append(JsonUtil.Escape(title));
          sb.Append("\",\"body\":\"").Append(JsonUtil.Escape(body)).Append("\"}");
          _emit(sb.ToString());

          if (shouldAutoDismiss) {
            Thread.Sleep(30);
            TryDismissToast(el);
          }
        } catch { }
      });
    }
  }
}