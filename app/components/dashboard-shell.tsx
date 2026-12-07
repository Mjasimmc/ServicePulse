"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { UsageDashboard } from "@/lib/metrics";

const navigation = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/alerts", label: "Alerts", icon: "alerts" },
  { href: "/costs", label: "Costs", icon: "metrics" }
] as const;

function NavigationIcon({ name }: { name: (typeof navigation)[number]["icon"] }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    alerts: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    metrics: <><path d="M4 19V5" /><path d="M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /></>,
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

export default function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dashboard, setDashboard] = useState<UsageDashboard | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 760px)");
    const updateViewport = () => setIsMobile(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/metrics", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load alerts");
        setDashboard(await response.json() as UsageDashboard);
      })
      .catch((loadError) => {
        if (!(loadError instanceof Error && loadError.name === "AbortError")) setDashboard(null);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      menuButtonRef.current?.focus({ preventScroll: true });
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!notificationsOpen) return;
    function closeOnOutsideClick(event: MouseEvent) {
      if (!notificationsRef.current?.contains(event.target as Node)) setNotificationsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setNotificationsOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationsOpen]);

  function closeMobileNavigation() {
    setMobileNavOpen(false);
  }

  const anomalyItems = dashboard ? [
    { label: "Duplicate records", count: dashboard.dataQuality.duplicateRecords },
    { label: "Case variants", count: dashboard.dataQuality.caseVariantRecords },
    { label: "Missing latency", count: dashboard.dataQuality.missingLatencyRecords },
    { label: "Negative costs", count: dashboard.dataQuality.negativeCostRecords },
    { label: "Out-of-order dates", count: dashboard.dataQuality.outOfOrderDateRecords }
  ].filter((item) => item.count > 0) : [];
  const anomalyCount = anomalyItems.reduce((total, item) => total + item.count, 0);

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      {mobileNavOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
        />
      )}
      <aside
        className={`app-sidebar${mobileNavOpen ? " mobile-open" : ""}`}
        id="primary-navigation"
        aria-hidden={isMobile && !mobileNavOpen ? "true" : undefined}
        inert={isMobile && !mobileNavOpen ? true : undefined}
      >
        <div className="sidebar-brand">
          <a className="brand-link" href="/" aria-label="ServicePulse overview" onClick={closeMobileNavigation}>
            <span className="brand-mark" aria-hidden="true">S</span>
            <span className="sidebar-label brand-name">ServicePulse<span>OBSERVABILITY</span></span>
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

        <nav className="sidebar-navigation" aria-label="Dashboard sections">
          {navigation.map((item) => (
            <a
              className={`sidebar-link${pathname === item.href ? " active" : ""}`}
              href={item.href}
              key={item.href}
              aria-label={item.label}
              aria-current={pathname === item.href ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              onClick={closeMobileNavigation}
            >
              <NavigationIcon name={item.icon} />
              <span className="sidebar-label">{item.label}</span>
              {item.href === "/alerts" && anomalyCount > 0 && (
                <span className="sidebar-badge" aria-label={`${anomalyCount} anomalies`}>{anomalyCount}</span>
              )}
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

      <div className="app-main" id="main-content">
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
            <strong>{pathname === "/costs" ? "Cost breakdown" : pathname === "/alerts" ? "Alerts" : "Service usage"}</strong>
          </div>
          <div className="topbar-actions">
            <span className="live-status"><span aria-hidden="true" />Live data</span>
            <div className="notifications" ref={notificationsRef}>
              <button
                className="notification-button"
                type="button"
                aria-label={`Notifications${anomalyCount ? `, ${anomalyCount} anomalies` : ""}`}
                aria-expanded={notificationsOpen}
                aria-haspopup="menu"
                onClick={() => setNotificationsOpen((value) => !value)}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                  <path d="M10 21h4" />
                </svg>
                {anomalyCount > 0 && <span className="notification-badge">{anomalyCount}</span>}
              </button>
              {notificationsOpen && (
                <div className="notification-menu" role="menu">
                  <div className="notification-heading">
                    <strong>Notifications</strong>
                    <span>{anomalyCount} anomalies</span>
                  </div>
                  {anomalyItems.length > 0 ? anomalyItems.map((item) => (
                    <a className="notification-item" href="/alerts" role="menuitem" key={item.label} onClick={() => setNotificationsOpen(false)}>
                      <span className="notification-dot" aria-hidden="true" />
                      <span><strong>{item.label}</strong><small>{item.count} found</small></span>
                    </a>
                  )) : (
                    <p className="notification-empty">No anomalies found</p>
                  )}
                  <a className="notification-all" href="/alerts" onClick={() => setNotificationsOpen(false)}>View all alerts</a>
                </div>
              )}
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
