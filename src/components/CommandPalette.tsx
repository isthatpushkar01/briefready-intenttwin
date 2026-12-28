import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  LayoutDashboard,
  FilePlus2,
  History,
  GitCompareArrows,
  Settings,
  FileCheck2,
  MessageCircleQuestion,
  Scale,
  FileText,
  Gauge,
  Network,
  ArrowRight,
  CornerDownLeft,
  Bell,
  HelpCircle,
  GitBranch,
  ClipboardCheck,
  Workflow,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RouteId } from '../types';

interface CommandItem {
  id: string;
  group: 'Navigation' | 'Active Project' | 'Projects';
  label: string;
  subtitle?: string;
  icon: typeof LayoutDashboard;
  action: () => void;
}

export function CommandPalette() {
  const { projects, activeProject, isAuthenticated, navigate, openProject, showToast } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!isAuthenticated) return;
        setOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onCustomOpen = () => {
      if (isAuthenticated) setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('briefready:open-palette', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('briefready:open-palette', onCustomOpen);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const navAction = (route: RouteId) => () => {
      navigate(route);
      setOpen(false);
    };
    const base: CommandItem[] = [
      { id: 'new', group: 'Navigation', label: 'Create New Project', subtitle: 'Analyze a client request', icon: FilePlus2, action: navAction('analyzer') },
      { id: 'dash', group: 'Navigation', label: 'Open Dashboard Overview', subtitle: 'Readiness, charts, and projects', icon: LayoutDashboard, action: navAction('dashboard') },
      { id: 'history', group: 'Navigation', label: 'Project History', subtitle: 'Search, rename, duplicate, delete', icon: History, action: navAction('history') },
      { id: 'notifications', group: 'Navigation', label: 'Notifications', subtitle: 'Activity and alerts', icon: Bell, action: navAction('notifications') },
      { id: 'help', group: 'Navigation', label: 'Help & Guide', subtitle: 'How evidence, IntentTwin, and readiness work', icon: HelpCircle, action: navAction('help') },
      { id: 'settings', group: 'Navigation', label: 'Account & Workspace Settings', icon: Settings, action: navAction('settings') },
    ];

    if (activeProject) {
      base.push(
        { id: 'cur-analysis', group: 'Active Project', label: 'Requirement Analysis & Evidence', subtitle: activeProject.name, icon: FileCheck2, action: navAction('analysis') },
        { id: 'cur-map', group: 'Active Project', label: 'Interactive Requirement Map', subtitle: activeProject.name, icon: Network, action: navAction('requirement-map') },
        { id: 'cur-clarify', group: 'Active Project', label: 'Smart Clarification Questions', subtitle: activeProject.name, icon: MessageCircleQuestion, action: navAction('clarification') },
        { id: 'cur-twin', group: 'Active Project', label: 'IntentTwin Dual-Perspective Review', subtitle: activeProject.name, icon: GitCompareArrows, action: navAction('intenttwin') },
        { id: 'cur-conflict', group: 'Active Project', label: 'Conflict Resolution Center', subtitle: activeProject.name, icon: Scale, action: navAction('conflicts') },
        { id: 'cur-scope', group: 'Active Project', label: 'Scope Intelligence & Version History', subtitle: activeProject.name, icon: GitBranch, action: navAction('scope-intelligence') },
        { id: 'cur-tests', group: 'Active Project', label: 'Acceptance Criteria & Test Cases', subtitle: activeProject.name, icon: ClipboardCheck, action: navAction('acceptance-testing') },
        { id: 'cur-deps', group: 'Active Project', label: 'Dependency Map & Blockers', subtitle: activeProject.name, icon: Workflow, action: navAction('dependency-map') },
        { id: 'cur-brief', group: 'Active Project', label: 'Editable Project Brief', subtitle: activeProject.name, icon: FileText, action: navAction('brief') },
        { id: 'cur-ready', group: 'Active Project', label: 'Brief Readiness Overview', subtitle: activeProject.name, icon: Gauge, action: navAction('readiness') }
      );
    }

    const projectItems: CommandItem[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      group: 'Projects',
      label: p.name,
      subtitle: `${p.type} · ${p.status}`,
      icon: ArrowRight,
      action: () => {
        openProject(p.id, 'project-details');
        setOpen(false);
        showToast(`Opened ${p.name}`, 'info');
      },
    }));

    return [...base, ...projectItems];
  }, [projects, activeProject, navigate, openProject, showToast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || (i.subtitle && i.subtitle.toLowerCase().includes(q)) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((idx) => (idx + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((idx) => (idx - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      filtered[activeIdx].action();
    }
  };

  if (!isAuthenticated) return null;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-navy-deep/35 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl bg-surface-card border border-outline rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-outline">
              <Search className="w-4 h-4 text-primary shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKey}
                placeholder="Search projects, screens, or actions..."
                className="flex-1 bg-transparent text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-[10px] font-mono text-on-surface-muted">
                ESC
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-sm text-on-surface-muted">
                  No matching commands or projects found.
                </div>
              ) : (
                (['Navigation', 'Active Project', 'Projects'] as const).map((group) => {
                  const groupItems = filtered.filter((i) => i.group === group);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={group} className="mb-2 last:mb-0">
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-on-surface-muted">
                        {group}
                      </div>
                      {groupItems.map((item) => {
                        const globalIdx = filtered.indexOf(item);
                        const active = globalIdx === activeIdx;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIdx(globalIdx)}
                            onClick={item.action}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                              active ? 'bg-mint-soft text-navy' : 'text-on-surface hover:bg-surface-subtle/60'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-primary text-white' : 'bg-surface-subtle text-on-surface-muted'}`}>
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold truncate">{item.label}</div>
                                {item.subtitle && (
                                  <div className="text-xs text-on-surface-muted truncate">{item.subtitle}</div>
                                )}
                              </div>
                            </div>
                            {active && <CornerDownLeft className="w-3.5 h-3.5 text-primary shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-surface border-t border-outline flex items-center justify-between text-[11px] text-on-surface-muted">
              <span>Use ↑ ↓ to navigate · Enter to select</span>
              <span className="font-mono">Ctrl / Cmd + K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent('briefready:open-palette'));
}
