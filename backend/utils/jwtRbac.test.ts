import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canApproveStageForRole,
  extractBearerToken,
  hashPassword,
  hasRequiredRole,
  RBAC_ROLES,
  signJwtToken,
  verifyJwtToken,
  verifyPassword,
} from './jwtRbac.ts';
import { buildSeedDatabase } from '../previewSeedData.ts';

test('signJwtToken and verifyJwtToken produce valid HS256 JWTs with company & role claims', () => {
  const token = signJwtToken(
    {
      id: 'u-co-1',
      employeeId: 'PUNE_HOD',
      username: 'pune_hod',
      name: 'R. Sundaram',
      role: 'HOD',
      department: 'Machine Shop',
      companyId: 'comp-pune',
      companyCode: 'SACL-PUNE',
      companyName: 'Sakthi Auto Pune Forgings Ltd.',
    },
    { secret: 'test-secret', nowSeconds: 1000, expiresInSeconds: 3600 },
  );

  assert.equal(token.split('.').length, 3);
  const res = verifyJwtToken(token, { secret: 'test-secret', nowSeconds: 2000 });
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.payload.role, 'HOD');
    assert.equal(res.payload.employeeId, 'PUNE_HOD');
    assert.equal(res.payload.companyId, 'comp-pune');
    assert.equal(res.payload.companyCode, 'SACL-PUNE');
  }
});

test('verifyJwtToken rejects tampered signatures, wrong secrets, and expired tokens', () => {
  const token = signJwtToken(
    {
      id: 'u-emp',
      employeeId: 'EMP101',
      name: 'R. Karthik',
      role: 'EMPLOYEE',
      department: 'Machine Shop',
    },
    { secret: 'secret-a', nowSeconds: 1000, expiresInSeconds: 60 },
  );

  // Tamper payload to elevate role to ADMIN
  const [h, , s] = token.split('.');
  const fakePayload = Buffer.from(
    JSON.stringify({ id: 'u-emp', role: 'ADMIN', exp: 999999 }),
  ).toString('base64url');
  const tampered = verifyJwtToken(`${h}.${fakePayload}.${s}`, {
    secret: 'secret-a',
    nowSeconds: 1010,
  });
  assert.equal(tampered.valid, false);

  // Wrong secret
  const wrongSecret = verifyJwtToken(token, { secret: 'secret-b', nowSeconds: 1010 });
  assert.equal(wrongSecret.valid, false);

  // Expired
  const expired = verifyJwtToken(token, { secret: 'secret-a', nowSeconds: 1061 });
  assert.equal(expired.valid, false);
});

test('hashPassword and verifyPassword securely validate scrypt hashes', () => {
  const hash = hashPassword('Pune@2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.notEqual(hash, 'Pune@2026');
  assert.equal(verifyPassword('Pune@2026', hash), true);
  assert.equal(verifyPassword('wrong-pass', hash), false);
});

test('RBAC role helpers and Bearer token extraction enforce strict role boundaries', () => {
  assert.equal(extractBearerToken('Bearer abc.def.ghi'), 'abc.def.ghi');
  assert.equal(extractBearerToken('Basic xyz'), null);

  assert.equal(hasRequiredRole('ADMIN', RBAC_ROLES.ADMIN_ONLY), true);
  assert.equal(hasRequiredRole('HOD', RBAC_ROLES.ADMIN_ONLY), false);
  assert.equal(hasRequiredRole('EMPLOYEE', RBAC_ROLES.PCRF_CREATORS), true);
  assert.equal(hasRequiredRole('CFT', RBAC_ROLES.PCRF_CREATORS), false);
  assert.equal(hasRequiredRole('CFT', RBAC_ROLES.CFT_TEAM_FILLERS), true);
  assert.equal(hasRequiredRole('EMPLOYEE', RBAC_ROLES.CFT_TEAM_FILLERS), false);
  assert.equal(canApproveStageForRole('PLANT_HEAD', 'CLOSURE'), true);
  assert.equal(canApproveStageForRole('EMPLOYEE', 'CLOSURE'), false);
  assert.equal(canApproveStageForRole('CFT', 'PCRF'), false);
  assert.equal(canApproveStageForRole('CFT', 'FEASIBILITY'), false);
  assert.equal(hasRequiredRole('COMPANY', RBAC_ROLES.PCRF_CREATORS), false);
  assert.equal(hasRequiredRole('COMPANY', RBAC_ROLES.ADMIN_ONLY), false);
  assert.equal(canApproveStageForRole('COMPANY', 'PCRF'), false);
});

test('COMPANY JWT token retains companyId and updated password hash validates cleanly', () => {
  const token = signJwtToken(
    {
      id: 'u-comp-tml',
      employeeId: 'TATA_PORTAL',
      username: 'TATA_PORTAL',
      name: 'Tata Motors Ltd.',
      role: 'COMPANY',
      department: 'Passenger Vehicles Division',
      companyId: 'comp-tml',
      companyCode: 'TML-PV',
      companyName: 'Tata Motors Ltd. (Passenger Vehicles Division)',
    },
    { secret: 'test-secret', nowSeconds: 2000, expiresInSeconds: 3600 },
  );
  const res = verifyJwtToken(token, { secret: 'test-secret', nowSeconds: 2500 });
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.payload.role, 'COMPANY');
    assert.equal(res.payload.companyId, 'comp-tml');
    assert.equal(res.payload.companyCode, 'TML-PV');
  }

  const oldHash = hashPassword('pass1234');
  const newHash = hashPassword('newpass99');
  assert.equal(verifyPassword('pass1234', oldHash), true);
  assert.equal(verifyPassword('pass1234', newHash), false);
  assert.equal(verifyPassword('newpass99', newHash), true);
});

