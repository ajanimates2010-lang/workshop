import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { useTheme } from './ThemeContext.jsx';
import { NAV } from '../utils/registry.js';
import ErrorBoundary from './ErrorBoundary.jsx';
import AchievementToast from './AchievementToast.jsx';

const SearchDialog = lazy(() => import('./SearchDialog.jsx'));

const accentVar = (zone) => (zone ? { '--accent': `var(--${zone})` } : undefined);
const ROUTE_ALIASES = {
  '/learn': ['/productive'],
  '/arcade': ['/bored', '/explore'],
  '/studio': ['/developers'],
  '/workspace': ['/profile'],
  '/settings': [],
};
const destinationActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`) || (ROUTE_ALIASES[path] || []).some((alias) => pathname === alias || pathname.startsWith(`${alias}/`));

function Header({ onSearch, searchRef, pathname }) {
  const { theme, toggle } = useTheme();
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="logo" aria-label="The Workshop home">
          <span className="logo-mark"><Icon name="Wrench" size={20} /></span>
          The Workshop
        </Link>
        <nav className="main-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.path} to={n.path} className={({ isActive }) => `nav-link${isActive || destinationActive(pathname, n.path) ? ' active' : ''}`} style={accentVar(n.zone)}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-tools">
          <button className="icon-btn" ref={searchRef} onClick={onSearch} aria-label="Search (Ctrl+K)" title="Search (Ctrl+K or /)" aria-haspopup="dialog"><Icon name="Search" /></button>
          <Link className="icon-btn" to="/workspace" aria-label="Open workspace" title="Workspace"><Icon name="FolderKanban" /></Link>
          <button
            className="icon-btn"
            onClick={toggle}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} />
          </button>
        </div>
      </div>
    </header>
  );
}

function MobileNav({ pathname }) {
  return (
    <nav className="mobile-nav" aria-label="Main (mobile)">
      {NAV.map((n) => (
        <NavLink key={n.path} to={n.path} className={({ isActive }) => isActive || destinationActive(pathname, n.path) ? 'active' : ''} style={accentVar(n.zone)}>
          <Icon name={n.icon} size={22} />
          <span>{n.short || n.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <strong className="logo" style={{ fontSize: '1.1rem' }}>The Workshop</strong>
          <p className="muted">Create. Learn. Play. Everything runs in your browser and your data stays on this device.</p>
        </div>
        <div>
          <h2>Workshop</h2>
          <ul>
            <li><Link to="/learn">Learn</Link></li>
            <li><Link to="/arcade">Arcade</Link></li>
            <li><Link to="/studio">Studio</Link></li>
            <li><Link to="/workspace">Workspace</Link></li>
            <li><Link to="/settings">Settings</Link></li>
          </ul>
        </div>
        <div>
          <h2>Help</h2>
          <ul>
            <li><Link to="/help">How it works</Link></li>
            <li><Link to="/help#feedback">Send feedback</Link></li>
            <li><Link to="/help#privacy">Privacy and storage</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname, hash } = useLocation();
  const [searching, setSearching] = useState(false);
  const searchBtn = useRef(null);
  const closeSearch = () => { setSearching(false); setTimeout(() => searchBtn.current && searchBtn.current.focus(), 0); };
  useEffect(() => {
    const h = (e) => {
      const t = e.target, typing = t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || (t.closest && t.closest('.wg-root')));
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setSearching(true); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    else document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header onSearch={() => setSearching(true)} searchRef={searchBtn} pathname={pathname} />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>
      </main>
      <Footer />
      <MobileNav pathname={pathname} />
      <AchievementToast />
      {searching && <Suspense fallback={null}><SearchDialog onClose={closeSearch} /></Suspense>}
    </>
  );
}
