import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  FilePlus2,
  History,
  GitCompareArrows,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  FileCheck2,
  MessageCircleQuestion,
  CheckCircle2,
  Scale,
  Gauge,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../context/AppContext';
import type { RouteId } from '../types';

interface WorkspaceLayoutProps {
  breadcrumb: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

const PRIMARY_NAV: Array<{ id: RouteId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'analyzer', label: 'New Project', icon: FilePlus2 },
  { id: 'history', label: 'Project History', icon: History },
  { id: 'intenttwin', label: 'IntentTwin', icon: GitCompareArrows },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const WORKFLOW_SUBNAV: Array<{ id: RouteId; label: string; icon: typeof FileCheck2 }> = [
  { id: 'analysis', label: 'Analysis', icon: FileCheck2 },
  { id: 'clarification', label: 'Clarifications', icon: MessageCircleQuestion },
  { id: 'conflicts', label: 'Conflicts', icon: Scale },
  { id: 'brief', label: 'Project Brief', icon: CheckCircle2 },
  { id: 'readiness', label: 'Readiness', icon: Gauge },
];

export function WorkspaceLayout({ breadcrumb, headerRight, children }: WorkspaceLayoutProps) {
  const { route, navigate, user, activeProject, showToast } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = user.name
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isWorkflowRoute = ['analysis', 'clarification', 'intenttwin', 'conflicts', 'brief', 'readiness', 'project-details'].includes(route);

  const handleNav = (id: RouteId) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-on-surface/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-50 no-print bg-surface-card border-r border-outline flex flex-col justify-between transition-all duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-20' : 'w-64'}`}
      >
        <div className="flex flex-col gap-5 p-4 overflow-y-auto">
          {/* Brand + collapse toggle */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="flex items-center min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal rounded-lg"
            >
              <BrandLogo compact={collapsed} />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="flex flex-col gap-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                route === item.id ||
                (item.id === 'analyzer' && route === 'processing') ||
                (item.id === 'history' && route === 'project-details');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-mint-accent/70 text-on-mint-accent font-semibold'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle'
                  } ${collapsed ? 'justify-center px-2' : ''}`}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-primary' : ''}`} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Active Project Quick Jump */}
          {!collapsed && (
            <div className="pt-4 border-t border-outline flex flex-col gap-1">
              <div className="px-3 pb-1 text-xs font-medium text-on-surface-muted">
                Active Project
              </div>
              <button
                type="button"
                onClick={() => handleNav('project-details')}
                className="px-3 py-2 rounded-lg text-left hover:bg-surface-subtle transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-on-surface truncate">
                  {activeProject.name}
                </div>
                <div className="text-[11px] text-on-surface-muted mt-0.5 truncate">
                  {activeProject.type}
                </div>
              </button>
              {isWorkflowRoute && (
                <div className="mt-1 flex flex-col gap-0.5">
                  {WORKFLOW_SUBNAV.map((sub) => {
                    const SubIcon = sub.icon;
                    const active = route === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleNav(sub.id)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-primary/10 text-primary font-semibold'
                            : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer help & profile */}
        <div className="p-4 border-t border-outline flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              showToast('Tip: Use Load Example in New Project to try any template, or paste a real client message.', 'info');
            }}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <HelpCircle className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && <span>Help Center</span>}
          </button>

          <button
            type="button"
            onClick={() => handleNav('settings')}
            className={`flex items-center gap-2.5 p-2 rounded-xl hover:bg-surface-subtle transition-colors cursor-pointer text-left ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-mint-accent text-on-mint-accent font-display font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-semibold text-on-surface truncate">{user.name}</div>
                <div className="text-xs text-on-surface-muted truncate">
                  {user.role} {user.isGuest ? '· Guest' : ''}
                </div>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 no-print h-16 bg-surface-card/95 backdrop-blur border-b border-outline px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-on-surface-muted truncate">
              <span className="hidden sm:inline">Workspace</span>
              <span className="hidden sm:inline mx-2 text-outline-strong">/</span>
              <span className="font-semibold text-on-surface">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
