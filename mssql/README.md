# Sakthi Auto Component Limited — MS SQL Server Database

## Master Database Script

- **`sacl_database.sql`**: Complete MS SQL Server clean-rebuild script (`DROP DATABASE IF EXISTS [SACL]` → `CREATE DATABASE [SACL]` → all 17 relational tables → indexes → 6 views → 6 stored procedures → complete seed data).
  - Closes any active connections and deletes `[SACL]` if it already exists (`DROP DATABASE IF EXISTS [SACL]`) before recreating a fresh `[SACL]` database.
  - Seeds **28 portal login accounts** (default password: `password123`): 1 Admin (`ADM001`), 2 Approvers (`CFT_LEADER`), 1 Authoriser (`PLANT_HEAD`), 20 process-scoped Initiators (`EMPLOYEE`) using their email IDs as login IDs, and 4 OEM Customer Company accounts (`COMPANY`, strictly 1 per company).
  - Seeds **26 Reviewers (CFT Team)** in `dbo.Reviewers` (11 Casting process + 15 Machining process) with Name and Email ID only and zero login access.
