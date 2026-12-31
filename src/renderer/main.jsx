import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const view = new URLSearchParams(window.location.search).get('view');

async function load_view() {
  if (view === 'lookup') return import('./lookup/LookupApp.jsx');
  if (view === 'vision') return import('./vision/VisionOverlay.jsx');
  return import('./island_entry.jsx');
}

async function mount() {
  const root = document.getElementById('root');
  const mod = await load_view();
  const RootView = mod.default;

  createRoot(root).render(
    <StrictMode>
      <RootView />
    </StrictMode>,
  );
}

mount();
