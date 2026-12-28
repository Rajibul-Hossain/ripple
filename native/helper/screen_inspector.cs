using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Text;
using System.Windows.Automation;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

namespace RippleHelper {
  internal static class ScreenInspector {
    private static readonly object InitLock = new object();
    private static OcrEngine _ocrEngine;
    private static bool _ocrInitAttempted;
    private static ImageCodecInfo _jpegCodec;
    private static bool _jpegInitAttempted;

    private static OcrEngine GetOcrEngine() {
      lock (InitLock) {
        if (_ocrInitAttempted) return _ocrEngine;
        _ocrInitAttempted = true;
        try {
          _ocrEngine = OcrEngine.TryCreateFromUserProfileLanguages();
          if (_ocrEngine == null) {
            IReadOnlyList<Windows.Globalization.Language> langs = OcrEngine.AvailableRecognizerLanguages;
            if (langs != null && langs.Count > 0) {
              _ocrEngine = OcrEngine.TryCreateFromLanguage(langs[0]);
            }
          }
        } catch {
          _ocrEngine = null;
        }
        return _ocrEngine;
      }
    }

    private static ImageCodecInfo GetJpegCodec() {
      lock (InitLock) {
        if (_jpegInitAttempted) return _jpegCodec;
        _jpegInitAttempted = true;
        try {
          ImageCodecInfo[] codecs = ImageCodecInfo.GetImageEncoders();
          for (int i = 0; i < codecs.Length; i++) {
            if (codecs[i].MimeType == "image/jpeg") {
              _jpegCodec = codecs[i];
              break;
            }
          }
        } catch {
          _jpegCodec = null;
        }
        return _jpegCodec;
      }
    }

    private static Bitmap CaptureRegion(int centerX, int centerY, int width, int height, out int left, out int top) {
      int vx = Win32Native.GetSystemMetrics(Win32Native.SM_XVIRTUALSCREEN);
      int vy = Win32Native.GetSystemMetrics(Win32Native.SM_YVIRTUALSCREEN);
      int vw = Math.Max(320, Win32Native.GetSystemMetrics(Win32Native.SM_CXVIRTUALSCREEN));
      int vh = Math.Max(200, Win32Native.GetSystemMetrics(Win32Native.SM_CYVIRTUALSCREEN));

      int cw = Math.Min(width, vw);
      int ch = Math.Min(height, vh);
      left = Math.Max(vx, Math.Min(centerX - cw / 2, vx + vw - cw));
      top = Math.Max(vy, Math.Min(centerY - ch / 2, vy + vh - ch));

      Bitmap bmp = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
      using (Graphics g = Graphics.FromImage(bmp)) {
        g.CopyFromScreen(left, top, 0, 0, new System.Drawing.Size(cw, ch), CopyPixelOperation.SourceCopy);
      }
      return bmp;
    }

    private static OcrResult RunOcrScaled(Bitmap src, int scaleFactor) {
      OcrEngine engine = GetOcrEngine();
      if (engine == null || src == null) return null;

      byte[] bmpBytes;
      int targetW = Math.Max(1, src.Width * scaleFactor);
      int targetH = Math.Max(1, src.Height * scaleFactor);

      using (Bitmap scaled = new Bitmap(targetW, targetH, PixelFormat.Format32bppArgb)) {
        using (Graphics g = Graphics.FromImage(scaled)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.DrawImage(src, 0, 0, targetW, targetH);
        }
        using (MemoryStream ms = new MemoryStream()) {
          scaled.Save(ms, ImageFormat.Bmp);
          bmpBytes = ms.ToArray();
        }
      }

      InMemoryRandomAccessStream ras = null;
      SoftwareBitmap softBmp = null;
      try {
        ras = new InMemoryRandomAccessStream();
        using (DataWriter writer = new DataWriter(ras.GetOutputStreamAt(0))) {
          writer.WriteBytes(bmpBytes);
          AsyncUtil.AwaitOp<uint>(writer.StoreAsync(), 1200);
          writer.DetachStream();
        }
        ras.Seek(0);
        BitmapDecoder decoder = AsyncUtil.AwaitOp<BitmapDecoder>(BitmapDecoder.CreateAsync(ras), 1500);
        if (decoder == null) return null;
        softBmp = AsyncUtil.AwaitOp<SoftwareBitmap>(
          decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied),
          1500
        );
        if (softBmp == null) return null;
        return AsyncUtil.AwaitOp<OcrResult>(engine.RecognizeAsync(softBmp), 2000);
      } catch {
        return null;
      } finally {
        if (softBmp != null) {
          try { softBmp.Dispose(); } catch { }
        }
        if (ras != null) {
          try { ras.Dispose(); } catch { }
        }
      }
    }

