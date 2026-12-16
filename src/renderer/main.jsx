import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/base.css';
import './styles/themes.css';
import './styles/island.css';
import './styles/battery.css';
import './styles/media.css';
import './styles/dashboard.css';
import './styles/launchers.css';
import './styles/search.css';
import './styles/ai.css';
import './styles/clipboard.css';
import './styles/tasks.css';
import './styles/settings.css';
import App from './App.jsx';

const root = document.getElementById('root');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
