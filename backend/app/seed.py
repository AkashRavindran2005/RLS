import asyncio
import logging
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.config import settings
from app.models.organization import Organization
from app.models.user import User
from app.models.user_role import UserRole
from app.models.asset import Asset
from app.models.scan import Scan
from app.models.vulnerability import Vulnerability
from app.models.finding import Finding
from app.core.security import pwd_context
from sqlalchemy import select
from datetime import datetime, timezone, timedelta

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

async def seed_data():
    # Use ADMIN_DATABASE_URL to bypass RLS during seeding
    engine = create_async_engine(str(settings.ADMIN_DATABASE_URL))
    AsyncSessionLocal = async_sessionmaker(bind=engine, expire_on_commit=False)

    async with AsyncSessionLocal() as session:
        # Check if data already seeded by looking for existing organizations
        existing_org = await session.execute(select(Organization).where(Organization.slug == "acme-corp"))
        if existing_org.scalars().first():
            logger.info("Data already seeded. Skipping.")
            return

        # Also check for superadmin in case orgs were cleaned but user exists
        result = await session.execute(select(User).where(User.email == settings.FIRST_SUPERADMIN_EMAIL))
        if result.scalars().first():
            logger.info("Data already seeded. Skipping.")
            return

        # 1. Create Organizations
        org1 = Organization(name="Acme Corp", slug="acme-corp", description="A great company")
        org2 = Organization(name="Globex Inc", slug="globex-inc", description="Global exports")
        session.add_all([org1, org2])
        await session.commit()
        await session.refresh(org1)
        await session.refresh(org2)

        # 2. Create Users
        # Super Admin
        superadmin = User(
            email=settings.FIRST_SUPERADMIN_EMAIL,
            hashed_password=pwd_context.hash(settings.FIRST_SUPERADMIN_PASSWORD),
            full_name="Super Administrator",
            is_superadmin=True
        )
        
        # Org 1 Users
        admin1 = User(organization_id=org1.id, email="admin@acmecorp.io", hashed_password=pwd_context.hash("OrgAdmin123!"), full_name="Acme Admin")
        analyst1 = User(organization_id=org1.id, email="analyst@acmecorp.io", hashed_password=pwd_context.hash("Analyst123!"), full_name="Acme Analyst")
        viewer1 = User(organization_id=org1.id, email="viewer@acmecorp.io", hashed_password=pwd_context.hash("Viewer123!"), full_name="Acme Viewer")
        
        # Org 2 Users
        admin2 = User(organization_id=org2.id, email="admin@globex.io", hashed_password=pwd_context.hash("OrgAdmin123!"), full_name="Globex Admin")
        analyst2 = User(organization_id=org2.id, email="analyst@globex.io", hashed_password=pwd_context.hash("Analyst123!"), full_name="Globex Analyst")
        
        session.add_all([superadmin, admin1, analyst1, viewer1, admin2, analyst2])
        await session.commit()
        
        # 3. Assign Roles
        session.add_all([
            UserRole(user_id=superadmin.id, role="super_admin"),
            UserRole(organization_id=org1.id, user_id=admin1.id, role="org_admin"),
            UserRole(organization_id=org1.id, user_id=analyst1.id, role="analyst"),
            UserRole(organization_id=org1.id, user_id=viewer1.id, role="viewer"),
            UserRole(organization_id=org2.id, user_id=admin2.id, role="org_admin"),
            UserRole(organization_id=org2.id, user_id=analyst2.id, role="analyst"),
        ])
        await session.commit()

        # 4. Create Assets
        asset1 = Asset(organization_id=org1.id, name="Main Website", asset_type="web_app", url_or_ip="https://acmecorp.io", environment="production", created_by=admin1.id)
        asset2 = Asset(organization_id=org1.id, name="Customer API", asset_type="api", url_or_ip="https://api.acmecorp.io", environment="production", created_by=admin1.id)
        asset3 = Asset(organization_id=org2.id, name="Internal Portal", asset_type="web_app", url_or_ip="10.0.0.5", environment="staging", created_by=admin2.id)
        session.add_all([asset1, asset2, asset3])
        await session.commit()
        
        # 5. Create Scans
        scan1 = Scan(organization_id=org1.id, name="Weekly External Scan", scan_type="external", status="completed", created_by=analyst1.id, started_at=datetime.now(timezone.utc)-timedelta(days=2), completed_at=datetime.now(timezone.utc)-timedelta(days=1))
        session.add(scan1)
        await session.commit()
        
        # 6. Create Vulnerabilities
        vuln1 = Vulnerability(organization_id=org1.id, title="SQL Injection in Login", description="Found SQLi in the main login form", severity="critical", cvss_score="9.8", status="open", created_by=analyst1.id)
        vuln2 = Vulnerability(organization_id=org1.id, title="Outdated Nginx", description="Nginx version is vulnerable to CVE-2022-XXXX", severity="medium", status="open", created_by=analyst1.id)
        session.add_all([vuln1, vuln2])
        await session.commit()
        
        # 7. Create Findings
        find1 = Finding(organization_id=org1.id, scan_id=scan1.id, asset_id=asset1.id, vulnerability_id=vuln1.id, status="open", evidence="Payload ' OR 1=1-- worked")
        find2 = Finding(organization_id=org1.id, scan_id=scan1.id, asset_id=asset2.id, vulnerability_id=vuln2.id, status="open", evidence="Server header reveals outdated version")
        session.add_all([find1, find2])
        await session.commit()

        logger.info("Demo data seeded successfully.")

if __name__ == "__main__":
    asyncio.run(seed_data())
