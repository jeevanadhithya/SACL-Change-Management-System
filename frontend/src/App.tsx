import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  api,
  clearAuthSession,
  getAuthToken,
  isUnauthorizedError,
  setUnauthorizedHandler,
  type CreateCompanyAccountPayload,
  type CreateCompanyPayload,
} from './api/client';
import { AppShell, type NavSectionKey } from './components/AppShell';
import { ApprovalCenter } from './components/ApprovalCenter';
import { ChangeRequestDetails, type DetailsTabKey } from './components/ChangeRequestDetails';
import {
  CompanyDashboard,
  CompanyLoginPage,
  CompanyPartsPage,
} from './components/CompanyDashboard';
import { CompanyViewPage } from './components/CompanyViewPage';
import { CreatePCRFPage } from './components/CreatePCRFPage';
import { LoginPage } from './components/LoginPage';
import { PCRFListPage } from './components/PCRFListPage';
import { OfficialFormPrintModal } from './components/print/OfficialFormPrintModal';
import type { PrintFormSelection } from './components/print/OfficialFormsPrintTemplates';
import { ProfilePage } from './components/ProfilePage';
import { RoleDashboard } from './components/RoleDashboard';
import {
  AddCompanyPage,
  AuditLogsPage,
  CompaniesPage,
  ConsultancyFormsHub,
  DepartmentsPage,
  DocumentCenterPage,
  MyTasksPage,
  NotificationsPage,
  UsersRolesPage,
} from './components/SecondaryPages';
import type {
  AuditLogItem,
  ChangeRequestRecord,
  CompanyRecord,
  CustomerRecord,
  DepartmentRecord,
  FormIdentifier,
  NotificationItem,
  PartMasterRecord,
  ReviewerRecord,
  UserAccount,
  UserRole,
} from './types/pcms';
import { notifyError, notifySuccess, Toaster } from './utils/notify';
import {
  createEmptyOfficialFormTemplate,
  dedupeChangeRequests,
  getChangeRequestsListForUser,
  normalizeChangeRequestRecord,
} from './utils/workflow';
import { AppTooltipProvider } from './components/ui/Tooltip';
import { DashboardSkeleton } from './components/ui/Skeleton';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

const STORAGE_KEY = 'sacl_pcms_user';

const PCRF_CREATOR_ROLES: UserRole[] = ['ADMIN', 'EMPLOYEE'];

function getDefaultNavForUser(_u: UserAccount | null | undefined): NavSectionKey {
  return 'dashboard';
}

