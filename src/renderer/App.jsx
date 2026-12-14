import { useEffect } from 'react';
import IslandShell from './components/IslandShell.jsx';
import SettingsTab from './tabs/SettingsTab.jsx';
import { use_settings_store } from './store/use_settings_store.js';
import { apply_theme_to_root } from './utils/theme_utils.js';

function render_tab(tab) {
  if (tab.id === 'settings') {
    return <SettingsTab />;
  }
  return null;
}

export default function App() {
  const settings = use_settings_store((s) => s.settings);
  const load_settings = use_settings_store((s) => s.load_settings);

  useEffect(() => {
    load_settings();
  }, [load_settings]);

  useEffect(() => {
    apply_theme_to_root(settings);
  }, [settings]);

  return (
    <IslandShell show_border={settings.island_border} render_tab={render_tab} />
  );
}
