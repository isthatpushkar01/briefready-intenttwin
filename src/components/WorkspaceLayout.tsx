import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  FilePlus2,
  History,
  GitCompareArrows,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  FileCheck2,
  MessageCircleQuestion,
  CheckCircle2,
  Scale,
  Gauge,
  Network,
  Search,
  ChevronDown,
  LogOut,
  User,
  Bell,
  HelpCircle,
  MailWarning,
  FolderInput,
  RefreshCw,
  GitBranch,
  ClipboardCheck,
  Workflow,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { DayNightSwitch } from './DayNightSwitch';
import { openCommandPalette } from './CommandPalette';
import { AmbientBackdrop } from './MotionPrimitives';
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
];

const REQUIREMENTS_NAV: Array<{ id: RouteId; label: string; icon: typeof FileCheck2 }> = [
  { id: 'analysis', label: 'Analysis & Evidence', icon: FileCheck2 },
  { id: 'requirement-map', label: 'Requirement Map', icon: Network },
  { id: 'clarification', label: 'Clarifications', icon: MessageCircleQuestion },
  { id: 'intenttwin', label: 'IntentTwin', icon: GitCompareArrows },
  { id: 'conflicts', label: 'Conflicts', icon: Scale },
];

const VALIDATION_NAV: Array<{ id: RouteId; label: string; icon: typeof GitBranch }> = [
  { id: 'scope-intelligence', label: 'Scope Intelligence', icon: GitBranch },
  { id: 'acceptance-testing', label: 'Acceptance & Tests', icon: ClipboardCheck },
  { id: 'dependency-map', label: 'Dependency Map', icon: Workflow },
];

const OUTPUT_NAV: Array<{ id: RouteId; label: string; icon: typeof CheckCircle2 }> = [
  { id: 'brief', label: 'Project Brief', icon: CheckCircle2 },
  { id: 'readiness', label: 'Readiness', icon: Gauge },
];

