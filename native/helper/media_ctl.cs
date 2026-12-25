using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace RippleHelper {
  internal sealed class MediaEntry {
    public GlobalSystemMediaTransportControlsSession Session;
    public bool Playing;
    public string Title;
    public string Artist;
    public string Album;
    public string App;
    public IRandomAccessStreamReference Thumb;
  }

  internal sealed class MediaController {
    private readonly Action<string> _emit;
    private GlobalSystemMediaTransportControlsSessionManager _mgr;
    private string _lastTrackKey = string.Empty;
    private string _lastArt = string.Empty;

    public MediaController(Action<string> emit) {
      _emit = emit;
    }

    private GlobalSystemMediaTransportControlsSessionManager GetManager() {
      if (_mgr != null) return _mgr;
      try {
        _mgr = AsyncUtil.AwaitOp<GlobalSystemMediaTransportControlsSessionManager>(
          GlobalSystemMediaTransportControlsSessionManager.RequestAsync(),
          4000
        );
      } catch {
        _mgr = null;
      }
      return _mgr;
    }

    private static string ReadThumbnail(IRandomAccessStreamReference thumbRef) {
      if (thumbRef == null) return string.Empty;
      IRandomAccessStreamWithContentType stream = null;
      DataReader reader = null;
      try {
        stream = AsyncUtil.AwaitOp<IRandomAccessStreamWithContentType>(thumbRef.OpenReadAsync(), 2500);
        if (stream == null || stream.Size == 0 || stream.Size > 350000) {
          return string.Empty;
        }
        uint size = (uint)stream.Size;
        reader = new DataReader(stream.GetInputStreamAt(0));
        uint loaded = AsyncUtil.AwaitOp<uint>(reader.LoadAsync(size), 2500);
        if (loaded == 0) return string.Empty;

        byte[] bytes = new byte[loaded];
        reader.ReadBytes(bytes);
        string mime = string.IsNullOrEmpty(stream.ContentType)
          ? "image/png"
          : stream.ContentType;
        return "data:" + mime + ";base64," + Convert.ToBase64String(bytes);
      } catch {
        return string.Empty;
      } finally {
        if (reader != null) {
          try { reader.Dispose(); } catch { }
        }
        if (stream != null) {
          try { stream.Dispose(); } catch { }
        }
      }
    }

    private static MediaEntry ReadSessionEntry(GlobalSystemMediaTransportControlsSession session) {
      if (session == null) return null;
      try {
        GlobalSystemMediaTransportControlsSessionPlaybackInfo playback = session.GetPlaybackInfo();
        bool playing = playback != null &&
          playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;

        GlobalSystemMediaTransportControlsSessionMediaProperties props =
          AsyncUtil.AwaitOp<GlobalSystemMediaTransportControlsSessionMediaProperties>(
            session.TryGetMediaPropertiesAsync(),
            2000
          );

        string title = (props != null && props.Title != null) ? props.Title : string.Empty;
        string artist = (props != null && props.Artist != null) ? props.Artist : string.Empty;
        string album = (props != null && props.AlbumTitle != null) ? props.AlbumTitle : string.Empty;
        string app = session.SourceAppUserModelId ?? string.Empty;

        if (string.IsNullOrEmpty(title) && string.IsNullOrEmpty(artist)) {
          return null;
        }

        MediaEntry entry = new MediaEntry();
        entry.Session = session;
        entry.Playing = playing;
        entry.Title = title;
        entry.Artist = artist;
        entry.Album = album;
        entry.App = app;
        entry.Thumb = props != null ? props.Thumbnail : null;
        return entry;
      } catch {
        return null;
      }
    }

    private static MediaEntry PickSessionEntry(GlobalSystemMediaTransportControlsSessionManager mgr) {
      if (mgr == null) return null;
      MediaEntry curEntry = ReadSessionEntry(mgr.GetCurrentSession());
      if (curEntry != null && curEntry.Playing) {
        return curEntry;
      }

      MediaEntry fallback = curEntry;
      IReadOnlyList<GlobalSystemMediaTransportControlsSession> all = mgr.GetSessions();
      if (all != null) {
        for (int i = 0; i < all.Count; i++) {
          MediaEntry entry = ReadSessionEntry(all[i]);
          if (entry == null) continue;
          if (entry.Playing) return entry;
          if (fallback == null) fallback = entry;
        }
      }

      return fallback;
    }

    private static string BuildEmptyJson() {
      return "{\"type\":\"media\",\"active\":false,\"playing\":false,\"title\":\"\",\"artist\":\"\",\"album\":\"\",\"app\":\"\",\"art\":\"\"}";
    }

    private string ReadMediaJson(GlobalSystemMediaTransportControlsSessionManager mgr) {
      MediaEntry entry = PickSessionEntry(mgr);
      if (entry == null) {
        _lastTrackKey = string.Empty;
        _lastArt = string.Empty;
        return BuildEmptyJson();
      }

      string trackKey = entry.Title + "|" + entry.Artist + "|" + entry.Album;
      if (trackKey != _lastTrackKey) {
        _lastTrackKey = trackKey;
        _lastArt = ReadThumbnail(entry.Thumb);
      }

      StringBuilder sb = new StringBuilder(256 + _lastArt.Length);
      sb.Append("{\"type\":\"media\",\"active\":true,\"playing\":");
      sb.Append(entry.Playing ? "true" : "false");
      sb.Append(",\"title\":\"").Append(JsonUtil.Escape(entry.Title));
      sb.Append("\",\"artist\":\"").Append(JsonUtil.Escape(entry.Artist));
      sb.Append("\",\"album\":\"").Append(JsonUtil.Escape(entry.Album));
      sb.Append("\",\"app\":\"").Append(JsonUtil.Escape(entry.App));
      sb.Append("\",\"art\":\"").Append(JsonUtil.Escape(_lastArt));
      sb.Append("\"}");
      return sb.ToString();
    }

    public void HandleCommand(string action) {
      try {
        GlobalSystemMediaTransportControlsSessionManager mgr = GetManager();
        if (mgr == null) {
          _emit(BuildEmptyJson());
          return;
        }

        if (action == "play_pause" || action == "next" || action == "prev") {
          MediaEntry target = PickSessionEntry(mgr);
          if (target != null && target.Session != null) {
            if (action == "play_pause") {
              AsyncUtil.AwaitOp<bool>(target.Session.TryTogglePlayPauseAsync(), 1500);
              Thread.Sleep(60);
            } else if (action == "next") {
              AsyncUtil.AwaitOp<bool>(target.Session.TrySkipNextAsync(), 1500);
              Thread.Sleep(80);
            } else if (action == "prev") {
              AsyncUtil.AwaitOp<bool>(target.Session.TrySkipPreviousAsync(), 1500);
              Thread.Sleep(80);
            }
          }
        }

        _emit(ReadMediaJson(mgr));
      } catch {
        _mgr = null;
        _emit(BuildEmptyJson());
      }
    }
  }
}