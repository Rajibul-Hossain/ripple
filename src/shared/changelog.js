export const release_notes = Object.freeze([
  Object.freeze({
    version: '2.0.0',
    title: "What's New in Ripple v2.0.0",
    subtitle: 'Fresh visual themes, live connectivity, and faster dialog flow',
    highlights: Object.freeze([
      Object.freeze({
        tag: 'Themes',
        title: 'Milky Glass & New Palettes',
        detail:
          'Switch between Milky Glass, Botanical Frost, Soft Clay, and Amber Terminal right in Settings.',
      }),
      Object.freeze({
        tag: 'Dialogs',
        title: 'File Dialog Warp Bar',
        detail:
          'Jump straight into open Explorer folders or recent files when an Open/Save dialog appears.',
      }),
      Object.freeze({
        tag: 'Status',
        title: 'Connectivity & Quick Panels',
        detail:
          'Track Wi-Fi and Bluetooth state live and open system network/Bluetooth panels in one click.',
      }),
    ]),
  }),
]);

export function get_release_note(version) {
  const clean = typeof version === 'string' ? version.trim() : '';
  return (
    release_notes.find((entry) => entry.version === clean) ?? release_notes[0]
  );
}

export function should_show_whats_new({
  current_version = '',
  last_seen_version = '',
} = {}) {
  const cur = typeof current_version === 'string' ? current_version.trim() : '';
  const seen =
    typeof last_seen_version === 'string' ? last_seen_version.trim() : '';
  if (!cur) return false;
  return cur !== seen;
}
