import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type {
  ChangeAccessPermission,
  ChangeCategoryType,
  ChangeRequestRecord,
  CompanyRecord,
  FormIdentifier,
  UserAccount,
  UserRole,
} from '../frontend/src/types/pcms.ts';
import {
  applyCftMemberReview,
  applyWorkflowDecision,
  canAdvancePTRStage,
  canUserApproveFacilityTrack,
  canUserApproveStage,
  canUserEditStageForm,
  canUserRaiseChangeType,
  canUserRaiseFacilityScope,
  canUserReviewCftTrack,
  canUserSubmitStageForApproval,
  doesStageRequireCftMemberReview,
  generateChangeRequestNumber,
  getActiveRiskRows,
  getAllowedFacilityScopes,
  getDivisionCftMembersLabel,
  getEffectiveStagePhase,
  getPartCompanyIds,
  getPendingCftReviewTracks,
  getStageApproverLabel,
  getStageCftReviewProgress,
  getTrackCftMemberApprovals,
  hasUserApprovedCftEntries,
  normalizeChangeAccess,
  partBelongsToCompany,
  REQUIRED_CFT_MEMBER_APPROVALS,
  submitStageForApproval,
  syncInterconnectedFields,
  WORKFLOW_STAGE_ORDER,
} from '../frontend/src/utils/workflow.ts';
import {
  buildSeedDatabase,
  createBlankChangeRequest,
  type DatabaseSchema,
} from './previewSeedData.ts';
import {
  extractBearerToken,
  hashPassword,
  hasRequiredRole,
  normalizeUserRole,
  RBAC_ROLES,
  signJwtToken,
  verifyJwtToken,
  verifyPassword,
  type JwtPayload,
} from './utils/jwtRbac.ts';
import {
  sanitizeProfileUpdate,
  validateSelfPasswordChange,
} from './utils/profileValidation.ts';

interface AuthenticatedRequest extends express.Request {
  authUser?: JwtPayload;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sacl-db.json');

function loadDatabase(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = buildSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const initial = buildSeedDatabase();
    const companies =
      Array.isArray(parsed.companies) && parsed.companies.length > 0
        ? parsed.companies
        : initial.companies;
    const legacySeedUserIds = new Set([
      'u-emp',
      'u-hod',
      'u-hof',
      'u-cof',
      'u-cftl',
      'u-cft',
      'u-cft2',
      'u-ph',
      'u-cast-tooling',
      'u-cast-quality',
      'u-cast-production',
      'u-cast-maint',
      'u-cast-qafinish',
      'u-cast-coating',
      'u-mach-tooling',
      'u-mach-design',
      'u-mach-npd',
      'u-mach-qa',
      'u-mach-prod',
      'u-mach-maint',
      'u-gen-marketing',
      'u-gen-vae',
    ]);
    const existingUsers =
      Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : initial.users;
    const seenCompanyIds = new Set<string>();
    const users: UserAccount[] = [];
    for (const u of existingUsers) {
      if (legacySeedUserIds.has(u.id)) continue;
      if (u.companyId) {
        if (seenCompanyIds.has(u.companyId)) continue;
        seenCompanyIds.add(u.companyId);
      }
      const normalizedRole = normalizeUserRole(u.role);
      const matchedSeed = initial.users.find((su) => su.id === u.id);
      const legacyInitiatorPlaceholders = new Set([
        'Design & Tooling',
        'Quality control',
        'Molding',
        'Sand plant',
        'Melting',
        'Core making',
        'Maintenance',
        'Fettling (Finishing/Hardness/QA)',
        'Inspection (Visual/NDT)',
        'Coating',
        'Design',
        'Tooling',
        'NPD',
        'QA',
        'Production',
        'VAE (Quality system)',
      ]);
      const shouldRefreshInitiatorIdentity =
        Boolean(matchedSeed) &&
        u.id.startsWith('u-init-') &&
        legacyInitiatorPlaceholders.has((u.name || '').trim());
      users.push({
        ...(matchedSeed || {}),
        ...u,
        ...(shouldRefreshInitiatorIdentity && matchedSeed
          ? {
              name: matchedSeed.name,
              avatarInitials: matchedSeed.avatarInitials,
            }
          : {}),
        role: u.companyId ? ('COMPANY' as UserRole) : normalizedRole,
        changeAccess: normalizeChangeAccess(u.changeAccess),
      });
    }
    for (const seedUser of initial.users) {
      if (seedUser.companyId && seenCompanyIds.has(seedUser.companyId)) {
        continue;
      }
      if (
        !users.some(
          (u) =>
            u.id === seedUser.id ||
            u.employeeId.toUpperCase() === seedUser.employeeId.toUpperCase() ||
            (u.username &&
              seedUser.username &&
              u.username.toUpperCase() === seedUser.username.toUpperCase()),
        )
      ) {
        if (seedUser.companyId) {
          seenCompanyIds.add(seedUser.companyId);
        }
        users.push(seedUser);
      }
    }
    const rawParts =
      Array.isArray(parsed.parts) && parsed.parts.length > 0 ? parsed.parts : initial.parts;
    const parts = rawParts.map((pt) => {
      const cids = getPartCompanyIds(pt);
      return {
        ...pt,
        companyId: cids[0] ?? null,
        companyIds: cids,
      };
    });
    const DEFAULT_BOILERPLATE_REQ_IDS = new Set([
      'req-mfg-1',
      'req-mfg-2',
      'req-sys-1',
      'req-ins-1',
      'req-oth-1',
    ]);
    let migrated = false;
    const pcrfs = (Array.isArray(parsed.pcrfs) ? parsed.pcrfs : []).map((rec) => {
      const normalizedCurrentStage =
        (rec.currentStage as string) === 'INTERNAL_APPROVAL' ? 'TIMING_PLAN' : rec.currentStage;
      const syncedWorkflow = WORKFLOW_STAGE_ORDER.map((stage) => {
        const match = (rec.workflow || []).find((w) => w.key === stage.key);
        return (
          match || {
            key: stage.key,
            label: stage.label,
            formCode: stage.formCode,
            status:
              stage.key === normalizedCurrentStage ? ('IN_PROGRESS' as const) : ('PENDING' as const),
          }
        );
      });
      const feasibilityStep = syncedWorkflow.find((w) => w.key === 'FEASIBILITY');
      const reqs = Array.isArray(rec.form2?.requirements) ? rec.form2.requirements : [];
      const isUntouchedBoilerplate =
        reqs.length > 0 &&
        reqs.every((r) => DEFAULT_BOILERPLATE_REQ_IDS.has(r.id) && r.decision === 'Pending') &&
        feasibilityStep?.status !== 'COMPLETED' &&
        (rec.form2?.conclusion || 'PENDING') === 'PENDING';
      if (isUntouchedBoilerplate) {
        migrated = true;
      }
      return {
        ...rec,
        currentStage: normalizedCurrentStage,
        workflow: syncedWorkflow,
        form2: isUntouchedBoilerplate
          ? {
              ...rec.form2,
              requirements: [],
            }
          : rec.form2,
      };
    });

    for (const seedPcrf of initial.pcrfs) {
      if (!pcrfs.some((p) => p.id === seedPcrf.id)) {
        pcrfs.push(seedPcrf);
        migrated = true;
      }
    }

    const notifications = Array.isArray(parsed.notifications) ? [...parsed.notifications] : [];
    for (const seedNotif of initial.notifications) {
      if (!notifications.some((n) => n.id === seedNotif.id)) {
        notifications.push(seedNotif);
        migrated = true;
      }
    }

    const auditLogs = Array.isArray(parsed.auditLogs) ? [...parsed.auditLogs] : [];
    for (const seedLog of initial.auditLogs) {
      if (!auditLogs.some((a) => a.id === seedLog.id)) {
        auditLogs.push(seedLog);
        migrated = true;
      }
    }

    const legacyDeptIds = new Set(['dept-msh', 'dept-fnd', 'dept-qa', 'dept-npd', 'dept-tlg', 'dept-tool', 'dept-prod']);
    const existingDepts = Array.isArray(parsed.departments) ? parsed.departments : [];
    const hasLegacyDepts = existingDepts.some((d) => legacyDeptIds.has(d.id));
    const result: DatabaseSchema = {
      companies,
      users,
      reviewers: initial.reviewers,
      departments:
        existingDepts.length > 0 && !hasLegacyDepts ? existingDepts : initial.departments,
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      parts,
      pcrfs,
      notifications,
      auditLogs,
    };
    if (migrated) {
      fs.writeFileSync(DB_FILE, JSON.stringify(result, null, 2), 'utf-8');
    }
    return result;
  } catch {
    const initial = buildSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function sanitizePartForCompany(
  part: DatabaseSchema['parts'][number],
  companyId: string,
  companyName?: string,
): DatabaseSchema['parts'][number] {
  return {
    ...part,
    companyId,
    companyIds: [companyId],
    customer: companyName || part.customer,
  };
}

function resolvePartCompanyIds(
  body: { companyId?: string | null; companyIds?: string[] },
  companies: CompanyRecord[],
): string[] {
  const validIds = new Set(companies.map((c) => c.id));
  const collected = new Set<string>();
  if (Array.isArray(body.companyIds)) {
    for (const id of body.companyIds) {
      if (typeof id === 'string' && validIds.has(id.trim())) {
        collected.add(id.trim());
      }
    }
  }
  if (typeof body.companyId === 'string' && validIds.has(body.companyId.trim())) {
    collected.add(body.companyId.trim());
  }
  return Array.from(collected);
}

function saveDatabase(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function enrichUser(user: UserAccount, companies: CompanyRecord[]): Omit<UserAccount, 'password'> {
  const { password: _removed, ...rest } = user;
  const linkedCompany = rest.companyId
    ? companies.find((c) => c.id === rest.companyId)
    : undefined;
  return {
    ...rest,
    changeAccess: normalizeChangeAccess(rest.changeAccess),
    companyId: linkedCompany?.id ?? rest.companyId ?? null,
    companyCode: linkedCompany?.code ?? rest.companyCode ?? null,
    companyName: linkedCompany
      ? `${linkedCompany.name} (${linkedCompany.unitName})`
      : rest.companyName ?? null,
  };
}

function mapFacilityFromCompany(
  facilityType?: CompanyRecord['facilityType'],
): UserAccount['facility'] {
  if (facilityType === 'Foundry') return 'Foundry';
  if (facilityType === 'Corporate') return 'Corporate';
  return 'Machine Shop';
}

function requireJwtAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: 'Authentication token is required. Please sign in.' });
    return;
  }
  const verified = verifyJwtToken(token);
  if (!verified.valid) {
    res.status(401).json({ error: verified.error });
    return;
  }
  req.authUser = verified.payload;
  next();
}

