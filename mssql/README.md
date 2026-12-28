# Sakthi Auto Component Limited — MS SQL Server Database

## Master Database Script

- **`sacl_database.sql`**: Complete MS SQL Server clean-rebuild script (safely drops `[SACL]` if it exists → `CREATE DATABASE [SACL]` → all 17 relational tables → indexes → 6 views → 7 stored procedures → complete seed data).
  - Uses dynamic SQL inside `IF DB_ID(N'SACL') IS NOT NULL` to close active connections and drop `[SACL]` without compile-time Error 911, then recreates a fresh `[SACL]` database (uses `RAISERROR` instead of `THROW` and `DROP`/`CREATE` for views and procedures).
  - Tracks turn-based `stagePhase` (`FILLING` / `AWAITING_APPROVAL`) and `cftMemberReviewJson` on `dbo.ChangeRequests` via `sp_UpdateUserProfile`, `sp_GetChangeRequestBundle`, `sp_GetDashboardSummary`, `sp_RecordAuditEvent`, `sp_SyncForm3RiskItems`, `sp_RecordStageDecision`, and `sp_SubmitStageToLeader`.
  - Seeds **29 portal login accounts** (default password: `password123`): 1 Admin (`ADM001`), 2 Approvers (`CFT_LEADER`), 1 Authoriser (`PLANT_HEAD`), 20 process-scoped Initiators (`EMPLOYEE`), 1 Collaborative CFT Team account (`CFT_TEAM`), and 4 whole-company OEM Customer Portal accounts (`TATA_PORTAL`, `MAHINDRA_PORTAL`, `MARUTI_PORTAL`, `ASHOK_PORTAL` — strictly 1 view-only account per company).
  - Seeds **26 Reviewers (CFT Team)** in `dbo.Reviewers` (11 Casting process + 15 Machining process) notification directory.
  - Seeds **2 sample Change Requests** across `dbo.ChangeRequests`, `dbo.Form1_PCRF`..`dbo.Form7_PPAP`, `dbo.Form3_RiskAnalysisItems`, `dbo.Notifications`, and `dbo.AuditLogs`: `SA-BD-2180/001/01` (Stages 1–3 completed; Stage 4 `CHANGE_CHECKLIST` partially filled) and `SA-WH-5120/001/01` (Forms 1–7 and SOP close-out completed; Stage `CLOSURE` awaiting `PLANT_HEAD` final approval).
