-- ============================================================================
-- SAKTHI AUTO COMPONENT LIMITED (SACL) - 4M CHANGE MANAGEMENT SYSTEM (MCMS)
-- Complete Master Database Creation & Seed Script (SQL Server 2016 / 2019 / 2022 / 2025)
-- File: mssql/sacl_database.sql
--
-- CLEAN REBUILD SCRIPT:
--   SECTION 1 : Safely Delete Existing [SACL] Database (Dynamic Drop Check)
--               & Recreate Fresh [SACL] Database
--   SECTION 2 : All 17 Relational Tables (in FK Dependency Order)
--   SECTION 3 : Performance & Integrity Indexes (Incl. 1 Account Per Company)
--   SECTION 4 : Management, Reviewer Directory & Analytics Views
--   SECTION 5 : Operational Stored Procedures
--   SECTION 6 : Complete Seed Data (Idempotent MERGE)
--                 - 4 OEM Customer Companies (TML-PV, MM-AUTO, MSIL-01, ALL-CV)
--                 - 43 Portal Login Accounts (Default password: password123):
--                     * 1 System Administrator (ADM001)
--                     * 2 Approvers / CFT Leaders (Casting & Machining)
--                     * 1 Authoriser / Plant Head (Mr.G.Thirunavukkarasu)
--                     * 20 Initiators (12 Casting, 6 Machining, 2 General)
--                     * 15 CFT Reviewers (6 Casting Foundry, 9 Machining Shop)
--                     * 4 OEM Customer Portal Accounts (Strictly 1 per Company)
--                 - 26 Reviewers (CFT Team) Directory (11 Casting, 15 Machining)
--                 - 3 Process Departments (Casting Process, Machining Process, General)
--                 - 4 Manufactured Parts Linked to OEM Customer Companies
--   SECTION 7 : Verification & Table Health Check Queries
-- ============================================================================

-- ============================================================================
-- SECTION 1: DELETE DATABASE IF EXISTS & RECREATE FRESH [SACL]
-- ============================================================================
USE [master];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

-- Safely disconnect active sessions and drop [SACL] if it exists.
-- Dynamic SQL prevents compile-time Error 911 when [SACL] does not exist yet.
IF DB_ID(N'SACL') IS NOT NULL
BEGIN
  PRINT N'Existing database [SACL] found. Closing active connections...';
  EXEC (N'ALTER DATABASE [SACL] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;');
  PRINT N'Dropping existing database [SACL]...';
  EXEC (N'DROP DATABASE [SACL];');
END;
GO

IF DB_ID(N'SACL') IS NULL
BEGIN
  PRINT N'Creating fresh database [SACL]...';
  CREATE DATABASE [SACL];
END;
GO

-- Ensure compatibility level >= 130 on SQL Server 2016+ so JSON functions work cleanly
IF DB_ID(N'SACL') IS NOT NULL AND CAST(SERVERPROPERTY(N'ProductMajorVersion') AS INT) >= 13
BEGIN
  IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'SACL' AND compatibility_level < 130)
  BEGIN
    EXEC (N'ALTER DATABASE [SACL] SET COMPATIBILITY_LEVEL = 130;');
  END;
END;
GO

USE [SACL];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

-- ============================================================================
-- SECTION 2: ALL 17 PROJECT TABLES (CREATED IN FOREIGN-KEY DEPENDENCY ORDER)
-- ============================================================================