function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    if (!hasRequiredRole(req.authUser.role, allowedRoles)) {
      res.status(403).json({
        error: `Access denied. Role ${req.authUser.role} is not authorized for this action.`,
      });
      return;
    }
    next();
  };
}

function createCompanyAccountInDb(
  db: DatabaseSchema,
  company: CompanyRecord | null,
  payload: {
    username?: string;
    employeeId?: string;
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    changeAccess?: ChangeAccessPermission;
    department?: string;
    title?: string;
    facility?: UserAccount['facility'];
  },
): { ok: true; user: UserAccount } | { ok: false; error: string } {
  const rawLogin = (payload.username || payload.employeeId || '').trim();
  const fullName = (payload.name || '').trim();
  const rawPassword = (payload.password || '').trim();

  if (!rawLogin || !fullName) {
    return { ok: false, error: 'Username / Employee ID and Full Name are required.' };
  }
  if (!rawPassword || rawPassword.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters long.' };
  }

  if (company && db.users.some((u) => u.companyId === company.id)) {
    return {
      ok: false,
      error: `Only one login account is permitted per company (${company.code}).`,
    };
  }

  const normalizedLogin = rawLogin.toUpperCase();
  const normalizedEmail = (payload.email || '').trim().toUpperCase();
  const duplicate = db.users.some(
    (u) =>
      u.employeeId.toUpperCase() === normalizedLogin ||
      (u.username && u.username.toUpperCase() === normalizedLogin) ||
      (normalizedEmail && u.email && u.email.toUpperCase() === normalizedEmail),
  );
  if (duplicate) {
    return { ok: false, error: `Username / E-mail ID "${rawLogin}" is already registered.` };
  }

  const validRoles = RBAC_ROLES.ALL_AUTHENTICATED;
  // Strictly enforce JWT role 'COMPANY' for every user attached to a customer company
  const normalizedPayloadRole = payload.role ? normalizeUserRole(payload.role) : null;
  const role: UserRole = company
    ? 'COMPANY'
    : normalizedPayloadRole && validRoles.includes(normalizedPayloadRole) && normalizedPayloadRole !== 'COMPANY'
    ? normalizedPayloadRole
    : 'EMPLOYEE';

  const newUser: UserAccount = {
    id: `u-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    employeeId: normalizedLogin,
    username: rawLogin,
    name: fullName,
    email:
      payload.email?.trim() ||
      (rawLogin.includes('@')
        ? rawLogin.toLowerCase()
        : `${rawLogin.toLowerCase().replace(/[^a-z0-9._-]/g, '')}@sakthiauto.com`),
    role,
    changeAccess: normalizeChangeAccess(payload.changeAccess),
    department: payload.department?.trim() || (company ? company.unitName : 'Casting Process'),
    title: payload.title?.trim() || (company ? `${company.code} Company Login` : 'Process Owner'),
    facility: payload.facility || mapFacilityFromCompany(company?.facilityType),
    companyId: company?.id ?? null,
    companyCode: company?.code ?? null,
    companyName: company ? `${company.name} (${company.unitName})` : null,
    active: true,
    password: hashPassword(rawPassword),
  };

  db.users.push(newUser);
  return { ok: true, user: newUser };
}

function handleSaveForm(
  req: AuthenticatedRequest,
  res: express.Response,
  formKey: FormIdentifier,
) {
  const db = loadDatabase();
  const idx = db.pcrfs.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Change request not found.' });
    return;
  }

  const existing = db.pcrfs[idx];
  if (req.authUser?.role === 'COMPANY') {
    if (!req.authUser.companyId || existing.companyId !== req.authUser.companyId) {
      res.status(403).json({ error: 'Access denied to another company change request.' });
      return;
    }
  }
  if (
    req.authUser &&
    !canUserEditStageForm(
      {
        role: req.authUser.role,
        employeeId: req.authUser.employeeId,
        name: req.authUser.name,
        companyId: req.authUser.companyId,
      },
      existing,
      formKey,
    )
  ) {
    res.status(403).json({
      error:
        req.authUser.role === 'EMPLOYEE'
          ? 'Only the initiating owner can edit this stage form while it is in form-entry phase.'
          : 'Only the initiating owner or an administrator can edit form contents.',
    });
    return;
  }

  const { data } = req.body as {
    data: ChangeRequestRecord[FormIdentifier];
  };

  if (formKey === 'form6') {
    const ptrData = data as ChangeRequestRecord['form6'];
    const ptr2Attempted =
      ptrData.ptr2.productionRunDate !== '' || ptrData.ptr2.sampleStatus !== 'Pending';
    if (ptr2Attempted) {
      const gate2 = canAdvancePTRStage(ptrData, 'ptr2');
      if (!gate2.allowed) {
        res.status(400).json({ error: gate2.reason });
        return;
      }
    }
    const ptr3Attempted =
      ptrData.ptr3.productionRunDate !== '' || ptrData.ptr3.sampleStatus !== 'Pending';
    if (ptr3Attempted) {
      const gate3 = canAdvancePTRStage(ptrData, 'ptr3');
      if (!gate3.allowed) {
        res.status(400).json({ error: gate3.reason });
        return;
      }
    }
  }

  if (formKey === 'form3') {
    const form3Data = data as ChangeRequestRecord['form3'];
    const activeRows = getActiveRiskRows(form3Data?.riskRows);
    const missingRiskRow = activeRows.find(
      (r) => r.riskLevel !== 'HIGH' && r.riskLevel !== 'MEDIUM' && r.riskLevel !== 'LOW',
    );
    if (missingRiskRow) {
      res.status(400).json({
        error: `Please select a risk level (HIGH, MEDIUM, or LOW) for "${missingRiskRow.riskPoint}".`,
      });
      return;
    }
  }

  const actorName = req.authUser?.name || 'System User';
  const actorRole = req.authUser?.role || 'CFT';

  const normalizedData =
    formKey === 'form3'
      ? ({
          ...(data as ChangeRequestRecord['form3']),
          riskRows: getActiveRiskRows((data as ChangeRequestRecord['form3']).riskRows),
        } as ChangeRequestRecord[FormIdentifier])
      : data;

  let updated: ChangeRequestRecord = {
    ...existing,
    [formKey]: normalizedData,
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  if (formKey === 'form1') {
    updated = syncInterconnectedFields(updated);
  }

  updated.activityHistory = [
    {
      id: `hist-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorName,
      actorRole,
      action: `Updated ${formKey.toUpperCase()} data`,
      stage: existing.currentStage,
    },
    ...updated.activityHistory,
  ];

  db.pcrfs[idx] = updated;
  saveDatabase(db);
  res.json({ pcrf: updated });
}

