import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { ThemeProvider } from './components/ThemeContext.jsx';
import './styles/global.css';
import './styles/games.css';
import './styles/quiz.css';
import './styles/print.css';
import './styles/dev.css';

// HashRouter keeps routing working on any static host and when opened from disk.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </ThemeProvider>
  </StrictMode>
);
