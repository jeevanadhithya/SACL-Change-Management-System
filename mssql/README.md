# Sakthi Auto Component Limited — MS SQL Server Database

## Master Database Script

- **`sacl_database.sql`**: Complete MS SQL Server clean-rebuild script (safely drops `[SACL]` if it exists → `CREATE DATABASE [SACL]` → all 17 relational tables → indexes → 6 views → 7 stored procedures → complete seed data).
  - Uses dynamic SQL inside `IF DB_ID(N'SACL') IS NOT NULL` to close active connections and drop `[SACL]` without compile-time Error 911, then recreates a fresh `[SACL]` database (uses `RAISERROR` instead of `THROW` and `DROP`/`CREATE` for views and procedures).
  - Tracks 2-member CFT reviewer quorum (`CFT_MEMBER_REVIEW` stage phase and `cftMemberReviewJson` column on `dbo.ChangeRequests`) prior to division CFT Leader approval via `sp_RecordCftMemberReview` and `sp_RecordStageDecision`.
  - Seeds **43 portal login accounts** (default password: `password123`): 1 Admin (`ADM001`), 2 Approvers (`CFT_LEADER`), 1 Authoriser (`PLANT_HEAD`), 20 process-scoped Initiators (`EMPLOYEE`), 15 CFT Reviewers (`CFT` — 6 Casting Foundry + 9 Machining Shop), and 4 OEM Customer Company accounts (`COMPANY`, strictly 1 per company).
  - Seeds **26 Reviewers (CFT Team)** in `dbo.Reviewers` (11 Casting process + 15 Machining process) notification directory.
  - Seeds **2 sample Change Requests** across `dbo.ChangeRequests`, `dbo.Form1_PCRF`..`dbo.Form7_PPAP`, `dbo.Form3_RiskAnalysisItems`, `dbo.Notifications`, and `dbo.AuditLogs`: `SA-BD-2180/001/01` (Stages 1–3 completed; Stage 4 `CHANGE_CHECKLIST` partially filled) and `SA-WH-5120/001/01` (Forms 1–7 and SOP close-out completed; Stage `CLOSURE` awaiting `PLANT_HEAD` final approval).
