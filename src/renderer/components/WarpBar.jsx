import '../styles/warp_bar.css';

function BoltIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M13 2 4.5 13.5H11L10 22l9.5-11.5H13L13 2Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FolderIcon({ size = 11 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 7.5A2.5 2.5 0 0 1 6 5h4.2l2 2.4H18a2.5 2.5 0 0 1 2.5 2.5v7.6A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5v-10Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FileIcon({ size = 11 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.5 3.5h7.8L19 8.2v12.3a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5V5a1.5 1.5 0 0 1 1.5-1.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M14 3.5V8.5h5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RefreshIcon({ size = 10 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5M20 4v4.5h-4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon({ size = 10 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3l6 6M9 3l-6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function WarpBar({
  panel,
  warping = false,
  status = null,
  on_warp = null,
  on_refresh = null,
  on_dismiss = null,
}) {
  if (!panel) return null;

  const is_save = panel.dialog_kind === 'save';
  const folders = panel.folders ?? [];
  const files = panel.files ?? [];
  const has_files = !is_save && files.length > 0;

  return (
    <div className="warp_wrap" data-no-swipe="true">
      <div className="warp_head">
        <div className="warp_head_left">
          <span className={`warp_badge${is_save ? ' is_save' : ''}`}>
            <BoltIcon size={11} />
            <span>{is_save ? 'Save Warp' : 'File Warp'}</span>
          </span>
          {panel.proc && <span className="warp_proc">{panel.proc}</span>}
        </div>

        <div className="warp_head_right">
          {status?.text && (
            <span
              className={`warp_status${status.ok ? ' is_ok' : ' is_err'}`}
              role="status"
            >
              {status.text}
            </span>
          )}
          <button
            type="button"
            className="warp_icon_btn"
            aria-label="Refresh folders and recent files"
            title="Refresh targets"
            disabled={panel.loading || warping}
            onClick={() => on_refresh?.()}
          >
            <RefreshIcon />
          </button>
          <button
            type="button"
            className="warp_icon_btn"
            aria-label="Dismiss Warp Bar for this dialog"
            title="Dismiss"
            onClick={() => on_dismiss?.(panel.hwnd)}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="warp_section">
        <span className="warp_row_label">
          {is_save ? 'Save into' : 'Jump to'}
        </span>
        <div className="warp_rail">
          {panel.loading && folders.length === 0 ? (
            <span className="warp_hint">Scanning Explorer windows...</span>
          ) : folders.length === 0 ? (
            <span className="warp_hint">No folders detected</span>
          ) : (
            folders.map((folder) => {
              const is_explorer = folder.source === 'explorer';
              return (
                <button
                  key={folder.path}
                  type="button"
                  className={`warp_chip${is_explorer ? ' is_explorer' : ''}`}
                  title={folder.path}
                  disabled={warping}
                  onClick={() =>
                    on_warp?.({
                      hwnd: panel.hwnd,
                      target_path: folder.path,
                      is_file: false,
                      dialog_kind: panel.dialog_kind,
                      label: folder.label,
                    })
                  }
                >
                  <span className="warp_chip_icon" aria-hidden="true">
                    <FolderIcon size={11} />
                  </span>
                  <span className="warp_chip_label">{folder.label}</span>
                  {is_explorer && (
                    <span
                      className="warp_live_dot"
                      title="Open in Explorer"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {has_files && (
        <div className="warp_section">
          <span className="warp_row_label">Attach latest</span>
          <div className="warp_rail">
            {files.map((file) => {
              const is_shelf = file.source === 'Shelf';
              return (
                <button
                  key={file.path}
                  type="button"
                  className={`warp_chip is_file${is_shelf ? ' is_shelf' : ''}`}
                  title={`${file.source} · ${file.path}`}
                  disabled={warping}
                  onClick={() =>
                    on_warp?.({
                      hwnd: panel.hwnd,
                      target_path: file.path,
                      is_file: true,
                      dialog_kind: panel.dialog_kind,
                      label: file.name,
                    })
                  }
                >
                  <span className="warp_chip_icon" aria-hidden="true">
                    <FileIcon size={11} />
                  </span>
                  <span className="warp_chip_label">{file.name}</span>
                  <span className="warp_chip_tag">{file.source}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
