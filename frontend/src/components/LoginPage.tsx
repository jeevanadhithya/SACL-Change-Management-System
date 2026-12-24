import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  User,
} from 'lucide-react';
import { api, type PortalAccountOption } from '../api/client';
import type { UserAccount, UserRole } from '../types/pcms';
import { notifyError, notifySuccess } from '../utils/notify';
import { getAllowedProcessLabel } from '../utils/workflow';
import { AppTooltip } from './ui/Tooltip';

interface LoginPageProps {
  onLoginSuccess: (user: UserAccount) => void;
}

const SHORT_ROLE_LABELS: Record<UserRole, string> = {
  EMPLOYEE: 'Initiator',
  HOD: 'HOD',
  HOF: 'HOF',
  COF: 'COF',
  CFT: 'Reviewer (CFT)',
  CFT_LEADER: 'Approver (CFT Leader)',
  PLANT_HEAD: 'Authoriser (Plant Head)',
  ADMIN: 'Admin',
  COMPANY: 'Company',
};

function curatePortalAccounts(accounts: PortalAccountOption[]): PortalAccountOption[] {
  const admins = accounts.filter((a) => a.role === 'ADMIN');
  const allInitiators = accounts.filter((a) => a.role === 'EMPLOYEE');
  const castingInitiators = allInitiators
    .filter((a) => a.facility === 'Foundry')
    .slice(0, 2);
  const machiningInitiators = allInitiators
    .filter((a) => a.facility === 'Machine Shop')
    .slice(0, 2);
  const selectedInitIds = new Set([...castingInitiators, ...machiningInitiators].map((a) => a.id));
  const extraInitiators =
    selectedInitIds.size < 4
      ? allInitiators.filter((a) => !selectedInitIds.has(a.id)).slice(0, 4 - selectedInitIds.size)
      : [];

  const sortNamedReviewersFirst = (a: PortalAccountOption, b: PortalAccountOption) => {
    const aNamed = a.employeeId.includes('_REV_') ? 0 : 1;
    const bNamed = b.employeeId.includes('_REV_') ? 0 : 1;
    if (aNamed !== bNamed) return aNamed - bNamed;
    return a.employeeId.localeCompare(b.employeeId);
  };

  const allReviewers = [...accounts.filter((a) => a.role === 'CFT')].sort(sortNamedReviewersFirst);
  const castingReviewers = allReviewers
    .filter((a) => a.facility === 'Foundry')
    .slice(0, 2);
  const machiningReviewers = allReviewers
    .filter((a) => a.facility === 'Machine Shop')
    .slice(0, 2);
  const selectedRevIds = new Set([...castingReviewers, ...machiningReviewers].map((a) => a.id));
  const extraReviewers =
    selectedRevIds.size < 4
      ? allReviewers.filter((a) => !selectedRevIds.has(a.id)).slice(0, 4 - selectedRevIds.size)
      : [];

  const leaders = accounts.filter((a) =>
    ['CFT_LEADER', 'HOD', 'HOF', 'COF'].includes(a.role),
  );
  const plantHead = accounts.filter((a) => a.role === 'PLANT_HEAD');
  const companies = accounts.filter((a) => a.role === 'COMPANY');

  return [
    ...admins,
    ...castingInitiators,
    ...machiningInitiators,
    ...extraInitiators,
    ...castingReviewers,
    ...machiningReviewers,
    ...extraReviewers,
    ...leaders,
    ...plantHead,
    ...companies,
  ];
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Live database-backed Role-Based Portal Access list
  const [rolePanelOpen, setRolePanelOpen] = useState(true);
  const [portalAccounts, setPortalAccounts] = useState<PortalAccountOption[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [logoLoadError, setLogoLoadError] = useState(false);

  async function loadPortalAccounts() {
    setAccountsLoading(true);
    setAccountsError(null);
    try {
      const { accounts } = await api.getPortalAccounts();
      setPortalAccounts(curatePortalAccounts(accounts || []));
    } catch (err) {
      setAccountsError(
        err instanceof Error ? err.message : 'Unable to load database accounts.',
      );
      setPortalAccounts([]);
    } finally {
      setAccountsLoading(false);
    }
  }

  useEffect(() => {
    void loadPortalAccounts();
  }, []);

  async function performLogin(empId: string, pass: string) {
    setLoading(true);
    try {
      const { user } = await api.login(empId, pass);
      notifySuccess('Successfully logged in.');
      onLoginSuccess(user);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!employeeId.trim() || !password.trim()) {
      notifyError('Enter ID and password.');
      return;
    }
    void performLogin(employeeId, password);
  }

  function handleSelectPortalAccount(account: PortalAccountOption) {
    const loginId = account.username || account.employeeId;
    setEmployeeId(loginId);
    if (!password) {
      setPassword('password123');
    }
  }

  return (
    <main className="min-h-screen w-full flex flex-col lg:flex-row bg-white">
      {/* Left Brand Panel */}
      <section
        aria-label="Sakthi Auto Brand Panel"
        className="lg:w-1/2 w-full min-h-[240px] lg:min-h-screen flex flex-col items-center justify-center px-8 py-8 relative overflow-hidden bg-[#121417]"
      >
        <img
          src="/assets/images/sakthi-login-foundry.jpg"
          alt="Sakthi Auto automated iron casting foundry"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45 scale-[1.01] transition-transform duration-700"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 24%, rgba(242, 140, 0, 0.24) 0%, rgba(18, 20, 23, 0.80) 48%, rgba(14, 16, 19, 0.94) 100%)',
          }}
        />
        <div className="flex flex-col items-center text-center max-w-sm z-10 ux-page-enter">
          <div className="bg-white rounded-xl px-7 py-4 shadow-2xl mb-6 flex items-center justify-center transition-transform duration-300 hover:scale-[1.02]">
            {!logoLoadError ? (
              <img
                src="/assets/aistudio/logo_981ee04d.png"
                alt="Sakthi Auto Component Limited Logo"
                className="h-12 w-auto object-contain"
                referrerPolicy="no-referrer"
                onError={() => setLogoLoadError(true)}
              />
            ) : (
              <div className="flex items-center gap-3 h-12 px-1" aria-label="Sakthi Auto Component Limited Logo">
                <svg viewBox="0 0 36 36" className="w-9 h-9 shrink-0" aria-hidden="true">
                  <path
                    d="M18 4v26M10 9c0 6 3 9 8 9s8-3 8-9M10 9l-2 2M26 9l2 2M18 4l-2 3h4l-2-3zM14 30h8"
                    fill="none"
                    stroke="#F28C00"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="text-left leading-none">
                  <p className="text-sm font-extrabold tracking-[0.12em] text-[#121417]">SAKTHI</p>
                  <p className="text-xs font-bold tracking-[0.18em] text-[#5C6470] mt-1">AUTO</p>
                </div>
              </div>
            )}
          </div>

          <h1 className="text-white text-2xl sm:text-[28px] font-bold tracking-[0.14em] uppercase leading-8">
            SAKTHI AUTO
          </h1>
          <p className="text-[#F28C00] text-xs sm:text-[13px] leading-4 font-bold tracking-[0.2em] uppercase mt-2">
            COMPONENT LIMITED
          </p>
          <p className="text-neutral-400 text-xs leading-4 font-medium mt-2.5">
            Manufacturing Change Management System
          </p>

          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-[#F28C00] mt-6"
          />
        </div>
      </section>

      {/* Right Sign-In Canvas — Pure White Original Theme */}
      <section
        aria-label="Account Sign In"
        className="lg:w-1/2 w-full flex-1 flex flex-col items-center justify-center px-6 sm:px-12 py-10 bg-white overflow-y-auto"
      >
        <div className="w-full max-w-[440px]">
          <div className="mb-7">
            <h2 className="text-2xl font-bold tracking-tight text-[#111318] leading-8">
              Sign In
            </h2>
            <p className="text-[11px] leading-4 font-semibold tracking-[0.06em] uppercase text-[#5C6470] mt-1.5">
              ENTER YOUR E-MAIL ID OR USER ID
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="login-employee-id"
                className="block text-[11px] leading-4 font-bold tracking-[0.06em] uppercase text-[#111318] mb-2"
              >
                E-MAIL ID / USER ID
              </label>
              <div className="relative flex items-center">
                <User
                  aria-hidden="true"
                  className="w-4 h-4 text-[#98A2B3] absolute left-3.5 pointer-events-none"
                />
                <input
                  id="login-employee-id"
                  name="employeeId"
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="Enter E-mail ID or User ID"
                  autoComplete="username"
                  className="w-full h-11 pl-10 pr-4 text-[13.5px] text-[#111318] bg-white border border-[#D4D8E0] rounded-lg placeholder:text-[#98A2B3] hover:border-[#98A2B3] focus:outline-none focus:border-[#F28C00] focus:ring-2 focus:ring-[#F28C00]/15 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[11px] leading-4 font-bold tracking-[0.06em] uppercase text-[#111318] mb-2"
              >
                PASSWORD
              </label>
              <div className="relative flex items-center">
                <Lock
                  aria-hidden="true"
                  className="w-4 h-4 text-[#98A2B3] absolute left-3.5 pointer-events-none"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full h-11 pl-10 pr-11 text-[13.5px] text-[#111318] bg-white border border-[#D4D8E0] rounded-lg placeholder:text-[#98A2B3] hover:border-[#98A2B3] focus:outline-none focus:border-[#F28C00] focus:ring-2 focus:ring-[#F28C00]/15 transition-colors"
                />
                <AppTooltip content={showPassword ? 'Hide password' : 'Show password'} side="top">
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 w-8 h-8 rounded-md flex items-center justify-center text-[#6B7280] hover:text-[#111318] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </AppTooltip>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#F28C00] hover:bg-[#D97700] disabled:opacity-55 text-white text-xs font-bold tracking-[0.08em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{loading ? 'SIGNING IN...' : 'SIGN IN'}</span>
                <ArrowRight aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Database-Backed Role-Based Portal Access */}
          <div className="mt-7 pt-6 border-t border-[#E4E7EC]">
            <button
              type="button"
              aria-expanded={rolePanelOpen}
              onClick={() => setRolePanelOpen((open) => !open)}
              className="w-full py-1 flex items-center justify-between text-left text-[13px] leading-5 font-semibold text-[#111318] hover:text-[#D97700] transition-colors cursor-pointer"
            >
              <span>Role-Based Portal Access</span>
              {rolePanelOpen ? (
                <ChevronUp className="w-4 h-4 text-[#5C6470]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5C6470]" />
              )}
            </button>

            {rolePanelOpen && (
              <div className="mt-3 space-y-3">
                <p className="text-[11.5px] leading-4 text-[#5C6470]">
                  Select an account to sign in (Default password:{' '}
                  <span className="font-mono font-semibold text-[#111318]">password123</span>):
                </p>

                {accountsLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-14 rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] animate-pulse"
                      />
                    ))}
                  </div>
                ) : accountsError ? (
                  <div className="px-4 py-2.5 rounded-lg border border-red-200 bg-red-50 flex items-center justify-between gap-2">
                    <span className="text-xs text-red-700 font-medium">{accountsError}</span>
                    <button
                      type="button"
                      onClick={() => void loadPortalAccounts()}
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : portalAccounts.length === 0 ? (
                  <p className="text-xs text-[#5C6470] p-4 text-center border border-[#E4E7EC] rounded-lg bg-[#F8F9FB]">
                    No active portal accounts found.
                  </p>
                ) : (
                  <div
                    role="list"
                    aria-label="Database portal accounts"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-1"
                  >
                    {portalAccounts.map((acc) => {
                      const loginCode = acc.username || acc.employeeId;
                      const isSelected =
                        employeeId.trim().toLowerCase() === loginCode.toLowerCase();
                      const roleLabel = SHORT_ROLE_LABELS[acc.role] || acc.role;
                      const initiatorArea =
                        acc.role === 'EMPLOYEE' && acc.title
                          ? acc.title.replace(/^Initiator\s*[—-]\s*/i, '').trim()
                          : '';
                      const contextLabel = acc.companyCode
                        ? acc.companyCode
                        : acc.role === 'EMPLOYEE'
                          ? `${initiatorArea ? `${initiatorArea} · ` : ''}${getAllowedProcessLabel(acc)}`
                          : acc.role === 'CFT'
                            ? `${acc.facility === 'Foundry' ? 'Casting (Foundry)' : acc.facility === 'Machine Shop' ? 'Machining' : acc.facility} · CFT Reviewer`
                            : acc.department || acc.facility || '';

                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => handleSelectPortalAccount(acc)}
                          className={`w-full min-h-[56px] text-left px-3.5 py-2.5 rounded-lg border flex flex-col justify-center transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#F28C00] bg-[#FFF6EB]'
                              : 'border-[#E4E7EC] bg-white hover:border-[#F28C00]/70 hover:bg-[#FAFAFB]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs leading-4 font-bold text-[#111318] truncate">
                              {acc.role === 'EMPLOYEE' || acc.role === 'CFT'
                                ? `${roleLabel} · ${acc.name}`
                                : roleLabel}
                            </span>
                            <span className="text-[11px] leading-4 font-mono font-semibold text-[#F28C00] truncate max-w-[48%]">
                              {loginCode}
                            </span>
                          </div>
                          <p className="text-[11px] leading-4 text-[#5C6470] truncate mt-0.5">
                            {acc.role === 'EMPLOYEE' || acc.role === 'CFT'
                              ? contextLabel
                              : `${acc.name}${contextLabel ? ` · ${contextLabel}` : ''}`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