    private static OcrResult RunOcr2x(Bitmap src) {
      return RunOcrScaled(src, 2);
    }

    public static string OcrFileJson(string filePath) {
      if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath)) {
        return "{\"type\":\"vision_ocr\",\"text\":\"\"}";
      }

      try {
        using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
        using (Bitmap bmp = new Bitmap(fs)) {
          int scale = (Math.Max(bmp.Width, bmp.Height) <= 900) ? 2 : 1;
          OcrResult ocr = RunOcrScaled(bmp, scale);
          if (ocr == null || ocr.Lines == null || ocr.Lines.Count == 0) {
            return "{\"type\":\"vision_ocr\",\"text\":\"\"}";
          }

          StringBuilder textBuilder = new StringBuilder(256);
          for (int i = 0; i < ocr.Lines.Count; i++) {
            string lineText = (ocr.Lines[i] != null ? ocr.Lines[i].Text : string.Empty) ?? string.Empty;
            lineText = lineText.Trim();
            if (lineText.Length == 0) continue;
            if (textBuilder.Length > 0) textBuilder.Append('\n');
            textBuilder.Append(lineText);
          }

          string finalText = textBuilder.ToString();
          StringBuilder sb = new StringBuilder(64 + finalText.Length);
          sb.Append("{\"type\":\"vision_ocr\",\"text\":\"")
            .Append(JsonUtil.Escape(finalText))
            .Append("\"}");
          return sb.ToString();
        }
      } catch {
        return "{\"type\":\"vision_ocr\",\"text\":\"\"}";
      }
    }

    private static string EncodePreviewDataUrl(Bitmap src, int maxW, int maxH) {
      double scale = Math.Min(1.0, Math.Min((double)maxW / src.Width, (double)maxH / src.Height));
      int tw = Math.Max(1, (int)Math.Round(src.Width * scale));
      int th = Math.Max(1, (int)Math.Round(src.Height * scale));

      using (Bitmap thumb = new Bitmap(tw, th, PixelFormat.Format24bppRgb)) {
        using (Graphics g = Graphics.FromImage(thumb)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.DrawImage(src, 0, 0, tw, th);
        }
        using (MemoryStream ms = new MemoryStream()) {
          ImageCodecInfo jpeg = GetJpegCodec();
          if (jpeg != null) {
            using (EncoderParameters ep = new EncoderParameters(1))
            using (EncoderParameter qualityParam = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 82L)) {
              ep.Param[0] = qualityParam;
              thumb.Save(ms, jpeg, ep);
            }
            return "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray());
          }
          thumb.Save(ms, ImageFormat.Png);
          return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
        }
      }
    }

    private static List<string> ExtractPalette(Bitmap bmp, out bool isFlat) {
      Dictionary<int, int> buckets = new Dictionary<int, int>();
      int stepX = Math.Max(1, bmp.Width / 24);
      int stepY = Math.Max(1, bmp.Height / 16);

      int minLum = 255;
      int maxLum = 0;

      for (int y = 0; y < bmp.Height; y += stepY) {
        for (int x = 0; x < bmp.Width; x += stepX) {
          System.Drawing.Color c = bmp.GetPixel(x, y);
          int lum = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;

          int qr = Math.Min(255, (c.R / 24) * 24 + 12);
          int qg = Math.Min(255, (c.G / 24) * 24 + 12);
          int qb = Math.Min(255, (c.B / 24) * 24 + 12);
          int key = (qr << 16) | (qg << 8) | qb;
          int count;
          buckets.TryGetValue(key, out count);
          buckets[key] = count + 1;
        }
      }

      isFlat = (maxLum - minLum) < 18 && buckets.Count <= 2;

      List<KeyValuePair<int, int>> sorted = new List<KeyValuePair<int, int>>(buckets);
      sorted.Sort(delegate(KeyValuePair<int, int> a, KeyValuePair<int, int> b) {
        return b.Value.CompareTo(a.Value);
      });

      List<int> picked = new List<int>(4);
      for (int i = 0; i < sorted.Count && picked.Count < 4; i++) {
        int rgb = sorted[i].Key;
        int r = (rgb >> 16) & 255;
        int g = (rgb >> 8) & 255;
        int b = rgb & 255;

        bool tooClose = false;
        for (int j = 0; j < picked.Count; j++) {
          int pr = (picked[j] >> 16) & 255;
          int pg = (picked[j] >> 8) & 255;
          int pb = picked[j] & 255;
          int dist = Math.Abs(r - pr) + Math.Abs(g - pg) + Math.Abs(b - pb);
          if (dist < 72) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) picked.Add(rgb);
      }

      List<string> hexes = new List<string>(picked.Count);
      for (int i = 0; i < picked.Count; i++) {
        hexes.Add(string.Format("#{0:X6}", picked[i]));
      }
      return hexes;
    }

    private static bool IsDesktopOrTaskbarAt(int cx, int cy) {
      try {
        Win32Native.POINT pt = new Win32Native.POINT { X = cx, Y = cy };
        IntPtr hwnd = Win32Native.WindowFromPoint(pt);
        if (hwnd == IntPtr.Zero) return false;
        IntPtr root = Win32Native.GetAncestor(hwnd, Win32Native.GA_ROOT);
        if (root != IntPtr.Zero) hwnd = root;
        StringBuilder sb = new StringBuilder(128);
        Win32Native.GetClassName(hwnd, sb, sb.Capacity);
        string cls = sb.ToString();
        return cls == "Progman" ||
          cls == "WorkerW" ||
          cls == "Shell_TrayWnd" ||
          cls == "Shell_SecondaryTrayWnd";
      } catch {
        return false;
      }
    }

    private static bool IsCenterRichVisual(Bitmap crop) {
      int w = Math.Min(96, crop.Width);
      int h = Math.Min(96, crop.Height);
      int sx = (crop.Width - w) / 2;
      int sy = (crop.Height - h) / 2;

      HashSet<int> buckets = new HashSet<int>();
      int minLum = 255;
      int maxLum = 0;

      for (int y = sy; y < sy + h; y += 4) {
        for (int x = sx; x < sx + w; x += 4) {
          System.Drawing.Color c = crop.GetPixel(x, y);
          int lum = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
          int key = ((c.R >> 4) << 8) | ((c.G >> 4) << 4) | (c.B >> 4);
          buckets.Add(key);
        }
      }

      return buckets.Count >= 14 && (maxLum - minLum) >= 34;
    }

    public static string InspectJson(int cx, int cy, bool allowVisualFallback) {
      bool isImageEl = false;
      string altText = string.Empty;

      try {
        AutomationElement el = AutomationElement.FromPoint(new System.Windows.Point(cx, cy));
        for (int hop = 0; hop < 2 && el != null && !isImageEl; hop++) {
          if (el.Current.ControlType == ControlType.Image) {
            isImageEl = true;
            string name = el.Current.Name;
            if (!string.IsNullOrWhiteSpace(name)) {
              altText = name.Trim();
              if (altText.Length > 120) altText = altText.Substring(0, 120);
            }
          } else {
            el = TreeWalker.RawViewWalker.GetParent(el);
          }
        }
      } catch { }

      int stripLeft, stripTop;
      string allOcrText = string.Empty;
      try {
        using (Bitmap strip = CaptureRegion(cx, cy, 480, 160, out stripLeft, out stripTop)) {
          OcrResult ocr = RunOcr2x(strip);
          if (ocr != null && ocr.Lines != null && ocr.Lines.Count > 0) {
            allOcrText = (ocr.Text ?? string.Empty).Trim();
            if (allOcrText.Length > 260) allOcrText = allOcrText.Substring(0, 260);

            double lx = (cx - stripLeft) * 2.0;
            double ly = (cy - stripTop) * 2.0;
            const double pad = 20.0;

            string bestWord = string.Empty;
            string bestLine = string.Empty;
            Windows.Foundation.Rect bestRect = new Windows.Foundation.Rect();
            double bestDist = double.MaxValue;

            for (int i = 0; i < ocr.Lines.Count; i++) {
              OcrLine line = ocr.Lines[i];
              if (line == null || line.Words == null) continue;
              for (int j = 0; j < line.Words.Count; j++) {
                OcrWord w = line.Words[j];
                if (w == null || string.IsNullOrWhiteSpace(w.Text)) continue;
                Windows.Foundation.Rect r = w.BoundingRect;
                if (lx >= r.X - pad &&
                    lx <= r.X + r.Width + pad &&
                    ly >= r.Y - pad &&
                    ly <= r.Y + r.Height + pad) {
                  double dcx = (r.X + r.Width * 0.5) - lx;
                  double dcy = (r.Y + r.Height * 0.5) - ly;
                  double d = dcx * dcx + dcy * dcy;
                  if (d < bestDist) {
                    bestDist = d;
                    bestWord = w.Text.Trim();
                    bestLine = (line.Text ?? string.Empty).Trim();
                    bestRect = r;
                  }
                }
              }
            }

            if (!string.IsNullOrEmpty(bestWord)) {
              int wx = stripLeft + (int)Math.Round(bestRect.X / 2.0);
              int wy = stripTop + (int)Math.Round(bestRect.Y / 2.0);
              int ww = Math.Max(8, (int)Math.Round(bestRect.Width / 2.0));
              int wh = Math.Max(8, (int)Math.Round(bestRect.Height / 2.0));

              StringBuilder sb = new StringBuilder(220 + bestWord.Length + bestLine.Length);
              sb.Append("{\"type\":\"lookup_screen\",\"mode\":\"ocr_word\"");
              sb.Append(",\"word\":\"").Append(JsonUtil.Escape(bestWord));
              sb.Append("\",\"line\":\"").Append(JsonUtil.Escape(bestLine));
              sb.Append("\",\"x\":").Append(wx);
              sb.Append(",\"y\":").Append(wy);
              sb.Append(",\"w\":").Append(ww);
              sb.Append(",\"h\":").Append(wh);
              sb.Append("}");
              return sb.ToString();
            }
          }
        }
      } catch { }

      if (!IsDesktopOrTaskbarAt(cx, cy)) {
        try {
          int vLeft, vTop;
          using (Bitmap crop = CaptureRegion(cx, cy, 320, 210, out vLeft, out vTop)) {
            bool isFlat;
            List<string> colors = ExtractPalette(crop, out isFlat);
            bool richCenter = IsCenterRichVisual(crop);
            if (isImageEl || richCenter || (allowVisualFallback && !isFlat)) {
              string preview = EncodePreviewDataUrl(crop, 260, 172);
              StringBuilder sb = new StringBuilder(256 + preview.Length + allOcrText.Length);
              sb.Append("{\"type\":\"lookup_screen\",\"mode\":\"visual\"");
              sb.Append(",\"preview\":\"").Append(JsonUtil.Escape(preview));
              sb.Append("\",\"alt_text\":\"").Append(JsonUtil.Escape(altText));
              sb.Append("\",\"ocr_text\":\"").Append(JsonUtil.Escape(allOcrText));
              sb.Append("\",\"colors\":[");
              for (int i = 0; i < colors.Count; i++) {
                if (i > 0) sb.Append(',');
                sb.Append('"').Append(colors[i]).Append('"');
              }
              sb.Append("],\"x\":").Append(cx);
              sb.Append(",\"y\":").Append(cy);
              sb.Append(",\"w\":").Append(crop.Width);
              sb.Append(",\"h\":").Append(crop.Height);
              sb.Append("}");
              return sb.ToString();
            }
          }
        } catch { }
      }

      return "{\"type\":\"lookup_screen\",\"mode\":\"none\"}";
    }
  }
}