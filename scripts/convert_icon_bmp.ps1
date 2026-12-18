$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

if (-not ('BmpIconBuilder' -as [type])) {
  $code = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class BmpIconBuilder {
  private static Bitmap LoadSourceBitmap(string pngPath, string icoPath) {
    if (File.Exists(pngPath)) {
      byte[] pngBytes = File.ReadAllBytes(pngPath);
      using (MemoryStream ms = new MemoryStream(pngBytes))
      using (Image img = Image.FromStream(ms)) {
        return new Bitmap(img);
      }
    }

    byte[] raw = File.ReadAllBytes(icoPath);
    if (raw.Length < 6) throw new InvalidOperationException("Invalid ICO file.");

    int count = BitConverter.ToUInt16(raw, 4);
    int bestWidth = -1;
    int bestOffset = 0;
    int bestLen = 0;

    for (int i = 0; i < count; i++) {
      int pos = 6 + i * 16;
      if (pos + 16 > raw.Length) break;
      int w = raw[pos] == 0 ? 256 : raw[pos];
      int len = BitConverter.ToInt32(raw, pos + 8);
      int off = BitConverter.ToInt32(raw, pos + 12);
      if (w > bestWidth && off >= 0 && off + len <= raw.Length) {
        bestWidth = w;
        bestOffset = off;
        bestLen = len;
      }
    }

    if (
      bestLen >= 8 &&
      raw[bestOffset] == 0x89 &&
      raw[bestOffset + 1] == 0x50 &&
      raw[bestOffset + 2] == 0x4E &&
      raw[bestOffset + 3] == 0x47
    ) {
      using (MemoryStream ms = new MemoryStream(raw, bestOffset, bestLen))
      using (Image img = Image.FromStream(ms)) {
        return new Bitmap(img);
      }
    }

    using (MemoryStream ms = new MemoryStream(raw))
    using (Icon ico = new Icon(ms, 256, 256)) {
      return ico.ToBitmap();
    }
  }

  private static byte[] BuildBmpFrame(Bitmap src, int size) {
    using (Bitmap dst = new Bitmap(size, size, PixelFormat.Format32bppArgb)) {
      using (Graphics g = Graphics.FromImage(dst)) {
        g.Clear(Color.Transparent);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.SmoothingMode = SmoothingMode.HighQuality;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.CompositingQuality = CompositingQuality.HighQuality;
        g.DrawImage(src, 0, 0, size, size);
      }

      BitmapData bd = dst.LockBits(
        new Rectangle(0, 0, size, size),
        ImageLockMode.ReadOnly,
        PixelFormat.Format32bppArgb
      );

      byte[] pixels = new byte[Math.Abs(bd.Stride) * size];
      try {
        Marshal.Copy(bd.Scan0, pixels, 0, pixels.Length);
      } finally {
        dst.UnlockBits(bd);
      }

      int rowBytes = size * 4;
      byte[] xorMask = new byte[rowBytes * size];
      int andStride = ((size + 31) / 32) * 4;
      byte[] andMask = new byte[andStride * size];

      for (int y = 0; y < size; y++) {
        int srcRow = (size - 1 - y) * bd.Stride;
        int dstRow = y * rowBytes;
        Buffer.BlockCopy(pixels, srcRow, xorMask, dstRow, rowBytes);

        int andRow = y * andStride;
        for (int x = 0; x < size; x++) {
          byte alpha = pixels[srcRow + x * 4 + 3];
          if (alpha == 0) {
            andMask[andRow + (x >> 3)] |= (byte)(0x80 >> (x & 7));
          }
        }
      }

      using (MemoryStream ms = new MemoryStream())
      using (BinaryWriter bw = new BinaryWriter(ms)) {
        bw.Write((int)40);
        bw.Write((int)size);
        bw.Write((int)(size * 2));
        bw.Write((short)1);
        bw.Write((short)32);
        bw.Write((int)0);
        bw.Write((int)(xorMask.Length + andMask.Length));
        bw.Write((int)0);
        bw.Write((int)0);
        bw.Write((int)0);
        bw.Write((int)0);
        bw.Write(xorMask);
        bw.Write(andMask);
        return ms.ToArray();
      }
    }
  }

  public static void Convert(string pngPath, string icoPath) {
    int[] sizes = new int[] { 16, 32, 48, 256 };
    List<byte[]> frames = new List<byte[]>();

    using (Bitmap src = LoadSourceBitmap(pngPath, icoPath)) {
      for (int i = 0; i < sizes.Length; i++) {
        frames.Add(BuildBmpFrame(src, sizes[i]));
      }
    }

    using (MemoryStream ms = new MemoryStream())
    using (BinaryWriter bw = new BinaryWriter(ms)) {
      bw.Write((short)0);
      bw.Write((short)1);
      bw.Write((short)sizes.Length);

      int offset = 6 + sizes.Length * 16;
      for (int i = 0; i < sizes.Length; i++) {
        byte dim = sizes[i] >= 256 ? (byte)0 : (byte)sizes[i];
        bw.Write(dim);
        bw.Write(dim);
        bw.Write((byte)0);
        bw.Write((byte)0);
        bw.Write((short)1);
        bw.Write((short)32);
        bw.Write((int)frames[i].Length);
        bw.Write((int)offset);
        offset += frames[i].Length;
      }

      for (int i = 0; i < frames.Count; i++) {
        bw.Write(frames[i]);
      }

      File.WriteAllBytes(icoPath, ms.ToArray());
    }
  }
}
'@

  Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

$root = (Get-Location).Path
$png = Join-Path $root 'src\renderer\assets\icon.png'
$ico = Join-Path $root 'src\renderer\assets\icon.ico'

[BmpIconBuilder]::Convert($png, $ico)

$bytes = [System.IO.File]::ReadAllBytes($ico)
$count = [BitConverter]::ToUInt16($bytes, 4)
Write-Host "Rebuilt $ico ($($bytes.Length) bytes, $count frames):"
for ($i = 0; $i -lt $count; $i++) {
  $pos = 6 + $i * 16
  $w = if ($bytes[$pos] -eq 0) { 256 } else { $bytes[$pos] }
  $len = [BitConverter]::ToInt32($bytes, $pos + 8)
  $off = [BitConverter]::ToInt32($bytes, $pos + 12)
  $isPng = ($bytes[$off] -eq 0x89 -and $bytes[$off + 1] -eq 0x50)
  $fmt = if ($isPng) { 'PNG (BAD)' } else { 'BMP-DIB (OK)' }
  Write-Host ("  Frame {0}: {1}x{1} - {2} - {3} bytes" -f ($i + 1), $w, $fmt, $len)
}