-- 2.1 Companies / OEM Customer Partners (Strictly 1 portal account per company)
IF OBJECT_ID(N'dbo.Companies', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Companies (
    id            NVARCHAR(64)  NOT NULL CONSTRAINT PK_Companies PRIMARY KEY,
    code          NVARCHAR(32)  NOT NULL CONSTRAINT UQ_Companies_Code UNIQUE,
    name          NVARCHAR(200) NOT NULL,
    unitName      NVARCHAR(150) NOT NULL,
    facilityType  NVARCHAR(64)  NOT NULL,
    location      NVARCHAR(200) NOT NULL,
    gstOrRegNo    NVARCHAR(80)  NULL,
    contactEmail  NVARCHAR(150) NULL,
    active        BIT           NOT NULL CONSTRAINT DF_Companies_Active DEFAULT (1),
    createdAt     DATETIME2     NOT NULL CONSTRAINT DF_Companies_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Companies_FacilityType CHECK (
      facilityType IN (N'Machine Shop', N'Foundry', N'Foundry & Machine Shop', N'Corporate')
    )
  );
END;
GO

-- 2.2 Portal Users, JWT RBAC Roles & Self-Service Profile Customization
-- Note: CFT Reviewers (role = 'CFT') perform 2-member technical quorum reviews
--       before forms route to division CFT Leaders; notification directory is in dbo.Reviewers.
IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Users (
    id                  NVARCHAR(64)  NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    employeeId          NVARCHAR(32)  NOT NULL CONSTRAINT UQ_Users_EmployeeId UNIQUE,
    username            NVARCHAR(150) NULL,
    name                NVARCHAR(150) NOT NULL,
    email               NVARCHAR(150) NOT NULL,
    phone               NVARCHAR(32)  NULL,
    role                NVARCHAR(32)  NOT NULL,
    changeAccess        NVARCHAR(32)  NOT NULL CONSTRAINT DF_Users_ChangeAccess DEFAULT (N'Both'),
    department          NVARCHAR(120) NOT NULL,
    title               NVARCHAR(150) NOT NULL,
    facility            NVARCHAR(64)  NOT NULL,
    plantLocation       NVARCHAR(150) NULL,
    bio                 NVARCHAR(500) NULL,
    avatarInitials      NVARCHAR(8)   NULL,
    emailNotifications  BIT           NOT NULL CONSTRAINT DF_Users_EmailNotif DEFAULT (1),
    inAppNotifications  BIT           NOT NULL CONSTRAINT DF_Users_InAppNotif DEFAULT (1),
    companyId           NVARCHAR(64)  NULL CONSTRAINT FK_Users_Companies FOREIGN KEY REFERENCES dbo.Companies(id),
    reportsToUserId     NVARCHAR(64)  NULL CONSTRAINT FK_Users_ReportsTo FOREIGN KEY REFERENCES dbo.Users(id),
    passwordHash        NVARCHAR(255) NOT NULL,
    active              BIT           NOT NULL CONSTRAINT DF_Users_Active DEFAULT (1),
    createdAt           DATETIME2     NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT (SYSUTCDATETIME()),
    updatedAt           DATETIME2     NOT NULL CONSTRAINT DF_Users_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Users_Role CHECK (
      role IN (
        N'ADMIN',
        N'EMPLOYEE',
        N'COMPANY',
        N'HOD',
        N'HOF',
        N'COF',
        N'CFT',
        N'CFT_LEADER',
        N'PLANT_HEAD'
      )
    ),
    CONSTRAINT CK_Users_ChangeAccess CHECK (
      changeAccess IN (N'Process', N'Product', N'Both')
    ),
    CONSTRAINT CK_Users_Facility CHECK (
      facility IN (N'Foundry', N'Machine Shop', N'Quality', N'Corporate')
    )
  );
END;
GO

-- 2.3 Reviewers (CFT Team) Directory — Tracked on Admin Dashboard (No Login IDs)
IF OBJECT_ID(N'dbo.Reviewers', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Reviewers (
    id           NVARCHAR(64)  NOT NULL CONSTRAINT PK_Reviewers PRIMARY KEY,
    name         NVARCHAR(150) NOT NULL,
    email        NVARCHAR(150) NOT NULL,
    processArea  NVARCHAR(64)  NOT NULL,
    createdAt    DATETIME2     NOT NULL CONSTRAINT DF_Reviewers_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Reviewers_ProcessArea CHECK (
      processArea IN (N'Casting process', N'Machining process')
    )
  );
END;
GO

-- 2.4 Plant Process Departments
IF OBJECT_ID(N'dbo.Departments', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Departments (
    id           NVARCHAR(64)  NOT NULL CONSTRAINT PK_Departments PRIMARY KEY,
    code         NVARCHAR(32)  NOT NULL CONSTRAINT UQ_Departments_Code UNIQUE,
    name         NVARCHAR(150) NOT NULL,
    facility     NVARCHAR(64)  NOT NULL,
    hodName      NVARCHAR(150) NOT NULL,
    memberCount  INT           NOT NULL CONSTRAINT DF_Departments_MemberCount DEFAULT (0),
    createdAt    DATETIME2     NOT NULL CONSTRAINT DF_Departments_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Departments_Facility CHECK (
      facility IN (N'Foundry', N'Machine Shop', N'Quality', N'Corporate')
    )
  );
END;
GO

-- 2.5 OEM Customers Master (Optionally Linked to a Company Record)
IF OBJECT_ID(N'dbo.Customers', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Customers (
    id             NVARCHAR(64)  NOT NULL CONSTRAINT PK_Customers PRIMARY KEY,
    companyId      NVARCHAR(64)  NULL CONSTRAINT FK_Customers_Companies FOREIGN KEY REFERENCES dbo.Companies(id),
    code           NVARCHAR(32)  NOT NULL CONSTRAINT UQ_Customers_Code UNIQUE,
    name           NVARCHAR(200) NOT NULL,
    location       NVARCHAR(150) NOT NULL CONSTRAINT DF_Customers_Location DEFAULT (N''),
    contactPerson  NVARCHAR(150) NOT NULL CONSTRAINT DF_Customers_ContactPerson DEFAULT (N''),
    createdAt      DATETIME2     NOT NULL CONSTRAINT DF_Customers_CreatedAt DEFAULT (SYSUTCDATETIME())
  );
END;
GO

-- 2.6 Company Manufactured Parts Master (Reflected Across PCRF & Forms 1-7)
IF OBJECT_ID(N'dbo.Parts', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Parts (
    id               NVARCHAR(64)  NOT NULL CONSTRAINT PK_Parts PRIMARY KEY,
    companyId        NVARCHAR(64)  NULL CONSTRAINT FK_Parts_Companies FOREIGN KEY REFERENCES dbo.Companies(id),
    companyIdsJson   NVARCHAR(MAX) NULL,
    partNumber       NVARCHAR(64)  NOT NULL CONSTRAINT UQ_Parts_PartNumber UNIQUE,
    partName         NVARCHAR(200) NOT NULL,
    customer         NVARCHAR(200) NOT NULL,
    facility         NVARCHAR(64)  NOT NULL,
    currentRevision  NVARCHAR(32)  NOT NULL CONSTRAINT DF_Parts_CurrentRevision DEFAULT (N'Rev 01'),
    drawingNumber    NVARCHAR(100) NULL,
    materialGrade    NVARCHAR(120) NULL,
    processType      NVARCHAR(120) NULL,
    specifications   NVARCHAR(500) NULL,
    createdAt        DATETIME2     NOT NULL CONSTRAINT DF_Parts_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Parts_Facility CHECK (
      facility IN (N'Foundry', N'Machine Shop', N'Foundry & Machine Shop')
    ),
    CONSTRAINT CK_Parts_CompanyIdsJson CHECK (
      companyIdsJson IS NULL OR ISJSON(companyIdsJson) = 1
    )
  );
END;
GO

-- 2.7 Master Change Request Workflow Record (7 Stages + Close-Out Lifecycle)
IF OBJECT_ID(N'dbo.ChangeRequests', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChangeRequests (
    id                   NVARCHAR(64)  NOT NULL CONSTRAINT PK_ChangeRequests PRIMARY KEY,
    pcrfNo               NVARCHAR(64)  NOT NULL CONSTRAINT UQ_ChangeRequests_PcrfNo UNIQUE,
    companyId            NVARCHAR(64)  NULL CONSTRAINT FK_ChangeRequests_Companies FOREIGN KEY REFERENCES dbo.Companies(id),
    companyName          NVARCHAR(200) NULL,
    title                NVARCHAR(300) NOT NULL,
    priority             NVARCHAR(32)  NOT NULL CONSTRAINT DF_ChangeRequests_Priority DEFAULT (N'Normal'),
    createdBy            NVARCHAR(150) NOT NULL,
    createdByEmployeeId  NVARCHAR(32)  NOT NULL,
    dueDate              NVARCHAR(32)  NOT NULL,
    currentStage         NVARCHAR(40)  NOT NULL CONSTRAINT DF_ChangeRequests_Stage DEFAULT (N'PCRF'),
    stagePhase           NVARCHAR(32)  NOT NULL CONSTRAINT DF_ChangeRequests_StagePhase DEFAULT (N'CFT_MEMBER_REVIEW'),
    cftMemberReviewJson  NVARCHAR(MAX) NULL CONSTRAINT DF_ChangeRequests_CftReviewJson DEFAULT (N'{"status":"Pending","comments":"","approvals":[],"requiredCount":2}'),
    overallStatus        NVARCHAR(40)  NOT NULL CONSTRAINT DF_ChangeRequests_Status DEFAULT (N'In Review'),
    workflowJson         NVARCHAR(MAX) NOT NULL,
    documentsJson        NVARCHAR(MAX) NOT NULL,
    activityHistoryJson  NVARCHAR(MAX) NOT NULL,
    createdAt            DATETIME2     NOT NULL CONSTRAINT DF_ChangeRequests_CreatedAt DEFAULT (SYSUTCDATETIME()),
    updatedAt            DATETIME2     NOT NULL CONSTRAINT DF_ChangeRequests_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_ChangeRequests_Priority CHECK (
      priority IN (N'Critical', N'High', N'Normal')
    ),
    CONSTRAINT CK_ChangeRequests_Stage CHECK (
      currentStage IN (
        N'PCRF',
        N'FEASIBILITY',
        N'RISK_ANALYSIS',
        N'CHANGE_CHECKLIST',
        N'TIMING_PLAN',
        N'PTR',
        N'PPAP',
        N'CLOSEOUT_SOPS',
        N'CLOSURE'
      )
    ),
    CONSTRAINT CK_ChangeRequests_StagePhase CHECK (
      stagePhase IN (N'FILLING', N'CFT_MEMBER_REVIEW', N'AWAITING_APPROVAL')
    ),
    CONSTRAINT CK_ChangeRequests_Status CHECK (
      overallStatus IN (
        N'Draft',
        N'In Review',
        N'Approved',
        N'In Implementation',
        N'Returned',
        N'Rejected',
        N'Closed'
      )
    ),
    CONSTRAINT CK_ChangeRequests_CftReviewJson CHECK (cftMemberReviewJson IS NULL OR ISJSON(cftMemberReviewJson) = 1),
    CONSTRAINT CK_ChangeRequests_WorkflowJson CHECK (ISJSON(workflowJson) = 1),
    CONSTRAINT CK_ChangeRequests_DocumentsJson CHECK (ISJSON(documentsJson) = 1),
    CONSTRAINT CK_ChangeRequests_HistoryJson CHECK (ISJSON(activityHistoryJson) = 1)
  );
END;
GO

-- 2.8 Form 1: Process Change Requisition Form (QF/07/MRO-15)
IF OBJECT_ID(N'dbo.Form1_PCRF', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form1_PCRF (
    pcrfId        NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form1_PCRF PRIMARY KEY
                  CONSTRAINT FK_Form1_PCRF_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    pcrfNo        NVARCHAR(64)  NOT NULL,
    formDataJson  NVARCHAR(MAX) NOT NULL,
    updatedAt     DATETIME2     NOT NULL CONSTRAINT DF_Form1_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form1_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.9 Form 2: Feasibility Report for Change Request (QF/07/MRO-02)
IF OBJECT_ID(N'dbo.Form2_Feasibility', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form2_Feasibility (
    pcrfId        NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form2_Feasibility PRIMARY KEY
                  CONSTRAINT FK_Form2_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    conclusion    NVARCHAR(32)  NOT NULL CONSTRAINT DF_Form2_Conclusion DEFAULT (N'PENDING'),
    formDataJson  NVARCHAR(MAX) NOT NULL,
    updatedAt     DATETIME2     NOT NULL CONSTRAINT DF_Form2_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form2_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.10 Form 3: Risk Analysis Check Sheet (QF/07/MKT-14)
IF OBJECT_ID(N'dbo.Form3_RiskAnalysis', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form3_RiskAnalysis (
    pcrfId             NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form3_RiskAnalysis PRIMARY KEY
                       CONSTRAINT FK_Form3_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    overallRiskLevel   NVARCHAR(8)   NOT NULL CONSTRAINT DF_Form3_RiskLevel DEFAULT (N'L'),
    conclusion         NVARCHAR(32)  NOT NULL CONSTRAINT DF_Form3_Conclusion DEFAULT (N'Pending'),
    selectedRiskCount  INT           NOT NULL CONSTRAINT DF_Form3_SelectedRiskCount DEFAULT (0),
    formDataJson       NVARCHAR(MAX) NOT NULL,
    updatedAt          DATETIME2     NOT NULL CONSTRAINT DF_Form3_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form3_RiskLevel CHECK (overallRiskLevel IN (N'H', N'M', N'L')),
    CONSTRAINT CK_Form3_SelectedRiskCount CHECK (selectedRiskCount >= 0),
    CONSTRAINT CK_Form3_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.11 Form 3 Selected Risk Analysis Points (Selective Per-Category Items; HIGH/MEDIUM/LOW)
IF OBJECT_ID(N'dbo.Form3_RiskAnalysisItems', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form3_RiskAnalysisItems (
    id             NVARCHAR(64)   NOT NULL CONSTRAINT PK_Form3_RiskAnalysisItems PRIMARY KEY,
    pcrfId         NVARCHAR(64)   NOT NULL
                   CONSTRAINT FK_Form3Items_Form3 FOREIGN KEY REFERENCES dbo.Form3_RiskAnalysis(pcrfId) ON DELETE CASCADE,
    category       NVARCHAR(32)   NOT NULL,
    riskPoint      NVARCHAR(200)  NOT NULL,
    controlMethod  NVARCHAR(500)  NOT NULL CONSTRAINT DF_Form3Items_ControlMethod DEFAULT (N''),
    riskLevel      NVARCHAR(16)   NOT NULL CONSTRAINT DF_Form3Items_RiskLevel DEFAULT (N'LOW'),
    effectOnQCD    NVARCHAR(100)  NOT NULL CONSTRAINT DF_Form3Items_EffectOnQCD DEFAULT (N''),
    actions        NVARCHAR(1000) NOT NULL CONSTRAINT DF_Form3Items_Actions DEFAULT (N''),
    sortOrder      INT            NOT NULL CONSTRAINT DF_Form3Items_SortOrder DEFAULT (0),
    updatedAt      DATETIME2      NOT NULL CONSTRAINT DF_Form3Items_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form3Items_Category CHECK (
      category IN (N'Man', N'Method', N'Machine', N'Material', N'Cost', N'Quality', N'Delivery')
    ),
    CONSTRAINT CK_Form3Items_RiskLevel CHECK (
      riskLevel IN (N'HIGH', N'MEDIUM', N'LOW')
    )
  );
END;
GO

-- 2.12 Form 4: Timing Plan (QF/07/MKT-08)
IF OBJECT_ID(N'dbo.Form4_TimingPlan', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form4_TimingPlan (
    pcrfId          NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form4_TimingPlan PRIMARY KEY
                    CONSTRAINT FK_Form4_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    goForNextPhase  NVARCHAR(16)  NOT NULL CONSTRAINT DF_Form4_GoNext DEFAULT (N'Pending'),
    formDataJson    NVARCHAR(MAX) NOT NULL,
    updatedAt       DATETIME2     NOT NULL CONSTRAINT DF_Form4_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form4_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.13 Form 5: Checklist for Managing and Tracking Change (QF/07/MRO-03)
IF OBJECT_ID(N'dbo.Form5_ChangeChecklist', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form5_ChangeChecklist (
    pcrfId        NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form5_ChangeChecklist PRIMARY KEY
                  CONSTRAINT FK_Form5_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    formDataJson  NVARCHAR(MAX) NOT NULL,
    updatedAt     DATETIME2     NOT NULL CONSTRAINT DF_Form5_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form5_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.14 Form 6: PTR Initiation Form (QF/07/MRO-16 - PTR 1 -> PTR 2 -> PTR 3)
IF OBJECT_ID(N'dbo.Form6_PTR', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form6_PTR (
    pcrfId        NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form6_PTR PRIMARY KEY
                  CONSTRAINT FK_Form6_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    ptr1Status    NVARCHAR(16)  NOT NULL CONSTRAINT DF_Form6_Ptr1 DEFAULT (N'Pending'),
    ptr2Status    NVARCHAR(16)  NOT NULL CONSTRAINT DF_Form6_Ptr2 DEFAULT (N'Pending'),
    ptr3Status    NVARCHAR(16)  NOT NULL CONSTRAINT DF_Form6_Ptr3 DEFAULT (N'Pending'),
    formDataJson  NVARCHAR(MAX) NOT NULL,
    updatedAt     DATETIME2     NOT NULL CONSTRAINT DF_Form6_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form6_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.15 Form 7: PPAP Initiation Form cum Production Report (QF/07/MRO-05)
IF OBJECT_ID(N'dbo.Form7_PPAP', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Form7_PPAP (
    pcrfId            NVARCHAR(64)  NOT NULL CONSTRAINT PK_Form7_PPAP PRIMARY KEY
                      CONSTRAINT FK_Form7_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    submissionStatus  NVARCHAR(16)  NOT NULL CONSTRAINT DF_Form7_Status DEFAULT (N'Pending'),
    formDataJson      NVARCHAR(MAX) NOT NULL,
    updatedAt         DATETIME2     NOT NULL CONSTRAINT DF_Form7_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Form7_Json CHECK (ISJSON(formDataJson) = 1)
  );
END;
GO

-- 2.16 Workflow Notifications
IF OBJECT_ID(N'dbo.Notifications', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Notifications (
    id               NVARCHAR(64)  NOT NULL CONSTRAINT PK_Notifications PRIMARY KEY,
    type             NVARCHAR(64)  NOT NULL,
    title            NVARCHAR(250) NOT NULL,
    message          NVARCHAR(MAX) NOT NULL,
    pcrfId           NVARCHAR(64)  NOT NULL CONSTRAINT FK_Notifications_ChangeRequests FOREIGN KEY REFERENCES dbo.ChangeRequests(id) ON DELETE CASCADE,
    pcrfNo           NVARCHAR(64)  NOT NULL,
    targetRolesJson  NVARCHAR(MAX) NOT NULL,
    isRead           BIT           NOT NULL CONSTRAINT DF_Notifications_IsRead DEFAULT (0),
    createdAt        DATETIME2     NOT NULL CONSTRAINT DF_Notifications_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Notifications_RolesJson CHECK (ISJSON(targetRolesJson) = 1)
  );
END;
GO

-- 2.17 Immutable Audit Trail Logs
IF OBJECT_ID(N'dbo.AuditLogs', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.AuditLogs (
    id          NVARCHAR(64)  NOT NULL CONSTRAINT PK_AuditLogs PRIMARY KEY,
    timestamp   DATETIME2     NOT NULL CONSTRAINT DF_AuditLogs_Timestamp DEFAULT (SYSUTCDATETIME()),
    actorId     NVARCHAR(64)  NOT NULL CONSTRAINT DF_AuditLogs_ActorId DEFAULT (N'SYSTEM'),
    actorName   NVARCHAR(150) NOT NULL,
    actorRole   NVARCHAR(32)  NOT NULL,
    entityType  NVARCHAR(64)  NOT NULL CONSTRAINT DF_AuditLogs_EntityType DEFAULT (N'PCRF'),
    entityId    NVARCHAR(64)  NOT NULL,
    action      NVARCHAR(64)  NOT NULL,
    details     NVARCHAR(MAX) NOT NULL
  );
END;
GO

-- ============================================================================
-- SECTION 3: PERFORMANCE & INTEGRITY INDEXES
-- (Dynamic SQL inside IF NOT EXISTS prevents SSMS/SSDT IntelliSense collision
--  errors when [SACL] already exists on the server before script execution.)
-- ============================================================================
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UQ_Users_OneAccountPerCompany' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
  EXEC (N'CREATE UNIQUE NONCLUSTERED INDEX UQ_Users_OneAccountPerCompany
    ON dbo.Users (companyId)
    WHERE companyId IS NOT NULL;');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_Role_Active' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Users_Role_Active
    ON dbo.Users (role, active)
    INCLUDE (employeeId, username, name, department, facility, changeAccess);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_Username' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Users_Username
    ON dbo.Users (username, active)
    INCLUDE (employeeId, name, role, facility, changeAccess);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_CompanyId' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Users_CompanyId
    ON dbo.Users (companyId, active)
    INCLUDE (employeeId, username, name, role);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Reviewers_ProcessArea' AND object_id = OBJECT_ID(N'dbo.Reviewers'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Reviewers_ProcessArea
    ON dbo.Reviewers (processArea, name)
    INCLUDE (email);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Customers_CompanyId' AND object_id = OBJECT_ID(N'dbo.Customers'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Customers_CompanyId
    ON dbo.Customers (companyId, code);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Parts_CompanyId' AND object_id = OBJECT_ID(N'dbo.Parts'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Parts_CompanyId
    ON dbo.Parts (companyId, partNumber);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ChangeRequests_Stage_Phase_Status' AND object_id = OBJECT_ID(N'dbo.ChangeRequests'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_ChangeRequests_Stage_Phase_Status
    ON dbo.ChangeRequests (currentStage, stagePhase, overallStatus, updatedAt DESC);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ChangeRequests_CompanyId' AND object_id = OBJECT_ID(N'dbo.ChangeRequests'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_ChangeRequests_CompanyId
    ON dbo.ChangeRequests (companyId, createdAt DESC);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Form3_RiskLevel' AND object_id = OBJECT_ID(N'dbo.Form3_RiskAnalysis'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Form3_RiskLevel
    ON dbo.Form3_RiskAnalysis (overallRiskLevel, conclusion)
    INCLUDE (selectedRiskCount);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Form3_RiskAnalysisItems_PcrfId' AND object_id = OBJECT_ID(N'dbo.Form3_RiskAnalysisItems'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Form3_RiskAnalysisItems_PcrfId
    ON dbo.Form3_RiskAnalysisItems (pcrfId, category, sortOrder)
    INCLUDE (riskPoint, riskLevel, effectOnQCD);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Form3_RiskAnalysisItems_RiskLevel' AND object_id = OBJECT_ID(N'dbo.Form3_RiskAnalysisItems'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Form3_RiskAnalysisItems_RiskLevel
    ON dbo.Form3_RiskAnalysisItems (riskLevel, category);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Form7_SubmissionStatus' AND object_id = OBJECT_ID(N'dbo.Form7_PPAP'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Form7_SubmissionStatus
    ON dbo.Form7_PPAP (submissionStatus);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Notifications_CreatedAt' AND object_id = OBJECT_ID(N'dbo.Notifications'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Notifications_CreatedAt
    ON dbo.Notifications (createdAt DESC, isRead);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Notifications_PcrfId' AND object_id = OBJECT_ID(N'dbo.Notifications'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_Notifications_PcrfId
    ON dbo.Notifications (pcrfId, createdAt DESC);');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_AuditLogs_Timestamp' AND object_id = OBJECT_ID(N'dbo.AuditLogs'))
BEGIN
  EXEC (N'CREATE NONCLUSTERED INDEX IX_AuditLogs_Timestamp
    ON dbo.AuditLogs (timestamp DESC)
    INCLUDE (actorId, actorName, actorRole, entityType, action, entityId);');
END;
GO

-- ============================================================================
-- SECTION 4: MANAGEMENT, USER & REVIEWER DIRECTORY & ANALYTICS VIEWS
-- ============================================================================

-- 4.1 User Directory & Profile Overview (Excludes Password Hashes; Includes Reporting Hierarchy)
IF OBJECT_ID(N'dbo.vw_UserDirectory', N'V') IS NOT NULL
  DROP VIEW dbo.vw_UserDirectory;
GO
CREATE VIEW dbo.vw_UserDirectory AS
SELECT
  u.id,
  u.employeeId,
  COALESCE(u.username, u.employeeId) AS username,
  u.name,
  u.email,
  u.phone,
  u.role,
  u.changeAccess,
  u.department,
  u.title,
  u.facility,
  u.plantLocation,
  u.bio,
  u.avatarInitials,
  u.emailNotifications,
  u.inAppNotifications,
  u.companyId,
  c.code AS companyCode,
  CASE WHEN c.id IS NOT NULL THEN CONCAT(c.name, N' (', c.unitName, N')') ELSE NULL END AS companyName,
  u.reportsToUserId,
  mgr.employeeId AS reportsToEmployeeId,
  mgr.name AS reportsToName,
  u.active,
  u.createdAt,
  u.updatedAt
FROM dbo.Users u
LEFT JOIN dbo.Companies c ON u.companyId = c.id
LEFT JOIN dbo.Users mgr   ON u.reportsToUserId = mgr.id;
GO

-- 4.2 Reviewers (CFT Team) Directory View for Admin Dashboard (Name & Email ID Only)
IF OBJECT_ID(N'dbo.vw_ReviewersDirectory', N'V') IS NOT NULL
  DROP VIEW dbo.vw_ReviewersDirectory;
GO
CREATE VIEW dbo.vw_ReviewersDirectory AS
SELECT
  r.id,
  r.name,
  r.email,
  r.processArea,
  r.createdAt
FROM dbo.Reviewers r;
GO

-- 4.3 Complete 7-Form Interconnected Change Request Overview
IF OBJECT_ID(N'dbo.vw_ChangeRequestOverview', N'V') IS NOT NULL
  DROP VIEW dbo.vw_ChangeRequestOverview;
GO
CREATE VIEW dbo.vw_ChangeRequestOverview AS
SELECT
  cr.id,
  cr.pcrfNo,
  cr.title,
  cr.companyId,
  COALESCE(c.code, N'SACL') AS companyCode,
  COALESCE(cr.companyName, c.name) AS companyName,
  c.unitName,
  JSON_VALUE(f1.formDataJson, N'$.customer') AS customer,
  JSON_VALUE(f1.formDataJson, N'$.partName') AS partName,
  JSON_VALUE(f1.formDataJson, N'$.partNo') AS partNo,
  JSON_VALUE(f1.formDataJson, N'$.changeType') AS changeType,
  JSON_VALUE(f1.formDataJson, N'$.facilityScope') AS facilityScope,
  JSON_VALUE(f1.formDataJson, N'$.foundryApprovalStatus') AS foundryApprovalStatus,
  JSON_VALUE(f1.formDataJson, N'$.machineShopApprovalStatus') AS machineShopApprovalStatus,
  JSON_VALUE(f1.formDataJson, N'$.foundryCftMemberStatus') AS foundryCftMemberStatus,
  JSON_VALUE(f1.formDataJson, N'$.machineShopCftMemberStatus') AS machineShopCftMemberStatus,
  cr.priority,
  cr.currentStage,
  cr.stagePhase,
  cr.cftMemberReviewJson,
  JSON_VALUE(cr.cftMemberReviewJson, N'$.status') AS cftMemberReviewStatus,
  cr.overallStatus,
  cr.createdBy,
  cr.createdByEmployeeId,
  cr.dueDate,
  f2.conclusion AS feasibilityConclusion,
  f3.overallRiskLevel AS riskLevel,
  f3.conclusion AS riskConclusion,
  f3.selectedRiskCount AS riskPointsAdded,
  f4.goForNextPhase AS timingPlanGoNext,
  f6.ptr1Status,
  f6.ptr2Status,
  f6.ptr3Status,
  f7.submissionStatus AS ppapSubmissionStatus,
  cr.createdAt,
  cr.updatedAt
FROM dbo.ChangeRequests cr
LEFT JOIN dbo.Companies c              ON cr.companyId = c.id
LEFT JOIN dbo.Form1_PCRF f1            ON cr.id = f1.pcrfId
LEFT JOIN dbo.Form2_Feasibility f2     ON cr.id = f2.pcrfId
LEFT JOIN dbo.Form3_RiskAnalysis f3    ON cr.id = f3.pcrfId
LEFT JOIN dbo.Form4_TimingPlan f4      ON cr.id = f4.pcrfId
LEFT JOIN dbo.Form5_ChangeChecklist f5 ON cr.id = f5.pcrfId
LEFT JOIN dbo.Form6_PTR f6             ON cr.id = f6.pcrfId
LEFT JOIN dbo.Form7_PPAP f7            ON cr.id = f7.pcrfId;
GO

-- 4.4 Company / OEM Partner Workload KPIs
IF OBJECT_ID(N'dbo.vw_CompanyUnitKPI', N'V') IS NOT NULL
  DROP VIEW dbo.vw_CompanyUnitKPI;
GO
CREATE VIEW dbo.vw_CompanyUnitKPI AS
SELECT
  c.id AS companyId,
  c.code AS companyCode,
  c.name AS companyName,
  c.unitName,
  c.facilityType,
  c.location,
  c.active,
  SUM(CASE WHEN cr.id IS NOT NULL THEN 1 ELSE 0 END) AS totalRequests,
  SUM(CASE WHEN cr.overallStatus NOT IN (N'Closed', N'Rejected') AND cr.id IS NOT NULL THEN 1 ELSE 0 END) AS openRequests,
  SUM(CASE WHEN cr.overallStatus = N'Closed' THEN 1 ELSE 0 END) AS closedRequests,
  SUM(CASE WHEN f3.overallRiskLevel = N'H' THEN 1 ELSE 0 END) AS highRiskRequests
FROM dbo.Companies c
LEFT JOIN dbo.ChangeRequests cr     ON c.id = cr.companyId
LEFT JOIN dbo.Form3_RiskAnalysis f3 ON cr.id = f3.pcrfId
GROUP BY c.id, c.code, c.name, c.unitName, c.facilityType, c.location, c.active;
GO

-- 4.5 Active Pending Approvals Queue (Includes Turn-Based stagePhase & Facility Scope)
IF OBJECT_ID(N'dbo.vw_PendingApprovalsQueue', N'V') IS NOT NULL
  DROP VIEW dbo.vw_PendingApprovalsQueue;
GO
CREATE VIEW dbo.vw_PendingApprovalsQueue AS
SELECT
  cr.id,
  cr.pcrfNo,
  cr.companyId,
  cr.title,
  cr.priority,
  cr.currentStage,
  cr.stagePhase,
  cr.cftMemberReviewJson,
  JSON_VALUE(cr.cftMemberReviewJson, N'$.status') AS cftMemberReviewStatus,
  cr.overallStatus,
  JSON_VALUE(f1.formDataJson, N'$.facilityScope') AS facilityScope,
  JSON_VALUE(f1.formDataJson, N'$.foundryCftMemberStatus') AS foundryCftMemberStatus,
  JSON_VALUE(f1.formDataJson, N'$.machineShopCftMemberStatus') AS machineShopCftMemberStatus,
  cr.createdBy,
  cr.dueDate,
  f3.overallRiskLevel,
  f3.selectedRiskCount,
  f2.conclusion AS feasibilityStatus,
  f4.goForNextPhase AS timingApproval,
  f6.ptr1Status,
  f6.ptr2Status,
  f6.ptr3Status,
  f7.submissionStatus AS ppapStatus,
  cr.updatedAt
FROM dbo.ChangeRequests cr
LEFT JOIN dbo.Form1_PCRF f1           ON cr.id = f1.pcrfId
LEFT JOIN dbo.Form2_Feasibility f2    ON cr.id = f2.pcrfId
LEFT JOIN dbo.Form3_RiskAnalysis f3   ON cr.id = f3.pcrfId
LEFT JOIN dbo.Form4_TimingPlan f4     ON cr.id = f4.pcrfId
LEFT JOIN dbo.Form6_PTR f6            ON cr.id = f6.pcrfId
LEFT JOIN dbo.Form7_PPAP f7           ON cr.id = f7.pcrfId
WHERE cr.overallStatus NOT IN (N'Closed', N'Rejected');
GO

-- 4.6 Form 3 Risk Analysis Breakdown (Added Risk Points Only — HIGH / MEDIUM / LOW)
IF OBJECT_ID(N'dbo.vw_RiskAnalysisSummary', N'V') IS NOT NULL
  DROP VIEW dbo.vw_RiskAnalysisSummary;
GO
CREATE VIEW dbo.vw_RiskAnalysisSummary AS
SELECT
  cr.id AS pcrfId,
  cr.pcrfNo,
  cr.title,
  f3.overallRiskLevel,
  f3.conclusion,
  COUNT(ri.id) AS totalAddedRisks,
  SUM(CASE WHEN ri.riskLevel = N'HIGH'   THEN 1 ELSE 0 END) AS highRiskCount,
  SUM(CASE WHEN ri.riskLevel = N'MEDIUM' THEN 1 ELSE 0 END) AS mediumRiskCount,
  SUM(CASE WHEN ri.riskLevel = N'LOW'    THEN 1 ELSE 0 END) AS lowRiskCount,
  f3.updatedAt
FROM dbo.ChangeRequests cr
INNER JOIN dbo.Form3_RiskAnalysis f3      ON cr.id = f3.pcrfId
LEFT JOIN dbo.Form3_RiskAnalysisItems ri  ON f3.pcrfId = ri.pcrfId
GROUP BY
  cr.id,
  cr.pcrfNo,
  cr.title,
  f3.overallRiskLevel,
  f3.conclusion,
  f3.updatedAt;
GO

-- ============================================================================
-- SECTION 5: OPERATIONAL STORED PROCEDURES
-- ============================================================================

-- 5.1 Self-Service User Profile Update (Restricted to Safe Profile Fields Only)
IF OBJECT_ID(N'dbo.sp_UpdateUserProfile', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_UpdateUserProfile;
GO
CREATE PROCEDURE dbo.sp_UpdateUserProfile
  @userId              NVARCHAR(64),
  @name                NVARCHAR(150) = NULL,
  @email               NVARCHAR(150) = NULL,
  @phone               NVARCHAR(32)  = NULL,
  @department          NVARCHAR(120) = NULL,
  @title               NVARCHAR(150) = NULL,
  @facility            NVARCHAR(64)  = NULL,
  @plantLocation       NVARCHAR(150) = NULL,
  @bio                 NVARCHAR(500) = NULL,
  @avatarInitials      NVARCHAR(8)   = NULL,
  @emailNotifications  BIT           = NULL,
  @inAppNotifications  BIT           = NULL
AS
BEGIN
  SET NOCOUNT ON;

  UPDATE dbo.Users
  SET
    name               = COALESCE(@name, name),
    email              = COALESCE(@email, email),
    phone              = COALESCE(@phone, phone),
    department         = COALESCE(@department, department),
    title              = COALESCE(@title, title),
    facility           = COALESCE(@facility, facility),
    plantLocation      = COALESCE(@plantLocation, plantLocation),
    bio                = COALESCE(@bio, bio),
    avatarInitials     = COALESCE(@avatarInitials, avatarInitials),
    emailNotifications = COALESCE(@emailNotifications, emailNotifications),
    inAppNotifications = COALESCE(@inAppNotifications, inAppNotifications),
    updatedAt          = SYSUTCDATETIME()
  WHERE id = @userId AND active = 1;

  SELECT * FROM dbo.vw_UserDirectory WHERE id = @userId;
END;
GO

-- 5.2 Fetch Full Change Request + All 7 Forms by ID or PCRF Number
IF OBJECT_ID(N'dbo.sp_GetChangeRequestBundle', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_GetChangeRequestBundle;
GO
CREATE PROCEDURE dbo.sp_GetChangeRequestBundle
  @pcrfKey NVARCHAR(64)
AS
BEGIN
  SET NOCOUNT ON;

  SELECT
    cr.*,
    f1.formDataJson AS form1Json,
    f2.formDataJson AS form2Json,
    f3.formDataJson AS form3Json,
    f4.formDataJson AS form4Json,
    f5.formDataJson AS form5Json,
    f6.formDataJson AS form6Json,
    f7.formDataJson AS form7Json
  FROM dbo.ChangeRequests cr
  LEFT JOIN dbo.Form1_PCRF f1            ON cr.id = f1.pcrfId
  LEFT JOIN dbo.Form2_Feasibility f2     ON cr.id = f2.pcrfId
  LEFT JOIN dbo.Form3_RiskAnalysis f3    ON cr.id = f3.pcrfId
  LEFT JOIN dbo.Form4_TimingPlan f4      ON cr.id = f4.pcrfId
  LEFT JOIN dbo.Form5_ChangeChecklist f5 ON cr.id = f5.pcrfId
  LEFT JOIN dbo.Form6_PTR f6             ON cr.id = f6.pcrfId
  LEFT JOIN dbo.Form7_PPAP f7            ON cr.id = f7.pcrfId
  WHERE cr.id = @pcrfKey OR cr.pcrfNo = @pcrfKey;
END;
GO

-- 5.3 Executive Dashboard KPI Summary (Includes Reviewers & Stage Phase Breakdown)
IF OBJECT_ID(N'dbo.sp_GetDashboardSummary', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_GetDashboardSummary;
GO
CREATE PROCEDURE dbo.sp_GetDashboardSummary
AS
BEGIN
  SET NOCOUNT ON;

  SELECT
    COUNT(*) AS totalRequests,
    SUM(CASE WHEN overallStatus NOT IN (N'Closed', N'Rejected') THEN 1 ELSE 0 END) AS openRequests,
    SUM(CASE WHEN overallStatus NOT IN (N'Closed', N'Rejected') AND stagePhase = N'CFT_MEMBER_REVIEW' THEN 1 ELSE 0 END) AS awaitingCftReviewCount,
    SUM(CASE WHEN overallStatus NOT IN (N'Closed', N'Rejected') AND stagePhase = N'AWAITING_APPROVAL' THEN 1 ELSE 0 END) AS awaitingApprovalCount,
    SUM(CASE WHEN overallStatus NOT IN (N'Closed', N'Rejected') AND stagePhase = N'FILLING' THEN 1 ELSE 0 END) AS awaitingInitiatorInputCount,
    SUM(CASE WHEN overallStatus = N'Closed' THEN 1 ELSE 0 END) AS closedRequests,
    SUM(CASE WHEN priority = N'Critical' THEN 1 ELSE 0 END) AS criticalPriorityCount,
    (SELECT COUNT(*) FROM dbo.Form3_RiskAnalysis WHERE overallRiskLevel = N'H') AS highRiskCount,
    (SELECT COUNT(*) FROM dbo.Companies WHERE active = 1) AS activeCompaniesCount,
    (SELECT COUNT(*) FROM dbo.Users WHERE active = 1) AS activeUsersCount,
    (SELECT COUNT(*) FROM dbo.Reviewers) AS reviewersCount
  FROM dbo.ChangeRequests;

  SELECT currentStage, stagePhase, COUNT(*) AS stageCount
  FROM dbo.ChangeRequests
  GROUP BY currentStage, stagePhase
  ORDER BY stageCount DESC;
END;
GO

-- 5.4 Append Immutable Audit Trail Event
IF OBJECT_ID(N'dbo.sp_RecordAuditEvent', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_RecordAuditEvent;
GO
CREATE PROCEDURE dbo.sp_RecordAuditEvent
  @actorId     NVARCHAR(64)  = N'SYSTEM',
  @actorName   NVARCHAR(150),
  @actorRole   NVARCHAR(32),
  @entityType  NVARCHAR(64)  = N'PCRF',
  @entityId    NVARCHAR(64),
  @action      NVARCHAR(64),
  @details     NVARCHAR(MAX)
AS
BEGIN
  SET NOCOUNT ON;

  INSERT INTO dbo.AuditLogs (id, actorId, actorName, actorRole, entityType, entityId, action, details)
  VALUES (
    CONCAT(N'aud-', REPLACE(CONVERT(NVARCHAR(36), NEWID()), N'-', N'')),
    COALESCE(@actorId, N'SYSTEM'),
    @actorName,
    @actorRole,
    COALESCE(@entityType, N'PCRF'),
    @entityId,
    @action,
    @details
  );
END;
GO

-- 5.5 Sync Form 3 Selected Risk Analysis Items (Strict HIGH / MEDIUM / LOW)
IF OBJECT_ID(N'dbo.sp_SyncForm3RiskItems', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_SyncForm3RiskItems;
GO
CREATE PROCEDURE dbo.sp_SyncForm3RiskItems
  @pcrfId       NVARCHAR(64),
  @conclusion   NVARCHAR(32)  = N'Pending',
  @formDataJson NVARCHAR(MAX)
AS
BEGIN
  SET NOCOUNT ON;

  IF ISJSON(@formDataJson) <> 1
  BEGIN
    RAISERROR(N'Invalid Form 3 JSON payload.', 16, 1);
    RETURN;
  END

  IF EXISTS (
    SELECT 1
    FROM OPENJSON(@formDataJson, N'$.riskRows')
    WITH (
      riskPoint NVARCHAR(200) N'$.riskPoint',
      riskLevel NVARCHAR(16)  N'$.riskLevel'
    ) j
    WHERE NULLIF(LTRIM(RTRIM(j.riskPoint)), N'') IS NOT NULL
      AND UPPER(COALESCE(LTRIM(RTRIM(j.riskLevel)), N'')) NOT IN (N'HIGH', N'MEDIUM', N'LOW', N'NA')
  )
  BEGIN
    RAISERROR(N'Please select a risk level (HIGH, MEDIUM, or LOW) for every added risk point.', 16, 1);
    RETURN;
  END

  DELETE FROM dbo.Form3_RiskAnalysisItems
  WHERE pcrfId = @pcrfId;

  ;WITH ParsedItems AS (
    SELECT
      LEFT(CONCAT(@pcrfId, N':', COALESCE(NULLIF(LTRIM(RTRIM(j.id)), N''), CONCAT(N'risk-', ROW_NUMBER() OVER (ORDER BY (SELECT NULL))))), 64) AS itemId,
      CASE
        WHEN j.category IN (N'Man', N'Method', N'Machine', N'Material', N'Cost', N'Quality', N'Delivery')
          THEN j.category
        ELSE N'Method'
      END AS category,
      LEFT(LTRIM(RTRIM(j.riskPoint)), 200) AS riskPoint,
      LEFT(COALESCE(LTRIM(RTRIM(j.controlMethod)), N''), 500) AS controlMethod,
      UPPER(LTRIM(RTRIM(j.riskLevel))) AS riskLevel,
      LEFT(COALESCE(LTRIM(RTRIM(j.effectOnQCD)), N''), 100) AS effectOnQCD,
      LEFT(COALESCE(LTRIM(RTRIM(j.actions)), N''), 1000) AS actions,
      ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS sortOrder
    FROM OPENJSON(@formDataJson, N'$.riskRows')
    WITH (
      id            NVARCHAR(64)   N'$.id',
      category      NVARCHAR(32)   N'$.category',
      riskPoint     NVARCHAR(200)  N'$.riskPoint',
      controlMethod NVARCHAR(500)  N'$.controlMethod',
      riskLevel     NVARCHAR(16)   N'$.riskLevel',
      effectOnQCD   NVARCHAR(100)  N'$.effectOnQCD',
      actions       NVARCHAR(1000) N'$.actions'
    ) j
    WHERE NULLIF(LTRIM(RTRIM(j.riskPoint)), N'') IS NOT NULL
      AND UPPER(LTRIM(RTRIM(j.riskLevel))) IN (N'HIGH', N'MEDIUM', N'LOW')
  )
  INSERT INTO dbo.Form3_RiskAnalysisItems
    (id, pcrfId, category, riskPoint, controlMethod, riskLevel, effectOnQCD, actions, sortOrder)
  SELECT
    itemId, @pcrfId, category, riskPoint, controlMethod, riskLevel, effectOnQCD, actions, sortOrder
  FROM ParsedItems;

  DECLARE @selectedCount INT = 0;
  DECLARE @computedOverall NVARCHAR(8) = N'L';

  SELECT
    @selectedCount = COUNT(*),
    @computedOverall = CASE
      WHEN SUM(CASE WHEN riskLevel = N'HIGH'   THEN 1 ELSE 0 END) > 0 THEN N'H'
      WHEN SUM(CASE WHEN riskLevel = N'MEDIUM' THEN 1 ELSE 0 END) > 0 THEN N'M'
      ELSE N'L'
    END
  FROM dbo.Form3_RiskAnalysisItems
  WHERE pcrfId = @pcrfId;

  UPDATE dbo.Form3_RiskAnalysis
  SET
    overallRiskLevel  = @computedOverall,
    conclusion        = COALESCE(NULLIF(@conclusion, N''), conclusion),
    selectedRiskCount = @selectedCount,
    formDataJson      = @formDataJson,
    updatedAt         = SYSUTCDATETIME()
  WHERE pcrfId = @pcrfId;

  SELECT * FROM dbo.vw_RiskAnalysisSummary WHERE pcrfId = @pcrfId;
END;
GO

-- 5.6 Record Mandatory-Comment Stage Approval / Return / Reject Decision
IF OBJECT_ID(N'dbo.sp_RecordStageDecision', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_RecordStageDecision;
GO
CREATE PROCEDURE dbo.sp_RecordStageDecision
  @pcrfId               NVARCHAR(64),
  @decision             NVARCHAR(16),
  @comments             NVARCHAR(MAX),
  @actorId              NVARCHAR(64),
  @actorName            NVARCHAR(150),
  @actorRole            NVARCHAR(32),
  @nextStage            NVARCHAR(40),
  @nextStagePhase       NVARCHAR(32),
  @nextStatus           NVARCHAR(40),
  @workflowJson         NVARCHAR(MAX),
  @historyJson          NVARCHAR(MAX),
  @cftMemberReviewJson  NVARCHAR(MAX) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF NULLIF(LTRIM(RTRIM(@comments)), N'') IS NULL
  BEGIN
    RAISERROR(N'Review comments are required before recording a workflow decision.', 16, 1);
    RETURN;
  END

  IF UPPER(LTRIM(RTRIM(@decision))) NOT IN (N'APPROVE', N'RETURN', N'REJECT')
  BEGIN
    RAISERROR(N'Decision must be APPROVE, RETURN, or REJECT.', 16, 1);
    RETURN;
  END

  IF ISJSON(@workflowJson) <> 1 OR ISJSON(@historyJson) <> 1
  BEGIN
    RAISERROR(N'Invalid workflow or activity history JSON payload.', 16, 1);
    RETURN;
  END

  IF @cftMemberReviewJson IS NOT NULL AND ISJSON(@cftMemberReviewJson) <> 1
  BEGIN
    RAISERROR(N'Invalid CFT member review JSON payload.', 16, 1);
    RETURN;
  END

  UPDATE dbo.ChangeRequests
  SET
    currentStage        = @nextStage,
    stagePhase          = @nextStagePhase,
    overallStatus       = @nextStatus,
    cftMemberReviewJson = COALESCE(@cftMemberReviewJson, cftMemberReviewJson),
    workflowJson        = @workflowJson,
    activityHistoryJson = @historyJson,
    updatedAt           = SYSUTCDATETIME()
  WHERE id = @pcrfId;

  DECLARE @auditDetails NVARCHAR(MAX) = CONCAT(
    N'Decision: ', UPPER(LTRIM(RTRIM(@decision))),
    N' | Stage: ', @nextStage,
    N' | Comments: ', LTRIM(RTRIM(@comments))
  );

  EXEC dbo.sp_RecordAuditEvent
    @actorId    = @actorId,
    @actorName  = @actorName,
    @actorRole  = @actorRole,
    @entityType = N'PCRF',
    @entityId   = @pcrfId,
    @action     = @decision,
    @details    = @auditDetails;

  SELECT * FROM dbo.vw_ChangeRequestOverview WHERE id = @pcrfId;
END;
GO

-- 5.7 Record CFT Member Review (2-Member Quorum Gate Before CFT Leader Approval)
IF OBJECT_ID(N'dbo.sp_RecordCftMemberReview', N'P') IS NOT NULL
  DROP PROCEDURE dbo.sp_RecordCftMemberReview;
GO
CREATE PROCEDURE dbo.sp_RecordCftMemberReview
  @pcrfId               NVARCHAR(64),
  @decision             NVARCHAR(16),
  @comments             NVARCHAR(MAX),
  @actorId              NVARCHAR(64),
  @actorName            NVARCHAR(150),
  @actorRole            NVARCHAR(32),
  @nextStagePhase       NVARCHAR(32),
  @nextStatus           NVARCHAR(40),
  @cftMemberReviewJson  NVARCHAR(MAX),
  @workflowJson         NVARCHAR(MAX),
  @historyJson          NVARCHAR(MAX),
  @form1Json            NVARCHAR(MAX) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  IF NULLIF(LTRIM(RTRIM(@comments)), N'') IS NULL
  BEGIN
    RAISERROR(N'CFT review comments are required.', 16, 1);
    RETURN;
  END

  IF UPPER(LTRIM(RTRIM(@decision))) NOT IN (N'RECOMMEND', N'RETURN')
  BEGIN
    RAISERROR(N'CFT review decision must be RECOMMEND or RETURN.', 16, 1);
    RETURN;
  END

  IF @nextStagePhase NOT IN (N'FILLING', N'CFT_MEMBER_REVIEW', N'AWAITING_APPROVAL')
  BEGIN
    RAISERROR(N'Invalid stage phase transition.', 16, 1);
    RETURN;
  END

  IF ISJSON(@cftMemberReviewJson) <> 1 OR ISJSON(@workflowJson) <> 1 OR ISJSON(@historyJson) <> 1
  BEGIN
    RAISERROR(N'Invalid CFT review, workflow, or activity history JSON payload.', 16, 1);
    RETURN;
  END

  IF @form1Json IS NOT NULL AND ISJSON(@form1Json) <> 1
  BEGIN
    RAISERROR(N'Invalid Form 1 JSON payload.', 16, 1);
    RETURN;
  END

  UPDATE dbo.ChangeRequests
  SET
    stagePhase          = @nextStagePhase,
    overallStatus       = @nextStatus,
    cftMemberReviewJson = @cftMemberReviewJson,
    workflowJson        = @workflowJson,
    activityHistoryJson = @historyJson,
    updatedAt           = SYSUTCDATETIME()
  WHERE id = @pcrfId;

  IF @form1Json IS NOT NULL
  BEGIN
    UPDATE dbo.Form1_PCRF
    SET
      formDataJson = @form1Json,
      updatedAt    = SYSUTCDATETIME()
    WHERE pcrfId = @pcrfId;
  END

  DECLARE @auditAction NVARCHAR(64) = CASE
    WHEN UPPER(LTRIM(RTRIM(@decision))) = N'RETURN' THEN N'CFT_MEMBER_RETURNED'
    WHEN @nextStagePhase = N'AWAITING_APPROVAL' THEN N'CFT_QUORUM_COMPLETED'
    ELSE N'CFT_MEMBER_REVIEW_1_OF_2'
  END;

  DECLARE @auditDetails NVARCHAR(MAX) = CONCAT(
    N'CFT Review: ', UPPER(LTRIM(RTRIM(@decision))),
    N' | Next Phase: ', @nextStagePhase,
    N' | Comments: ', LTRIM(RTRIM(@comments))
  );

  EXEC dbo.sp_RecordAuditEvent
    @actorId    = @actorId,
    @actorName  = @actorName,
    @actorRole  = @actorRole,
    @entityType = N'PCRF',
    @entityId   = @pcrfId,
    @action     = @auditAction,
    @details    = @auditDetails;

  SELECT * FROM dbo.vw_ChangeRequestOverview WHERE id = @pcrfId;
END;
GO

-- ============================================================================
-- SECTION 6: SEED DATA — COMPANIES, 43 USERS, 26 REVIEWERS, DEPTS & PARTS
-- ============================================================================

-- 6.1 Seed 4 OEM Customer Companies
MERGE dbo.Companies AS target
USING (VALUES
  (
    N'comp-tml', N'TML-PV', N'Tata Motors Ltd.', N'Passenger Vehicles Division',
    N'Foundry & Machine Shop', N'Pune, Maharashtra', N'27AAACT2727Q1ZW', N'sqa.tata@tatamotors.com', 1
  ),
  (
    N'comp-mm', N'MM-AUTO', N'Mahindra & Mahindra Ltd.', N'Automotive & Farm Division',
    N'Foundry & Machine Shop', N'Chakan, Pune', N'27AAACM3025E1ZZ', N'sqa.mahindra@mahindra.com', 1
  ),
  (
    N'comp-msil', N'MSIL-01', N'Maruti Suzuki India Ltd.', N'Powertrain & Chassis Sourcing',
    N'Machine Shop', N'Gurugram, Haryana', N'06AAACM0829Q1Z8', N'vd.maruti@maruti.co.in', 1
  ),
  (
    N'comp-all', N'ALL-CV', N'Ashok Leyland Ltd.', N'Commercial Vehicles Division',
    N'Machine Shop', N'Ennore / Hosur, Tamil Nadu', N'33AAACA4651L1Z6', N'sqa.leyland@ashokleyland.com', 1
  )
) AS src (id, code, name, unitName, facilityType, location, gstOrRegNo, contactEmail, active)
ON target.id = src.id OR UPPER(target.code) = UPPER(src.code)
WHEN MATCHED THEN
  UPDATE SET
    target.name         = src.name,
    target.unitName     = src.unitName,
    target.facilityType = src.facilityType,
    target.location     = src.location,
    target.gstOrRegNo   = COALESCE(target.gstOrRegNo, src.gstOrRegNo),
    target.contactEmail = COALESCE(target.contactEmail, src.contactEmail),
    target.active       = src.active
WHEN NOT MATCHED THEN
  INSERT (id, code, name, unitName, facilityType, location, gstOrRegNo, contactEmail, active)
  VALUES (src.id, src.code, src.name, src.unitName, src.facilityType, src.location, src.gstOrRegNo, src.contactEmail, src.active);
GO

-- 6.2 Seed 43 Portal User Accounts (Admin + 2 Approvers + 1 Authoriser + 20 Initiators + 15 CFT Reviewers + 4 Company Accounts)
-- Note: Default password for all seeded accounts is password123.
MERGE dbo.Users AS target
USING (VALUES
  -- System Administrator
  (
    N'u-admin', N'ADM001', N'ADM001', N'V. Balasubramanian', N'admin@sakthiauto.com', N'+91 4259 234100',
    N'ADMIN', N'Both', N'Corporate IT & Systems', N'System Administrator', N'Corporate',
    N'Pollachi Corporate HQ, Tamil Nadu',
    N'System governance, user management, and company tracking.',
    N'VB', 1, 1, NULL, NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- A. Casting Process Approver (Foundry CFT Leader)
  (
    N'u-cftl-casting', N'CAST_CFTL', N'abdulnassir.j@sakthiauto.com', N'Mr. P.A.J.Abdulnassir', N'abdulnassir.j@sakthiauto.com', N'+91 4259 234210',
    N'CFT_LEADER', N'Both', N'Casting Process', N'Approver — Casting CFT Leader', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting CFT Leader with full approval rights across Casting process change management forms.',
    N'PA', 1, 1, NULL, NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- B. Machining Process Approver (Machine Shop CFT Leader)
  (
    N'u-cftl-machining', N'MACH_CFTL', N'mohanasundaram.kg@sakthiauto.com', N'Mr.K.G.Mohanasundaram', N'mohanasundaram.kg@sakthiauto.com', N'+91 4259 234310',
    N'CFT_LEADER', N'Both', N'Machining Process', N'Approver — Machining CFT Leader', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'Machining CFT Leader with full approval rights across Machining process change management forms.',
    N'KM', 1, 1, NULL, NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- C. General Authoriser (Plant Head)
  (
    N'u-plant-head', N'PLANT_HEAD', N'gt.arasu@sakthiauto.com', N'Mr.G.Thirunavukkarasu', N'gt.arasu@sakthiauto.com', N'+91 4259 234001',
    N'PLANT_HEAD', N'Both', N'General', N'Authoriser — Plant Head', N'Foundry',
    N'Pollachi Plant HQ, Tamil Nadu',
    N'Executive plant leadership and final change request authoriser.',
    N'GT', 1, 1, NULL, NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- A. Casting Process Initiators (12 Process Owners)
  (
    N'u-init-cast-design', N'CAST_DESIGN', N'cae_sacl@sakthiauto.com', N'CAE Design & Tooling', N'cae_sacl@sakthiauto.com', N'+91 4259 234211',
    N'EMPLOYEE', N'Both', N'Casting Process', N'Initiator — Design & Tooling', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting design, CAE simulation, pattern, and tooling change initiator.',
    N'CD', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-qc', N'CAST_QC', N'qc_sacl@sakthiauto.com', N'Mr.R.Sachithanandham', N'qc_sacl@sakthiauto.com', N'+91 4259 234212',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Quality control', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting quality control and metallurgical verification change initiator.',
    N'RS', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-molding', N'CAST_MOLDING', N'moulding@sakthiauto.com', N'Mr.A.K.Senthilkumar', N'moulding@sakthiauto.com', N'+91 4259 234213',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Molding', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Foundry molding line process owner.',
    N'AS', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-sand', N'CAST_SAND', N'foundry_quality@sakthiauto.com', N'Foundry Quality (Sand Plant)', N'foundry_quality@sakthiauto.com', N'+91 4259 234214',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Sand plant', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Green sand preparation and sand plant process owner.',
    N'FQ', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-melting', N'CAST_MELTING', N'ponnusami.a@sakthiauto.com', N'Mr. A.Ponnusami', N'ponnusami.a@sakthiauto.com', N'+91 4259 234215',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Melting', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Induction furnace melting, charge mix, and pouring process owner.',
    N'AP', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-core', N'CAST_CORE', N'coreshop@sakthiauto.com', N'Core Shop', N'coreshop@sakthiauto.com', N'+91 4259 234216',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Core making', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Core shooter and cold-box/shell core making process owner.',
    N'CS', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-maint', N'CAST_MAINT', N'baskaran.s@sakthiauto.com', N'Mr.S.Baskaran', N'baskaran.s@sakthiauto.com', N'+91 4259 234217',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Maintenance', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Foundry equipment, furnace, and molding line maintenance process owner.',
    N'SB', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-fettling-1', N'CAST_FETTLING_1', N'fettling@sakthiauto.com', N'Mr.A.K.Senthilkumar', N'fettling@sakthiauto.com', N'+91 4259 234218',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Fettling (Finishing/Hardness/QA)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Fettling, grinding, shot blasting, and hardness finishing process owner.',
    N'AS', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-fettling-2', N'CAST_FETTLING_2', N'fdyqa_sacl@sakthiauto.com', N'Foundry QA (Fettling)', N'fdyqa_sacl@sakthiauto.com', N'+91 4259 234219',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Fettling (Finishing/Hardness/QA)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Foundry finishing QA, hardness inspection, and gate quality process owner.',
    N'FQ', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-insp-1', N'CAST_INSP_1', N'dispatch@sakthiauto.com', N'Dispatch Inspection', N'dispatch@sakthiauto.com', N'+91 4259 234220',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Inspection (Visual/NDT)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Final visual inspection and casting dispatch quality process owner.',
    N'DI', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-insp-2', N'CAST_INSP_2', N'ndt@sakthiauto.in', N'NDT Inspection', N'ndt@sakthiauto.in', N'+91 4259 234221',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Inspection (Visual/NDT)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'NDT ultrasonic, MPI, and radiography casting inspection process owner.',
    N'NI', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-cast-coating', N'CAST_COATING', N'coating@sakthiauto.com', N'Mr.Rajamuhamed', N'coating@sakthiauto.com', N'+91 4259 234222',
    N'EMPLOYEE', N'Process', N'Casting Process', N'Initiator — Coating', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Surface coating and protective treatment process owner.',
    N'RM', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- B. Machining Process Initiators (6 Process Owners)
  (
    N'u-init-mach-design', N'MACH_DESIGN', N'cncdesign_sacl@sakthiauto.com', N'Mr.P.Sanaulla', N'cncdesign_sacl@sakthiauto.com', N'+91 4259 234311',
    N'EMPLOYEE', N'Both', N'Machining Process', N'Initiator — Design', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'Machining fixture, drawing revision, and component engineering initiator.',
    N'PS', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-mach-tooling', N'MACH_TOOLING', N'mshop.tooling@sakthiauto.com', N'Mr.K.Nagarajan', N'mshop.tooling@sakthiauto.com', N'+91 4259 234312',
    N'EMPLOYEE', N'Process', N'Machining Process', N'Initiator — Tooling', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'CNC cutting tools, inserts, jigs, and fixture process owner.',
    N'KN', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-mach-npd', N'MACH_NPD', N'cncqa_sacl@sakthiauto.com', N'CNC QA (NPD)', N'cncqa_sacl@sakthiauto.com', N'+91 4259 234313',
    N'EMPLOYEE', N'Both', N'Machining Process', N'Initiator — NPD', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'New Product Development, APQP timing plan, and PPAP initiator.',
    N'CN', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-mach-qa', N'MACH_QA', N'machineshop_quality@sakthiauto.com', N'Mr.M.Srinivasan', N'machineshop_quality@sakthiauto.com', N'+91 4259 234314',
    N'EMPLOYEE', N'Process', N'Machining Process', N'Initiator — QA', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'CMM metrology, gauges, control plan, and machining QA process owner.',
    N'MS', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-mach-prod', N'MACH_PROD', N'cncprod_sacl@sakthiauto.com', N'P.Paul Rajanayagam', N'cncprod_sacl@sakthiauto.com', N'+91 4259 234315',
    N'EMPLOYEE', N'Process', N'Machining Process', N'Initiator — Production', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'CNC turning and VMC/HMC machining line production process owner.',
    N'PR', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-mach-maint', N'MACH_MAINT', N'cncmain_sacl@sakthiauto.com', N'CNC Maintenance', N'cncmain_sacl@sakthiauto.com', N'+91 4259 234316',
    N'EMPLOYEE', N'Process', N'Machining Process', N'Initiator — Maintenance', N'Machine Shop',
    N'Pollachi Machine Shop Unit, Tamil Nadu',
    N'CNC/VMC machine maintenance and capability readiness process owner.',
    N'CM', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- C. General Initiators (2 Process Owners)
  (
    N'u-init-gen-mktg', N'GEN_MKT', N'mktg_sacl@sakthiauto.com', N'Marketing', N'mktg_sacl@sakthiauto.com', N'+91 4259 234401',
    N'EMPLOYEE', N'Both', N'General', N'Initiator — Marketing', N'Corporate',
    N'Pollachi Corporate HQ, Tamil Nadu',
    N'Customer change interface and commercial requisition initiator across Casting & Machining.',
    N'MK', 1, 1, NULL, N'u-plant-head',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-init-gen-vae', N'GEN_VAE', N'vae@sakthiauto.com', N'VAE (Quality System)', N'vae@sakthiauto.com', N'+91 4259 234402',
    N'EMPLOYEE', N'Both', N'General', N'Initiator — VAE (Quality system)', N'Quality',
    N'Pollachi Quality Systems, Tamil Nadu',
    N'Quality management system, IATF compliance, and SOP change initiator across Casting & Machining.',
    N'VQ', 1, 1, NULL, N'u-plant-head',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- D. Casting Process CFT Reviewers (6 Foundry Reviewers — 2-Member Quorum Before Foundry CFT Leader)
  (
    N'u-cft-cast-1', N'CAST_REV_1', N'krishnan.vm@sakthiauto.com', N'Mr.V.M.Krishnan', N'krishnan.vm@sakthiauto.com', N'+91 4259 234321',
    N'CFT', N'Both', N'Casting Process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting process CFT reviewer for technical validation prior to Foundry CFT Leader approval.',
    N'VK', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-cast-2', N'CAST_REV_2', N'dharmaraja.k@sakthiauto.com', N'Mr.K.Dharmaraja', N'dharmaraja.k@sakthiauto.com', N'+91 4259 234322',
    N'CFT', N'Both', N'Casting Process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting process CFT reviewer for technical validation prior to Foundry CFT Leader approval.',
    N'KD', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-cast-3', N'CAST_REV_3', N'saravanank@sakthiauto.com', N'Mr.K.Saravanan', N'saravanank@sakthiauto.com', N'+91 4259 234323',
    N'CFT', N'Both', N'Casting Process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting process CFT reviewer.',
    N'KS', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-cast-4', N'CAST_REV_4', N'ravi.p@sakthiauto.in', N'P.Ravi', N'ravi.p@sakthiauto.in', N'+91 4259 234324',
    N'CFT', N'Both', N'Casting Process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting process CFT reviewer.',
    N'PR', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-cast-5', N'CAST_REV_5', N'rajaravishankar.p@sakthiauto.com', N'Mr.P.Rajaravishankar', N'rajaravishankar.p@sakthiauto.com', N'+91 4259 234325',
    N'CFT', N'Both', N'Casting Process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Casting process CFT reviewer.',
    N'PR', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-casting', N'CAST_CFTM', N'cft.casting@sakthiauto.com', N'Foundry CFT Member', N'cft.casting@sakthiauto.com', N'+91 4259 234301',
    N'CFT', N'Both', N'Casting process', N'CFT Reviewer — Casting Process (Foundry)', N'Foundry',
    N'Pollachi Foundry Division, Tamil Nadu',
    N'Reviews Casting/Foundry process change submissions before forwarding to the Foundry CFT Leader.',
    N'FC', 1, 1, NULL, N'u-cftl-casting',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- E. Machining Process CFT Reviewers (9 Machine Shop Reviewers — 2-Member Quorum Before Machining CFT Leader)
  (
    N'u-cft-mach-1', N'MACH_REV_1', N'samidurai@sakthiauto.com', N'Mr.R.Samidurai', N'samidurai@sakthiauto.com', N'+91 4259 234331',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer for technical validation prior to Machining CFT Leader approval.',
    N'RS', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-2', N'MACH_REV_2', N'periasamys@sakthiauto.com', N'Mr.S.Periyasamy', N'periasamys@sakthiauto.com', N'+91 4259 234332',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer for technical validation prior to Machining CFT Leader approval.',
    N'SP', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-3', N'MACH_REV_3', N'nagarathinam.m@sakthiauto.com', N'M.Nagarathinam', N'nagarathinam.m@sakthiauto.com', N'+91 4259 234333',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'MN', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-4', N'MACH_REV_4', N'murugasamy.e@sakthiauto.com', N'E.Murugasamy', N'murugasamy.e@sakthiauto.com', N'+91 4259 234334',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'EM', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-5', N'MACH_REV_5', N'sadishkumar.e@sakthiauto.com', N'E.Sadishkumar', N'sadishkumar.e@sakthiauto.com', N'+91 4259 234335',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'ES', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-6', N'MACH_REV_6', N'prakash.p@sakthiauto.com', N'Mr.P.Prakash', N'prakash.p@sakthiauto.com', N'+91 4259 234336',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'PP', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-7', N'MACH_REV_7', N'karthikeyan.c@sakthiauto.com', N'Mr.C.Karthikeyan', N'karthikeyan.c@sakthiauto.com', N'+91 4259 234337',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'CK', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-mach-8', N'MACH_REV_8', N'kkazhagar.c@sakthiauto.com', N'Mr.C.Kali Kumara Azhagar', N'kkazhagar.c@sakthiauto.com', N'+91 4259 234338',
    N'CFT', N'Both', N'Machining Process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Machining process CFT reviewer.',
    N'KA', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-cft-machining', N'MACH_CFTM', N'cft.machining@sakthiauto.com', N'Machine Shop CFT Member', N'cft.machining@sakthiauto.com', N'+91 4259 234302',
    N'CFT', N'Both', N'Machining process', N'CFT Reviewer — Machining Process (Machine Shop)', N'Machine Shop',
    N'Pollachi Machine Shop Division, Tamil Nadu',
    N'Reviews Machining/Machine Shop process change submissions before forwarding to the Machine Shop CFT Leader.',
    N'MC', 1, 1, NULL, N'u-cftl-machining',
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  -- Customer Company Portal Accounts (Strictly 1 account per company)
  (
    N'u-comp-tml', N'TATA_PORTAL', N'TATA_PORTAL', N'A. Deshmukh', N'sqa.tata@tatamotors.com', N'+91 20 6613 2100',
    N'COMPANY', N'Both', N'Passenger Vehicles Sourcing', N'Tata Motors Customer Portal User', N'Machine Shop',
    N'Pune, Maharashtra',
    N'Customer portal access for Tata Motors Ltd. components manufactured by Sakthi Auto.',
    N'AD', 1, 1, N'comp-tml', NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-comp-mm', N'MAHINDRA_PORTAL', N'MAHINDRA_PORTAL', N'S. Kulkarni', N'sqa.mahindra@mahindra.com', N'+91 2135 662400',
    N'COMPANY', N'Both', N'Supplier Quality Assurance', N'Mahindra Customer Portal User', N'Machine Shop',
    N'Chakan, Pune',
    N'Customer portal access for Mahindra & Mahindra Ltd. components manufactured by Sakthi Auto.',
    N'SK', 1, 1, N'comp-mm', NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-comp-msil', N'MARUTI_PORTAL', N'MARUTI_PORTAL', N'R. Verma', N'vd.maruti@maruti.co.in', N'+91 124 234 6721',
    N'COMPANY', N'Both', N'Vendor Development', N'Maruti Suzuki Customer Portal User', N'Machine Shop',
    N'Gurugram, Haryana',
    N'Customer portal access for Maruti Suzuki India Ltd. components manufactured by Sakthi Auto.',
    N'RV', 1, 1, N'comp-msil', NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  ),
  (
    N'u-comp-all', N'ASHOK_PORTAL', N'ASHOK_PORTAL', N'V. Subramanian', N'sqa.leyland@ashokleyland.com', N'+91 44 2539 1000',
    N'COMPANY', N'Both', N'Commercial Vehicles Quality', N'Ashok Leyland Customer Portal User', N'Machine Shop',
    N'Ennore / Hosur, Tamil Nadu',
    N'Customer portal access for Ashok Leyland Ltd. components manufactured by Sakthi Auto.',
    N'VS', 1, 1, N'comp-all', NULL,
    N'scrypt$sacl2026init0001$91052a3e89244c9f7cc226fd3af9303d2ac872e19e01a42513da875482ecfcf6128c03587f423a30515b36c83f5945c6af7504ad7e559bce7b94e88cc5956ca6',
    1
  )
) AS src (
  id, employeeId, username, name, email, phone,
  role, changeAccess, department, title, facility,
  plantLocation, bio, avatarInitials,
  emailNotifications, inAppNotifications, companyId, reportsToUserId, passwordHash, active
)
ON UPPER(target.employeeId) = UPPER(src.employeeId)
WHEN MATCHED THEN
  UPDATE SET
    target.username        = COALESCE(src.username, target.username),
    target.name            = src.name,
    target.email           = src.email,
    target.role            = src.role,
    target.department      = src.department,
    target.title           = src.title,
    target.facility        = src.facility,
    target.changeAccess    = src.changeAccess,
    target.companyId       = COALESCE(src.companyId, target.companyId),
    target.reportsToUserId = src.reportsToUserId,
    target.phone           = COALESCE(target.phone, src.phone),
    target.plantLocation   = COALESCE(target.plantLocation, src.plantLocation),
    target.bio             = COALESCE(target.bio, src.bio),
    target.avatarInitials  = COALESCE(target.avatarInitials, src.avatarInitials),
    target.updatedAt       = SYSUTCDATETIME()
WHEN NOT MATCHED THEN
  INSERT (
    id, employeeId, username, name, email, phone,
    role, changeAccess, department, title, facility,
    plantLocation, bio, avatarInitials,
    emailNotifications, inAppNotifications, companyId, reportsToUserId, passwordHash, active
  )
  VALUES (
    src.id, src.employeeId, src.username, src.name, src.email, src.phone,
    src.role, src.changeAccess, src.department, src.title, src.facility,
    src.plantLocation, src.bio, src.avatarInitials,
    src.emailNotifications, src.inAppNotifications, src.companyId, src.reportsToUserId, src.passwordHash, src.active
  );
GO

-- 6.3 Seed 26 Reviewers (CFT Team) Directory (11 Casting Process + 15 Machining Process)
MERGE dbo.Reviewers AS target
USING (VALUES
  -- Casting process (11)
  (N'rev-cast-1',  N'Mr.V.M.Krishnan',         N'krishnan.vm@sakthiauto.com',         N'Casting process'),
  (N'rev-cast-2',  N'Mr.S.Baskaran',           N'baskaran.s@sakthiauto.com',          N'Casting process'),
  (N'rev-cast-3',  N'Mr.K.G.Mohanasundaram',   N'mohanasundaram.kg@sakthiauto.com',   N'Casting process'),
  (N'rev-cast-4',  N'Mr.K.Dharmaraja',         N'dharmaraja.k@sakthiauto.com',        N'Casting process'),
  (N'rev-cast-5',  N'Mr. A.Ponnusami',         N'ponnusami.a@sakthiauto.com',         N'Casting process'),
  (N'rev-cast-6',  N'Mr.K.Saravanan',          N'saravanank@sakthiauto.com',          N'Casting process'),
  (N'rev-cast-7',  N'Mr.A.K.Senthilkumar',     N'moulding@sakthiauto.com',            N'Casting process'),
  (N'rev-cast-8',  N'P.Ravi',                  N'ravi.p@sakthiauto.in',               N'Casting process'),
  (N'rev-cast-9',  N'Mr.A.K.Senthilkumar',     N'fettling@sakthiauto.com',            N'Casting process'),
  (N'rev-cast-10', N'Mr.P.Rajaravishankar',    N'rajaravishankar.p@sakthiauto.com',   N'Casting process'),
  (N'rev-cast-11', N'Mr.R.Sachithanandham',    N'qc_sacl@sakthiauto.com',             N'Casting process'),
  -- Machining process (15)
  (N'rev-mach-1',  N'Mr.R.Samidurai',          N'samidurai@sakthiauto.com',           N'Machining process'),
  (N'rev-mach-2',  N'Mr.S.Periyasamy',         N'periasamys@sakthiauto.com',          N'Machining process'),
  (N'rev-mach-3',  N'Mr.P.Sanaulla',           N'cncdesign_sacl@sakthiauto.com',      N'Machining process'),
  (N'rev-mach-4',  N'M.Nagarathinam',          N'nagarathinam.m@sakthiauto.com',      N'Machining process'),
  (N'rev-mach-5',  N'E.Murugasamy',            N'murugasamy.e@sakthiauto.com',        N'Machining process'),
  (N'rev-mach-6',  N'P.Paul Rajanayagam',      N'cncprod_sacl@sakthiauto.com',        N'Machining process'),
  (N'rev-mach-7',  N'E.Sadishkumar',           N'sadishkumar.e@sakthiauto.com',       N'Machining process'),
  (N'rev-mach-8',  N'Mr.P.Rajaravishankar',    N'rajaravishankar.p@sakthiauto.com',   N'Machining process'),
  (N'rev-mach-9',  N'Mr.P.Prakash',            N'prakash.p@sakthiauto.com',           N'Machining process'),
  (N'rev-mach-10', N'Mr.C.Karthikeyan',        N'karthikeyan.c@sakthiauto.com',       N'Machining process'),
  (N'rev-mach-11', N'Mr.C.Kali Kumara Azhagar',N'kkazhagar.c@sakthiauto.com',         N'Machining process'),
  (N'rev-mach-12', N'Mr.K.Nagarajan',          N'mshop.tooling@sakthiauto.com',       N'Machining process'),
  (N'rev-mach-13', N'Mr.Rajamuhamed',          N'coating@sakthiauto.com',             N'Machining process'),
  (N'rev-mach-14', N'A.Sundhar',               N'mshop.tooling@sakthiauto.com',       N'Machining process'),
  (N'rev-mach-15', N'Mr.M.Srinivasan',         N'machineshop_quality@sakthiauto.com', N'Machining process')
) AS src (id, name, email, processArea)
ON target.id = src.id
WHEN MATCHED THEN
  UPDATE SET
    target.name        = src.name,
    target.email       = src.email,
    target.processArea = src.processArea
WHEN NOT MATCHED THEN
  INSERT (id, name, email, processArea)
  VALUES (src.id, src.name, src.email, src.processArea);
GO

-- 6.4 Seed 3 Process Departments
MERGE dbo.Departments AS target
USING (VALUES
  (N'dept-cast', N'CAST', N'Casting Process',   N'Foundry',      N'Mr. P.A.J.Abdulnassir',  12),
  (N'dept-mach', N'MACH', N'Machining Process', N'Machine Shop', N'Mr.K.G.Mohanasundaram',  6),
  (N'dept-gen',  N'GEN',  N'General',           N'Quality',      N'Mr.G.Thirunavukkarasu',  2)
) AS src (id, code, name, facility, hodName, memberCount)
ON target.id = src.id OR UPPER(target.code) = UPPER(src.code)
WHEN MATCHED THEN
  UPDATE SET
    target.name        = src.name,
    target.facility    = src.facility,
    target.hodName     = src.hodName,
    target.memberCount = src.memberCount
WHEN NOT MATCHED THEN
  INSERT (id, code, name, facility, hodName, memberCount)
  VALUES (src.id, src.code, src.name, src.facility, src.hodName, src.memberCount);
GO

-- 6.5 Seed Components Manufactured by Sakthi Auto for OEM Customer Companies
MERGE dbo.Parts AS target
USING (VALUES
  (
    N'part-sk-4410', N'comp-tml', N'["comp-tml"]',
    N'SA-SK-4410', N'Steering Knuckle LH', N'Tata Motors Ltd.',
    N'Foundry & Machine Shop', N'Rev 03', N'DRG-TML-4410-C',
    N'SG 500/7 Ductile Iron', N'Disamatic Molding & 4-Axis HMC Machining',
    N'Kingpin Bore Ø42.00 ±0.012mm, Bearing Journal Ra 0.8, 180-230 BHN'
  ),
  (
    N'part-bd-2180', N'comp-tml', N'["comp-tml","comp-mm"]',
    N'SA-BD-2180', N'Ventilated Front Brake Disc', N'Tata Motors Ltd., Mahindra & Mahindra Ltd.',
    N'Foundry & Machine Shop', N'Rev 02', N'DRG-OEM-2180-B',
    N'FG 260 Grey Cast Iron', N'High-Pressure Molding & Twin-Spindle CNC Turning',
    N'DTV ≤ 0.010mm, Lateral Runout ≤ 0.035mm, Balance 15 g·cm'
  ),
  (
    N'part-wh-5120', N'comp-msil', N'["comp-msil","comp-tml"]',
    N'SA-WH-5120', N'Front Wheel Hub Assembly', N'Maruti Suzuki India Ltd., Tata Motors Ltd.',
    N'Machine Shop', N'Rev 01', N'DRG-OEM-5120-A',
    N'SG 500/7 Ductile Iron', N'CNC Turning & PCD Multi-Spindle Drilling',
    N'PCD Ø108 ±0.05mm, Flange Runout ≤ 0.025mm'
  ),
  (
    N'part-ch-3305', N'comp-all', N'["comp-all"]',
    N'SA-CH-3305', N'Differential Carrier Housing', N'Ashok Leyland Ltd.',
    N'Machine Shop', N'Rev 04', N'DRG-ALL-3305-D',
    N'SG 450/10 Ductile Iron', N'Horizontal Boring & CMM 100% Inspection',
    N'Cross Bore Concentricity ≤ 0.020mm, Flange Flatness 0.03mm'
  )
) AS src (
  id, companyId, companyIdsJson, partNumber, partName, customer,
  facility, currentRevision, drawingNumber, materialGrade, processType, specifications
)
ON target.id = src.id OR UPPER(target.partNumber) = UPPER(src.partNumber)
WHEN MATCHED THEN
  UPDATE SET
    target.companyId       = src.companyId,
    target.companyIdsJson  = src.companyIdsJson,
    target.partName        = src.partName,
    target.customer        = src.customer,
    target.facility        = src.facility,
    target.currentRevision = src.currentRevision,
    target.drawingNumber   = src.drawingNumber,
    target.materialGrade   = src.materialGrade,
    target.processType     = src.processType,
    target.specifications  = src.specifications
WHEN NOT MATCHED THEN
  INSERT (
    id, companyId, companyIdsJson, partNumber, partName, customer,
    facility, currentRevision, drawingNumber, materialGrade, processType, specifications
  )
  VALUES (
    src.id, src.companyId, src.companyIdsJson, src.partNumber, src.partName, src.customer,
    src.facility, src.currentRevision, src.drawingNumber, src.materialGrade, src.processType, src.specifications
  );
GO

-- 6.6 Seed Sample Change Requests (Partially Completed + Awaiting Plant Head Closure)
MERGE dbo.ChangeRequests AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'SA-WH-5120/001/01', N'comp-msil', N'Maruti Suzuki India Ltd. — Powertrain & Chassis Sourcing', N'Front Wheel Hub Assembly — Multi-Spindle PCD Drilling & Flange Finish Upgrade', N'Critical', N'Mr.P.Sanaulla', N'MACH_DESIGN', N'2027-01-25', N'CLOSURE', N'AWAITING_APPROVAL', N'{"status":"Recommended","reviewedBy":"Mr.R.Samidurai, Mr.S.Periyasamy","reviewedAt":"2026-12-19","comments":"All Forms 1–7 and SOP closeout documentation verified complete for Plant Head sign-off.","approvals":[{"reviewerId":"MACH_REV_1","reviewerName":"Mr.R.Samidurai","reviewedAt":"2026-12-19","comments":"Multi-spindle fixture & PPAP capability verified (Cpk 1.78)."},{"reviewerId":"MACH_REV_2","reviewerName":"Mr.S.Periyasamy","reviewedAt":"2026-12-19","comments":"SOP, Control Plan, and PSW package complete."}],"requiredCount":2}', N'In Implementation', N'[{"key":"PCRF","label":"Change Initiation","formCode":"QF/07/MRO-15","status":"COMPLETED","updatedAt":"2026-12-01","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Change Initiation completed and approved by Machine Shop CFT."},{"key":"FEASIBILITY","label":"Feasibility Report","formCode":"QF/07/MRO-02","status":"COMPLETED","updatedAt":"2026-12-04","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Feasibility Report completed and approved by Machine Shop CFT."},{"key":"RISK_ANALYSIS","label":"Risk Analysis","formCode":"QF/07/MKT-14","status":"COMPLETED","updatedAt":"2026-12-07","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Risk Analysis completed and approved by Machine Shop CFT."},{"key":"CHANGE_CHECKLIST","label":"Change Tracking","formCode":"QF/07/MRO-03","status":"COMPLETED","updatedAt":"2026-12-10","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Change Tracking completed and approved by Machine Shop CFT."},{"key":"TIMING_PLAN","label":"Timing Plan","formCode":"QF/07/MKT-08","status":"COMPLETED","updatedAt":"2026-12-13","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Timing Plan completed and approved by Machine Shop CFT."},{"key":"PTR","label":"PTR Initiation","formCode":"QF/07/MRO-16","status":"COMPLETED","updatedAt":"2026-12-16","updatedBy":"Mr.K.G.Mohanasundaram","comments":"PTR Initiation completed and approved by Machine Shop CFT."},{"key":"PPAP","label":"PPAP Initiation","formCode":"QF/07/MRO-05","status":"COMPLETED","updatedAt":"2026-12-19","updatedBy":"Mr.K.G.Mohanasundaram","comments":"PPAP Initiation completed and approved by Machine Shop CFT."},{"key":"CLOSEOUT_SOPS","label":"Update SOPs & Controls","formCode":"QF/07/MRO-03","status":"COMPLETED","updatedAt":"2026-12-22","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Update SOPs & Controls completed and approved by Machine Shop CFT."},{"key":"CLOSURE","label":"Plant Head Approval","formCode":"QF/07/MRO-15","status":"IN_PROGRESS","updatedAt":"2026-12-22","updatedBy":"Mr.K.G.Mohanasundaram","comments":"All Forms (1–7) and SOP updates complete — routed to Plant Head for final approval."}]', N'[{"id":"doc-seed-ph-1","name":"SA-WH-5120_001_01_Full_Engineering_Dossier.pdf","category":"Approval Document","formType":"PPAP & PSW Package (QF/07/MRO-05)","uploadedBy":"Mr.K.G.Mohanasundaram","uploadedDate":"2026-12-22","revision":"Rev 02"},{"id":"doc-seed-ph-2","name":"MSIL_ECN_5120_Customer_Approval.pdf","category":"Customer Drawing","formType":"Customer ECN Approval","uploadedBy":"Mr.P.Sanaulla","uploadedDate":"2026-12-19","revision":"Rev 01"}]', N'[{"id":"act-ph-8","timestamp":"2026-12-22T14:20:00.000Z","actorName":"Mr.K.G.Mohanasundaram","actorRole":"CFT_LEADER","action":"Close-Out: Updated SOPs & Controls tracked in Change Tracking — Routed to Plant Head","stage":"Close-Out: Updated SOPs & Controls","comments":"All 7 forms & SOP revisions complete; awaiting Plant Head final approval."},{"id":"act-ph-7","timestamp":"2026-12-19T16:10:00.000Z","actorName":"Mr.K.G.Mohanasundaram","actorRole":"CFT_LEADER","action":"CFT Gate 3 (PPAP OK? = Yes) — Approved 07 PPAP Initiation","stage":"PPAP & PSW Sign-Off","comments":"300-pc run passed Cpk 1.78 and PSW approved."},{"id":"act-ph-6","timestamp":"2026-12-16T15:00:00.000Z","actorName":"Mr.K.G.Mohanasundaram","actorRole":"CFT_LEADER","action":"CFT Gate 2 (PTR OK? = Ok) — Approved 06 PTR Initiation","stage":"PTR Validation","comments":"PTR 1/2/3 all OK."},{"id":"act-ph-1","timestamp":"2026-11-28T09:15:00.000Z","actorName":"Mr.P.Sanaulla","actorRole":"EMPLOYEE","action":"Raised Change Request SA-WH-5120/001/01","stage":"Process Change Requisition","comments":"Multi-spindle PCD drilling head & hydraulic zero-point fixture upgrade."}]'),
  (N'pcrf-seed-partial', N'SA-BD-2180/001/01', N'comp-tml', N'Tata Motors Ltd. — Passenger Vehicles Division', N'Ventilated Front Brake Disc — CNC Roughing & Balancing Cycle Optimization', N'High', N'Mr.P.Sanaulla', N'MACH_DESIGN', N'2027-01-30', N'CHANGE_CHECKLIST', N'FILLING', N'{"status":"Pending","comments":"","approvals":[],"requiredCount":2}', N'In Implementation', N'[{"key":"PCRF","label":"Change Initiation","formCode":"QF/07/MRO-15","status":"COMPLETED","updatedAt":"2026-12-12","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Machine Shop requisition approved after fixture trial justification."},{"key":"FEASIBILITY","label":"Feasibility Report","formCode":"QF/07/MRO-02","status":"COMPLETED","updatedAt":"2026-12-15","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Feasibility verified feasible for Twin-Spindle CNC Line-02."},{"key":"RISK_ANALYSIS","label":"Risk Analysis","formCode":"QF/07/MKT-14","status":"COMPLETED","updatedAt":"2026-12-18","updatedBy":"Mr.K.G.Mohanasundaram","comments":"Overall Risk Level L acceptable with gauge R&R and runout SPC checks."},{"key":"CHANGE_CHECKLIST","label":"Change Tracking","formCode":"QF/07/MRO-03","status":"IN_PROGRESS","updatedAt":"2026-12-21","updatedBy":"Mr.P.Sanaulla","comments":"Checklist partially updated — awaiting Tooling & Control Plan sign-off entries."},{"key":"TIMING_PLAN","label":"Timing Plan","formCode":"QF/07/MKT-08","status":"PENDING"},{"key":"PTR","label":"PTR Initiation","formCode":"QF/07/MRO-16","status":"PENDING"},{"key":"PPAP","label":"PPAP Initiation","formCode":"QF/07/MRO-05","status":"PENDING"},{"key":"CLOSEOUT_SOPS","label":"Update SOPs & Controls","formCode":"QF/07/MRO-03","status":"PENDING"},{"key":"CLOSURE","label":"Plant Head Approval","formCode":"QF/07/MRO-15","status":"PENDING"}]', N'[{"id":"doc-seed-partial-1","name":"SA-BD-2180_001_01_Initial_Requisition.pdf","category":"Generated Form","formType":"PCRF (QF/07/MRO-15)","uploadedBy":"Mr.P.Sanaulla","uploadedDate":"2026-12-10","revision":"Rev 01"},{"id":"doc-seed-partial-2","name":"SA-BD-2180_Feasibility_Approved.pdf","category":"Approval Document","formType":"Feasibility Report (QF/07/MRO-02)","uploadedBy":"Mr.K.G.Mohanasundaram","uploadedDate":"2026-12-15","revision":"Rev 01"}]', N'[{"id":"act-partial-4","timestamp":"2026-12-21T10:15:00.000Z","actorName":"Mr.P.Sanaulla","actorRole":"EMPLOYEE","action":"Updated 04 Change Tracking Sheet (PFMEA & Tooling items saved)","stage":"Change Tracking (Checklist)","comments":"Fixture verification and work instruction updates in progress."},{"id":"act-partial-3","timestamp":"2026-12-18T15:30:00.000Z","actorName":"Mr.K.G.Mohanasundaram","actorRole":"CFT_LEADER","action":"Approved 03 Risk Analysis — Advanced to 04 Change Tracking","stage":"Risk Analysis","comments":"Low risk confirmed with shift-start master arbor check."},{"id":"act-partial-2","timestamp":"2026-12-15T11:40:00.000Z","actorName":"Mr.K.G.Mohanasundaram","actorRole":"CFT_LEADER","action":"CFT Gate 1 (Feasible? = Yes) — Approved 02 Feasibility Report","stage":"Feasibility Report","comments":"CNC Line-02 capability verified feasible."},{"id":"act-partial-1","timestamp":"2026-12-10T09:00:00.000Z","actorName":"Mr.P.Sanaulla","actorRole":"EMPLOYEE","action":"Raised Change Request SA-BD-2180/001/01","stage":"Process Change Requisition","comments":"Optimize CNC roughing & collet fixture for lower brake disc runout."}]')
) AS src (id, pcrfNo, companyId, companyName, title, priority, createdBy, createdByEmployeeId, dueDate, currentStage, stagePhase, cftMemberReviewJson, overallStatus, workflowJson, documentsJson, activityHistoryJson)
ON target.id = src.id OR target.pcrfNo = src.pcrfNo
WHEN MATCHED THEN UPDATE SET
  target.companyId = src.companyId, target.companyName = src.companyName, target.title = src.title,
  target.priority = src.priority, target.createdBy = src.createdBy, target.createdByEmployeeId = src.createdByEmployeeId,
  target.dueDate = src.dueDate, target.currentStage = src.currentStage, target.stagePhase = src.stagePhase,
  target.cftMemberReviewJson = src.cftMemberReviewJson, target.overallStatus = src.overallStatus,
  target.workflowJson = src.workflowJson, target.documentsJson = src.documentsJson, target.activityHistoryJson = src.activityHistoryJson,
  target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT
  (id, pcrfNo, companyId, companyName, title, priority, createdBy, createdByEmployeeId, dueDate, currentStage, stagePhase, cftMemberReviewJson, overallStatus, workflowJson, documentsJson, activityHistoryJson)
  VALUES (src.id, src.pcrfNo, src.companyId, src.companyName, src.title, src.priority, src.createdBy, src.createdByEmployeeId, src.dueDate, src.currentStage, src.stagePhase, src.cftMemberReviewJson, src.overallStatus, src.workflowJson, src.documentsJson, src.activityHistoryJson);
GO

MERGE dbo.Form1_PCRF AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'SA-WH-5120/001/01', N'{"pcrfNo":"SA-WH-5120/001/01","requisitionBy":"Mr.P.Sanaulla","requisitionerSign":"Mr.P.Sanaulla (2026-11-28)","department":"Machining Process","requisitionerHodSign":"Mr.K.G.Mohanasundaram (2026-12-01)","date":"2026-11-28","customer":"Maruti Suzuki India Ltd.","partName":"Front Wheel Hub Assembly","partNo":"SA-WH-5120","classifications":["Man","Machine","Material","Method"],"changeType":"Process & Product","facilityScope":"Machine Shop","particularsRows":[{"id":"part-1798048548403","particulars":"Zero-Point Hydraulic Fixture & Multi-Spindle PCD Head Implementation","customParticular":"","currentStatus":"Sequential single-spindle drilling (62s cycle, PCD Cpk 1.38); manual mechanical clamping.","changeRequired":"Hydraulic zero-point fixture + 5-spindle simultaneous PCD drill head (48s cycle, target Cpk >= 1.67).","targetFacility":"M"}],"reasonForChange":"Implement multi-spindle PCD drilling head with zero-point hydraulic clamping to improve wheel stud PCD true position to <= 0.035mm and reduce cycle time by 14 seconds per hub.","reasonFacilityApplicable":"Machine Shop","cftCommentsFoundry":"","cftFoundryFeasibility":"Pending","cftLeaderFoundrySign":"","cftLeaderFoundryDate":"","foundryApprovalStatus":"Pending","foundryCftMemberStatus":"Pending","foundryCftMemberSign":"","foundryCftMemberDate":"","foundryCftMemberComments":"","foundryCftMemberApprovals":[],"cftCommentsMachineShop":"Approved — 5-spindle PCD drilling head & hydraulic fixture delivered Cpk 1.78 in PTR & PPAP.","cftMachineShopFeasibility":"Feasible","cftLeaderMachineShopSign":"Mr.K.G.Mohanasundaram","cftLeaderMachineShopDate":"2026-12-01","machineShopApprovalStatus":"Approved","machineShopCftMemberStatus":"Recommended","machineShopCftMemberSign":"Mr.R.Samidurai, Mr.S.Periyasamy (2026-12-01)","machineShopCftMemberDate":"2026-12-01","machineShopCftMemberComments":"Fixture ergonomics, hydraulic interlock, and CMM true-position verified.","machineShopCftMemberApprovals":[{"reviewerId":"MACH_REV_1","reviewerName":"Mr.R.Samidurai","reviewedAt":"2026-12-01","comments":"Drilling head torque and cycle time verified."},{"reviewerId":"MACH_REV_2","reviewerName":"Mr.S.Periyasamy","reviewedAt":"2026-12-01","comments":"Zero-point datum alignment confirmed."}],"internalApprovalStatus":"Pending","internalApprovalOtherText":"","approvingAuthority":"Plant Head","approvingAuthoritySign":"","plantHeadApproval":"Pending","plantHeadSign":"","customerCommunicationDetail":"ECN-MSIL-5120-01 approved by Maruti Suzuki Vendor Development & SQA on 2026-12-19.","changeReflectionInSOP":true,"sopDocumentRef":"SOP-MSH-5120-R02 / CP-MSH-5120-04","forwardedTo":"Plant Head — Final Approval & Sign-Off"}'),
  (N'pcrf-seed-partial', N'SA-BD-2180/001/01', N'{"pcrfNo":"SA-BD-2180/001/01","requisitionBy":"Mr.P.Sanaulla","requisitionerSign":"Mr.P.Sanaulla (2026-12-10)","department":"Machining Process","requisitionerHodSign":"Mr.K.G.Mohanasundaram (2026-12-12)","date":"2026-12-10","customer":"Tata Motors Ltd.","partName":"Ventilated Front Brake Disc","partNo":"SA-BD-2180","classifications":["Machine","Method"],"changeType":"Process","facilityScope":"Machine Shop","particularsRows":[{"id":"part-1798048548401","particulars":"CNC Turning Fixture & Cutting Parameter Modification","customParticular":"","currentStatus":"Twin-spindle VTL Op-10 using single-point CBN insert with 0.28 mm/rev feed; lateral runout averaging 0.032mm.","changeRequired":"Upgrade to balanced collet chuck fixture and adopt ceramic-CBN wiper insert geometry at 0.22 mm/rev.","targetFacility":"M"}],"reasonForChange":"Reduce friction-face lateral runout below 0.025mm and optimize twin-spindle CNC roughing feed rate to eliminate chatter marks during brake disc finish facing.","reasonFacilityApplicable":"Machine Shop","cftCommentsFoundry":"","cftFoundryFeasibility":"Pending","cftLeaderFoundrySign":"","cftLeaderFoundryDate":"","foundryApprovalStatus":"Pending","foundryCftMemberStatus":"Pending","foundryCftMemberSign":"","foundryCftMemberDate":"","foundryCftMemberComments":"","foundryCftMemberApprovals":[],"cftCommentsMachineShop":"Approved for Op-10 balanced chuck & wiper insert process validation.","cftMachineShopFeasibility":"Feasible","cftLeaderMachineShopSign":"Mr.K.G.Mohanasundaram","cftLeaderMachineShopDate":"2026-12-12","machineShopApprovalStatus":"Approved","machineShopCftMemberStatus":"Recommended","machineShopCftMemberSign":"Mr.R.Samidurai, Mr.S.Periyasamy (2026-12-11)","machineShopCftMemberDate":"2026-12-11","machineShopCftMemberComments":"Machining datum repeatability and clamping force verified.","machineShopCftMemberApprovals":[{"reviewerId":"MACH_REV_1","reviewerName":"Mr.R.Samidurai","reviewedAt":"2026-12-11","comments":"Fixture concentricity and spindle RPM limits validated."},{"reviewerId":"MACH_REV_2","reviewerName":"Mr.S.Periyasamy","reviewedAt":"2026-12-11","comments":"Surface finish Ra and DTV measurement plan confirmed feasible."}],"internalApprovalStatus":"Pending","internalApprovalOtherText":"","approvingAuthority":"","approvingAuthoritySign":"","plantHeadApproval":"Pending","plantHeadSign":"","customerCommunicationDetail":"Customer SQA notified of Op-10 fixture upgrade and process capability improvement.","changeReflectionInSOP":false,"sopDocumentRef":"WI-MSH-2180-OP10","forwardedTo":"Machine Shop CFT Members → Machine Shop CFT Leader"}')
) AS src (pcrfId, pcrfNo, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.pcrfNo = src.pcrfNo, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, pcrfNo, formDataJson) VALUES (src.pcrfId, src.pcrfNo, src.formDataJson);
GO

MERGE dbo.Form2_Feasibility AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'FEASIBLE', N'{"slNo":"SA-WH-5120/001/01","date":"2026-12-04","from":"Machining Process","to":"CFT","partName":"Front Wheel Hub Assembly","partNo":"SA-WH-5120","customer":"Maruti Suzuki India Ltd.","categoryOfChange":"Process & Product (Man, Machine, Material, Method) — Machine Shop","requirements":[{"id":"req-wh-1","section":"Manufacturing Process / Product Requirement","description":"VMC-04 hydraulic power pack pressure interlock (65 bar) & 5-spindle drill head mounting","decision":"Feasible"},{"id":"req-wh-2","section":"System Requirement","description":"Update Control Plan CP-MSH-5120-04 & PFMEA for simultaneous PCD drilling","decision":"Feasible"},{"id":"req-wh-3","section":"Inspection Requirement","description":"CMM true-position program & Go/No-Go spline plug gauge validation","decision":"Feasible"},{"id":"req-wh-4","section":"Any Other Requirement","description":"Operator safety curtain & two-hand clamp actuation training","decision":"Feasible"}],"additionalResourceRequirement":"5-spindle multi-head adapter + hydraulic zero-point fixture installed on VMC-04.","conclusion":"FEASIBLE","cftSignatures":[{"slot":1,"name":"Mr.K.G.Mohanasundaram","department":"Foundry","signed":true,"date":"2026-12-04"},{"slot":2,"name":"Mr.R.Samidurai","department":"Machine Shop","signed":true,"date":"2026-12-04"},{"slot":3,"name":"Mr.S.Periyasamy","department":"Quality Assurance","signed":true,"date":"2026-12-04"},{"slot":4,"name":"Mr.K.Nagarajan","department":"Engineering","signed":true,"date":"2026-12-04"},{"slot":5,"name":"Mr.M.Srinivasan","department":"Maintenance","signed":true,"date":"2026-12-04"},{"slot":6,"name":"P.Paul Rajanayagam","department":"Planning","signed":true,"date":"2026-12-04"}],"comments":"Full technical feasibility confirmed across tooling, QA, maintenance, and production.","forwardedTo":"Mr.K.G.Mohanasundaram","acknowledgementStatus":"Acknowledged","acknowledgementDate":"2026-12-04"}'),
  (N'pcrf-seed-partial', N'FEASIBLE', N'{"slNo":"SA-BD-2180/001/01","date":"2026-12-15","from":"Machining Process","to":"CFT","partName":"Ventilated Front Brake Disc","partNo":"SA-BD-2180","customer":"Tata Motors Ltd.","categoryOfChange":"Process (Machine, Method) — Machine Shop","requirements":[{"id":"req-bd-1","section":"Manufacturing Process / Product Requirement","description":"Twin-spindle VTL Op-10 spindle balance & collet chuck clamping repeatability within 0.015mm TIR","decision":"Feasible"},{"id":"req-bd-2","section":"System Requirement","description":"Update CNC program rev history and Op-10 setup sheet in DNC server","decision":"Feasible"},{"id":"req-bd-3","section":"Inspection Requirement","description":"Verify DTV and lateral runout on 100% digital runout gauge prior to dispatch","decision":"Feasible"}],"additionalResourceRequirement":"Balanced collet chuck jaw set (1 set) available in Machine Shop Tool Crib.","conclusion":"FEASIBLE","cftSignatures":[{"slot":1,"name":"Mr.K.G.Mohanasundaram","department":"Foundry","signed":true,"date":"2026-12-15"},{"slot":2,"name":"Mr.R.Samidurai","department":"Machine Shop","signed":true,"date":"2026-12-15"},{"slot":3,"name":"Mr.S.Periyasamy","department":"Quality Assurance","signed":true,"date":"2026-12-15"},{"slot":4,"name":"","department":"Engineering","signed":false,"date":""},{"slot":5,"name":"","department":"Maintenance","signed":false,"date":""},{"slot":6,"name":"","department":"Planning","signed":false,"date":""}],"comments":"All CNC line requirements feasible within existing fixture budget.","forwardedTo":"Mr.K.G.Mohanasundaram (Machine Shop CFT Leader)","acknowledgementStatus":"Acknowledged","acknowledgementDate":"2026-12-15"}')
) AS src (pcrfId, conclusion, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.conclusion = src.conclusion, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, conclusion, formDataJson) VALUES (src.pcrfId, src.conclusion, src.formDataJson);
GO

MERGE dbo.Form3_RiskAnalysis AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'L', N'Acceptable', 4, N'{"partName":"Front Wheel Hub Assembly","partNo":"SA-WH-5120","customer":"Maruti Suzuki India Ltd.","date":"2026-12-07","riskRows":[{"id":"risk-wh-man-1","category":"Man","riskPoint":"Operator Clamping Sequence Compliance","controlMethod":"Hydraulic clamp pressure switch interlocked with cycle start","riskLevel":"LOW","effectOnQCD":"Quality & Safety — Prevents unclamped machining","actions":"100% PLC interlock verified and operator sign-off completed"},{"id":"risk-wh-machine-1","category":"Machine","riskPoint":"Multi-Spindle Drill Runout & Thrust Balance","controlMethod":"Preset tool holder runout <= 0.008mm + spindle load monitoring","riskLevel":"LOW","effectOnQCD":"Quality — Uniform PCD true position <= 0.035mm","actions":"Tool presetter checklist enforced per 250 hubs"},{"id":"risk-wh-quality-1","category":"Quality","riskPoint":"Stud Hole True Position & Flange Runout","controlMethod":"CMM first-off every shift + SPC chart on PCD Ø108mm","riskLevel":"LOW","effectOnQCD":"Quality — Cpk >= 1.67 target achieved (1.78)","actions":"Control Plan CP-MSH-5120-04 updated"},{"id":"risk-wh-delivery-1","category":"Delivery","riskPoint":"Line Changeover Buffer During Fixture Commissioning","controlMethod":"2-shift safety buffer stock (600 pcs) built prior to cutover","riskLevel":"LOW","effectOnQCD":"Delivery — Zero customer line disruption","actions":"Buffer stock dispatched cleanly during weekend changeover"}],"conclusion":"Acceptable","overallRiskLevel":"L","cftSignatures":[{"slot":1,"name":"Mr.K.G.Mohanasundaram","department":"Foundry","signed":true,"date":"2026-12-07"},{"slot":2,"name":"Mr.R.Samidurai","department":"Machine Shop","signed":true,"date":"2026-12-07"},{"slot":3,"name":"Mr.S.Periyasamy","department":"Quality Assurance","signed":true,"date":"2026-12-07"},{"slot":4,"name":"Mr.K.Nagarajan","department":"Engineering","signed":true,"date":"2026-12-07"},{"slot":5,"name":"Mr.M.Srinivasan","department":"Maintenance","signed":true,"date":"2026-12-07"},{"slot":6,"name":"P.Paul Rajanayagam","department":"Planning","signed":true,"date":"2026-12-07"}]}'),
  (N'pcrf-seed-partial', N'L', N'Acceptable', 3, N'{"partName":"Ventilated Front Brake Disc","partNo":"SA-BD-2180","customer":"Tata Motors Ltd.","date":"2026-12-18","riskRows":[{"id":"risk-bd-machine-1","category":"Machine","riskPoint":"Machine / Fixture Clamping Repeatability","controlMethod":"Master arbor dial runout check at shift start (<= 0.010mm)","riskLevel":"LOW","effectOnQCD":"Quality — Consistent friction face runout","actions":"Record shift setup check in CNC check sheet"},{"id":"risk-bd-method-1","category":"Method","riskPoint":"Cutting Parameter & Tool Wear Drift","controlMethod":"Tool life counter interlocked at 180 components/edge","riskLevel":"LOW","effectOnQCD":"Cost & Delivery — Prevents premature insert chipping","actions":"Enable CNC tool life alarm and first-off verification"},{"id":"risk-bd-quality-1","category":"Quality","riskPoint":"DTV / Lateral Runout Gauge Correlation","controlMethod":"MSA Gauge R&R study (< 10%) prior to trial run","riskLevel":"MEDIUM","effectOnQCD":"Quality — Ensures accurate runout screening","actions":"QA calibration & 10-piece correlation check completed"}],"conclusion":"Acceptable","overallRiskLevel":"L","cftSignatures":[{"slot":1,"name":"Mr.K.G.Mohanasundaram","department":"Foundry","signed":true,"date":"2026-12-18"},{"slot":2,"name":"Mr.M.Srinivasan","department":"Machine Shop","signed":true,"date":"2026-12-18"},{"slot":3,"name":"","department":"Quality Assurance","signed":false,"date":""},{"slot":4,"name":"","department":"Engineering","signed":false,"date":""},{"slot":5,"name":"","department":"Maintenance","signed":false,"date":""},{"slot":6,"name":"","department":"Planning","signed":false,"date":""}]}')
) AS src (pcrfId, overallRiskLevel, conclusion, selectedRiskCount, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.overallRiskLevel = src.overallRiskLevel, target.conclusion = src.conclusion, target.selectedRiskCount = src.selectedRiskCount, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, overallRiskLevel, conclusion, selectedRiskCount, formDataJson) VALUES (src.pcrfId, src.overallRiskLevel, src.conclusion, src.selectedRiskCount, src.formDataJson);
GO

MERGE dbo.Form3_RiskAnalysisItems AS target
USING (VALUES
  (N'risk-wh-man-1', N'pcrf-seed-planthead', N'Man', N'Operator Clamping Sequence Compliance', N'Hydraulic clamp pressure switch interlocked with cycle start', N'LOW', N'Quality & Safety — Prevents unclamped machining', N'100% PLC interlock verified and operator sign-off completed', 1),
  (N'risk-wh-machine-1', N'pcrf-seed-planthead', N'Machine', N'Multi-Spindle Drill Runout & Thrust Balance', N'Preset tool holder runout <= 0.008mm + spindle load monitoring', N'LOW', N'Quality — Uniform PCD true position <= 0.035mm', N'Tool presetter checklist enforced per 250 hubs', 2),
  (N'risk-wh-quality-1', N'pcrf-seed-planthead', N'Quality', N'Stud Hole True Position & Flange Runout', N'CMM first-off every shift + SPC chart on PCD Ø108mm', N'LOW', N'Quality — Cpk >= 1.67 target achieved (1.78)', N'Control Plan CP-MSH-5120-04 updated', 3),
  (N'risk-wh-delivery-1', N'pcrf-seed-planthead', N'Delivery', N'Line Changeover Buffer During Fixture Commissioning', N'2-shift safety buffer stock (600 pcs) built prior to cutover', N'LOW', N'Delivery — Zero customer line disruption', N'Buffer stock dispatched cleanly during weekend changeover', 4),
  (N'risk-bd-machine-1', N'pcrf-seed-partial', N'Machine', N'Machine / Fixture Clamping Repeatability', N'Master arbor dial runout check at shift start (<= 0.010mm)', N'LOW', N'Quality — Consistent friction face runout', N'Record shift setup check in CNC check sheet', 1),
  (N'risk-bd-method-1', N'pcrf-seed-partial', N'Method', N'Cutting Parameter & Tool Wear Drift', N'Tool life counter interlocked at 180 components/edge', N'LOW', N'Cost & Delivery — Prevents premature insert chipping', N'Enable CNC tool life alarm and first-off verification', 2),
  (N'risk-bd-quality-1', N'pcrf-seed-partial', N'Quality', N'DTV / Lateral Runout Gauge Correlation', N'MSA Gauge R&R study (< 10%) prior to trial run', N'MEDIUM', N'Quality — Ensures accurate runout screening', N'QA calibration & 10-piece correlation check completed', 3)
) AS src (id, pcrfId, category, riskPoint, controlMethod, riskLevel, effectOnQCD, actions, sortOrder)
ON target.id = src.id
WHEN MATCHED THEN UPDATE SET target.pcrfId = src.pcrfId, target.category = src.category, target.riskPoint = src.riskPoint, target.controlMethod = src.controlMethod, target.riskLevel = src.riskLevel, target.effectOnQCD = src.effectOnQCD, target.actions = src.actions, target.sortOrder = src.sortOrder, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (id, pcrfId, category, riskPoint, controlMethod, riskLevel, effectOnQCD, actions, sortOrder) VALUES (src.id, src.pcrfId, src.category, src.riskPoint, src.controlMethod, src.riskLevel, src.effectOnQCD, src.actions, src.sortOrder);
GO

MERGE dbo.Form4_TimingPlan AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'Yes', N'{"projectName":"Maruti Suzuki India Ltd. — Front Wheel Hub Assembly","drawingPartNo":"SA-WH-5120 / DRG-OEM-5120-A","productName":"Front Wheel Hub Assembly","customer":"Maruti Suzuki India Ltd.","preparedDate":"2026-11-28","lastRevDate":"2026-12-13","revision":"02","productTypeFlags":["B","C"],"monthLabels":["Nov 26","Dec 26","Jan 27","Feb 27","Mar 27","Apr 27"],"customerTimelineWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"customerTimelineRemarks":"Customer ECN & PSW milestone synchronized","internalTimelineWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"internalTimelineRemarks":"VMC-04 commissioning & PPAP completed ahead of schedule","tier2TimelineWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"tier2TimelineRemarks":"Multi-spindle head vendor delivery completed","activities":[{"id":"tp-act-1","apqpPhase":"I Phase","activity":"Customer Enquiry","applicability":"Required","isCritical":false,"plannedWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"actualWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-2","apqpPhase":"I Phase","activity":"Receipt of 2D Drawing & 3D Model","applicability":"Required","isCritical":true,"plannedWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"actualWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-3","apqpPhase":"I Phase","activity":"Preliminary Assessment","applicability":"Required","isCritical":false,"plannedWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"actualWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-4","apqpPhase":"I Phase","activity":"Product Feasibility","applicability":"Required","isCritical":true,"plannedWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"actualWeeks":[true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-5","apqpPhase":"I Phase","activity":"Clarification required from customer (if any)","applicability":"Required","isCritical":false,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-6","apqpPhase":"I Phase","activity":"Cost Estimation","applicability":"Required","isCritical":false,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-7","apqpPhase":"I Phase","activity":"Quote submission","applicability":"Required","isCritical":false,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-8","apqpPhase":"I Phase","activity":"LOI / Purchase order","applicability":"Required","isCritical":true,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-9","apqpPhase":"I Phase","activity":"Team Feasibility Commitment","applicability":"Required","isCritical":false,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"},{"id":"tp-act-10","apqpPhase":"I Phase","activity":"Contract review & Order acceptance","applicability":"Required","isCritical":false,"plannedWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"actualWeeks":[false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false],"remarks":"Completed on schedule"}],"reviewMode":["Actual Status"],"cftMembers":["Mr.K.G.Mohanasundaram","Mr.P.Sanaulla","Mr.K.Nagarajan","Mr.M.Srinivasan","P.Paul Rajanayagam","Mr.R.Samidurai"],"remarks":"All APQP timing milestones verified complete; awaiting Plant Head signature.","goForNextPhase":"Yes","cftLeaderSign":"Mr.K.G.Mohanasundaram (2026-12-13)","plantHeadSign":""}'),
  (N'pcrf-seed-partial', N'Pending', N'{"projectName":"Tata Motors Ltd. — Ventilated Front Brake Disc","drawingPartNo":"SA-BD-2180 / DRG-OEM-2180-B","productName":"Ventilated Front Brake Disc","customer":"Tata Motors Ltd.","preparedDate":"2026-12-10","lastRevDate":"2026-12-10","revision":"02","productTypeFlags":["C"],"monthLabels":["Nov 26","Dec 26","Jan 27","Feb 27","Mar 27","Apr 27"],"customerTimelineWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"customerTimelineRemarks":"","internalTimelineWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"internalTimelineRemarks":"","tier2TimelineWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"tier2TimelineRemarks":"","activities":[{"id":"tp-act-1","apqpPhase":"I Phase","activity":"Customer Enquiry","applicability":"AA, A","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-2","apqpPhase":"I Phase","activity":"Receipt of 2D Drawing & 3D Model","applicability":"AA, A, B, C","isCritical":true,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-3","apqpPhase":"I Phase","activity":"Preliminary Assessment","applicability":"AA, A","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-4","apqpPhase":"I Phase","activity":"Product Feasibility","applicability":"AA, A, B, C","isCritical":true,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-5","apqpPhase":"I Phase","activity":"Clarification required from customer (if any)","applicability":"AA, A, B, C","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-6","apqpPhase":"I Phase","activity":"Cost Estimation","applicability":"AA, A, B, C","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-7","apqpPhase":"I Phase","activity":"Quote submission","applicability":"AA, A, B, C","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-8","apqpPhase":"I Phase","activity":"LOI / Purchase order","applicability":"AA, A, B, C","isCritical":true,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-9","apqpPhase":"I Phase","activity":"Team Feasibility Commitment","applicability":"AA, A","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""},{"id":"tp-act-10","apqpPhase":"I Phase","activity":"Contract review & Order acceptance","applicability":"AA, A, B, C","isCritical":false,"plannedWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"actualWeeks":[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false],"remarks":""}],"reviewMode":["Initial Plan"],"cftMembers":["","","","","",""],"remarks":"","goForNextPhase":"Pending","cftLeaderSign":"","plantHeadSign":""}')
) AS src (pcrfId, goForNextPhase, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.goForNextPhase = src.goForNextPhase, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, goForNextPhase, formDataJson) VALUES (src.pcrfId, src.goForNextPhase, src.formDataJson);
GO

MERGE dbo.Form5_ChangeChecklist AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'{"productCode":"SA-WH-5120","productDescription":"Front Wheel Hub Assembly","customerName":"Maruti Suzuki India Ltd.","customerPartNo":"SA-WH-5120","changeCategoryType":"Proc. & Prod. Change","items":[{"id":"chk-1-1","page":1,"impactArea":"Assembly Drawing Change","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-1-2","page":1,"impactArea":"Component Drawing Change","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Component Drawing Change).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-02","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-1-3","page":1,"impactArea":"Engineering Specification","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Engineering Specification).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-03","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-1-4","page":1,"impactArea":"Material Specification","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-1-5","page":1,"impactArea":"Process Flow Diagram","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Process Flow Diagram).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-05","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-1-6","page":1,"impactArea":"Control Plan","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Control Plan).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-06","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-1-7","page":1,"impactArea":"Product Audit Check Sheet","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-1-8","page":1,"impactArea":"Work Instruction","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Work Instruction).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-08","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-1-9","page":1,"impactArea":"Visual Aids","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Visual Aids).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-09","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-1","page":2,"impactArea":"Process FMEA","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-2-2","page":2,"impactArea":"Jigs / Tool / Gauge / Pattern / Drawings / Layout","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Jigs / Tool / Gauge / Pattern / Drawings / Layout).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-11","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-3","page":2,"impactArea":"Jigs / Tool / Gauge / Pattern modification (Physical Modification)","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Jigs / Tool / Gauge / Pattern modification (Physical Modification)).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-12","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-4","page":2,"impactArea":"Calibration Cards (for part specific Gauges)","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-2-5","page":2,"impactArea":"MSA","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (MSA).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-14","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-6","page":2,"impactArea":"Product Cost","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Product Cost).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-15","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-7","page":2,"impactArea":"Approved list of Sub - Contractors","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-2-8","page":2,"impactArea":"Action on parts already produced and available on Stock","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Action on parts already produced and available on Stock).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-17","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-9","page":2,"impactArea":"Actions on Sub - Contractor","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Actions on Sub - Contractor).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-18","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-2-10","page":2,"impactArea":"Sub - Contractor Part Approval","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-3-1","page":3,"impactArea":"Any Special Characteristics","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Any Special Characteristics).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-20","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-2","page":3,"impactArea":"SPC affected ?","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (SPC affected ?).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-21","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-3","page":3,"impactArea":"Checking Aids / Gauges","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-3-4","page":3,"impactArea":"Production Trial Run","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Production Trial Run).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-23","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-5","page":3,"impactArea":"PAP","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (PAP).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-24","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-6","page":3,"impactArea":"Master List of — a) Drawings","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-3-7","page":3,"impactArea":"Master List of — b) Engineering / Material Specification","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — b) Engineering / Material Specification).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-26","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-8","page":3,"impactArea":"Master List of — c) Process Flow Diagram","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — c) Process Flow Diagram).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-27","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-9","page":3,"impactArea":"Master List of — d) Control Plan","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-3-10","page":3,"impactArea":"Master List of — e) Work Instruction","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — e) Work Instruction).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-29","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-3-11","page":3,"impactArea":"Master List of — h) Process FMEA","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — h) Process FMEA).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-30","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-4-1","page":4,"impactArea":"Master List of — i) Active Parts list","isAffected":"No","actionComments":"Reviewed — no change required for this document.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-09","docNo":"N/A","curRev":"Rev 01","remarks":"No impact"},{"id":"chk-4-2","page":4,"impactArea":"Master List of — j) PAP","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — j) PAP).","responsibility":"Mr.M.Srinivasan","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-32","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"},{"id":"chk-4-3","page":4,"impactArea":"Master List of — k) IMTE / MMD","isAffected":"Yes","actionComments":"Updated and verified for multi-spindle PCD drilling & hydraulic clamping (Master List of — k) IMTE / MMD).","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-12","actualDate":"2026-12-10","docNo":"SACL-WH5120-33","curRev":"Rev 02","remarks":"Completed & signed off in SOP-MSH-5120-R02"}],"actualImplementationDate":"2026-12-22","actionsOnStockProduced":"Pre-change stock identified via green FIFO tag and 100% cleared prior to cutover.","actionsOnToolings":"Single-spindle fixture decommissioned; hydraulic zero-point fixture released to Line VMC-04.","otherRemarks":"All SOPs, Control Plan, and Work Instructions released to shop floor.","informedTo":{"customer":true,"marketing":true,"planning":true,"production":true,"qa":true,"qc":true},"cftCoreTeamNote":"Ready for executive Plant Head closure approval.","preparedOnDate":"2026-12-10","signOffs":[{"sign":"P.Paul Rajanayagam (2026-12-10)","name":"P.Paul Rajanayagam","title":"Production Lead"},{"sign":"Mr.M.Srinivasan (2026-12-10)","name":"Mr.M.Srinivasan","title":"QA Lead"},{"sign":"Mr.K.G.Mohanasundaram (2026-12-22)","name":"Mr.K.G.Mohanasundaram","title":"CFT_LEADER"}]}'),
  (N'pcrf-seed-partial', N'{"productCode":"SA-BD-2180","productDescription":"Ventilated Front Brake Disc","customerName":"Tata Motors Ltd.","customerPartNo":"SA-BD-2180","changeCategoryType":"Proc. Change","items":[{"id":"chk-1-1","page":1,"impactArea":"Assembly Drawing Change","isAffected":"No","actionComments":"Customer product drawing DRG-OEM-2180-B unchanged.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-22","actualDate":"2026-12-20","docNo":"DRG-OEM-2180-B","curRev":"Rev 02","remarks":"Verified — no drawing change needed"},{"id":"chk-1-2","page":1,"impactArea":"Component Drawing Change","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-1-3","page":1,"impactArea":"Engineering Specification","isAffected":"Yes","actionComments":"Update CNC Op-10 process flow & PFMEA severity/detection rating.","responsibility":"Mr.P.Sanaulla","reqdDate":"2026-12-24","actualDate":"2026-12-21","docNo":"PFMEA-MSH-2180","curRev":"Rev 03","remarks":"PFMEA draft updated"},{"id":"chk-1-4","page":1,"impactArea":"Material Specification","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-1-5","page":1,"impactArea":"Process Flow Diagram","isAffected":"Yes","actionComments":"Re-index balanced collet chuck jaw set on VTL Line-02.","responsibility":"Mr.K.Nagarajan","reqdDate":"2026-12-26","actualDate":"","docNo":"FX-MSH-2180-02","curRev":"Rev 01","remarks":"Fixture trial scheduled in tool room"},{"id":"chk-1-6","page":1,"impactArea":"Control Plan","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-1-7","page":1,"impactArea":"Product Audit Check Sheet","isAffected":"Yes","actionComments":"Update setup SOP WI-MSH-2180-OP10 with 0.22 mm/rev feed parameter.","responsibility":"P.Paul Rajanayagam","reqdDate":"2026-12-28","actualDate":"","docNo":"WI-MSH-2180-OP10","curRev":"Rev 02","remarks":"Awaiting line trial confirmation"},{"id":"chk-1-8","page":1,"impactArea":"Work Instruction","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-1-9","page":1,"impactArea":"Visual Aids","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-1","page":2,"impactArea":"Process FMEA","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-2","page":2,"impactArea":"Jigs / Tool / Gauge / Pattern / Drawings / Layout","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-3","page":2,"impactArea":"Jigs / Tool / Gauge / Pattern modification (Physical Modification)","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-4","page":2,"impactArea":"Calibration Cards (for part specific Gauges)","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-5","page":2,"impactArea":"MSA","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-6","page":2,"impactArea":"Product Cost","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-7","page":2,"impactArea":"Approved list of Sub - Contractors","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-8","page":2,"impactArea":"Action on parts already produced and available on Stock","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-9","page":2,"impactArea":"Actions on Sub - Contractor","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-2-10","page":2,"impactArea":"Sub - Contractor Part Approval","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-1","page":3,"impactArea":"Any Special Characteristics","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-2","page":3,"impactArea":"SPC affected ?","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-3","page":3,"impactArea":"Checking Aids / Gauges","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-4","page":3,"impactArea":"Production Trial Run","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-5","page":3,"impactArea":"PAP","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-6","page":3,"impactArea":"Master List of — a) Drawings","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-7","page":3,"impactArea":"Master List of — b) Engineering / Material Specification","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-8","page":3,"impactArea":"Master List of — c) Process Flow Diagram","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-9","page":3,"impactArea":"Master List of — d) Control Plan","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-10","page":3,"impactArea":"Master List of — e) Work Instruction","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-3-11","page":3,"impactArea":"Master List of — h) Process FMEA","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-4-1","page":4,"impactArea":"Master List of — i) Active Parts list","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-4-2","page":4,"impactArea":"Master List of — j) PAP","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""},{"id":"chk-4-3","page":4,"impactArea":"Master List of — k) IMTE / MMD","isAffected":"Pending","actionComments":"","responsibility":"","reqdDate":"","actualDate":"","docNo":"","curRev":"","remarks":""}],"actualImplementationDate":"","actionsOnStockProduced":"Existing WIP stock compliant under current Rev 02 drawing; zero rework needed.","actionsOnToolings":"Existing roughing jaw set retained as backup; balanced collet assembly under verification.","otherRemarks":"","informedTo":{"customer":false,"marketing":false,"planning":true,"production":true,"qa":true,"qc":true},"cftCoreTeamNote":"","preparedOnDate":"2026-12-21","signOffs":[{"sign":"","name":"","title":"Production Lead"},{"sign":"","name":"","title":"QA Lead"},{"sign":"","name":"","title":"Planning Engineer"}]}')
) AS src (pcrfId, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, formDataJson) VALUES (src.pcrfId, src.formDataJson);
GO

MERGE dbo.Form6_PTR AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'OK', N'OK', N'OK', N'{"date":"2026-12-16","from":"Mr.P.Sanaulla","department":"Machining Process","to":"CFT","customer":"Maruti Suzuki India Ltd.","partNameNumber":"Front Wheel Hub Assembly / SA-WH-5120","revNumber":"Rev 01","reason":"Implement multi-spindle PCD drilling head with zero-point hydraulic clamping to improve wheel stud PCD true position to <= 0.035mm and reduce cycle time by 14 seconds per hub.","requestDate":"2026-11-28","requestSignature":"Mr.P.Sanaulla (2026-11-28)","ptr1":{"required":"Yes","productionRunDate":"2026-12-14","quantityProduced":"10 Nos","meetsDrawingReq":"Yes","sampleSubmissionReq":"Yes","sampleSubmittedDate":"2026-12-14","sampleStatus":"OK","actionPlanComments":"PTR 1 dimensional CMM report OK — PCD true position 0.021mm max."},"ptr2":{"required":"Yes","productionRunDate":"2026-12-15","quantityProduced":"30 Nos","meetsDrawingReq":"Yes","sampleSubmissionReq":"Yes","sampleSubmittedDate":"2026-12-15","sampleStatus":"OK","actionPlanComments":"PTR 2 cycle time 48s confirmed; zero burr on stud chamfers."},"ptr3":{"required":"Yes","productionRunDate":"2026-12-16","quantityProduced":"60 Nos","meetsDrawingReq":"Yes","sampleSubmissionReq":"Yes","sampleSubmittedDate":"2026-12-16","sampleStatus":"OK","actionPlanComments":"PTR 3 mass trial stability passed across full shift."},"coreTeamApprovals":[{"department":"Production","ptr1Status":"OK","ptr1Comment":"PTR 1 verified OK","ptr1Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr2Status":"OK","ptr2Comment":"PTR 2 verified OK","ptr2Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr3Status":"OK","ptr3Comment":"PTR 3 verified OK","ptr3Sign":"Mr.K.G.Mohanasundaram (2026-12-16)"},{"department":"Quality","ptr1Status":"OK","ptr1Comment":"PTR 1 verified OK","ptr1Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr2Status":"OK","ptr2Comment":"PTR 2 verified OK","ptr2Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr3Status":"OK","ptr3Comment":"PTR 3 verified OK","ptr3Sign":"Mr.K.G.Mohanasundaram (2026-12-16)"},{"department":"Tooling & Fixtures","ptr1Status":"OK","ptr1Comment":"PTR 1 verified OK","ptr1Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr2Status":"OK","ptr2Comment":"PTR 2 verified OK","ptr2Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr3Status":"OK","ptr3Comment":"PTR 3 verified OK","ptr3Sign":"Mr.K.G.Mohanasundaram (2026-12-16)"},{"department":"Marketing","ptr1Status":"OK","ptr1Comment":"PTR 1 verified OK","ptr1Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr2Status":"OK","ptr2Comment":"PTR 2 verified OK","ptr2Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr3Status":"OK","ptr3Comment":"PTR 3 verified OK","ptr3Sign":"Mr.K.G.Mohanasundaram (2026-12-16)"},{"department":"Maintenance","ptr1Status":"OK","ptr1Comment":"PTR 1 verified OK","ptr1Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr2Status":"OK","ptr2Comment":"PTR 2 verified OK","ptr2Sign":"Mr.K.G.Mohanasundaram (2026-12-16)","ptr3Status":"OK","ptr3Comment":"PTR 3 verified OK","ptr3Sign":"Mr.K.G.Mohanasundaram (2026-12-16)"}],"cftComments":"PTR 1, PTR 2, and PTR 3 passed all drawing & capability specifications.","breakPointDate":"2026-12-19","invoiceDetails":"INV-MSIL-2026-88412","identificationOnPartBoxTrolley":"GREEN TAG — ECN-MSIL-5120-01 / ZERO-POINT PCD"}'),
  (N'pcrf-seed-partial', N'Pending', N'Pending', N'Pending', N'{"date":"2026-12-10","from":"Mr.P.Sanaulla","department":"Machining Process","to":"CFT","customer":"Tata Motors Ltd.","partNameNumber":"Ventilated Front Brake Disc / SA-BD-2180","revNumber":"Rev 02","reason":"Reduce friction-face lateral runout below 0.025mm and optimize twin-spindle CNC roughing feed rate to eliminate chatter marks during brake disc finish facing.","requestDate":"2026-12-10","requestSignature":"Mr.P.Sanaulla (2026-12-10)","ptr1":{"required":"Yes","productionRunDate":"","quantityProduced":"5 Nos","meetsDrawingReq":"Pending","sampleSubmissionReq":"Yes","sampleSubmittedDate":"","sampleStatus":"Pending","actionPlanComments":""},"ptr2":{"required":"Yes","productionRunDate":"","quantityProduced":"25 Nos","meetsDrawingReq":"Pending","sampleSubmissionReq":"Yes","sampleSubmittedDate":"","sampleStatus":"Pending","actionPlanComments":""},"ptr3":{"required":"Yes","productionRunDate":"","quantityProduced":"50 Nos","meetsDrawingReq":"Pending","sampleSubmissionReq":"Yes","sampleSubmittedDate":"","sampleStatus":"Pending","actionPlanComments":""},"coreTeamApprovals":[{"department":"Production","ptr1Status":"Pending","ptr1Comment":"","ptr1Sign":"","ptr2Status":"Pending","ptr2Comment":"","ptr2Sign":"","ptr3Status":"Pending","ptr3Comment":"","ptr3Sign":""},{"department":"Quality","ptr1Status":"Pending","ptr1Comment":"","ptr1Sign":"","ptr2Status":"Pending","ptr2Comment":"","ptr2Sign":"","ptr3Status":"Pending","ptr3Comment":"","ptr3Sign":""},{"department":"Tooling & Fixtures","ptr1Status":"Pending","ptr1Comment":"","ptr1Sign":"","ptr2Status":"Pending","ptr2Comment":"","ptr2Sign":"","ptr3Status":"Pending","ptr3Comment":"","ptr3Sign":""},{"department":"Marketing","ptr1Status":"Pending","ptr1Comment":"","ptr1Sign":"","ptr2Status":"Pending","ptr2Comment":"","ptr2Sign":"","ptr3Status":"Pending","ptr3Comment":"","ptr3Sign":""},{"department":"Maintenance","ptr1Status":"Pending","ptr1Comment":"","ptr1Sign":"","ptr2Status":"Pending","ptr2Comment":"","ptr2Sign":"","ptr3Status":"Pending","ptr3Comment":"","ptr3Sign":""}],"cftComments":"","breakPointDate":"","invoiceDetails":"","identificationOnPartBoxTrolley":""}')
) AS src (pcrfId, ptr1Status, ptr2Status, ptr3Status, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.ptr1Status = src.ptr1Status, target.ptr2Status = src.ptr2Status, target.ptr3Status = src.ptr3Status, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, ptr1Status, ptr2Status, ptr3Status, formDataJson) VALUES (src.pcrfId, src.ptr1Status, src.ptr2Status, src.ptr3Status, src.formDataJson);
GO

MERGE dbo.Form7_PPAP AS target
USING (VALUES
  (N'pcrf-seed-planthead', N'Yes', N'{"date":"2026-12-19","from":"Mr.P.Sanaulla","department":"Machining Process","to":"CFT","customer":"Maruti Suzuki India Ltd.","partNameNumber":"Front Wheel Hub Assembly / SA-WH-5120","revNumber":"Rev 01","reason":"Implement multi-spindle PCD drilling head with zero-point hydraulic clamping to improve wheel stud PCD true position to <= 0.035mm and reduce cycle time by 14 seconds per hub.","requestDate":"2026-11-28","requestSignature":"Mr.P.Sanaulla (2026-11-28)","firstProductionRunDate":"2026-12-18","quantityProduced":"300 Nos","cycleTimeProductionRate":"48 sec / pc (75 pcs/hr)","pfdNumber":"PFD-MSH-5120","pfdRevNo":"Rev 02","pfdDate":"2026-12-19","controlPlanNumber":"CP-MSH-5120-04","controlPlanRevNo":"Rev 04","controlPlanDate":"2026-12-19","deviationsToProcessFlow":"No","processFlowDeviationNature":"","deviationsToControlPlan":"No","controlPlanDeviationNature":"","pswInternalApprovalDate":"2026-12-19","submissionRequired":"Yes","submissionStatus":"Yes","productDispatchAuthBy":"Mr.K.G.Mohanasundaram (2026-12-19)","coreTeamSignOffs":[{"sign":"Mr.M.Srinivasan (2026-12-19)","name":"Mr.M.Srinivasan","date":"2026-12-19"},{"sign":"P.Paul Rajanayagam (2026-12-19)","name":"P.Paul Rajanayagam","date":"2026-12-19"},{"sign":"Mr.K.G.Mohanasundaram (2026-12-19)","name":"Mr.K.G.Mohanasundaram","date":"2026-12-19"}]}'),
  (N'pcrf-seed-partial', N'Pending', N'{"date":"2026-12-10","from":"Mr.P.Sanaulla","department":"Machining Process","to":"CFT","customer":"Tata Motors Ltd.","partNameNumber":"Ventilated Front Brake Disc / SA-BD-2180","revNumber":"Rev 02","reason":"Reduce friction-face lateral runout below 0.025mm and optimize twin-spindle CNC roughing feed rate to eliminate chatter marks during brake disc finish facing.","requestDate":"2026-12-10","requestSignature":"Mr.P.Sanaulla (2026-12-10)","firstProductionRunDate":"","quantityProduced":"300 Nos","cycleTimeProductionRate":"","pfdNumber":"","pfdRevNo":"","pfdDate":"","controlPlanNumber":"","controlPlanRevNo":"","controlPlanDate":"","deviationsToProcessFlow":"No","processFlowDeviationNature":"","deviationsToControlPlan":"No","controlPlanDeviationNature":"","pswInternalApprovalDate":"","submissionRequired":"Yes","submissionStatus":"Pending","productDispatchAuthBy":"","coreTeamSignOffs":[{"sign":"","name":"","date":""},{"sign":"","name":"","date":""},{"sign":"","name":"","date":""}]}')
) AS src (pcrfId, submissionStatus, formDataJson)
ON target.pcrfId = src.pcrfId
WHEN MATCHED THEN UPDATE SET target.submissionStatus = src.submissionStatus, target.formDataJson = src.formDataJson, target.updatedAt = SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT (pcrfId, submissionStatus, formDataJson) VALUES (src.pcrfId, src.submissionStatus, src.formDataJson);
GO

MERGE dbo.Notifications AS target
USING (VALUES
  (N'notif-seed-planthead', N'Approval Required', N'All Forms Completed — Plant Head Final Approval Required', N'All forms (Forms 1–7) and SOP updates (SOP-MSH-5120-R02) are complete for SA-WH-5120/001/01. Routed to Plant Head for final approval & signature.', N'pcrf-seed-planthead', N'SA-WH-5120/001/01', N'["PLANT_HEAD","ADMIN"]', 0),
  (N'notif-seed-partial', N'New Task Assigned', N'Stage In Progress: 04 Change Tracking Sheet', N'SA-BD-2180/001/01 passed Feasibility and Risk Analysis. Complete remaining Change Tracking checklist items and submit for CFT approval.', N'pcrf-seed-partial', N'SA-BD-2180/001/01', N'["EMPLOYEE","CFT_LEADER","ADMIN"]', 0)
) AS src (id, type, title, message, pcrfId, pcrfNo, targetRolesJson, isRead)
ON target.id = src.id
WHEN MATCHED THEN UPDATE SET target.type = src.type, target.title = src.title, target.message = src.message, target.pcrfId = src.pcrfId, target.pcrfNo = src.pcrfNo, target.targetRolesJson = src.targetRolesJson, target.isRead = src.isRead
WHEN NOT MATCHED THEN INSERT (id, type, title, message, pcrfId, pcrfNo, targetRolesJson, isRead) VALUES (src.id, src.type, src.title, src.message, src.pcrfId, src.pcrfNo, src.targetRolesJson, src.isRead);
GO

MERGE dbo.AuditLogs AS target
USING (VALUES
  (N'al-seed-planthead-1', N'MACH_CFTL', N'Mr.K.G.Mohanasundaram', N'CFT_LEADER', N'Workflow', N'SA-WH-5120/001/01', N'WORKFLOW_APPROVE', N'Completed Forms 1–7 and SOP closeout; routed SA-WH-5120/001/01 to Plant Head for final closure approval.'),
  (N'al-seed-partial-1', N'MACH_CFTL', N'Mr.K.G.Mohanasundaram', N'CFT_LEADER', N'Workflow', N'SA-BD-2180/001/01', N'WORKFLOW_APPROVE', N'Approved Risk Analysis (SA-BD-2180/001/01) and opened 04 Change Tracking Sheet.')
) AS src (id, actorId, actorName, actorRole, entityType, entityId, action, details)
ON target.id = src.id
WHEN MATCHED THEN UPDATE SET target.actorId = src.actorId, target.actorName = src.actorName, target.actorRole = src.actorRole, target.entityType = src.entityType, target.entityId = src.entityId, target.action = src.action, target.details = src.details
WHEN NOT MATCHED THEN INSERT (id, actorId, actorName, actorRole, entityType, entityId, action, details) VALUES (src.id, src.actorId, src.actorName, src.actorRole, src.entityType, src.entityId, src.action, src.details);
GO

-- ============================================================================
-- SECTION 7: VERIFICATION & HEALTH CHECK QUERIES
-- ============================================================================

-- 7.1 Verify All 43 Active Portal Login Accounts (Incl. 15 CFT Reviewers)
SELECT
  employeeId,
  username,
  name,
  role,
  title,
  reportsToEmployeeId,
  reportsToName,
  changeAccess,
  companyCode,
  companyName,
  department,
  facility,
  active
FROM dbo.vw_UserDirectory
ORDER BY
  CASE role
    WHEN N'ADMIN'      THEN 1
    WHEN N'CFT_LEADER' THEN 2
    WHEN N'PLANT_HEAD' THEN 3
    WHEN N'EMPLOYEE'   THEN 4
    WHEN N'CFT'        THEN 5
    WHEN N'COMPANY'    THEN 6
    ELSE 7
  END,
  department ASC,
  employeeId ASC;

-- 7.2 Verify All 26 Reviewers (CFT Team) Shown on Admin Dashboard
SELECT
  processArea,
  name,
  email
FROM dbo.vw_ReviewersDirectory
ORDER BY processArea ASC, id ASC;

-- 7.3 Row Count Health Check Across All 17 Tables
SELECT N'Companies'                AS TableName, COUNT(*) AS TotalRows FROM dbo.Companies
UNION ALL SELECT N'Users',                     COUNT(*) FROM dbo.Users
UNION ALL SELECT N'Reviewers',                 COUNT(*) FROM dbo.Reviewers
UNION ALL SELECT N'Departments',               COUNT(*) FROM dbo.Departments
UNION ALL SELECT N'Customers',                 COUNT(*) FROM dbo.Customers
UNION ALL SELECT N'Parts',                     COUNT(*) FROM dbo.Parts
UNION ALL SELECT N'ChangeRequests',            COUNT(*) FROM dbo.ChangeRequests
UNION ALL SELECT N'Form1_PCRF',                COUNT(*) FROM dbo.Form1_PCRF
UNION ALL SELECT N'Form2_Feasibility',         COUNT(*) FROM dbo.Form2_Feasibility
UNION ALL SELECT N'Form3_RiskAnalysis',        COUNT(*) FROM dbo.Form3_RiskAnalysis
UNION ALL SELECT N'Form3_RiskAnalysisItems',   COUNT(*) FROM dbo.Form3_RiskAnalysisItems
UNION ALL SELECT N'Form4_TimingPlan',          COUNT(*) FROM dbo.Form4_TimingPlan
UNION ALL SELECT N'Form5_ChangeChecklist',     COUNT(*) FROM dbo.Form5_ChangeChecklist
UNION ALL SELECT N'Form6_PTR',                 COUNT(*) FROM dbo.Form6_PTR
UNION ALL SELECT N'Form7_PPAP',                COUNT(*) FROM dbo.Form7_PPAP
UNION ALL SELECT N'Notifications',             COUNT(*) FROM dbo.Notifications
UNION ALL SELECT N'AuditLogs',                 COUNT(*) FROM dbo.AuditLogs;
GO
