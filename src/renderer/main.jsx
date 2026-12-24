import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const is_lookup_view =
  new URLSearchParams(window.location.search).get('view') === 'lookup';

async function mount() {
  const root = document.getElementById('root');
  const mod = is_lookup_view
    ? await import('./lookup/LookupApp.jsx')
    : await import('./island_entry.jsx');
  const RootView = mod.default;

  createRoot(root).render(
    <StrictMode>
      <RootView />
    </StrictMode>,
  );
}

mount();
