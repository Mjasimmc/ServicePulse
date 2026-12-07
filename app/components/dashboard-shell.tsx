"use client";

import { useEffect, useRef, useState } from "react";

const navigation = [
  { href: "#dashboard-overview", label: "Overview", icon: "overview" },
  { href: "#insights", label: "Insights", icon: "insights" },
  { href: "#metric-breakdown", label: "Metric breakdown", icon: "metrics" }
] as const;

function NavigationIcon({ name }: { name: (typeof navigation)[number]["icon"] }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    insights: <><path d="M3 17 9 11l4 4 8-9" /><path d="M15 6h6v6" /></>,
    metrics: <><path d="M4 19V5" /><path d="M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /></>
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

export default function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("dashboard-overview");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = navigation
      .map(({ href }) => document.getElementById(href.slice(1)))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio);
        if (visibleSections[0]) setActiveSection(visibleSections[0].target.id);
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: [0, 0.25, 0.5, 1] }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;

    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      menuButtonRef.current?.focus({ preventScroll: true });
    };
  }, [mobileNavOpen]);

  function closeMobileNavigation() {
    setMobileNavOpen(false);
  }

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      {mobileNavOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
        />
      )}
      <aside className={`app-sidebar${mobileNavOpen ? " mobile-open" : ""}`} id="primary-navigation">
        <div className="sidebar-brand">
          <a className="brand-link" href="#dashboard-overview" aria-label="SafeAI accounting overview" onClick={closeMobileNavigation}>
            <span className="brand-mark" aria-hidden="true">S</span>
            <span className="sidebar-label brand-name">SafeAI<span>ACCOUNTING</span></span>
          </a>
          <button
            className="mobile-sidebar-close"
            ref={closeButtonRef}
            type="button"
            aria-label="Close navigation"
            onClick={closeMobileNavigation}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="workspace-switcher" aria-label="Current workspace">
          <span className="workspace-avatar" aria-hidden="true">AW</span>
          <span className="sidebar-label workspace-copy">
            <strong>Accounting workspace</strong>
            <span>Local data</span>
          </span>
          <svg className="workspace-chevron sidebar-label" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </div>

        <p className="sidebar-section-label sidebar-label">WORKSPACE</p>
        <nav className="sidebar-navigation" aria-label="Dashboard sections">
          {navigation.map((item) => (
            <a
              className={`sidebar-link${activeSection === item.href.slice(1) ? " active" : ""}`}
              href={item.href}
              key={item.href}
              aria-label={item.label}
              aria-current={activeSection === item.href.slice(1) ? "location" : undefined}
              title={collapsed ? item.label : undefined}
              onClick={closeMobileNavigation}
            >
              <NavigationIcon name={item.icon} />
              <span className="sidebar-label">{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-data-status">
            <span className="status-dot" aria-hidden="true" />
            <span className="sidebar-label">Snapshot available</span>
          </div>
          <button
            className="sidebar-collapse"
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              {collapsed ? <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m5-11 3 3-3 3" /></> : <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m6-8h-3m0 0 2-2m-2 2 2 2" /></>}
            </svg>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <button
            className="mobile-menu-button"
            ref={menuButtonRef}
            type="button"
            aria-label="Open navigation"
            aria-expanded={mobileNavOpen}
            aria-controls="primary-navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <div className="topbar-breadcrumb">
            <span>Workspace</span>
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="m6 3 5 5-5 5" />
            </svg>
            <strong>Accounting overview</strong>
          </div>
          <span className="read-only-badge">
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="7" width="10" height="7" rx="1.5" />
              <path d="M5 7V5a3 3 0 0 1 6 0v2" />
            </svg>
            Read only
          </span>
        </header>
        {children}
      </div>
    </div>
  );
}
