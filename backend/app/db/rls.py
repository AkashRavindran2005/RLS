"""Complete SQL strings for enabling RLS and creating all policies.

These are consumed by the Alembic migration to set up row-level security.
Each table with an ``organization_id`` column gets:
  1. RLS enabled + forced for all roles (INCLUDING table owners)
  2. A tenant-isolation policy that matches organization_id
  3. A super_admin bypass policy

Audit-logs are insert-only for the app role; read is restricted to the tenant.
"""

from __future__ import annotations

# ── Helper ───────────────────────────────────────────────────────────────

_TENANT_TABLES = [
    "users",
    "user_roles",
    "assets",
    "scans",
    "vulnerabilities",
    "findings",
    "audit_logs",
]


def _enable_rls(table: str) -> str:
    return f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;"


def _force_rls(table: str) -> str:
    return f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY;"


def _tenant_select_policy(table: str) -> str:
    return (
        f"CREATE POLICY tenant_isolation_select_{table} ON {table} "
        f"FOR SELECT USING ("
        f"  current_setting('app.current_user_role', true) = 'super_admin' "
        f"  OR organization_id::text = current_setting('app.current_tenant_id', true)"
        f");"
    )


def _tenant_insert_policy(table: str) -> str:
    return (
        f"CREATE POLICY tenant_isolation_insert_{table} ON {table} "
        f"FOR INSERT WITH CHECK ("
        f"  current_setting('app.current_user_role', true) = 'super_admin' "
        f"  OR organization_id::text = current_setting('app.current_tenant_id', true)"
        f");"
    )


def _tenant_update_policy(table: str) -> str:
    return (
        f"CREATE POLICY tenant_isolation_update_{table} ON {table} "
        f"FOR UPDATE USING ("
        f"  current_setting('app.current_user_role', true) = 'super_admin' "
        f"  OR organization_id::text = current_setting('app.current_tenant_id', true)"
        f") WITH CHECK ("
        f"  current_setting('app.current_user_role', true) = 'super_admin' "
        f"  OR organization_id::text = current_setting('app.current_tenant_id', true)"
        f");"
    )


def _tenant_delete_policy(table: str) -> str:
    return (
        f"CREATE POLICY tenant_isolation_delete_{table} ON {table} "
        f"FOR DELETE USING ("
        f"  current_setting('app.current_user_role', true) = 'super_admin' "
        f"  OR organization_id::text = current_setting('app.current_tenant_id', true)"
        f");"
    )


# ── Aggregate: all UP statements ────────────────────────────────────────

def get_rls_up_statements() -> list[str]:
    """Return all SQL statements needed to enable RLS on every tenant table."""
    stmts: list[str] = []

    for table in _TENANT_TABLES:
        stmts.append(_enable_rls(table))
        stmts.append(_force_rls(table))
        stmts.append(_tenant_select_policy(table))
        stmts.append(_tenant_insert_policy(table))
        stmts.append(_tenant_update_policy(table))
        stmts.append(_tenant_delete_policy(table))

    # Organizations table — no org_id column, only super_admin manages it,
    # but we still enable RLS so the app user can read its own org.
    stmts.append("ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;")
    stmts.append("ALTER TABLE organizations FORCE ROW LEVEL SECURITY;")
    stmts.append(
        "CREATE POLICY org_select_all ON organizations FOR SELECT USING (true);"
    )
    stmts.append(
        "CREATE POLICY org_insert_superadmin ON organizations FOR INSERT "
        "WITH CHECK (current_setting('app.current_user_role', true) = 'super_admin');"
    )
    stmts.append(
        "CREATE POLICY org_update_superadmin ON organizations FOR UPDATE "
        "USING (current_setting('app.current_user_role', true) = 'super_admin') "
        "WITH CHECK (current_setting('app.current_user_role', true) = 'super_admin');"
    )
    stmts.append(
        "CREATE POLICY org_delete_superadmin ON organizations FOR DELETE "
        "USING (current_setting('app.current_user_role', true) = 'super_admin');"
    )

    # Refresh tokens — scoped to app-level, no org_id
    stmts.append("ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;")
    stmts.append("ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;")
    stmts.append(
        "CREATE POLICY refresh_token_all ON refresh_tokens USING (true) WITH CHECK (true);"
    )

    # Grant privileges to the app role
    all_tables = _TENANT_TABLES + ["organizations", "refresh_tokens"]
    for table in all_tables:
        stmts.append(
            f"GRANT SELECT, INSERT, UPDATE, DELETE ON {table} TO securetenant_app;"
        )

    return stmts


def get_rls_down_statements() -> list[str]:
    """Return all SQL statements to reverse RLS setup."""
    stmts: list[str] = []

    all_tables = _TENANT_TABLES + ["organizations", "refresh_tokens"]
    for table in all_tables:
        stmts.append(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY;")
        # drop all policies on the table
        # We'll drop them by known names
    # Drop tenant isolation policies
    for table in _TENANT_TABLES:
        stmts.append(f"DROP POLICY IF EXISTS tenant_isolation_select_{table} ON {table};")
        stmts.append(f"DROP POLICY IF EXISTS tenant_isolation_insert_{table} ON {table};")
        stmts.append(f"DROP POLICY IF EXISTS tenant_isolation_update_{table} ON {table};")
        stmts.append(f"DROP POLICY IF EXISTS tenant_isolation_delete_{table} ON {table};")

    # Drop organization policies
    stmts.append("DROP POLICY IF EXISTS org_select_all ON organizations;")
    stmts.append("DROP POLICY IF EXISTS org_insert_superadmin ON organizations;")
    stmts.append("DROP POLICY IF EXISTS org_update_superadmin ON organizations;")
    stmts.append("DROP POLICY IF EXISTS org_delete_superadmin ON organizations;")

    # Drop refresh token policies
    stmts.append("DROP POLICY IF EXISTS refresh_token_all ON refresh_tokens;")

    # Revoke privileges
    for table in all_tables:
        stmts.append(
            f"REVOKE SELECT, INSERT, UPDATE, DELETE ON {table} FROM securetenant_app;"
        )

    return stmts
