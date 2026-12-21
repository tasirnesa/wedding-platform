import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './DashboardShell.css';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  to?: string;
  active?: boolean;
  onClick?: () => void;
}

interface DashboardShellProps {
  brand: string;
  brandSubtitle: string;
  navItems: SidebarNavItem[];
  sidebarFooter?: ReactNode;
  topBarLeft?: ReactNode;
  topBarRight?: ReactNode;
  children: ReactNode;
}

/**
 * Shared deep-purple sidebar + light lavender workspace layout used by both the
 * Customer Dashboard and the Admin Console.
 */
export function DashboardShell({
  brand,
  brandSubtitle,
  navItems,
  sidebarFooter,
  topBarLeft,
  topBarRight,
  children,
}: DashboardShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="dash-shell">
      <aside className={menuOpen ? 'dash-sidebar dash-sidebar--open' : 'dash-sidebar'}>
        <div className="dash-sidebar__head">
          <Link to="/" className="dash-sidebar__brand">
            <span className="dash-sidebar__rings" aria-hidden="true">
              <RingsLogo />
            </span>
            <span className="dash-sidebar__brand-text">
              <span className="dash-sidebar__brand-name">{brand}</span>
              <span className="dash-sidebar__brand-sub">{brandSubtitle}</span>
            </span>
          </Link>
          <button
            type="button"
            className="dash-sidebar__close"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            ✕
          </button>
        </div>

        <nav className="dash-sidebar__nav" aria-label={brandSubtitle}>
          {navItems.map((item) => {
            const className = item.active
              ? 'dash-sidebar__item dash-sidebar__item--active'
              : 'dash-sidebar__item';
            if (item.to) {
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className={className}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="dash-sidebar__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                className={className}
                aria-current={item.active ? 'page' : undefined}
                onClick={() => {
                  item.onClick?.();
                  setMenuOpen(false);
                }}
              >
                <span className="dash-sidebar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {sidebarFooter && <div className="dash-sidebar__footer">{sidebarFooter}</div>}
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar__left">
            <button
              type="button"
              className="dash-topbar__menu"
              aria-label="Open navigation"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              ☰
            </button>
            {topBarLeft}
          </div>
          <div className="dash-topbar__right">{topBarRight}</div>
        </header>

        <main className="dash-content">{children}</main>
      </div>
    </div>
  );
}

function RingsLogo() {
  return (
    <svg width="36" height="24" viewBox="0 0 36 24" fill="none">
      <circle cx="13" cy="12" r="8.5" stroke="#f0c46c" strokeWidth="2.2" />
      <circle cx="23" cy="12" r="8.5" stroke="#f9df9f" strokeWidth="2.2" />
      <path d="M18 5.2L19.4 7.5L18 9.2L16.6 7.5L18 5.2Z" fill="#f9df9f" />
    </svg>
  );
}
