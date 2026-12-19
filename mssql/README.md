# Sakthi Auto Component Limited — MS SQL Server Database

## Master Database Script

- **`sacl_database.sql`**: Complete MS SQL Server clean-rebuild script (safely drops `[SACL]` if it exists → `CREATE DATABASE [SACL]` → all 17 relational tables → indexes → 6 views → 6 stored procedures → complete seed data).
  - Uses dynamic SQL inside `IF DB_ID(N'SACL') IS NOT NULL` to close active connections and drop `[SACL]` without compile-time Error 911, then recreates a fresh `[SACL]` database (uses `RAISERROR` instead of `THROW` and `DROP`/`CREATE` for views and procedures).
  - Seeds **28 portal login accounts** (default password: `password123`): 1 Admin (`ADM001`), 2 Approvers (`CFT_LEADER`), 1 Authoriser (`PLANT_HEAD`), 20 process-scoped Initiators (`EMPLOYEE`) using their email IDs as login IDs, and 4 OEM Customer Company accounts (`COMPANY`, strictly 1 per company).
  - Seeds **26 Reviewers (CFT Team)** in `dbo.Reviewers` (11 Casting process + 15 Machining process) with Name and Email ID only and zero login access.