const ACCOUNT_NAV: Array<{ id: RouteId; label: string; icon: typeof Bell }> = [
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'help', label: 'Help', icon: HelpCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function WorkspaceLayout({ breadcrumb, headerRight, children }: WorkspaceLayoutProps) {
  const {
    route,
    navigate,
    user,
    projects,
    activeProject,
    openProject,
    logoutUser,
    unreadCount,
    resendVerificationEmail,
    refreshAuthState,
    legacyDraftCount,
    importLegacyDrafts,
    dismissLegacyDrafts,
    isDemoSession,
    startNewDemoSession,
    upgradeDemoWithGoogle,
  } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [importingDrafts, setImportingDrafts] = useState(false);
  const [verifyingRefresh, setVerifyingRefresh] = useState(false);
  const [demoBusy, setDemoBusy] = useState<'new' | 'upgrade' | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const displayName = user?.name || 'Account';
  const displayEmail = user?.email || '';
  const displayRole = user?.role || 'Member';
  const avatarUrl = user?.avatarDataUrl || '';

  const initials = displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'BR';

  const needsEmailVerification = Boolean(
    user && !isDemoSession && !user.emailVerified && user.providerIds.includes('password')
  );

  const handleStartNewDemo = async () => {
    if (demoBusy) return;
    setDemoBusy('new');
    try {
      await startNewDemoSession();
    } finally {
      setDemoBusy(null);
    }
  };

  const handleUpgradeDemo = async () => {
    if (demoBusy) return;
    setDemoBusy('upgrade');
    try {
      await upgradeDemoWithGoogle();
    } finally {
      setDemoBusy(null);
    }
  };

  const handleNav = (id: RouteId) => {
    navigate(id);
    setMobileOpen(false);
    setProfileOpen(false);
  };

  const handleImportDrafts = async () => {
    if (importingDrafts) return;
    setImportingDrafts(true);
    try {
      await importLegacyDrafts();
    } finally {
      setImportingDrafts(false);
    }
  };

  const handleRefreshVerify = async () => {
    if (verifyingRefresh) return;
    setVerifyingRefresh(true);
    try {
      await refreshAuthState();
    } finally {
      setVerifyingRefresh(false);
    }
  };

  return (
    <div className="min-h-screen flex text-on-surface relative">
      <AmbientBackdrop variant="workspace" />

      {/* Mobile Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-navy-deep/35 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Collapsible Sidebar */}
      <aside
        aria-label="Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-50 no-print bg-surface-card/95 backdrop-blur-md border-r border-outline flex flex-col justify-between transition-all duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${collapsed ? 'w-20' : 'w-64'}`}
      >
        <div className="flex flex-col gap-5 p-4 overflow-y-auto">
          {/* Brand + collapse toggle */}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="flex items-center min-w-0 cursor-pointer rounded-lg"
            >
              <BrandLogo compact={collapsed} />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-navy hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Command Palette Shortcut */}
          {!collapsed ? (
            <button
              type="button"
              onClick={openCommandPalette}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-outline bg-surface hover:border-primary/40 hover:bg-mint-tint/50 text-xs text-on-surface-muted transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-primary" />
                <span>Quick search...</span>
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-card border border-outline">
                ⌘K
              </kbd>
            </button>
          ) : (
            <button
              type="button"
              onClick={openCommandPalette}
              title="Quick Search (Ctrl+K)"
              aria-label="Quick search"
              className="flex items-center justify-center p-2.5 rounded-xl border border-outline bg-surface hover:border-primary/40 text-on-surface-muted cursor-pointer"
            >
              <Search className="w-4 h-4 text-primary" />
            </button>
          )}

          {/* Organized Sidebar Navigation */}
          <nav className="flex flex-col gap-4">
            {/* WORKSPACE */}
            <div className="flex flex-col gap-0.5">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-on-surface-muted/80">
                  Workspace
                </div>
              )}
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
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-navy font-semibold' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle/70'
                    } ${collapsed ? 'justify-center px-2' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-mint-soft border border-mint-accent/60 -z-10"
                      />
                    )}
                    <Icon className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-primary' : ''}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* Active Project Switcher */}
            {!collapsed && projects.length > 0 && (
              <div className="px-1">
                <label htmlFor="sidebar-project-switcher" className="block px-2 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-on-surface-muted/80">
                  Active Project
                </label>
                <select
                  id="sidebar-project-switcher"
                  value={activeProject?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (nextId) {
                      openProject(nextId, route === 'history' || route === 'dashboard' ? 'project-details' : route);
                      setMobileOpen(false);
                    }
                  }}
                  className="w-full rounded-xl border border-outline bg-surface px-2.5 py-2 text-xs font-semibold text-navy focus:outline-none focus:ring-2 focus:ring-primary/35 truncate"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* REQUIREMENTS */}
            <div className="flex flex-col gap-0.5 pt-2 border-t border-outline/70">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-on-surface-muted/80">
                  Requirements
                </div>
              )}
              {REQUIREMENTS_NAV.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative flex items-center gap-3 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-navy font-semibold' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle/70'
                    } ${collapsed ? 'justify-center px-2 py-2' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-mint-soft border border-mint-accent/60 -z-10"
                      />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* PROJECT VALIDATION (Round 3) */}
            <div className="flex flex-col gap-0.5 pt-2 border-t border-outline/70">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-primary">
                  Project Validation
                </div>
              )}
              {VALIDATION_NAV.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative flex items-center gap-3 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-navy font-semibold' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle/70'
                    } ${collapsed ? 'justify-center px-2 py-2' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-mint-soft border border-mint-accent/60 -z-10"
                      />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* OUTPUT */}
            <div className="flex flex-col gap-0.5 pt-2 border-t border-outline/70">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-on-surface-muted/80">
                  Output
                </div>
              )}
              {OUTPUT_NAV.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative flex items-center gap-3 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-navy font-semibold' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle/70'
                    } ${collapsed ? 'justify-center px-2 py-2' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-mint-soft border border-mint-accent/60 -z-10"
                      />
                    )}
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : ''}`} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>

            {/* ACCOUNT */}
            <div className="flex flex-col gap-0.5 pt-2 border-t border-outline/70">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-display font-bold tracking-wider uppercase text-on-surface-muted/80">
                  Account
                </div>
              )}
              {ACCOUNT_NAV.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                const showBadge = item.id === 'notifications' && unreadCount > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative flex items-center gap-3 px-3 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-navy font-semibold' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle/70'
                    } ${collapsed ? 'justify-center px-2 py-2' : ''}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-mint-soft border border-mint-accent/60 -z-10"
                      />
                    )}
                    <span className="relative shrink-0">
                      <Icon className={`w-4 h-4 ${active ? 'text-primary' : ''}`} />
                      {collapsed && showBadge && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-missing border-2 border-surface-card" />
                      )}
                    </span>
                    {!collapsed && (
                      <span className="flex-1 flex items-center justify-between gap-2 min-w-0">
                        <span className="truncate">{item.label}</span>
                        {showBadge && (
                          <span className="px-1.5 py-0.5 rounded-md bg-missing text-white text-[10px] font-bold tabular-nums leading-none">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Footer branding + profile */}
        <div className="p-4 border-t border-outline flex flex-col gap-2">
          {!collapsed && (
            <div className="px-2 text-[11px] text-on-surface-muted">
              Team Fusion · <span className="text-primary font-medium">Clarify before you create.</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => handleNav('settings')}
            className={`flex items-center gap-2.5 p-2 rounded-xl hover:bg-surface-subtle transition-colors cursor-pointer text-left ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-9 h-9 rounded-full object-cover shrink-0 border border-outline"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-sky-accent text-white font-display font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                {initials}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-semibold text-navy truncate">{displayName}</div>
                <div className="text-xs text-on-surface-muted truncate">{displayRole}</div>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Glass Top Bar */}
        <header className="sticky top-0 z-30 no-print h-16 br-glass border-b border-outline/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-on-surface-muted truncate flex items-center">
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="hidden sm:inline hover:text-primary transition-colors cursor-pointer"
              >
                Workspace
              </button>
              <span className="hidden sm:inline mx-2 text-outline-strong">/</span>
              <span className="font-display font-semibold text-navy truncate">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Open command palette"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-outline bg-surface-card/80 hover:border-primary/40 text-xs text-on-surface-muted transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="font-mono text-[10px]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="Open notifications"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl border border-outline bg-surface-card/80 hover:border-primary/40 text-on-surface-muted hover:text-navy transition-colors cursor-pointer"
            >
              <motion.span
                animate={unreadCount > 0 ? { rotate: [0, -10, 10, -5, 5, 0] } : undefined}
                transition={{ duration: 0.7, repeat: unreadCount > 0 ? Infinity : 0, repeatDelay: 4.5 }}
                className="inline-flex"
              >
                <Bell className="w-4 h-4" />
              </motion.span>
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-missing text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </motion.span>
              )}
            </button>

            {headerRight}

            <DayNightSwitch size={9} />

            {/* Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Account menu"
                className="inline-flex items-center gap-1.5 p-1 pr-2 rounded-xl border border-outline bg-surface-card/80 hover:bg-surface-subtle transition-colors cursor-pointer"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-7 h-7 rounded-lg object-cover border border-outline"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-navy to-primary text-white text-[11px] font-bold flex items-center justify-center">
                    {initials}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-on-surface-muted hidden sm:block" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-surface-card border border-outline shadow-xl p-1.5 z-50"
                  >
                    <div className="px-3 py-2 border-b border-outline mb-1">
                      <div className="text-sm font-semibold text-navy truncate">{displayName}</div>
                      <div className="text-xs text-on-surface-muted truncate">{displayEmail}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNav('settings')}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-primary" />
                      Profile &amp; Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('help')}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-surface-subtle cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-primary" />
                      Help &amp; Guide
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void logoutUser();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-missing hover:bg-missing-bg/60 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Persistent Demo Session / Verification / Legacy Drafts Banners */}
        {(isDemoSession || needsEmailVerification || legacyDraftCount > 0) && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-4 max-w-[1380px] w-full mx-auto flex flex-col gap-2.5">
            {isDemoSession && (
              <div className="p-3.5 rounded-2xl bg-sky-soft/75 border border-sky-accent/45 flex flex-wrap items-center justify-between gap-3 text-xs text-navy">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FlaskConical className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    <strong>Demo Judge Session</strong> — isolated temporary workspace with real AI &amp; database features. Upgrade to keep projects permanently.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={demoBusy !== null}
                    onClick={() => void handleStartNewDemo()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-card border border-outline font-semibold text-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${demoBusy === 'new' ? 'animate-spin' : ''}`} />
                    {demoBusy === 'new' ? 'Resetting...' : 'Start New Demo'}
                  </button>
                  <button
                    type="button"
                    disabled={demoBusy !== null}
                    onClick={() => void handleUpgradeDemo()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-white font-semibold hover:bg-primary cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3 h-3" />
                    {demoBusy === 'upgrade' ? 'Upgrading...' : 'Upgrade with Google'}
                  </button>
                </div>
              </div>
            )}

            {needsEmailVerification && (
              <div className="p-3.5 rounded-2xl bg-unclear-bg/60 border border-unclear/30 flex flex-wrap items-center justify-between gap-3 text-xs text-on-unclear-bg">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MailWarning className="w-4 h-4 text-unclear shrink-0" />
                  <span>
                    Verify your email address (<strong>{displayEmail}</strong>) to secure your account.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void resendVerificationEmail()}
                    className="px-3 py-1.5 rounded-lg bg-surface-card border border-outline font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                  >
                    Resend Email
                  </button>
                  <button
                    type="button"
                    disabled={verifyingRefresh}
                    onClick={() => void handleRefreshVerify()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-white font-semibold hover:bg-primary cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${verifyingRefresh ? 'animate-spin' : ''}`} />
                    I&apos;ve Verified
                  </button>
                </div>
              </div>
            )}

            {legacyDraftCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-mint-tint/80 border border-mint-accent/80 flex flex-wrap items-center justify-between gap-3 text-xs text-navy">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FolderInput className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    Found <strong>{legacyDraftCount}</strong> saved local draft{legacyDraftCount === 1 ? '' : 's'} in this browser. Import them into your account?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={dismissLegacyDrafts}
                    className="px-3 py-1.5 rounded-lg border border-outline bg-surface-card font-semibold text-on-surface-muted hover:text-navy cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={importingDrafts}
                    onClick={() => void handleImportDrafts()}
                    className="px-3 py-1.5 rounded-lg bg-primary text-white font-semibold hover:bg-primary-dark cursor-pointer disabled:opacity-60"
                  >
                    {importingDrafts ? 'Importing...' : 'Import Drafts'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden no-print fixed bottom-0 inset-x-0 z-40 h-15 br-glass border-t border-outline flex items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]"
      >
        {[
          { id: 'dashboard' as RouteId, label: 'Home', icon: LayoutDashboard },
          { id: 'analyzer' as RouteId, label: 'Analyze', icon: FilePlus2 },
          { id: 'analysis' as RouteId, label: 'Evidence', icon: FileCheck2 },
          { id: 'intenttwin' as RouteId, label: 'IntentTwin', icon: GitCompareArrows },
          { id: 'brief' as RouteId, label: 'Brief', icon: CheckCircle2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-primary' : 'text-on-surface-muted'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-mint-soft/80 -z-10"
                />
              )}
              <Icon className="w-[18px] h-[18px]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