async function startServer() {
  delete process.env.REACT_APP_API_URL;
  delete process.env.VITE_API_URL;

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sakthi-auto-pcms', auth: 'JWT-HS256-RBAC' });
  });

  // Public Database Accounts Directory for Role-Based Portal Access on Login Screen
  // Returns strictly safe display metadata (never passwords/hashes) directly from live DB
  app.get('/api/auth/portal-accounts', (_req, res) => {
    const db = loadDatabase();
    const roleOrder: Record<UserRole, number> = {
      EMPLOYEE: 1,
      HOD: 2,
      HOF: 3,
      COF: 4,
      CFT_LEADER: 5,
      CFT: 6,
      PLANT_HEAD: 7,
      ADMIN: 8,
      COMPANY: 9,
    };

    const accounts = db.users
      .filter((u) => u.active)
      .sort((a, b) => {
        const rankDiff = (roleOrder[a.role] ?? 99) - (roleOrder[b.role] ?? 99);
        if (rankDiff !== 0) return rankDiff;
        return (a.username || a.employeeId).localeCompare(b.username || b.employeeId);
      })
      .map((u) => {
        const company = u.companyId ? db.companies.find((c) => c.id === u.companyId) : null;
        const manager = u.reportsToUserId
          ? db.users.find((m) => m.id === u.reportsToUserId)
          : null;
        return {
          id: u.id,
          employeeId: u.employeeId,
          username: u.username || u.employeeId,
          email: u.email,
          name: u.name,
          role: u.role,
          changeAccess: normalizeChangeAccess(u.changeAccess),
          title: u.title,
          department: u.department,
          facility: u.facility,
          companyCode: company?.code ?? u.companyCode ?? null,
          reportsToUserId: u.reportsToUserId ?? null,
          reportsToName: manager?.name ?? u.reportsToName ?? null,
        };
      });

    res.json({ accounts });
  });

  // Public Authentication: Login by E-mail ID, Username, or Employee ID + Password -> HS256 JWT
  app.post('/api/auth/login', (req, res) => {
    const { employeeId, username, password } = req.body as {
      employeeId?: string;
      username?: string;
      password?: string;
    };
    const identifier = (employeeId || username || '').trim();
    if (!identifier || !password) {
      res.status(400).json({
        error: 'Enter User ID and password.',
      });
      return;
    }

    const db = loadDatabase();
    const normalized = identifier.toUpperCase();
    const user = db.users.find(
      (u) =>
        u.active &&
        (u.employeeId.toUpperCase() === normalized ||
          (u.username && u.username.toUpperCase() === normalized) ||
          (u.email && u.email.toUpperCase() === normalized)),
    );

    if (!user) {
      res.status(401).json({
        error: 'Account not found.',
      });
      return;
    }

    if (!verifyPassword(password, user.password)) {
      res.status(401).json({
        error: 'Incorrect password.',
      });
      return;
    }

    const safeUser = enrichUser(user, db.companies);
    const token = signJwtToken(safeUser);
    res.json({ user: safeUser, token });
  });

  // Validate active JWT session & return fresh user + role + company context
  app.get('/api/auth/me', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const found = db.users.find((u) => u.id === req.authUser?.id && u.active);
    if (!found) {
      res.status(401).json({ error: 'Account no longer active. Please sign in again.' });
      return;
    }
    res.json({ user: enrichUser(found, db.companies), claims: req.authUser });
  });

  // Self-service Profile Customization: Any authenticated user can update ONLY their own profile fields
  app.put('/api/auth/profile', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.users.findIndex((u) => u.id === req.authUser?.id && u.active);
    if (idx === -1) {
      res.status(404).json({ error: 'Active user profile not found.' });
      return;
    }

    const existing = db.users[idx];
    const validated = sanitizeProfileUpdate(existing, (req.body || {}) as Record<string, unknown>);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated: UserAccount = {
      ...existing,
      ...validated.fields,
      updatedAt: nowIso,
    };

    db.users[idx] = updated;
    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: nowIso,
      actorId: updated.employeeId,
      actorName: updated.name,
      actorRole: updated.role,
      entityType: 'UserProfile',
      entityId: updated.employeeId,
      action: 'UPDATED_OWN_PROFILE',
      details: `${updated.name} (${updated.employeeId}) updated personal profile details.`,
    });

    saveDatabase(db);
    const safeUser = enrichUser(updated, db.companies);
    const freshToken = signJwtToken(safeUser);
    res.json({ user: safeUser, token: freshToken });
  });

  // Password Change: Restricted strictly to System Administrators (ADMIN role)
  app.put('/api/auth/password', requireJwtAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.users.findIndex((u) => u.id === req.authUser?.id && u.active);
    if (idx === -1) {
      res.status(404).json({ error: 'Active user account not found.' });
      return;
    }

    const { currentPassword, newPassword } = (req.body || {}) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const check = validateSelfPasswordChange({ currentPassword, newPassword });
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    const existing = db.users[idx];
    if (!verifyPassword(check.currentPassword, existing.password)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.users[idx] = {
      ...existing,
      password: hashPassword(check.newPassword),
      updatedAt: nowIso,
    };

    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: nowIso,
      actorId: existing.employeeId,
      actorName: existing.name,
      actorRole: existing.role,
      entityType: 'UserProfile',
      entityId: existing.employeeId,
      action: 'CHANGED_OWN_PASSWORD',
      details: `${existing.name} (${existing.employeeId}) changed their account password.`,
    });

    saveDatabase(db);
    res.json({ ok: true, user: enrichUser(db.users[idx], db.companies) });
  });

  // Users CRUD — Admin sees all users; COMPANY sees ONLY users belonging to their own company
  app.get(
    '/api/users',
    requireJwtAuth,
    requireRoles('ADMIN', 'COMPANY'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const filteredUsers =
        req.authUser?.role === 'ADMIN'
          ? db.users
          : db.users.filter(
              (u) => Boolean(req.authUser?.companyId) && u.companyId === req.authUser?.companyId,
            );
      const safeUsers = filteredUsers.map((u) => enrichUser(u, db.companies));
      res.json({ users: safeUsers });
    },
  );

  app.post('/api/users', requireJwtAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const payload = req.body as {
      username?: string;
      employeeId?: string;
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      changeAccess?: ChangeAccessPermission;
      department?: string;
      title?: string;
      facility?: UserAccount['facility'];
      companyId?: string | null;
    };

    const company = payload.companyId
      ? db.companies.find((c) => c.id === payload.companyId) || null
      : null;

    if (company && db.users.some((u) => u.companyId === company.id)) {
      res.status(409).json({
        error: `Only one login account is permitted per company (${company.code}).`,
      });
      return;
    }

    const result = createCompanyAccountInDb(db, company, {
      ...payload,
      password: payload.password || 'password123',
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: req.authUser?.employeeId || 'ADMIN',
      actorName: req.authUser?.name || 'Administrator',
      actorRole: req.authUser?.role || 'ADMIN',
      entityType: 'User',
      entityId: result.user.employeeId,
      action: 'CREATED_USER_ACCOUNT',
      details: `Created ${result.user.role} account "${result.user.username || result.user.employeeId}"${
        company ? ` for ${company.code} (${company.name})` : ''
      }.`,
    });

    saveDatabase(db);
    res.status(201).json({ user: enrichUser(result.user, db.companies) });
  });

  // Admin: Update existing user details (name, email, role, department, title, facility, active, companyId)
  app.put('/api/users/:id', requireJwtAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const existing = db.users[idx];
    const body = req.body as Partial<UserAccount>;

    if (body.role && !RBAC_ROLES.ALL_AUTHENTICATED.includes(body.role)) {
      res.status(400).json({ error: `Invalid role "${body.role}".` });
      return;
    }

    // Prevent admin from deactivating or demoting themselves
    if (existing.id === req.authUser?.id) {
      if (body.active === false) {
        res.status(400).json({ error: 'You cannot deactivate your own active Administrator account.' });
        return;
      }
      if (body.role && body.role !== 'ADMIN') {
        res.status(400).json({ error: 'You cannot remove Administrator role from your own account.' });
        return;
      }
    }

    const nextCompanyId =
      body.companyId !== undefined ? body.companyId || null : existing.companyId ?? null;
    const linkedCompany = nextCompanyId
      ? db.companies.find((c) => c.id === nextCompanyId) || null
      : null;

    if (
      linkedCompany &&
      db.users.some((u) => u.id !== existing.id && u.companyId === linkedCompany.id)
    ) {
      res.status(409).json({
        error: `Only one login account is permitted per company (${linkedCompany.code}).`,
      });
      return;
    }

    // Users attached to a customer company strictly hold JWT role 'COMPANY'
    const resolvedRole: UserRole = linkedCompany
      ? 'COMPANY'
      : body.role
      ? normalizeUserRole(body.role)
      : existing.role;

    const updated: UserAccount = {
      ...existing,
      name: body.name !== undefined && body.name.trim() ? body.name.trim() : existing.name,
      email: body.email !== undefined ? body.email.trim() : existing.email,
      role: resolvedRole,
      changeAccess:
        body.changeAccess !== undefined
          ? normalizeChangeAccess(body.changeAccess)
          : normalizeChangeAccess(existing.changeAccess),
      department:
        body.department !== undefined && body.department.trim()
          ? body.department.trim()
          : existing.department,
      title: body.title !== undefined && body.title.trim() ? body.title.trim() : existing.title,
      facility: body.facility || existing.facility,
      active: typeof body.active === 'boolean' ? body.active : existing.active,
      companyId: nextCompanyId,
      companyCode: linkedCompany?.code ?? null,
      companyName: linkedCompany ? `${linkedCompany.name} (${linkedCompany.unitName})` : null,
    };

    db.users[idx] = updated;
    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: req.authUser?.employeeId || 'ADMIN',
      actorName: req.authUser?.name || 'Administrator',
      actorRole: req.authUser?.role || 'ADMIN',
      entityType: 'User',
      entityId: updated.employeeId,
      action: 'UPDATED_USER_ACCOUNT',
      details: `Updated account "${updated.username || updated.employeeId}" (${updated.role}, active=${updated.active}).`,
    });

    saveDatabase(db);
    res.json({ user: enrichUser(updated, db.companies) });
  });

  // Admin: Change user password (re-hashed via scrypt)
  app.put(
    '/api/users/:id/password',
    requireJwtAuth,
    requireRoles('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.users.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      const { password } = req.body as { password?: string };
      const cleanPassword = (password || '').trim();
      if (cleanPassword.length < 4) {
        res.status(400).json({ error: 'New password must be at least 4 characters long.' });
        return;
      }

      db.users[idx] = {
        ...db.users[idx],
        password: hashPassword(cleanPassword),
      };

      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'ADMIN',
        actorName: req.authUser?.name || 'Administrator',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'User',
        entityId: db.users[idx].employeeId,
        action: 'CHANGED_USER_PASSWORD',
        details: `Administrator updated password for account "${db.users[idx].username || db.users[idx].employeeId}".`,
      });

      saveDatabase(db);
      res.json({ ok: true, user: enrichUser(db.users[idx], db.companies) });
    },
  );

  // Admin: Delete user account (blocks self-deletion)
  app.delete(
    '/api/users/:id',
    requireJwtAuth,
    requireRoles('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.users.findIndex((u) => u.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      if (db.users[idx].id === req.authUser?.id) {
        res.status(400).json({ error: 'You cannot delete your own currently signed-in account.' });
        return;
      }

      const [removed] = db.users.splice(idx, 1);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'ADMIN',
        actorName: req.authUser?.name || 'Administrator',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'User',
        entityId: removed.employeeId,
        action: 'DELETED_USER_ACCOUNT',
        details: `Deleted account "${removed.username || removed.employeeId}" (${removed.name}, ${removed.role}).`,
      });

      saveDatabase(db);
      res.json({ ok: true, deletedId: removed.id });
    },
  );

  // Companies CRUD — COMPANY users strictly see ONLY their own company; Mutations ADMIN JWT only
  app.get('/api/companies', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const ownCompany = req.authUser.companyId
        ? db.companies.filter((c) => c.id === req.authUser!.companyId)
        : [];
      res.json({ companies: ownCompany });
      return;
    }
    res.json({ companies: db.companies });
  });

  app.post('/api/companies', requireJwtAuth, requireRoles('ADMIN'), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<CompanyRecord> & {
      initialAccount?: {
        username?: string;
        name?: string;
        email?: string;
        password?: string;
        role?: UserRole;
        department?: string;
      };
    };

    if (!body.code?.trim() || !body.name?.trim() || !body.location?.trim()) {
      res.status(400).json({ error: 'Company Code, Name, and Location are required.' });
      return;
    }
    const normalizedCode = body.code.trim().toUpperCase();
    if (db.companies.some((c) => c.code.toUpperCase() === normalizedCode)) {
      res.status(400).json({ error: `Company code ${normalizedCode} already exists.` });
      return;
    }

    // Company Login Account is required when a new company is added
    const login = (body.initialAccount?.username || '').trim().toUpperCase();
    const holderName = (body.initialAccount?.name || '').trim();
    const cleanPassword = (body.initialAccount?.password || '').trim();

    if (!login || !holderName || !cleanPassword) {
      res.status(400).json({
        error: 'Company Login Username, Account Holder Name, and Password are required when adding a company.',
      });
      return;
    }
    if (cleanPassword.length < 4) {
      res.status(400).json({
        error: 'Company Login password must be at least 4 characters.',
      });
      return;
    }
    if (
      db.users.some(
        (u) =>
          u.employeeId.toUpperCase() === login ||
          (u.username && u.username.toUpperCase() === login),
      )
    ) {
      res.status(400).json({
        error: `Username "${body.initialAccount?.username}" is already registered.`,
      });
      return;
    }

    const created: CompanyRecord = {
      id: `comp-${Date.now()}`,
      code: normalizedCode,
      name: body.name.trim(),
      unitName: body.unitName?.trim() || 'Machine Shop Unit',
      facilityType: body.facilityType || 'Machine Shop',
      location: body.location.trim(),
      gstOrRegNo: body.gstOrRegNo?.trim() || '',
      contactEmail: body.contactEmail?.trim() || '',
      active: true,
    };
    db.companies.unshift(created);

    let createdAccount: Omit<UserAccount, 'password'> | null = null;
    if (body.initialAccount) {
      const accRes = createCompanyAccountInDb(db, created, {
        ...body.initialAccount,
        role: 'COMPANY',
      });
      if (accRes.ok) {
        createdAccount = enrichUser(accRes.user, db.companies);
      }
    }

    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: req.authUser?.employeeId || 'ADMIN',
      actorName: req.authUser?.name || 'Administrator',
      actorRole: req.authUser?.role || 'ADMIN',
      entityType: 'Company',
      entityId: created.code,
      action: 'ADDED_COMPANY',
      details: `Added company ${created.name} (${created.unitName}) at ${created.location}${
        createdAccount
          ? ` with company login account "${createdAccount.username || createdAccount.employeeId}" (${createdAccount.role})`
          : ''
      }.`,
    });

    saveDatabase(db);
    res.status(201).json({ company: created, account: createdAccount });
  });

  app.put('/api/companies/:id', requireJwtAuth, requireRoles('ADMIN'), (req, res) => {
    const db = loadDatabase();
    const idx = db.companies.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }
    db.companies[idx] = { ...db.companies[idx], ...(req.body as Partial<CompanyRecord>) };
    saveDatabase(db);
    res.json({ company: db.companies[idx] });
  });

  // Create an individual login account directly for a specific company (Admin OR that Company's Login)
  // Always enforces JWT role 'COMPANY' for customer company accounts
  app.post(
    '/api/companies/:id/accounts',
    requireJwtAuth,
    requireRoles('ADMIN', 'COMPANY'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const company = db.companies.find((c) => c.id === req.params.id);
      if (!company) {
        res.status(404).json({ error: 'Company not found.' });
        return;
      }

      if (req.authUser?.role === 'COMPANY' && req.authUser.companyId !== company.id) {
        res.status(403).json({
          error: 'You can only manage the login account for your own company.',
        });
        return;
      }

      if (db.users.some((u) => u.companyId === company.id)) {
        res.status(409).json({
          error: `Only one login account is permitted per company (${company.code}).`,
        });
        return;
      }

      const incomingBody = req.body as {
        username?: string;
        name?: string;
        email?: string;
        password?: string;
        role?: UserRole;
        department?: string;
        title?: string;
      };

      const accRes = createCompanyAccountInDb(db, company, {
        ...incomingBody,
        role: 'COMPANY',
      });
      if (!accRes.ok) {
        res.status(400).json({ error: accRes.error });
        return;
      }

      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'ADMIN',
        actorName: req.authUser?.name || 'Administrator',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'CompanyAccount',
        entityId: accRes.user.employeeId,
        action: 'CREATED_COMPANY_ACCOUNT',
        details: `Provisioned COMPANY account "${accRes.user.username || accRes.user.employeeId}" for ${company.code} — ${company.name}.`,
      });

      saveDatabase(db);
      res.status(201).json({ user: enrichUser(accRes.user, db.companies) });
    },
  );

  // Master Data & Domain Endpoints (Authenticated JWT required; strictly tenant-scoped for COMPANY)
  app.get('/api/master-data', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const cid = req.authUser.companyId;
      const ownCompany = cid ? db.companies.find((c) => c.id === cid) : undefined;
      const ownParts = cid
        ? db.parts
            .filter((pt) => partBelongsToCompany(pt, cid))
            .map((pt) => sanitizePartForCompany(pt, cid, ownCompany?.name))
        : [];
      res.json({
        companies: ownCompany ? [ownCompany] : [],
        departments: [],
        customers: [],
        parts: ownParts,
        reviewers: [],
      });
      return;
    }
    res.json({
      companies: db.companies,
      departments: db.departments,
      customers: db.customers,
      parts: db.parts,
      reviewers: req.authUser?.role === 'ADMIN' ? db.reviewers : [],
    });
  });

  app.get('/api/departments', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role === 'COMPANY') {
      res.json({ departments: [] });
      return;
    }
    const db = loadDatabase();
    res.json({ departments: db.departments });
  });

  app.post(
    '/api/departments',
    requireJwtAuth,
    requireRoles('ADMIN', 'COF', 'PLANT_HEAD'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { code, name, facility, hodName, memberCount } = req.body as {
        code?: string;
        name?: string;
        facility?: 'Foundry' | 'Machine Shop' | 'Quality' | 'Corporate';
        hodName?: string;
        memberCount?: number;
      };
      if (!code?.trim() || !name?.trim()) {
        res.status(400).json({ error: 'Department Code and Name are required.' });
        return;
      }
      const normCode = code.trim().toUpperCase();
      if (db.departments.some((d) => d.code.toUpperCase() === normCode)) {
        res.status(409).json({ error: `Department code ${normCode} already exists.` });
        return;
      }
      const department = {
        id: `dept-${Date.now()}`,
        code: normCode,
        name: name.trim(),
        facility: facility || 'Machine Shop',
        hodName: hodName?.trim() || '',
        memberCount: Number(memberCount) || 1,
      };
      db.departments.push(department);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'Department',
        entityId: department.code,
        action: 'DEPARTMENT_CREATED',
        details: `Added department ${department.code} — ${department.name}.`,
      });
      saveDatabase(db);
      res.status(201).json({ department });
    },
  );

  app.get('/api/customers', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const own = req.authUser.companyId
        ? db.customers.filter((c) => c.companyId === req.authUser!.companyId)
        : [];
      res.json({ customers: own });
      return;
    }
    res.json({ customers: db.customers });
  });

  app.post(
    '/api/customers',
    requireJwtAuth,
    requireRoles('ADMIN', 'CFT_LEADER', 'COF'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { companyId, code, name, location, contactPerson } = req.body as {
        companyId?: string | null;
        code?: string;
        name?: string;
        location?: string;
        contactPerson?: string;
      };
      if (!code?.trim() || !name?.trim()) {
        res.status(400).json({ error: 'Customer Code and Name are required.' });
        return;
      }
      const normCode = code.trim().toUpperCase();
      if (db.customers.some((c) => c.code.toUpperCase() === normCode)) {
        res.status(409).json({ error: `Customer code ${normCode} already exists.` });
        return;
      }

      const customer = {
        id: `cust-${Date.now()}`,
        companyId: companyId || null,
        code: normCode,
        name: name.trim(),
        location: location?.trim() || '',
        contactPerson: contactPerson?.trim() || '',
      };
      db.customers.push(customer);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'Customer',
        entityId: customer.code,
        action: 'CUSTOMER_CREATED',
        details: `Added OEM customer ${customer.code} — ${customer.name}.`,
      });
      saveDatabase(db);
      res.status(201).json({ customer });
    },
  );

  app.delete(
    '/api/customers/:id',
    requireJwtAuth,
    requireRoles('ADMIN', 'CFT_LEADER', 'COF'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.customers.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Customer record not found.' });
        return;
      }
      const [removed] = db.customers.splice(idx, 1);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'Customer',
        entityId: removed.code,
        action: 'CUSTOMER_DELETED',
        details: `Deleted customer ${removed.code} — ${removed.name}.`,
      });
      saveDatabase(db);
      res.json({ ok: true, deletedId: removed.id });
    },
  );

  app.get('/api/parts', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const cid = req.authUser.companyId;
      const ownCompany = cid ? db.companies.find((c) => c.id === cid) : undefined;
      const ownParts = cid
        ? db.parts
            .filter((pt) => partBelongsToCompany(pt, cid))
            .map((pt) => sanitizePartForCompany(pt, cid, ownCompany?.name))
        : [];
      res.json({ parts: ownParts });
      return;
    }
    res.json({ parts: db.parts });
  });

  app.post(
    '/api/parts',
    requireJwtAuth,
    requireRoles('ADMIN', 'COMPANY', 'CFT_LEADER', 'COF'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const {
        companyId,
        companyIds,
        partNumber,
        partName,
        customer,
        facility,
        currentRevision,
        drawingNumber,
        materialGrade,
        processType,
        specifications,
      } = req.body as {
        companyId?: string | null;
        companyIds?: string[];
        partNumber?: string;
        partName?: string;
        customer?: string;
        facility?: 'Foundry' | 'Machine Shop' | 'Foundry & Machine Shop';
        currentRevision?: string;
        drawingNumber?: string;
        materialGrade?: string;
        processType?: string;
        specifications?: string;
      };
      if (!partNumber?.trim() || !partName?.trim()) {
        res.status(400).json({ error: 'Part Number and Part Name are required.' });
        return;
      }
      const normNo = partNumber.trim().toUpperCase();
      if (db.parts.some((p) => p.partNumber.toUpperCase() === normNo)) {
        res.status(409).json({ error: `Part Number ${normNo} already exists.` });
        return;
      }

      let resolvedCompanyIds: string[] = [];
      if (req.authUser?.role === 'COMPANY') {
        if (!req.authUser.companyId) {
          res.status(403).json({ error: 'Your company account is not linked to a customer company.' });
          return;
        }
        resolvedCompanyIds = [req.authUser.companyId];
      } else {
        resolvedCompanyIds = resolvePartCompanyIds({ companyId, companyIds }, db.companies);
      }

      const linkedCompanies = resolvedCompanyIds
        .map((cid) => db.companies.find((c) => c.id === cid))
        .filter((c): c is CompanyRecord => Boolean(c));
      const primaryCompany = linkedCompanies[0] || null;
      const derivedCustomerNames = linkedCompanies.map((c) => c.name).join(', ');

      const part = {
        id: `part-${Date.now()}`,
        companyId: primaryCompany?.id ?? null,
        companyIds: linkedCompanies.map((c) => c.id),
        partNumber: normNo,
        partName: partName.trim(),
        customer:
          req.authUser?.role === 'COMPANY'
            ? primaryCompany?.name || ''
            : customer?.trim() || derivedCustomerNames,
        facility: facility || 'Machine Shop',
        currentRevision: currentRevision?.trim() || 'Rev 01',
        drawingNumber: drawingNumber?.trim() || '',
        materialGrade: materialGrade?.trim() || '',
        processType: processType?.trim() || '',
        specifications: specifications?.trim() || '',
      };
      db.parts.push(part);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'PartMaster',
        entityId: part.partNumber,
        action: 'PART_CREATED',
        details: `Added manufactured part ${part.partNumber} — ${part.partName}${
          linkedCompanies.length > 0
            ? ` for ${linkedCompanies.map((c) => c.code).join(', ')}`
            : ''
        }.`,
      });
      saveDatabase(db);
      res.status(201).json({
        part:
          req.authUser?.role === 'COMPANY' && req.authUser.companyId
            ? sanitizePartForCompany(part, req.authUser.companyId, primaryCompany?.name)
            : part,
      });
    },
  );

  app.put(
    '/api/parts/:id',
    requireJwtAuth,
    requireRoles('ADMIN', 'COMPANY', 'CFT_LEADER', 'COF'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.parts.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Part record not found.' });
        return;
      }
      const existingPart = db.parts[idx];
      const existingCompanyIds = getPartCompanyIds(existingPart);

      if (req.authUser?.role === 'COMPANY') {
        const cid = req.authUser.companyId;
        const exclusivelyOwned =
          Boolean(cid) && existingCompanyIds.length === 1 && existingCompanyIds[0] === cid;
        if (!exclusivelyOwned) {
          res.status(403).json({
            error: 'You can only update manufactured parts exclusively assigned to your company.',
          });
          return;
        }
      }

      const body = req.body as Partial<DatabaseSchema['parts'][number]>;
      const nextPartNumber = body.partNumber?.trim()
        ? body.partNumber.trim().toUpperCase()
        : existingPart.partNumber;

      if (
        nextPartNumber !== existingPart.partNumber &&
        db.parts.some((p) => p.id !== req.params.id && p.partNumber.toUpperCase() === nextPartNumber)
      ) {
        res.status(409).json({ error: `Part Number ${nextPartNumber} already exists.` });
        return;
      }

      let nextCompanyIds = existingCompanyIds;
      if (req.authUser?.role !== 'COMPANY' && (body.companyIds !== undefined || body.companyId !== undefined)) {
        nextCompanyIds = resolvePartCompanyIds(
          { companyId: body.companyId, companyIds: body.companyIds },
          db.companies,
        );
      }

      const linkedCompanies = nextCompanyIds
        .map((cid) => db.companies.find((c) => c.id === cid))
        .filter((c): c is CompanyRecord => Boolean(c));
      const derivedCustomerNames = linkedCompanies.map((c) => c.name).join(', ');

      const updated = {
        ...existingPart,
        companyId: nextCompanyIds[0] ?? null,
        companyIds: nextCompanyIds,
        partNumber: nextPartNumber,
        partName: body.partName?.trim() || existingPart.partName,
        customer:
          req.authUser?.role === 'COMPANY'
            ? linkedCompanies[0]?.name || existingPart.customer
            : body.customer !== undefined && body.customer.trim()
            ? body.customer.trim()
            : derivedCustomerNames || existingPart.customer,
        facility: body.facility || existingPart.facility,
        currentRevision:
          body.currentRevision !== undefined
            ? body.currentRevision.trim() || 'Rev 01'
            : existingPart.currentRevision,
        drawingNumber:
          body.drawingNumber !== undefined ? body.drawingNumber.trim() : existingPart.drawingNumber || '',
        materialGrade:
          body.materialGrade !== undefined ? body.materialGrade.trim() : existingPart.materialGrade || '',
        processType:
          body.processType !== undefined ? body.processType.trim() : existingPart.processType || '',
        specifications:
          body.specifications !== undefined ? body.specifications.trim() : existingPart.specifications || '',
      };

      db.parts[idx] = updated;
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'PartMaster',
        entityId: updated.partNumber,
        action: 'PART_UPDATED',
        details: `Updated manufactured part ${updated.partNumber} — ${updated.partName}.`,
      });
      saveDatabase(db);
      res.json({
        part:
          req.authUser?.role === 'COMPANY' && req.authUser.companyId
            ? sanitizePartForCompany(updated, req.authUser.companyId, linkedCompanies[0]?.name)
            : updated,
      });
    },
  );

  app.delete(
    '/api/parts/:id',
    requireJwtAuth,
    requireRoles('ADMIN', 'COMPANY', 'CFT_LEADER', 'COF'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.parts.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Part record not found.' });
        return;
      }
      const existingCompanyIds = getPartCompanyIds(db.parts[idx]);
      if (req.authUser?.role === 'COMPANY') {
        const cid = req.authUser.companyId;
        const exclusivelyOwned =
          Boolean(cid) && existingCompanyIds.length === 1 && existingCompanyIds[0] === cid;
        if (!exclusivelyOwned) {
          res.status(403).json({
            error: 'You can only delete manufactured parts exclusively assigned to your company.',
          });
          return;
        }
      }
      const [removed] = db.parts.splice(idx, 1);
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: req.authUser?.employeeId || 'SYSTEM',
        actorName: req.authUser?.name || 'System User',
        actorRole: req.authUser?.role || 'ADMIN',
        entityType: 'PartMaster',
        entityId: removed.partNumber,
        action: 'PART_DELETED',
        details: `Deleted part ${removed.partNumber} — ${removed.partName}.`,
      });
      saveDatabase(db);
      res.json({ ok: true, deletedId: removed.id });
    },
  );

  app.get('/api/analytics', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const scopedPcrfs =
      req.authUser?.role === 'COMPANY'
        ? req.authUser.companyId
          ? db.pcrfs.filter((p) => p.companyId === req.authUser!.companyId)
          : []
        : db.pcrfs;
    res.json({
      total: scopedPcrfs.length,
      closed: scopedPcrfs.filter((p) => p.overallStatus === 'Closed').length,
      inReview: scopedPcrfs.filter((p) => p.overallStatus === 'In Review').length,
    });
  });

  // PCRFs (Authenticated JWT required; COMPANY strictly scoped to their own companyId)
  app.get('/api/pcrfs', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const scoped = req.authUser.companyId
        ? db.pcrfs.filter((p) => p.companyId === req.authUser!.companyId)
        : [];
      res.json({ pcrfs: scoped });
      return;
    }
    res.json({ pcrfs: db.pcrfs });
  });

  app.get('/api/pcrfs/:id', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const pcrf = db.pcrfs.find((p) => p.id === req.params.id || p.pcrfNo === req.params.id);
    if (!pcrf) {
      res.status(404).json({ error: 'Change request not found.' });
      return;
    }
    if (req.authUser?.role === 'COMPANY') {
      if (!req.authUser.companyId || pcrf.companyId !== req.authUser.companyId) {
        res.status(403).json({ error: 'Access denied to another company change request.' });
        return;
      }
    }
    res.json({ pcrf });
  });

  app.post(
    '/api/pcrfs',
    requireJwtAuth,
    requireRoles(...RBAC_ROLES.PCRF_CREATORS),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const body = req.body as {
        companyId?: string;
        companyName?: string;
        title?: string;
        priority?: 'Critical' | 'High' | 'Normal';
        department?: string;
        customer?: string;
        partName?: string;
        partNo?: string;
        changeType?: ChangeCategoryType;
        facilityScope?: 'Foundry' | 'Machine Shop' | 'Foundry & Machine Shop';
        classifications?: Array<'Man' | 'Machine' | 'Material' | 'Method'>;
        reasonForChange?: string;
        particulars?: string;
        currentStatus?: string;
        changeRequired?: string;
        dueDate?: string;
        currentRevision?: string;
        drawingNumber?: string;
        materialGrade?: string;
        processType?: string;
        specifications?: string;
        date?: string;
        requisitionBy?: string;
        particularsRows?: ChangeRequestRecord['form1']['particularsRows'];
        reasonFacilityApplicable?: ChangeRequestRecord['form1']['reasonFacilityApplicable'];
        customerCommunicationDetail?: string;
        changeReflectionInSOP?: boolean;
        sopDocumentRef?: string;
        forwardedTo?: string;
      };

      const isCompanyActor = req.authUser?.role === 'COMPANY';
      if (isCompanyActor && !req.authUser?.companyId) {
        res.status(403).json({ error: 'Your company account is not linked to a customer company.' });
        return;
      }

      const validChangeTypes: ChangeCategoryType[] = ['Process', 'Product', 'Process & Product'];
      const resolvedChangeType: ChangeCategoryType =
        body.changeType && validChangeTypes.includes(body.changeType) ? body.changeType : 'Process';

      const liveUser = db.users.find((u) => u.id === req.authUser?.id);
      const effectiveChangeAccess = normalizeChangeAccess(
        liveUser?.changeAccess ?? req.authUser?.changeAccess,
      );
      if (
        !canUserRaiseChangeType(
          { role: req.authUser!.role, changeAccess: effectiveChangeAccess },
          resolvedChangeType,
        )
      ) {
        res.status(403).json({
          error: `Your account is only authorized to initiate ${effectiveChangeAccess} Change requisitions.`,
        });
        return;
      }

      const effectiveFacility = liveUser?.facility ?? req.authUser?.facility;
      const allowedFacilityScopes = getAllowedFacilityScopes(req.authUser!.role, effectiveFacility);
      const resolvedFacilityScope = body.facilityScope || allowedFacilityScopes[0] || 'Machine Shop';
      if (
        !canUserRaiseFacilityScope(
          { role: req.authUser!.role, facility: effectiveFacility },
          resolvedFacilityScope,
        )
      ) {
        res.status(403).json({
          error: `Your account is only authorized to initiate ${allowedFacilityScopes[0]} change requisitions.`,
        });
        return;
      }

      const requestedCompanyId = isCompanyActor
        ? req.authUser!.companyId || undefined
        : body.companyId || req.authUser?.companyId || undefined;
      const company = requestedCompanyId
        ? db.companies.find((c) => c.id === requestedCompanyId)
        : undefined;
      const resolvedCustomer =
        isCompanyActor && company ? company.name : (body.customer || company?.name || '').trim();

      if (!resolvedCustomer || !body.partName || !body.partNo || !body.reasonForChange) {
        res.status(400).json({ error: 'Customer, Part Name, Part No, and Reason are required.' });
        return;
      }

      const rawMatchedPart = db.parts.find(
        (pt) => pt.partNumber.toUpperCase() === body.partNo!.trim().toUpperCase(),
      );
      const matchedPart =
        rawMatchedPart &&
        (!isCompanyActor || partBelongsToCompany(rawMatchedPart, req.authUser?.companyId))
          ? rawMatchedPart
          : undefined;

      const pcrfNo = generateChangeRequestNumber(
        body.partNo,
        db.pcrfs.map((p) => p.pcrfNo),
        1,
      );
      const actorName = req.authUser!.name;
      const actorEmpId = req.authUser!.employeeId;
      const actorRole = req.authUser!.role;

      const firstRow =
        Array.isArray(body.particularsRows) && body.particularsRows.length > 0
          ? body.particularsRows[0]
          : null;
      const firstParticularLabel = firstRow
        ? firstRow.particulars === 'Any Other' && firstRow.customParticular?.trim()
          ? firstRow.customParticular.trim()
          : firstRow.particulars?.trim() || ''
        : body.particulars?.trim() || '';

      const newRecord = createBlankChangeRequest({
        id: `pcrf-${Date.now()}`,
        pcrfNo,
        companyId: company?.id,
        companyName:
          isCompanyActor && company
            ? `${company.name} — ${company.unitName}`
            : body.companyName || (company ? `${company.name} — ${company.unitName}` : undefined),
        title:
          body.title ||
          `${body.partName} — ${firstParticularLabel || `${resolvedChangeType} Change`}`,
        priority: body.priority || 'Normal',
        createdBy: actorName,
        createdByEmployeeId: actorEmpId,
        actorRole,
        department: body.department || req.authUser?.department || 'Machine Shop',
        customer: resolvedCustomer,
        partName: body.partName,
        partNo: body.partNo,
        changeType: resolvedChangeType,
        facilityScope: resolvedFacilityScope,
        classifications: body.classifications?.length ? body.classifications : ['Method'],
        reasonForChange: body.reasonForChange,
        particulars: firstParticularLabel || 'Process Parameter Modification',
        currentStatus: body.currentStatus || firstRow?.currentStatus || 'Current baseline',
        changeRequired: body.changeRequired || firstRow?.changeRequired || body.reasonForChange,
        dueDate: body.dueDate || '2027-01-15',
        currentRevision: body.currentRevision || matchedPart?.currentRevision,
        drawingNumber: body.drawingNumber || matchedPart?.drawingNumber,
        materialGrade: body.materialGrade || matchedPart?.materialGrade,
        processType: body.processType || matchedPart?.processType,
        specifications: body.specifications || matchedPart?.specifications,
        date: body.date,
        requisitionBy: body.requisitionBy || actorName,
        particularsRows: body.particularsRows,
        reasonFacilityApplicable: body.reasonFacilityApplicable,
        customerCommunicationDetail: body.customerCommunicationDetail,
        changeReflectionInSOP: body.changeReflectionInSOP,
        sopDocumentRef: body.sopDocumentRef,
        forwardedTo: body.forwardedTo,
      });

      const cftLabel = getDivisionCftMembersLabel(newRecord.form1.facilityScope);
      db.pcrfs.unshift(newRecord);
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        type: 'Approval Required',
        title: `CFT Member Review Required (0/${REQUIRED_CFT_MEMBER_APPROVALS})`,
        message: `${actorName} raised ${newRecord.title} (${resolvedChangeType} · ${newRecord.form1.facilityScope}) for ${newRecord.form1.customer}. Routed to 2 ${cftLabel} for review before CFT Leader approval.`,
        pcrfId: newRecord.id,
        pcrfNo,
        targetRoles: ['CFT', 'ADMIN'],
        createdAt: new Date().toISOString(),
        read: false,
      });
      db.auditLogs.unshift({
        id: `al-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actorId: actorEmpId,
        actorName,
        actorRole,
        entityType: 'PCRF',
        entityId: pcrfNo,
        action: 'CREATED_PCRF',
        details: `Created interconnected Change Request ${pcrfNo} for ${body.partName}.`,
      });

      saveDatabase(db);
      res.status(201).json({ pcrf: newRecord });
    },
  );

  // Exact PDF full-form controller endpoints (+ short compatibility aliases) — JWT protected
  app.put('/api/pcrfs/:id/process-change-requisition-form', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form1'),
  );
  app.put('/api/pcrfs/:id/pcrf', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form1'),
  );

  app.put('/api/pcrfs/:id/feasibility-report-for-change-request', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form2'),
  );
  app.put('/api/pcrfs/:id/feasibility', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form2'),
  );

  app.put('/api/pcrfs/:id/risk-analysis-check-sheet', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form3'),
  );
  app.put('/api/pcrfs/:id/risk-analysis', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form3'),
  );

  app.put('/api/pcrfs/:id/timing-plan', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form4'),
  );

  app.put('/api/pcrfs/:id/checklist-for-managing-and-tracking-change', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form5'),
  );
  app.put('/api/pcrfs/:id/change-checklist', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form5'),
  );

  app.put('/api/pcrfs/:id/ptr-initiation-form', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form6'),
  );
  app.put('/api/pcrfs/:id/ptr', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form6'),
  );

  app.put(
    '/api/pcrfs/:id/ppap-initiation-form-cum-production-report',
    requireJwtAuth,
    (req, res) => handleSaveForm(req as AuthenticatedRequest, res, 'form7'),
  );
  app.put('/api/pcrfs/:id/ppap', requireJwtAuth, (req, res) =>
    handleSaveForm(req as AuthenticatedRequest, res, 'form7'),
  );

  app.put('/api/pcrfs/:id/forms/:formKey', requireJwtAuth, (req, res) => {
    const formKey = req.params.formKey as FormIdentifier;
    const validKeys: FormIdentifier[] = ['form1', 'form2', 'form3', 'form4', 'form5', 'form6', 'form7'];
    if (!validKeys.includes(formKey)) {
      res.status(400).json({ error: 'Invalid form identifier.' });
      return;
    }
    handleSaveForm(req as AuthenticatedRequest, res, formKey);
  });

  // Submit completed stage form to approving authorities (FILLING -> AWAITING_APPROVAL)
  app.post('/api/pcrfs/:id/submit-stage', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.pcrfs.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Change request not found.' });
      return;
    }

    const existing = db.pcrfs[idx];
    const auth = req.authUser!;
    if (auth.role === 'COMPANY' && (!auth.companyId || existing.companyId !== auth.companyId)) {
      res.status(403).json({ error: 'Access denied to another company change request.' });
      return;
    }

    if (
      !canUserSubmitStageForApproval(
        { role: auth.role, employeeId: auth.employeeId, name: auth.name, companyId: auth.companyId },
        existing,
      )
    ) {
      res.status(400).json({
        error:
          getEffectiveStagePhase(existing) !== 'FILLING'
            ? 'This stage has already been submitted and is currently under review.'
            : 'Only the initiating owner or an administrator can submit this stage.',
      });
      return;
    }

    const { comments } = (req.body || {}) as { comments?: string };
    const submitted = submitStageForApproval(existing, auth.name, auth.role, comments);
    const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === existing.currentStage);
    const stageLabel = stageMeta ? stageMeta.label : existing.currentStage;
    const needsCft = doesStageRequireCftMemberReview(existing.currentStage);
    const targetLabel = needsCft
      ? getDivisionCftMembersLabel(existing.form1.facilityScope)
      : getStageApproverLabel(existing.currentStage, existing.form1.facilityScope);

    db.pcrfs[idx] = submitted;
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type: 'Approval Required',
      title: needsCft
        ? `${stageLabel} — CFT Review Required (0/${REQUIRED_CFT_MEMBER_APPROVALS})`
        : `${stageLabel} Ready for Approval`,
      message: needsCft
        ? `${auth.name} submitted ${stageLabel} to ${targetLabel}. 2 CFT reviewer approvals required before CFT Leader review.`
        : `${auth.name} submitted ${stageLabel} to ${targetLabel}.`,
      pcrfId: existing.id,
      pcrfNo: existing.pcrfNo,
      targetRoles: needsCft ? ['CFT', 'ADMIN'] : ['HOD', 'HOF', 'COF', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN'],
      createdAt: new Date().toISOString(),
      read: false,
    });
    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: auth.employeeId,
      actorName: auth.name,
      actorRole: auth.role,
      entityType: 'Workflow',
      entityId: existing.pcrfNo,
      action: needsCft ? 'STAGE_SUBMITTED_TO_CFT' : 'STAGE_SUBMITTED_FOR_APPROVAL',
      details: `Submitted ${stageLabel} to ${targetLabel}.${comments ? ` ${comments}` : ''}`,
    });

    saveDatabase(db);
    res.json({ pcrf: submitted });
  });

  // Division CFT Members Review (CFT_MEMBER_REVIEW -> AWAITING_APPROVAL or RETURN to FILLING)
  app.post('/api/pcrfs/:id/cft-review', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.pcrfs.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Change request not found.' });
      return;
    }

    const { decision, comments, facilityTrack } = req.body as {
      decision: 'RECOMMEND' | 'RETURN';
      comments?: string;
      facilityTrack?: 'Foundry' | 'Machine Shop';
    };

    if (decision !== 'RECOMMEND' && decision !== 'RETURN') {
      res.status(400).json({ error: 'Decision must be RECOMMEND or RETURN.' });
      return;
    }

    const trimmedComments = String(comments || '').trim();
    if (!trimmedComments) {
      res.status(400).json({ error: 'Review remarks are required before submitting CFT member review.' });
      return;
    }

    const actor = req.authUser!;
    if (actor.role !== 'CFT' && actor.role !== 'ADMIN') {
      res.status(403).json({
        error: 'Only division CFT members or administrators can record a CFT member review.',
      });
      return;
    }

    const existing = db.pcrfs[idx];
    if (getEffectiveStagePhase(existing) !== 'CFT_MEMBER_REVIEW') {
      res.status(400).json({
        error: 'This stage is not currently awaiting CFT member review.',
      });
      return;
    }

    const liveActor = db.users.find((u) => u.id === actor.id);
    const actorFacility = liveActor?.facility ?? actor.facility;

    let targetTrackForReview: 'Foundry' | 'Machine Shop' | undefined = undefined;
    if (existing.currentStage === 'PCRF') {
      const pendingTracks = getPendingCftReviewTracks(existing.form1);
      targetTrackForReview = facilityTrack || pendingTracks[0];
      if (
        targetTrackForReview &&
        !canUserReviewCftTrack({ role: actor.role, facility: actorFacility }, targetTrackForReview)
      ) {
        res.status(403).json({
          error: `Your account is not authorized to review the ${targetTrackForReview} division.`,
        });
        return;
      }
    } else if (actor.role === 'CFT') {
      const scope = existing.form1.facilityScope;
      const matchesScope =
        scope === 'Foundry & Machine Shop' ||
        actorFacility === scope ||
        actorFacility === 'Corporate' ||
        actorFacility === 'Quality';
      if (!matchesScope) {
        res.status(403).json({
          error: `Your account is restricted to ${actorFacility} division reviews.`,
        });
        return;
      }
    }

    if (decision === 'RECOMMEND' && actor.role !== 'ADMIN') {
      const existingEntries =
        existing.currentStage === 'PCRF' && targetTrackForReview
          ? getTrackCftMemberApprovals(existing.form1, targetTrackForReview)
          : Array.isArray(existing.cftMemberReview?.approvals)
            ? existing.cftMemberReview.approvals
            : [];
      if (
        hasUserApprovedCftEntries(
          { id: actor.id, employeeId: actor.employeeId, name: actor.name },
          existingEntries,
        )
      ) {
        res.status(409).json({
          error: `You have already submitted CFT Review (1/${REQUIRED_CFT_MEMBER_APPROVALS}). A second distinct CFT reviewer must complete review (2/${REQUIRED_CFT_MEMBER_APPROVALS}).`,
        });
        return;
      }
    }

    const updated = applyCftMemberReview(
      existing,
      decision,
      actor.name,
      actor.role,
      trimmedComments,
      facilityTrack,
      actor.employeeId || actor.id,
    );
    const stageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === existing.currentStage);
    const stageLabel = stageMeta ? stageMeta.label : existing.currentStage;
    const forwardedToLeader = getEffectiveStagePhase(updated) === 'AWAITING_APPROVAL';
    const progress = getStageCftReviewProgress(
      updated,
      existing.currentStage === 'PCRF' ? targetTrackForReview : undefined,
    );

    db.pcrfs[idx] = updated;
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type: decision === 'RECOMMEND' ? 'Approval Required' : 'Returned for Correction',
      title:
        decision === 'RECOMMEND'
          ? forwardedToLeader
            ? `${stageLabel} — ${REQUIRED_CFT_MEMBER_APPROVALS}/${REQUIRED_CFT_MEMBER_APPROVALS} CFT Authorised (Ready for CFT Leader)`
            : `${stageLabel} — CFT Review ${progress.count}/${progress.required} Recorded`
          : `${stageLabel} — Returned for Revision by CFT Reviewer`,
      message:
        decision === 'RECOMMEND'
          ? forwardedToLeader
            ? `${actor.name} completed CFT Review (${progress.count}/${progress.required}). Forwarded in printable format to CFT Leader. Remarks: ${trimmedComments}`
            : `${actor.name} recorded CFT Review (${progress.count}/${progress.required}). Awaiting second CFT reviewer. Remarks: ${trimmedComments}`
          : `${actor.name} returned ${stageLabel} to initiator for revision: ${trimmedComments}`,
      pcrfId: existing.id,
      pcrfNo: existing.pcrfNo,
      targetRoles:
        decision === 'RECOMMEND'
          ? forwardedToLeader
            ? ['CFT_LEADER', 'HOD', 'HOF', 'COF', 'PLANT_HEAD', 'ADMIN']
            : ['CFT', 'ADMIN']
          : ['EMPLOYEE', 'COMPANY', 'ADMIN'],
      createdAt: new Date().toISOString(),
      read: false,
    });
    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: actor.employeeId,
      actorName: actor.name,
      actorRole: actor.role,
      entityType: 'Workflow',
      entityId: existing.pcrfNo,
      action:
        decision === 'RECOMMEND'
          ? forwardedToLeader
            ? 'CFT_QUORUM_COMPLETED'
            : 'CFT_MEMBER_REVIEW_1_OF_2'
          : 'CFT_MEMBER_RETURNED',
      details: `${decision} (${progress.count}/${progress.required}) by ${actor.name} at ${existing.currentStage}. ${trimmedComments}`,
    });

    saveDatabase(db);
    res.json({ pcrf: updated });
  });

  // Workflow decision — strictly verified from JWT role and stagePhase!
  app.post('/api/pcrfs/:id/decision', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.pcrfs.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Change request not found.' });
      return;
    }

    const { decision, comments, facilityTrack } = req.body as {
      decision: 'APPROVE' | 'REJECT' | 'RETURN';
      comments?: string;
      facilityTrack?: 'Foundry' | 'Machine Shop';
    };

    const trimmedComments = String(comments || '').trim();
    if (!trimmedComments) {
      res.status(400).json({
        error: 'Review comments are required before recording an approval, return, or rejection decision.',
      });
      return;
    }

    const actorName = req.authUser!.name;
    const actorRole = req.authUser!.role;
    const actorEmpId = req.authUser!.employeeId;
    const liveActor = db.users.find((u) => u.id === req.authUser?.id);

    const existing = db.pcrfs[idx];
    const currentPhase = getEffectiveStagePhase(existing);
    if (currentPhase !== 'AWAITING_APPROVAL') {
      res.status(400).json({
        error:
          currentPhase === 'CFT_MEMBER_REVIEW'
            ? 'This stage is awaiting division CFT Members review before CFT Leader approval.'
            : 'This stage is currently with the initiator for form entry and has not been submitted yet.',
      });
      return;
    }

    if (!canUserApproveStage(actorRole, existing.currentStage)) {
      res.status(403).json({
        error: `Role ${actorRole} is not authorized to approve or reject stage ${existing.currentStage}.`,
      });
      return;
    }

    if (
      existing.currentStage === 'PCRF' &&
      facilityTrack &&
      !canUserApproveFacilityTrack(
        { role: actorRole, facility: liveActor?.facility ?? req.authUser?.facility },
        facilityTrack,
      )
    ) {
      res.status(403).json({
        error: `Your role (${actorRole}) is not authorized to approve the ${facilityTrack} CFT track.`,
      });
      return;
    }

    const transitioned = applyWorkflowDecision(
      existing,
      decision,
      actorName,
      actorRole,
      comments || '',
      facilityTrack,
    );

    const nextStageMeta = WORKFLOW_STAGE_ORDER.find((s) => s.key === transitioned.currentStage);
    const returnedToInitiator =
      decision === 'APPROVE' &&
      transitioned.overallStatus !== 'Closed' &&
      getEffectiveStagePhase(transitioned) === 'FILLING';
    const awaitingPlantHeadFinal =
      decision === 'APPROVE' &&
      transitioned.overallStatus !== 'Closed' &&
      transitioned.currentStage === 'CLOSURE';

    db.pcrfs[idx] = transitioned;
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type:
        returnedToInitiator || awaitingPlantHeadFinal
          ? awaitingPlantHeadFinal
            ? 'Approval Required'
            : 'New Task Assigned'
          : decision === 'APPROVE'
            ? 'Request Approved'
            : decision === 'REJECT'
              ? 'Request Rejected'
              : 'Returned for Correction',
      title: returnedToInitiator
        ? `Next Stage Ready: ${nextStageMeta?.label || transitioned.currentStage}`
        : awaitingPlantHeadFinal
          ? 'All Forms Completed — Plant Head Final Approval Required'
          : decision === 'APPROVE' && transitioned.overallStatus === 'Closed'
            ? 'Plant Head Final Approval Recorded — Closed'
            : decision === 'APPROVE'
              ? 'Stage Approved'
              : decision === 'REJECT'
                ? 'Request Rejected'
                : 'Returned for Revision',
      message: returnedToInitiator
        ? `${actorName} approved the previous stage. Complete ${nextStageMeta?.label || transitioned.currentStage} and submit for approval.`
        : awaitingPlantHeadFinal
          ? `All forms (Forms 1–7) and SOP updates are complete for ${existing.pcrfNo}. Routed to Plant Head for final approval & signature.`
          : `${actorName} (${actorRole}): ${comments || 'Decision recorded.'}`,
      pcrfId: existing.id,
      pcrfNo: existing.pcrfNo,
      targetRoles: awaitingPlantHeadFinal
        ? ['PLANT_HEAD', 'ADMIN']
        : ['EMPLOYEE', 'HOD', 'CFT', 'CFT_LEADER', 'PLANT_HEAD', 'ADMIN', 'COMPANY'],
      createdAt: new Date().toISOString(),
      read: false,
    });
    db.auditLogs.unshift({
      id: `al-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: actorEmpId,
      actorName,
      actorRole,
      entityType: 'Workflow',
      entityId: existing.pcrfNo,
      action: `WORKFLOW_${decision}`,
      details: `${decision} at stage ${existing.currentStage}. ${comments || ''}`,
    });

    saveDatabase(db);
    res.json({ pcrf: transitioned });
  });

  // Notifications & Audit Logs — JWT protected; COMPANY strictly sees ONLY notifications for their own PCRFs
  app.get('/api/notifications', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const ownPcrfIds = new Set(
        req.authUser.companyId
          ? db.pcrfs.filter((p) => p.companyId === req.authUser!.companyId).map((p) => p.id)
          : [],
      );
      const scoped = db.notifications.filter((n) => ownPcrfIds.has(n.pcrfId));
      res.json({ notifications: scoped });
      return;
    }
    res.json({ notifications: db.notifications });
  });

  app.post('/api/notifications/:id/read', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const target = db.notifications.find((n) => n.id === req.params.id);
      if (target) {
        const pcrf = db.pcrfs.find((p) => p.id === target.pcrfId);
        if (!pcrf || !req.authUser.companyId || pcrf.companyId !== req.authUser.companyId) {
          res.status(403).json({ error: 'Access denied to another company notification.' });
          return;
        }
      }
    }
    db.notifications = db.notifications.map((n) =>
      n.id === req.params.id ? { ...n, read: true } : n,
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireJwtAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    if (req.authUser?.role === 'COMPANY') {
      const ownPcrfIds = new Set(
        req.authUser.companyId
          ? db.pcrfs.filter((p) => p.companyId === req.authUser!.companyId).map((p) => p.id)
          : [],
      );
      db.notifications = db.notifications.map((n) =>
        ownPcrfIds.has(n.pcrfId) ? { ...n, read: true } : n,
      );
    } else {
      db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
    }
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.get(
    '/api/audit-logs',
    requireJwtAuth,
    requireRoles(...RBAC_ROLES.AUDIT_VIEWERS),
    (_req, res) => {
      const db = loadDatabase();
      res.json({ auditLogs: db.auditLogs });
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      configFile: path.resolve(process.cwd(), 'frontend/vite.config.ts'),
      root: path.resolve(process.cwd(), 'frontend'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sakthi Auto PCMS running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