export default function App() {
  const [user, setUser] = useState<UserAccount | null>(() => {
    try {
      const token = getAuthToken();
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!token || !saved) return null;
      const parsed = JSON.parse(saved) as Partial<UserAccount> | null;
      if (!parsed || typeof parsed.id !== 'string' || typeof parsed.role !== 'string') {
        return null;
      }
      return parsed as UserAccount;
    } catch {
      return null;
    }
  });

  const [activeNav, setActiveNav] = useState<NavSectionKey>(() => getDefaultNavForUser(user));
  const [selectedPcrfId, setSelectedPcrfId] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [createPcrfCompanyId, setCreatePcrfCompanyId] = useState<string | undefined>(undefined);
  const [detailsInitialTab, setDetailsInitialTab] = useState<DetailsTabKey>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [pcrfPresetFilter, setPcrfPresetFilter] = useState<{
    stage?: string;
    department?: string;
    status?: string;
  } | null>(null);
  const [printPreview, setPrintPreview] = useState<{
    pcrfId: string;
    formKey: PrintFormSelection;
    draftRecord?: ChangeRequestRecord;
  } | null>(null);
  const [blankTemplatePreview, setBlankTemplatePreview] = useState<PrintFormSelection | null>(null);

  const [pcrfs, setPcrfs] = useState<ChangeRequestRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [parts, setParts] = useState<PartMasterRecord[]>([]);
  const [reviewers, setReviewers] = useState<ReviewerRecord[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [viewedPcrfIds, setViewedPcrfIds] = useState<string[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const autostartAttemptedRef = useRef(false);
  const sessionValidatedRef = useRef(false);
  const creatingPcrfRef = useRef(false);

  const clearSessionState = useCallback(() => {
    clearAuthSession();
    setUser(null);
    setSelectedPcrfId(null);
    setSelectedCompanyId(null);
    setCreatePcrfCompanyId(undefined);
    setActiveNav('dashboard');
    setUsers([]);
    setReviewers([]);
    setAuditLogs([]);
    setPcrfs([]);
  }, []);

  const handleLogout = useCallback(() => {
    clearSessionState();
    notifySuccess('Successfully logged out.');
  }, [clearSessionState]);

  const handleSessionExpired = useCallback(() => {
    clearSessionState();
    notifyError('Session expired. Sign in again.');
  }, [clearSessionState]);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  // Verify existing JWT with /api/auth/me on mount, or handle ?autostart=1
  useEffect(() => {
    if (sessionValidatedRef.current) return;
    sessionValidatedRef.current = true;

    const token = getAuthToken();
    if (token) {
      api
        .me()
        .then(({ user: freshUser }) => {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(freshUser));
          setUser(freshUser);
          if (freshUser.role !== 'CFT_LEADER') {
            setActiveNav((prev) => (prev === 'tasks' ? 'dashboard' : prev));
          }
        })
        .catch(() => {
          clearSessionState();
        });
      return;
    }

    if (autostartAttemptedRef.current) return;
    autostartAttemptedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !user) {
      api
        .login('ADM001', 'password123')
        .then(({ user: logged }) => {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(logged));
          setUser(logged);
          setActiveNav(getDefaultNavForUser(logged));
        })
        .catch(() => {});
    }
  }, [user, clearSessionState]);

  const activeUserId = user?.id ?? null;
  const activeUserRole = user?.role ?? null;

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeUserId, activeNav, selectedPcrfId, selectedCompanyId]);

  const loadWorkspaceData = useCallback(async () => {
    if (!activeUserId || !activeUserRole || !getAuthToken()) return;
    setLoadingData(true);
    try {
      const canLoadUsers = activeUserRole === 'ADMIN' || activeUserRole === 'COMPANY';
      const canLoadAudits = activeUserRole === 'ADMIN' || activeUserRole === 'PLANT_HEAD';

      const [pcrfRes, notifRes, masterRes, usersRes, auditRes] = await Promise.all([
        api.getPCRFs(),
        api.getNotifications(),
        api.getMasterData(),
        canLoadUsers ? api.getUsers() : Promise.resolve({ users: [] as UserAccount[] }),
        canLoadAudits ? api.getAuditLogs() : Promise.resolve({ auditLogs: [] as AuditLogItem[] }),
      ]);
      setPcrfs(dedupeChangeRequests((pcrfRes.pcrfs || []).map(normalizeChangeRequestRecord)));
      setNotifications(notifRes.notifications);
      setCompanies(masterRes.companies || []);
      setDepartments(masterRes.departments);
      setCustomers(masterRes.customers);
      setParts(masterRes.parts);
      setReviewers(masterRes.reviewers || []);
      setUsers(usersRes.users);
      setAuditLogs(auditRes.auditLogs);
    } catch (err) {
      if (isUnauthorizedError(err)) return;
      notifyError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoadingData(false);
    }
  }, [activeUserId, activeUserRole]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!activeUserId) {
      setViewedPcrfIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`sacl_viewed_pcrfs_${activeUserId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      setViewedPcrfIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setViewedPcrfIds([]);
    }
  }, [activeUserId]);

  const markPcrfViewed = useCallback(
    (pcrfId: string) => {
      if (!activeUserId || !pcrfId) return;
      setViewedPcrfIds((prev) => {
        if (prev.includes(pcrfId)) return prev;
        const next = [...prev, pcrfId];
        try {
          localStorage.setItem(`sacl_viewed_pcrfs_${activeUserId}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [activeUserId],
  );

  function handleLoginSuccess(loggedUser: UserAccount) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedUser));
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    setUser(loggedUser);
    setActiveNav(getDefaultNavForUser(loggedUser));
    setSelectedPcrfId(null);
    setSelectedCompanyId(null);
    setCreatePcrfCompanyId(undefined);
  }

  function handleSelectNav(nav: NavSectionKey) {
    setSelectedPcrfId(null);
    setSelectedCompanyId(null);
    setPcrfPresetFilter(null);
    if (nav !== 'create-pcrf') {
      setCreatePcrfCompanyId(undefined);
    }
    if (nav === 'tasks' && user?.role !== 'CFT_LEADER') {
      setActiveNav('dashboard');
      return;
    }
    if (nav === 'create-pcrf' && user && !PCRF_CREATOR_ROLES.includes(user.role)) {
      setActiveNav('pcrfs');
      return;
    }
    if ((nav === 'parts' || nav === 'company-login') && user?.role !== 'COMPANY') {
      setActiveNav('dashboard');
      return;
    }
    if (user?.role === 'CFT' && nav === 'approvals') {
      setActiveNav('pcrfs');
      return;
    }
    setActiveNav(nav);
  }

  function handleOpenCreatePCRF(forCompanyId?: string) {
    setSelectedPcrfId(null);
    setSelectedCompanyId(null);
    setCreatePcrfCompanyId(forCompanyId);
    setActiveNav('create-pcrf');
  }

  function handleViewCompany(companyId: string) {
    setSelectedPcrfId(null);
    setSelectedCompanyId(companyId);
    setActiveNav('companies');
  }

  function handleOpenPCRF(pcrfId: string, tab: DetailsTabKey = 'overview') {
    markPcrfViewed(pcrfId);
    setSelectedPcrfId(pcrfId);
    setDetailsInitialTab(tab);
  }

  async function handleCreatePCRF(payload: Record<string, unknown>): Promise<ChangeRequestRecord> {
    if (creatingPcrfRef.current) {
      throw new Error('Submission already in progress.');
    }
    creatingPcrfRef.current = true;
    try {
      const { pcrf } = await api.createPCRF(payload);
      const normalized = normalizeChangeRequestRecord(pcrf);
      setPcrfs((prev) => dedupeChangeRequests([normalized, ...prev]));
      await loadWorkspaceData();
      notifySuccess(`${normalized.pcrfNo} created and sent to CFT Leader for approval (CFT Team notified).`);
      setActiveNav('pcrfs');
      handleOpenPCRF(normalized.id, 'overview');
      return normalized;
    } finally {
      creatingPcrfRef.current = false;
    }
  }

  async function handleSaveForm<K extends FormIdentifier>(
    pcrfId: string,
    formKey: K,
    data: ChangeRequestRecord[K],
    options?: { silent?: boolean },
  ) {
    if (!user) return;
    try {
      const { pcrf } = await api.saveForm(pcrfId, formKey, data, user.name, user.role);
      const normalized = normalizeChangeRequestRecord(pcrf);
      setPcrfs((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
    } catch (err) {
      if (!isUnauthorizedError(err) && !options?.silent) {
        notifyError(err instanceof Error ? err.message : 'Save failed.');
      }
      throw err;
    }
  }

  async function handleSubmitStage(pcrfId: string, comments?: string) {
    if (!user) return;
    try {
      const { pcrf } = await api.submitStageForApproval(pcrfId, comments);
      const normalized = normalizeChangeRequestRecord(pcrf);
      setPcrfs((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
      await loadWorkspaceData();
      notifySuccess('Submitted to CFT Leader for approval.');
    } catch (err) {
      if (!isUnauthorizedError(err)) {
        notifyError(err instanceof Error ? err.message : 'Submission failed.');
      }
      throw err;
    }
  }

  async function handleDecision(
    pcrfId: string,
    decision: 'APPROVE' | 'REJECT' | 'RETURN',
    comments: string,
    facilityTrack?: 'Foundry' | 'Machine Shop',
  ) {
    if (!user) return;
    const { pcrf } = await api.submitDecision(
      pcrfId,
      decision,
      user.name,
      user.role,
      comments,
      facilityTrack,
    );
    const normalized = normalizeChangeRequestRecord(pcrf);
    setPcrfs((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
    await loadWorkspaceData();
  }

  async function handleMarkNotificationRead(id: string) {
    await api.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }

  async function handleMarkAllRead() {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function handleCreateUser(payload: Partial<UserAccount> & { password?: string }) {
    const { user: created } = await api.createUser(payload);
    setUsers((prev) => [...prev, created]);
  }

  async function handleUpdateUser(id: string, payload: Partial<UserAccount>) {
    const { user: updated } = await api.updateUser(id, payload);
    setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
  }

  async function handleChangeUserPassword(id: string, password: string) {
    const { user: updated } = await api.changeUserPassword(id, password);
    setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
  }

  async function handleDeleteUser(id: string) {
    await api.deleteUser(id);
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }

  async function handleCreateCompany(payload: CreateCompanyPayload) {
    const { company, account } = await api.createCompany(payload);
    setCompanies((prev) => [company, ...prev]);
    if (account) {
      setUsers((prev) => [...prev, account]);
    }
    return company;
  }

  async function handleUpdateCompany(id: string, payload: Partial<CompanyRecord>) {
    const { company: updated } = await api.updateCompany(id, payload);
    setCompanies((prev) => prev.map((c) => (c.id === id ? updated : c)));
  }

  async function handleCreateCompanyAccount(
    companyId: string,
    payload: CreateCompanyAccountPayload,
  ) {
    const { user: created } = await api.createCompanyAccount(companyId, payload);
    setUsers((prev) => [...prev, created]);
  }

  async function handleCreateDepartment(payload: {
    code: string;
    name: string;
    facility: DepartmentRecord['facility'];
    hodName: string;
    memberCount: number;
  }) {
    const { department } = await api.createDepartment(payload);
    setDepartments((prev) => [...prev, department]);
  }

  async function handleCreatePart(payload: Partial<PartMasterRecord>) {
    const { part } = await api.createPart(payload);
    setParts((prev) => [...prev, part]);
  }

  async function handleUpdatePart(id: string, payload: Partial<PartMasterRecord>) {
    const { part } = await api.updatePart(id, payload);
    setParts((prev) => prev.map((pt) => (pt.id === id ? part : pt)));
  }

  async function handleDeletePart(id: string) {
    await api.deletePart(id);
    setParts((prev) => prev.filter((pt) => pt.id !== id));
  }

  async function handleUpdateOwnProfile(payload: {
    name: string;
    email: string;
    phone: string;
    department: string;
    title: string;
    facility: UserAccount['facility'];
    plantLocation: string;
    bio: string;
    avatarInitials: string;
    emailNotifications: boolean;
    inAppNotifications: boolean;
  }) {
    const { user: updatedUser } = await api.updateMyProfile(payload);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    return updatedUser;
  }

  async function handleChangeOwnPassword(currentPassword: string, newPassword: string) {
    const { user: updatedUser } = await api.changeMyPassword(currentPassword, newPassword);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  if (!user) {
    return (
      <ErrorBoundary fallbackTitle="Sign-in view could not be rendered">
        <AppTooltipProvider>
          <Toaster />
          <LoginPage onLoginSuccess={handleLoginSuccess} />
        </AppTooltipProvider>
      </ErrorBoundary>
    );
  }

  const selectedPcrf = selectedPcrfId
    ? pcrfs.find((p) => p.id === selectedPcrfId) || null
    : null;

  const selectedCompany = selectedCompanyId
    ? companies.find((c) => c.id === selectedCompanyId) || null
    : null;

  const printRecord = printPreview
    ? pcrfs.find((p) => p.id === printPreview.pcrfId) || null
    : null;

  const canCreatePCRF = PCRF_CREATOR_ROLES.includes(user.role);
  const changeRequestsForUser = getChangeRequestsListForUser(user, pcrfs);

  const navMeta: Record<NavSectionKey, { title: string; crumbs: string[] }> = {
    dashboard: { title: 'Dashboard', crumbs: ['Dashboard'] },
    pcrfs: { title: 'Change Requests', crumbs: ['Change Requests'] },
    'create-pcrf': {
      title: 'New Change Request',
      crumbs: ['Change Requests', 'New Change Request'],
    },
    approvals: { title: 'Approval Center', crumbs: ['Approval Center'] },
    'forms-hub': { title: 'Quality Forms', crumbs: ['Engineering', 'Quality Forms'] },
    tasks: { title: 'My Tasks', crumbs: ['My Tasks'] },
    notifications: { title: 'Notifications', crumbs: ['Notifications'] },
    documents: { title: 'Document Center', crumbs: ['Document Center'] },
    parts: { title: 'Manufactured Parts', crumbs: ['Manufactured Parts'] },
    'company-login': { title: 'Customer Login', crumbs: ['Customer Login'] },
    users: { title: 'Users & Roles', crumbs: ['Administration', 'Users & Roles'] },
    companies: { title: 'Customers', crumbs: ['Administration', 'Customers'] },
    'add-company': { title: 'Add Customer', crumbs: ['Administration', 'Customers', 'Add Customer'] },
    departments: { title: 'Departments', crumbs: ['Administration', 'Departments'] },
    'audit-logs': { title: 'Audit Logs', crumbs: ['Administration', 'Audit Logs'] },
    profile: { title: 'My Profile', crumbs: ['Account', 'My Profile'] },
  };

  const currentMeta = selectedPcrf
    ? {
        title: `${selectedPcrf.pcrfNo || ''} — ${selectedPcrf.form1?.partName || ''}`,
        crumbs: ['Change Requests', selectedPcrf.pcrfNo || 'Details'],
      }
    : activeNav === 'companies' && selectedCompany
    ? {
        title: `${selectedCompany.code} — ${selectedCompany.name}`,
        crumbs: ['Administration', 'Companies', selectedCompany.code],
      }
    : navMeta[activeNav] || navMeta.dashboard;

  return (
    <AppTooltipProvider>
      <Toaster />
      <ErrorBoundary
        fallbackTitle="Workspace layout could not be rendered"
        onGoHome={() => handleSelectNav(getDefaultNavForUser(user))}
      >
      <div className={(printRecord && printPreview) || blankTemplatePreview ? 'no-print' : undefined}>
        <AppShell
          user={user}
          activeNav={activeNav}
          breadcrumbs={currentMeta.crumbs}
          pageTitle={currentMeta.title}
          searchQuery={searchQuery}
          pcrfs={changeRequestsForUser}
          companies={companies}
          parts={parts}
          onSearchSubmit={(q) => {
            setSearchQuery(q);
            setSelectedPcrfId(null);
            setSelectedCompanyId(null);
            setActiveNav('pcrfs');
          }}
          onClearSearch={() => {
            setSearchQuery('');
          }}
          onSelectNav={handleSelectNav}
          onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
          onViewCompany={user.role === 'ADMIN' ? handleViewCompany : undefined}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllRead={handleMarkAllRead}
          onLogout={handleLogout}
        >
          <ErrorBoundary
            key={`${activeNav}-${selectedPcrfId || ''}-${selectedCompanyId || ''}`}
            onGoHome={() => handleSelectNav(getDefaultNavForUser(user))}
          >
          {loadingData && pcrfs.length === 0 ? (
            <DashboardSkeleton />
          ) : selectedPcrf ? (
            <ChangeRequestDetails
              key={`${selectedPcrf.id}-${detailsInitialTab}`}
              record={selectedPcrf}
              user={user}
              reviewers={reviewers}
              initialTab={detailsInitialTab}
              onBack={() => setSelectedPcrfId(null)}
              onSaveForm={handleSaveForm}
              onSubmitStage={handleSubmitStage}
              onDecision={handleDecision}
              onOpenPrintModal={(formKey, draftRecord) =>
                setPrintPreview({ pcrfId: selectedPcrf.id, formKey, draftRecord })
              }
            />
          ) : (
            <>
              {activeNav === 'dashboard' &&
                (user.role === 'COMPANY' ? (
                  <CompanyDashboard
                    user={user}
                    company={
                      companies.find((c) => c.id === user.companyId) ||
                      companies.find((c) => c.name === user.companyName) ||
                      null
                    }
                    users={users}
                    parts={parts}
                    pcrfs={pcrfs}
                    onCreatePart={handleCreatePart}
                    onDeletePart={handleDeletePart}
                    onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                    onPrintForm={(pcrfId, formKey) => setPrintPreview({ pcrfId, formKey })}
                    onCreatePCRF={(compId) => handleOpenCreatePCRF(compId)}
                  />
                ) : (
                  <RoleDashboard
                    user={user}
                    pcrfs={pcrfs}
                    companies={companies}
                    reviewers={user.role === 'ADMIN' ? reviewers : []}
                    users={user.role === 'ADMIN' ? users : []}
                    canCreatePCRF={canCreatePCRF}
                    onCreateCompany={
                      user.role === 'ADMIN'
                        ? async (payload) => {
                            await handleCreateCompany(payload);
                          }
                        : undefined
                    }
                    onViewCompany={user.role === 'ADMIN' ? handleViewCompany : undefined}
                    onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                    onCreateNew={() => handleOpenCreatePCRF()}
                    onNavigate={handleSelectNav}
                    onNavigateFilteredPcrfs={(preset) => {
                      setSelectedPcrfId(null);
                      setSelectedCompanyId(null);
                      setPcrfPresetFilter(preset);
                      setActiveNav('pcrfs');
                    }}
                  />
                ))}

              {activeNav === 'pcrfs' && (
                <PCRFListPage
                  pcrfs={changeRequestsForUser}
                  companies={companies}
                  departments={departments}
                  viewedPcrfIds={viewedPcrfIds}
                  searchQuery={searchQuery}
                  presetFilter={pcrfPresetFilter}
                  canCreatePCRF={canCreatePCRF}
                  onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                  onCreateNew={() => handleOpenCreatePCRF()}
                />
              )}

              {activeNav === 'create-pcrf' &&
                (canCreatePCRF ? (
                  <CreatePCRFPage
                    key={createPcrfCompanyId || 'default-company'}
                    user={user}
                    companies={companies}
                    departments={departments}
                    customers={customers}
                    parts={parts}
                    initialCompanyId={createPcrfCompanyId}
                    onCancel={() => setActiveNav('pcrfs')}
                    onCreate={handleCreatePCRF}
                    onViewRecord={(rec) => {
                      setActiveNav('pcrfs');
                      handleOpenPCRF(rec.id, 'overview');
                    }}
                  />
                ) : (
                  <div className="surface-card p-8 text-center space-y-2">
                    <h2 className="text-lg font-bold text-[#111318]">Role Permission Required</h2>
                    <p className="text-sm text-[#5C6470]">
                      Your current role ({user.role}) does not have permission to initiate new PCRFs.
                    </p>
                  </div>
                ))}

              {activeNav === 'approvals' && user.role !== 'CFT' && (
                <ApprovalCenter
                  user={user}
                  pcrfs={pcrfs}
                  onOpenPCRF={(id) => {
                    const rec = pcrfs.find((item) => item.id === id);
                    const stageTabMap: Record<string, DetailsTabKey> = {
                      PCRF: 'form1',
                      FEASIBILITY: 'form2',
                      RISK_ANALYSIS: 'form3',
                      CHANGE_CHECKLIST: 'form5',
                      TIMING_PLAN: 'form4',
                      PTR: 'form6',
                      PPAP: 'form7',
                      CLOSEOUT_SOPS: 'form5',
                      CLOSURE: 'approval',
                    };
                    handleOpenPCRF(id, rec ? stageTabMap[rec.currentStage] || 'approval' : 'approval');
                  }}
                />
              )}

              {activeNav === 'forms-hub' && user.role === 'ADMIN' && (
                <ConsultancyFormsHub
                  currentUser={user}
                  onPreviewBlankForm={(formKey) => setBlankTemplatePreview(formKey)}
                />
              )}

              {activeNav === 'tasks' && user.role === 'CFT_LEADER' && (
                <MyTasksPage
                  pcrfs={pcrfs}
                  user={user}
                  viewedPcrfIds={viewedPcrfIds}
                  onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                />
              )}

              {activeNav === 'notifications' && (
                <NotificationsPage
                  notifications={notifications}
                  onMarkRead={handleMarkNotificationRead}
                  onMarkAllRead={handleMarkAllRead}
                  onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                />
              )}

              {activeNav === 'documents' && (
                <DocumentCenterPage
                  pcrfs={changeRequestsForUser}
                  viewedPcrfIds={viewedPcrfIds}
                  onPrintForm={(pcrfId, formKey) => {
                    markPcrfViewed(pcrfId);
                    setPrintPreview({ pcrfId, formKey });
                  }}
                />
              )}

              {activeNav === 'parts' && user.role === 'COMPANY' && (
                <CompanyPartsPage
                  user={user}
                  company={
                    companies.find((c) => c.id === user.companyId) ||
                    companies.find((c) => c.name === user.companyName) ||
                    null
                  }
                  parts={parts}
                />
              )}

              {activeNav === 'company-login' && user.role === 'COMPANY' && (
                <CompanyLoginPage
                  user={user}
                  company={
                    companies.find((c) => c.id === user.companyId) ||
                    companies.find((c) => c.name === user.companyName) ||
                    null
                  }
                  users={users}
                />
              )}

              {activeNav === 'users' && user.role === 'ADMIN' && (
                <UsersRolesPage
                  currentUser={user}
                  users={users}
                  companies={companies}
                  onCreateUser={handleCreateUser}
                  onUpdateUser={handleUpdateUser}
                  onChangeUserPassword={handleChangeUserPassword}
                />
              )}

              {activeNav === 'companies' &&
                (selectedCompany ? (
                  <CompanyViewPage
                    key={selectedCompany.id}
                    company={selectedCompany}
                    allCompanies={companies}
                    currentUser={user}
                    users={users}
                    parts={parts}
                    pcrfs={pcrfs}
                    onBack={() => setSelectedCompanyId(null)}
                    onUpdateCompany={handleUpdateCompany}
                    onCreateCompanyAccount={handleCreateCompanyAccount}
                    onUpdateUser={handleUpdateUser}
                    onChangeUserPassword={handleChangeUserPassword}
                    onDeleteUser={handleDeleteUser}
                    onCreatePart={handleCreatePart}
                    onUpdatePart={handleUpdatePart}
                    onDeletePart={handleDeletePart}
                    onOpenPCRF={(id) => handleOpenPCRF(id, 'overview')}
                    onCreatePCRFForCompany={() => handleOpenCreatePCRF(selectedCompany.id)}
                  />
                ) : (
                  <CompaniesPage
                    companies={companies}
                    users={users}
                    parts={parts}
                    currentUser={user}
                    onOpenAddCompany={() => handleSelectNav('add-company')}
                    onViewCompany={handleViewCompany}
                  />
                ))}

              {activeNav === 'add-company' && (
                <AddCompanyPage
                  currentUser={user}
                  companies={companies}
                  onCreateCompany={handleCreateCompany}
                  onViewCompany={handleViewCompany}
                  onCancel={() => handleSelectNav('companies')}
                  onCompanyCreated={(newCompanyId) => {
                    if (newCompanyId) {
                      handleViewCompany(newCompanyId);
                    } else {
                      handleSelectNav('companies');
                    }
                  }}
                />
              )}

              {activeNav === 'departments' && (
                <DepartmentsPage
                  departments={departments}
                  currentUser={user}
                  onCreateDepartment={handleCreateDepartment}
                />
              )}

              {activeNav === 'audit-logs' &&
                (user.role === 'ADMIN' || user.role === 'PLANT_HEAD') && (
                  <AuditLogsPage auditLogs={auditLogs} />
                )}

              {activeNav === 'profile' && (
                <ProfilePage
                  user={user}
                  onUpdateProfile={handleUpdateOwnProfile}
                  onChangePassword={user.role === 'ADMIN' ? handleChangeOwnPassword : undefined}
                />
              )}
            </>
          )}
          </ErrorBoundary>
        </AppShell>
      </div>

      </ErrorBoundary>

      {printRecord && printPreview && (
        <ErrorBoundary
          fallbackTitle="Print view could not be rendered"
          onReset={() => setPrintPreview(null)}
          onGoHome={() => setPrintPreview(null)}
        >
          <OfficialFormPrintModal
            record={printPreview.draftRecord || printRecord}
            initialForm={printPreview.formKey}
            onClose={() => setPrintPreview(null)}
          />
        </ErrorBoundary>
      )}

      {blankTemplatePreview && (
        <ErrorBoundary
          fallbackTitle="Blank template preview could not be rendered"
          onReset={() => setBlankTemplatePreview(null)}
          onGoHome={() => setBlankTemplatePreview(null)}
        >
          <OfficialFormPrintModal
            record={createEmptyOfficialFormTemplate()}
            initialForm={blankTemplatePreview}
            isBlankTemplate
            onClose={() => setBlankTemplatePreview(null)}
          />
        </ErrorBoundary>
      )}
    </AppTooltipProvider>
  );
}
