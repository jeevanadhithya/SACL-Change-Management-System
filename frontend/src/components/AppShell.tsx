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
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  UserCircle,
  Users,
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
import { formatNotificationForDisplay, isRecordPendingApprovalForUser } from '../utils/workflow';

export type NavSectionKey =
  | 'dashboard'
  | 'pcrfs'
  | 'create-pcrf'
  | 'approvals'
  | 'forms-hub'
  | 'tasks'
  | 'notifications'
  | 'documents'
  | 'parts'
  | 'company-login'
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
    key: 'approvals',
    label: 'Approval Center',
    icon: CheckCircle2,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'tasks',
    label: 'My Tasks',
    icon: ListChecks,
    roles: ['CFT_LEADER'],
    group: 'Core',
  },
  {
    key: 'documents',
    label: 'Document Center',
    icon: FolderOpen,
    roles: ['ADMIN', 'HOF', 'COF', 'HOD', 'COMPANY', 'CFT', 'CFT_LEADER', 'PLANT_HEAD'],
    group: 'Core',
  },
  {
    key: 'parts',
    label: 'Manufactured Parts',
    icon: Package,
    roles: ['COMPANY'],
    group: 'Core',
  },
  {
    key: 'company-login',
    label: 'Customer Login',
    icon: KeyRound,
    roles: ['COMPANY'],
    group: 'Core',
  },
  {
    key: 'forms-hub',
    label: 'Quality Forms',
    icon: ClipboardCheck,
    roles: ['ADMIN'],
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
    label: 'Customers',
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
    roles: ['ADMIN', 'PLANT_HEAD'],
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
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoLoadError, setLogoLoadError] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const profileContainerRef = useRef<HTMLDivElement>(null);

  const userInitials = (
    user.avatarInitials ||
    user.name
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
  ).toUpperCase();

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    function handleEscapeLogout(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLogoutConfirmOpen(false);
      }
    }
    document.addEventListener('keydown', handleEscapeLogout);
    return () => document.removeEventListener('keydown', handleEscapeLogout);
  }, [logoutConfirmOpen]);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        notifOpen &&
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        profileOpen &&
        profileContainerRef.current &&
        !profileContainerRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen, profileOpen]);

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const groups: Array<'Core' | 'Administration' | 'Engineering & Forms'> = [
    'Core',
    'Administration',
    'Engineering & Forms',
  ];

  const roleNotifs = notifications.filter(
    (n) => user.role === 'ADMIN' || user.role === 'COMPANY' || n.targetRoles.includes(user.role),
  );
  const unreadCount = roleNotifs.filter((n) => !n.read).length;
  const pendingApprovalCount = pcrfs.filter((p) =>
    isRecordPendingApprovalForUser(user, p),
  ).length;

  function renderSidebarContent(isMobile = false) {
    const isNarrow = collapsed && !isMobile;
    return (
      <div className="flex flex-col h-full bg-[#171717] text-white select-none border-r border-white/[0.08]">
        {/* Brand / Rail Header */}
        <div
          className={`h-16 flex items-center border-b border-white/[0.08] shrink-0 ${
            isNarrow ? 'justify-center px-2' : 'justify-between gap-2 px-4'
          }`}
        >
          {isNarrow ? (
            <AppTooltip content="Expand sidebar" side="right" sideOffset={10}>
              <button
                type="button"
                aria-label="Expand sidebar"
                onClick={() => setCollapsed(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-neutral-300 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </AppTooltip>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onSelectNav('dashboard');
                  setMobileOpen(false);
                }}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer rounded-md"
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
                <div className="min-w-0 leading-none">
                  <p className="text-[12.5px] leading-[14px] font-extrabold tracking-[0.06em] text-white whitespace-nowrap">
                    SAKTHI AUTO
                  </p>
                  <p className="text-[10px] leading-[13px] font-semibold tracking-[0.08em] text-neutral-400 uppercase whitespace-nowrap mt-0.5">
                    COMPONENT LIMITED
                  </p>
                  <p className="text-[11px] leading-[13px] font-semibold text-[#F28C00] whitespace-nowrap mt-0.5">
                    Change Management
                  </p>
                </div>
              </button>
              {!isMobile && (
                <AppTooltip content="Collapse sidebar" side="right">
                  <button
                    type="button"
                    aria-label="Collapse sidebar"
                    onClick={() => setCollapsed(true)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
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
            </>
          )}
        </div>

        {/* Navigation List */}
        <nav
          aria-label="Primary Sidebar"
          className={`flex-1 overflow-y-auto no-scrollbar ${
            isNarrow ? 'px-2 py-4 space-y-3' : 'px-3 py-5 space-y-5'
          }`}
        >
          {groups.map((group, groupIndex) => {
            const groupItems = visibleItems.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            return (
              <div
                key={group}
                className={
                  groupIndex > 0
                    ? isNarrow
                      ? 'pt-3 border-t border-white/[0.08]'
                      : 'pt-4 border-t border-white/[0.07]'
                    : ''
                }
              >
                {!isNarrow && (
                  <p className="px-3 mb-2 text-[11px] leading-4 font-bold tracking-[0.08em] text-neutral-400 uppercase">
                    {group}
                  </p>
                )}
                <div className={isNarrow ? 'space-y-1.5 flex flex-col items-center' : 'space-y-1'}>
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      activeNav === item.key ||
                      (item.key === 'companies' && activeNav === 'add-company');
                    const itemCount =
                      item.key === 'approvals'
                        ? pendingApprovalCount
                        : item.key === 'notifications'
                          ? unreadCount
                          : 0;
                    const tooltipText =
                      itemCount > 0 ? `${item.label} (${itemCount})` : item.label;
                    return (
                      <AppTooltip
                        key={item.key}
                        content={tooltipText}
                        side="right"
                        sideOffset={10}
                        disabled={!isNarrow}
                      >
                        <button
                          type="button"
                          aria-label={isNarrow ? item.label : undefined}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => {
                            onSelectNav(item.key);
                            setMobileOpen(false);
                          }}
                          className={`group flex items-center text-[13px] leading-5 transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                            isNarrow
                              ? `w-10 h-10 justify-center rounded-xl ${
                                  isActive
                                    ? 'bg-[#F28C00] text-white shadow-sm'
                                    : 'text-neutral-400 hover:text-white hover:bg-white/[0.08]'
                                }`
                              : `w-full min-h-[40px] py-2 gap-3 px-3 rounded-lg text-left ${
                                  isActive
                                    ? 'bg-[#F28C00] text-white font-semibold shadow-sm'
                                    : 'text-neutral-300 font-medium hover:text-white hover:bg-white/[0.08]'
                                }`
                          }`}
                        >
                          <span className="relative flex items-center justify-center shrink-0">
                            <Icon
                              className={`w-[18px] h-[18px] transition-transform duration-150 group-hover:scale-110 ${
                                isActive ? 'text-white' : 'text-neutral-400 group-hover:text-white'
                              }`}
                            />
                            {isNarrow && itemCount > 0 && (
                              <span
                                className={`absolute -top-2 -right-2 min-w-[16px] h-4 px-1 inline-flex items-center justify-center rounded-[4px] text-[9.5px] leading-none font-mono font-bold tabular-nums ring-2 ring-[#171717] ${
                                  isActive
                                    ? 'bg-[#171717] text-white'
                                    : 'bg-[#F28C00] text-white'
                                }`}
                              >
                                {itemCount > 99 ? '99+' : itemCount}
                              </span>
                            )}
                          </span>
                          {!isNarrow && (
                            <span className="truncate whitespace-nowrap flex-1">{item.label}</span>
                          )}
                          {!isNarrow && itemCount > 0 && (
                            <span
                              className={`ml-auto min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-[4px] text-[11px] leading-none font-mono font-semibold tabular-nums shrink-0 ${
                                isActive
                                  ? 'bg-[#171717]/25 text-white'
                                  : 'bg-[#F28C00] text-white'
                              }`}
                            >
                              {itemCount > 99 ? '99+' : itemCount}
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

        {/* Sidebar Logout Footer */}
        <div
          className={`border-t border-white/[0.08] bg-[#111111] shrink-0 ${
            isNarrow ? 'p-2 flex justify-center' : 'px-3 py-3'
          }`}
        >
          {isNarrow ? (
            <AppTooltip content="Log out" side="right" sideOffset={10}>
              <button
                type="button"
                aria-label="Log out"
                onClick={() => setLogoutConfirmOpen(true)}
                className="w-10 h-10 flex items-center justify-center rounded-xl text-neutral-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <LogOut className="w-[18px] h-[18px]" />
              </button>
            </AppTooltip>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setLogoutConfirmOpen(true);
              }}
              className="group w-full min-h-[40px] py-2 px-3 rounded-lg flex items-center gap-3 text-[13px] leading-5 font-medium text-neutral-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-[18px] h-[18px] text-neutral-400 group-hover:text-white transition-colors shrink-0" />
              <span className="truncate whitespace-nowrap">Log out</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F5F6F7] text-[#222222]">
      {/* Desktop Sidebar (260px / 68px) */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[68px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px] ux-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10 ux-drawer-in">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#E5E7EB] px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <AppTooltip content="Menu" side="bottom">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden w-10 h-10 rounded-lg text-[#222222] hover:bg-[#F5F6F7] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </AppTooltip>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 flex-1">
              {breadcrumbs.length > 1 &&
                breadcrumbs.slice(0, -1).map((crumb, idx) => {
                  const normalized = crumb.trim().toLowerCase();
                  const matchedItem = NAV_ITEMS.find(
                    (item) => item.label.toLowerCase() === normalized,
                  );
                  const fallbackMap: Record<string, NavSectionKey> = {
                    dashboard: 'dashboard',
                    home: 'dashboard',
                    'change requests': 'pcrfs',
                    pcrfs: 'pcrfs',
                    'new change request': 'create-pcrf',
                    'approval center': 'approvals',
                    approvals: 'approvals',
                    'document center': 'documents',
                    documents: 'documents',
                    companies: 'companies',
                    customers: 'companies',
                    'users & roles': 'users',
                    users: 'users',
                    departments: 'departments',
                    'quality forms': 'forms-hub',
                    notifications: 'notifications',
                    'audit logs': 'audit-logs',
                    'my profile': 'profile',
                    'my tasks': 'tasks',
                  };
                  const targetNav: NavSectionKey =
                    matchedItem?.key || fallbackMap[normalized] || 'dashboard';

                  return (
                    <React.Fragment key={`${crumb}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => onSelectNav(targetNav)}
                        className="text-[13px] leading-5 font-medium text-[#52525B] hover:text-[#111113] hover:underline underline-offset-2 whitespace-nowrap shrink-0 hidden sm:inline cursor-pointer transition-colors"
                      >
                        {crumb}
                      </button>
                      <ChevronRight
                        className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 hidden sm:inline"
                        aria-hidden="true"
                      />
                    </React.Fragment>
                  );
                })}
              <AppTooltip
                content={pageTitle}
                side="bottom"
                align="start"
                disabled={pageTitle.length < 30}
              >
                <h1 className="text-[15px] leading-6 font-semibold text-[#222222] tracking-[-0.01em] truncate">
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
                  onClick={() => {
                    setProfileOpen(false);
                    setNotifOpen((o) => !o);
                  }}
                  className={`relative w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    notifOpen
                      ? 'border-[#F28C00] bg-[#FFF7ED] text-[#D97706]'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F5F6F7] text-[#222222]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-[4px] bg-[#F28C00] text-white text-[10px] leading-none font-mono font-semibold flex items-center justify-center tabular-nums ring-2 ring-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
              </AppTooltip>

              {notifOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-[68px] sm:top-full sm:mt-2 w-[calc(100vw-2rem)] sm:w-[376px] max-w-[390px] bg-white border border-[#E5E7EB] rounded-lg shadow-xl z-50 overflow-hidden ux-panel-pop">
                  <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2 bg-[#F8F9FA]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#222222] uppercase tracking-wider">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <span className="text-xs font-mono font-semibold text-[#D97706] tabular-nums">
                          · {unreadCount} unread
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-xs font-semibold text-[#606770] hover:text-[#D97706] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[340px] overflow-y-auto divide-y divide-[#E5E7EB]">
                    {roleNotifs.length === 0 ? (
                      <div className="px-5 py-8 text-center text-xs text-[#606770]">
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
                                ? 'bg-white hover:bg-[#F8F9FA]'
                                : 'bg-[#FFF7ED]/55 hover:bg-[#FFF7ED]'
                            }`}
                          >
                            {(() => {
                              const display = formatNotificationForDisplay(n);
                              return (
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <p
                                      className={`text-xs leading-4 break-words ${
                                        n.read
                                          ? 'font-medium text-[#606770]'
                                          : 'font-semibold text-[#222222]'
                                      }`}
                                    >
                                      {display.title}
                                    </p>
                                    {!n.read && (
                                      <span className="text-[11px] font-semibold text-[#D97706] shrink-0">
                                        New
                                      </span>
                                    )}
                                  </div>
                                  {display.message && (
                                    <p className="text-[11.5px] leading-4 text-[#606770] break-words">
                                      {display.message}
                                    </p>
                                  )}
                              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                                <span className="font-mono font-semibold text-[#222222]">
                                  {n.pcrfNo}
                                </span>
                                <span className="font-mono tabular-nums whitespace-nowrap text-[#606770]">
                                  {formatShortTime(n.createdAt)}
                                </span>
                              </div>
                            </div>
                              );
                            })()}
                          </button>
                        </NotificationHoverCard>
                      ))
                    )}
                  </div>

                  <div className="px-4 py-2.5 bg-[#F8F9FA] border-t border-[#E5E7EB] text-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNav('notifications');
                        setNotifOpen(false);
                      }}
                      className="text-xs font-semibold text-[#222222] hover:text-[#D97706] cursor-pointer"
                    >
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Top-Right Profile Avatar & Account Dropdown */}
            <div className="relative" ref={profileContainerRef}>
              <AppTooltip
                content={`${user.name} · ${
                  user.role === 'COMPANY' && user.companyName
                    ? user.companyName
                    : RoleDisplayLabel(user.role)
                }`}
                side="bottom"
                align="end"
                disabled={profileOpen}
              >
                <button
                  type="button"
                  aria-label={`Account profile menu (${user.name})`}
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setNotifOpen(false);
                    setProfileOpen((o) => !o);
                  }}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center text-xs font-bold tracking-tight transition-colors cursor-pointer ${
                    profileOpen
                      ? 'border-[#F28C00] bg-[#FFF7ED] text-[#D97706] ring-2 ring-[#F28C00]/20'
                      : 'border-[#E5E7EB] bg-[#F4F4F5] hover:bg-[#FFF7ED] hover:border-[#F28C00]/60 text-[#222222]'
                  }`}
                >
                  {userInitials}
                </button>
              </AppTooltip>

              {profileOpen && (
                <div
                  role="menu"
                  aria-label="Account profile options"
                  className="fixed sm:absolute right-4 sm:right-0 top-[68px] sm:top-full sm:mt-2 w-[calc(100vw-2rem)] sm:w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-xl z-50 overflow-hidden ux-panel-pop"
                >
                  {/* Profile Identity Header */}
                  <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#F4F4F5] border border-[#E5E7EB] flex items-center justify-center text-sm font-bold text-[#222222] shrink-0">
                      {userInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] leading-5 font-bold text-[#111113] truncate">
                        {user.name}
                      </p>
                      <p className="text-[12px] leading-4 text-[#606770] truncate">
                        {user.email || user.username || user.employeeId}
                      </p>
                    </div>
                  </div>

                  {/* Quick Role Strip */}
                  <div className="px-4 py-2.5 border-b border-[#E5E7EB] bg-[#FAFAFA] flex items-center gap-2 text-[11.5px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#222222] truncate">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#F28C00] shrink-0" />
                      <span className="truncate">
                        {user.role === 'COMPANY' && user.companyName
                          ? user.companyName
                          : RoleDisplayLabel(user.role)}
                      </span>
                    </span>
                  </div>

                  {/* Navigation Actions */}
                  <div className="py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onSelectNav('profile');
                      }}
                      className="w-full px-4 py-2.5 flex items-center gap-3 text-[13px] font-medium text-[#222222] hover:bg-[#F5F6F7] transition-colors cursor-pointer text-left"
                    >
                      <UserCircle className="w-4 h-4 text-[#606770] shrink-0" />
                      <span>View Profile</span>
                    </button>
                    {visibleItems.some((item) => item.key === 'tasks') && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          onSelectNav('tasks');
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-[13px] font-medium text-[#222222] hover:bg-[#F5F6F7] transition-colors cursor-pointer text-left"
                      >
                        <ListChecks className="w-4 h-4 text-[#606770] shrink-0" />
                        <span>My Tasks</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onSelectNav('notifications');
                      }}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-[13px] font-medium text-[#222222] hover:bg-[#F5F6F7] transition-colors cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-3">
                        <Bell className="w-4 h-4 text-[#606770] shrink-0" />
                        <span>Notifications</span>
                      </span>
                      {unreadCount > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-[#D97706]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Logout Row */}
                  <div className="border-t border-[#E5E7EB] py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        setLogoutConfirmOpen(true);
                      }}
                      className="w-full px-4 py-2.5 flex items-center gap-3 text-[13px] font-semibold text-[#D97706] hover:bg-[#FFF7ED] transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main
          key={activeNav}
          className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:px-6 lg:py-6 xl:px-8 max-w-[1440px] w-full mx-auto ux-page-enter"
        >
          {children}
        </main>
      </div>

      {/* Sign Out Confirmation Modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px] ux-fade-in"
            onClick={() => setLogoutConfirmOpen(false)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white border border-[#E5E7EB] rounded-lg shadow-xl p-6 space-y-5 ux-panel-pop">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#FFF7ED] text-[#D97706] flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h2
                  id="logout-confirm-title"
                  className="text-base font-bold text-[#222222]"
                >
                  Confirm Log Out
                </h2>
                <p className="text-xs leading-5 text-[#606770]">
                  Are you sure you want to log out?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  onLogout();
                }}
                className="btn-primary whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
