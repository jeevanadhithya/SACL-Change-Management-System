import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  PlusCircle,
  ShieldCheck,
  UserCircle,
  Users,
  BarChart3,
  History,
  Landmark,
  X,
} from 'lucide-react';
import type {
  ChangeRequestRecord,
  CompanyRecord,
  NotificationItem,
  PartMasterRecord,
  UserAccount,
  UserRole,
} from '../types/pcms';
import { RoleDisplayLabel } from './ui/StatusBadge';
import { AppTooltip, NotificationHoverCard } from './ui/Tooltip';
import { GlobalSearchBar } from './ui/GlobalSearchBar';

export type NavSectionKey =
  | 'dashboard'
  | 'pcrfs'
  | 'create-pcrf'
  | 'approvals'
  | 'forms-hub'
  | 'tasks'
  | 'notifications'
  | 'reports'
  | 'documents'
  | 'users'
  | 'companies'
  | 'add-company'
  | 'departments'
  | 'audit-logs'
  | 'profile';

interface NavItemConfig {
  key: NavSectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  group: 'Core' | 'Engineering & Forms' | 'Administration';
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'EMPLOYEE', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'pcrfs',
    label: 'Change Requests',
    icon: FileText,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'EMPLOYEE', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'create-pcrf',
    label: 'New Change Request',
    icon: PlusCircle,
    roles: ['ADMIN', 'EMPLOYEE', 'COMPANY', 'HOD', 'HOF', 'COF', 'CFT_LEADER'],
    group: 'Core',
  },
  {
    key: 'approvals',
    label: 'Approval Center',
    icon: CheckCircle2,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'tasks',
    label: 'My Tasks',
    icon: ListChecks,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'EMPLOYEE', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'forms-hub',
    label: 'Quality Forms',
    icon: ClipboardCheck,
    roles: ['ADMIN', 'CFT_LEADER'],
    group: 'Engineering & Forms',
  },
  {
    key: 'documents',
    label: 'Document Center',
    icon: FolderOpen,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Engineering & Forms',
  },
  {
    key: 'reports',
    label: 'Reports',
    icon: BarChart3,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Engineering & Forms',
  },
  {
    key: 'notifications',
    label: 'Notifications',
    icon: Bell,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'EMPLOYEE', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Engineering & Forms',
  },
  {
    key: 'profile',
    label: 'My Profile',
    icon: UserCircle,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'EMPLOYEE', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Engineering & Forms',
  },
  {
    key: 'companies',
    label: 'Companies',
    icon: Landmark,
    roles: ['ADMIN'],
    group: 'Administration',
  },
  {
    key: 'users',
    label: 'Users & Roles',
    icon: Users,
    roles: ['ADMIN'],
    group: 'Administration',
  },
  {
    key: 'departments',
    label: 'Departments',
    icon: Building2,
    roles: ['ADMIN', 'COF', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Administration',
  },
  {
    key: 'audit-logs',
    label: 'Audit Logs',
    icon: History,
    roles: ['ADMIN', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Administration',
  },
];

interface AppShellProps {
  user: UserAccount;
  activeNav: NavSectionKey;
  breadcrumbs: string[];
  pageTitle: string;
  searchQuery: string;
  pcrfs: ChangeRequestRecord[];
  companies: CompanyRecord[];
  parts: PartMasterRecord[];
  onSearchSubmit: (q: string) => void;
  onClearSearch: () => void;
  onSelectNav: (key: NavSectionKey) => void;
  onOpenPCRF: (pcrfId: string) => void;
  onViewCompany?: (companyId: string) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

function formatShortTime(iso: string): string {
  try {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function AppShell({
  user,
  activeNav,
  breadcrumbs,
  pageTitle,
  searchQuery,
  pcrfs,
  companies,
  parts,
  onSearchSubmit,
  onClearSearch,
  onSelectNav,
  onOpenPCRF,
  onViewCompany,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoLoadError, setLogoLoadError] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const groups: Array<'Core' | 'Engineering & Forms' | 'Administration'> = [
    'Core',
    'Engineering & Forms',
    'Administration',
  ];

  const roleNotifs = notifications.filter(
    (n) => user.role === 'ADMIN' || user.role === 'COMPANY' || n.targetRoles.includes(user.role),
  );
  const unreadCount = roleNotifs.filter((n) => !n.read).length;

  function renderSidebarContent(isMobile = false) {
    const isNarrow = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#121417] text-white select-none border-r border-white/[0.08]">
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-white/[0.08] shrink-0">
          <AppTooltip content="Dashboard" side="right" disabled={!isNarrow}>
            <button
              type="button"
              onClick={() => {
                onSelectNav('dashboard');
                setMobileOpen(false);
              }}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0 p-1.5">
                {!logoLoadError ? (
                  <img
                    src="/assets/aistudio/SakthiLogo_37b22494.png"
                    alt="Sakthi Auto Trident"
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoLoadError(true)}
                  />
                ) : (
                  <svg viewBox="0 0 36 36" className="w-6 h-6" aria-label="Sakthi Auto Trident">
                    <path
                      d="M18 4v26M10 9c0 6 3 9 8 9s8-3 8-9M10 9l-2 2M26 9l2 2M18 4l-2 3h4l-2-3zM14 30h8"
                      fill="none"
                      stroke="#F28C00"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              {!isNarrow && (
                <div className="min-w-0 leading-none">
                  <p className="text-[12.5px] leading-[14px] font-extrabold tracking-[0.06em] text-white whitespace-nowrap">
                    SAKTHI AUTO
                  </p>
                  <p className="text-[9.5px] leading-[13px] font-semibold tracking-[0.09em] text-neutral-400 uppercase whitespace-nowrap mt-0.5">
                    COMPONENT LIMITED
                  </p>
                  <p className="text-[10.5px] leading-[13px] font-semibold text-[#F28C00] whitespace-nowrap mt-0.5">
                    Change Management
                  </p>
                </div>
              )}
            </button>
          </AppTooltip>
          {!isMobile && (
            <AppTooltip
              content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              side="right"
            >
              <button
                type="button"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setCollapsed((c) => !c)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
              >
                {collapsed ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
            </AppTooltip>
          )}
          {isMobile && (
            <AppTooltip content="Close menu" side="left">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.1] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </AppTooltip>
          )}
        </div>

        {/* Navigation List */}
        <nav
          aria-label="Primary Sidebar"
          className="flex-1 overflow-y-auto no-scrollbar px-3 py-5 space-y-5"
        >
          {groups.map((group, groupIndex) => {
            const groupItems = visibleItems.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div key={group} className={groupIndex > 0 ? 'pt-4 border-t border-white/[0.07]' : ''}>
                {!isNarrow && (
                  <p className="px-3 mb-2 text-[10.5px] leading-4 font-bold tracking-[0.1em] text-neutral-500 uppercase">
                    {group}
                  </p>
                )}
                <div className="space-y-1">
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      activeNav === item.key ||
                      (item.key === 'companies' && activeNav === 'add-company');
                    return (
                      <AppTooltip
                        key={item.key}
                        content={item.label}
                        side="right"
                        sideOffset={10}
                        disabled={!isNarrow}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectNav(item.key);
                            setMobileOpen(false);
                          }}
                          className={`w-full min-h-[40px] py-2 flex items-center gap-3 px-3 rounded-md text-[13px] leading-5 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#F28C00] text-white font-semibold'
                              : 'text-neutral-300 font-medium hover:text-white hover:bg-white/[0.07]'
                          } ${isNarrow ? 'justify-center px-0' : ''}`}
                        >
                          <span className="relative flex items-center justify-center shrink-0">
                            <Icon
                              className={`w-[18px] h-[18px] ${
                                isActive ? 'text-white' : 'text-neutral-400'
                              }`}
                            />
                            {isNarrow && item.key === 'notifications' && unreadCount > 0 && (
                              <span
                                className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full ${
                                  isActive ? 'bg-white' : 'bg-[#F28C00]'
                                }`}
                              />
                            )}
                          </span>
                          {!isNarrow && (
                            <span className="truncate whitespace-nowrap flex-1">{item.label}</span>
                          )}
                          {!isNarrow && item.key === 'notifications' && unreadCount > 0 && (
                            <span
                              className={`ml-auto min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-[4px] text-[11px] leading-none font-mono font-semibold tabular-nums shrink-0 ${
                                isActive
                                  ? 'bg-[#121417]/25 text-white'
                                  : 'bg-[#F28C00] text-white'
                              }`}
                            >
                              {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                          )}
                        </button>
                      </AppTooltip>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Account Footer */}
        <div className="p-3.5 border-t border-white/[0.08] bg-[#0D0F12] shrink-0">
          <div className={`flex items-center gap-2 ${isNarrow ? 'justify-center' : ''}`}>
            <AppTooltip content="My Profile" side="right" disabled={!isNarrow}>
              <button
                type="button"
                aria-label="Open My Profile"
                onClick={() => {
                  onSelectNav('profile');
                  setMobileOpen(false);
                }}
                className={`flex items-center gap-3 min-w-0 flex-1 text-left rounded-lg p-1.5 -m-1 transition-colors cursor-pointer ${
                  activeNav === 'profile' ? 'bg-white/12' : 'hover:bg-white/[0.07]'
                } ${isNarrow ? 'justify-center flex-none' : ''}`}
              >
                <div className="w-9 h-9 rounded-full bg-[#1D2025] border border-[#F28C00]/40 flex items-center justify-center text-xs font-bold text-[#F28C00] shrink-0 font-mono shadow-xs">
                  {user.avatarInitials ||
                    user.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                </div>
                {!isNarrow && (
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-5 font-semibold text-white truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] leading-4 text-neutral-400 truncate">
                      {user.companyCode
                        ? `${user.companyCode} · Company`
                        : `${user.username || user.employeeId} · ${RoleDisplayLabel(user.role)}`}
                    </p>
                  </div>
                )}
              </button>
            </AppTooltip>
            {!isNarrow && (
              <AppTooltip content="Sign out" side="top">
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={onLogout}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </AppTooltip>
            )}
          </div>
          {isNarrow && (
            <AppTooltip content="Sign out" side="right">
              <button
                type="button"
                aria-label="Sign out"
                onClick={onLogout}
                className="mt-2 w-full h-9 flex items-center justify-center rounded-full text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </AppTooltip>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-[#111318]">
      {/* Desktop Sidebar (260px / 72px) */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#E4E7EC] px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <AppTooltip content="Menu" side="bottom">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden w-9 h-9 rounded-md text-[#111318] hover:bg-[#F4F5F7] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </AppTooltip>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 flex-1">
              {breadcrumbs.length > 1 &&
                breadcrumbs.slice(0, -1).map((crumb, idx) => (
                  <React.Fragment key={`${crumb}-${idx}`}>
                    <span className="text-[13px] leading-5 font-medium text-[#667085] whitespace-nowrap shrink-0 hidden sm:inline">
                      {crumb}
                    </span>
                    <ChevronRight
                      className="w-3.5 h-3.5 text-[#98A2B3] shrink-0 hidden sm:inline"
                      aria-hidden="true"
                    />
                  </React.Fragment>
                ))}
              <AppTooltip
                content={pageTitle}
                side="bottom"
                align="start"
                disabled={pageTitle.length < 30}
              >
                <h1 className="text-[15px] leading-6 font-semibold text-[#111318] tracking-[-0.01em] truncate">
                  {pageTitle}
                </h1>
              </AppTooltip>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Predictive Global Search */}
            <GlobalSearchBar
              searchQuery={searchQuery}
              pcrfs={pcrfs}
              companies={companies}
              parts={parts}
              navItems={visibleItems.map((item) => ({
                key: item.key,
                label: item.label,
                group: item.group,
              }))}
              canViewCompanies={user.role === 'ADMIN'}
              onSearchSubmit={onSearchSubmit}
              onClearSearch={onClearSearch}
              onSelectNav={onSelectNav}
              onOpenPCRF={onOpenPCRF}
              onViewCompany={onViewCompany}
            />

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifContainerRef}>
              <AppTooltip content="Notifications" side="bottom" disabled={notifOpen}>
                <button
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((o) => !o)}
                  className={`relative w-9 h-9 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                    notifOpen
                      ? 'border-[#F28C00] bg-[#FFF6EB] text-[#D97700]'
                      : 'border-[#E4E7EC] bg-white hover:bg-[#F8F9FB] text-[#111318]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-[4px] bg-[#F28C00] text-white text-[10px] leading-none font-mono font-semibold flex items-center justify-center tabular-nums ring-2 ring-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
              </AppTooltip>

              {notifOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-[68px] sm:top-full sm:mt-2 w-[calc(100vw-2rem)] sm:w-[370px] max-w-[390px] bg-white border border-[#D4D8E0] rounded-lg shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E6EE] flex items-center justify-between gap-2 bg-[#F8FAFC]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="text-[11px] font-mono font-medium text-[#D97700] tabular-nums">
                          {unreadCount} unread
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-xs font-medium text-[#526075] hover:text-[#D97700] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[340px] overflow-y-auto divide-y divide-[#E2E6EE]">
                    {roleNotifs.length === 0 ? (
                      <div className="px-5 py-8 text-center text-xs text-[#526075]">
                        No notifications yet.
                      </div>
                    ) : (
                      roleNotifs.slice(0, 8).map((n) => (
                        <NotificationHoverCard
                          key={n.id}
                          notification={n}
                          side="left"
                          align="start"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onMarkNotificationRead(n.id);
                              onOpenPCRF(n.pcrfId);
                              setNotifOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 transition-colors cursor-pointer block ${
                              n.read
                                ? 'bg-[#F8FAFC] hover:bg-[#F1F5F9]/80'
                                : 'bg-white hover:bg-[#FFF9F2] shadow-[inset_3px_0_0_#F28C00]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <span
                                className={`w-2 h-2 rounded-full mt-1 shrink-0 ${
                                  n.read
                                    ? 'border border-[#CBD5E1] bg-transparent'
                                    : 'bg-[#F28C00]'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-xs leading-4 break-words ${
                                    n.read
                                      ? 'font-normal text-[#64748B]'
                                      : 'font-semibold text-[#0F172A]'
                                  }`}
                                >
                                  {n.title}
                                </p>
                                {n.message && (
                                  <p
                                    className={`text-[11px] mt-0.5 line-clamp-1 ${
                                      n.read ? 'text-[#94A3B8]' : 'text-[#526075]'
                                    }`}
                                  >
                                    {n.message}
                                  </p>
                                )}
                                <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
                                  <span
                                    className={`font-mono font-medium ${
                                      n.read ? 'text-[#94A3B8]' : 'text-[#334155]'
                                    }`}
                                  >
                                    {n.pcrfNo}
                                  </span>
                                  <span
                                    className={`font-mono tabular-nums whitespace-nowrap ${
                                      n.read ? 'text-[#94A3B8]' : 'text-[#64748B]'
                                    }`}
                                  >
                                    {formatShortTime(n.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </button>
                        </NotificationHoverCard>
                      ))
                    )}
                  </div>

                  <div className="px-4 py-2.5 bg-[#FAFAFB] border-t border-[#EAECF0] text-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNav('notifications');
                        setNotifOpen(false);
                      }}
                      className="text-xs font-semibold text-[#111318] hover:text-[#D97700] cursor-pointer"
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Account Profile Trigger */}
            <div className="hidden sm:block h-5 w-px bg-[#E4E7EC]" aria-hidden="true" />
            <AppTooltip content="My Profile" side="bottom" align="end">
              <button
                type="button"
                onClick={() => onSelectNav('profile')}
                className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[#F4F5F7] transition-colors text-left cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#F28C00] shrink-0" />
                <div>
                  <span className="block text-xs leading-4 font-semibold text-[#111318] whitespace-nowrap">
                    {user.role === 'COMPANY' && user.companyName
                      ? user.companyName
                      : RoleDisplayLabel(user.role)}
                  </span>
                  {user.companyCode && (
                    <span className="block text-[10px] leading-4 font-mono font-semibold text-[#5C6470] whitespace-nowrap">
                      {user.companyCode}
                    </span>
                  )}
                </div>
              </button>
            </AppTooltip>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 overflow-x-hidden p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