test('Password change RBAC boundary restricts access strictly to ADMIN across all roles', () => {
  assert.equal(hasRequiredRole('ADMIN', RBAC_ROLES.ADMIN_ONLY), true);
  for (const nonAdminRole of RBAC_ROLES.ALL_AUTHENTICATED.filter((r) => r !== 'ADMIN')) {
    assert.equal(
      hasRequiredRole(nonAdminRole, RBAC_ROLES.ADMIN_ONLY),
      false,
      `Role ${nonAdminRole} must not have password change privileges`,
    );
  }
});

test('Seeded users contain Admin, Approvers, Authoriser, 20 exact Initiators, strictly 1 CFT Team login, 26 Reviewers, and strictly 1 login per company', () => {
  const db = buildSeedDatabase();
  const admin = db.users.find((u) => u.employeeId === 'ADM001');
  assert.ok(admin && admin.role === 'ADMIN' && admin.email === 'admin@sakthiauto.com');

  const castingLeader = db.users.find((u) => u.email === 'abdulnassir.j@sakthiauto.com');
  assert.ok(castingLeader && castingLeader.role === 'CFT_LEADER' && castingLeader.facility === 'Foundry');

  const machiningLeader = db.users.find((u) => u.email === 'mohanasundaram.kg@sakthiauto.com');
  assert.ok(machiningLeader && machiningLeader.role === 'CFT_LEADER' && machiningLeader.facility === 'Machine Shop');

  const authoriser = db.users.find((u) => u.email === 'gt.arasu@sakthiauto.com');
  assert.ok(authoriser && authoriser.role === 'PLANT_HEAD' && authoriser.name === 'Mr.G.Thirunavukkarasu');

  assert.equal(hasRequiredRole('CFT_LEADER', RBAC_ROLES.AUDIT_VIEWERS), true);

  // Strictly one single collaborative CFT Team login (all legacy individual CFT reviewer accounts removed)
  const cftLoginAccounts = db.users.filter((u) => u.role === 'CFT');
  assert.equal(cftLoginAccounts.length, 1);
  assert.equal(cftLoginAccounts[0].id, 'u-cft-team');
  assert.equal(cftLoginAccounts[0].employeeId, 'CFT_TEAM');
  assert.equal(cftLoginAccounts[0].email, 'cft_team@sakthiauto.com');
  assert.equal(cftLoginAccounts[0].facility, 'Corporate');

  // All 20 Initiators from Slide 1
  const initiators = db.users.filter((u) => u.role === 'EMPLOYEE');
  assert.equal(initiators.length, 20);
  const expectedInitiatorEmails = [
    'cae_sacl@sakthiauto.com',
    'qc_sacl@sakthiauto.com',
    'moulding@sakthiauto.com',
    'foundry_quality@sakthiauto.com',
    'ponnusami.a@sakthiauto.com',
    'coreshop@sakthiauto.com',
    'baskaran.s@sakthiauto.com',
    'fettling@sakthiauto.com',
    'fdyqa_sacl@sakthiauto.com',
    'dispatch@sakthiauto.com',
    'ndt@sakthiauto.in',
    'coating@sakthiauto.com',
    'cncdesign_sacl@sakthiauto.com',
    'mshop.tooling@sakthiauto.com',
    'cncqa_sacl@sakthiauto.com',
    'machineshop_quality@sakthiauto.com',
    'cncprod_sacl@sakthiauto.com',
    'cncmain_sacl@sakthiauto.com',
    'mktg_sacl@sakthiauto.com',
    'vae@sakthiauto.com',
  ];
  for (const email of expectedInitiatorEmails) {
    assert.ok(
      initiators.some((u) => u.username === email && u.email === email),
      `Missing Initiator login for ${email}`,
    );
  }

  // All 26 Reviewers from Slide 2 (11 Casting + 15 Machining)
  assert.equal(db.reviewers.length, 26);
  assert.equal(db.reviewers.filter((r) => r.processArea === 'Casting process').length, 11);
  assert.equal(db.reviewers.filter((r) => r.processArea === 'Machining process').length, 15);
  assert.ok(db.reviewers.some((r) => r.name === 'P.Ravi' && r.email === 'ravi.p@sakthiauto.in'));

  for (const company of db.companies) {
    const accounts = db.users.filter((u) => u.companyId === company.id);
    assert.equal(accounts.length, 1, `Company ${company.code} must have 1 portal login account`);
    assert.equal(
      accounts[0].name,
      company.name,
      `Company login ${company.code} must use the whole company name`,
    );
  }
});

