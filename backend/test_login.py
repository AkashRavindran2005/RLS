import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy import select
from app.config import settings
from app.models.user import User
from app.core.security import verify_password

async def test_login():
    engine = create_async_engine(str(settings.ADMIN_DATABASE_URL))
    AsyncSessionLocal = async_sessionmaker(bind=engine, expire_on_commit=False)

    async with AsyncSessionLocal() as session:
        email = "admin@securetenant.io"
        password = "Admin123!@#"
        
        print(f"Checking email: {email}")
        result = await session.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()
        
        if not user:
            print("User not found!")
            
            # Let's see what users exist
            print("All users:")
            all_users = await session.execute(select(User))
            for u in all_users.scalars().all():
                print(f" - {u.email} (Superadmin: {u.is_superadmin})")
            return
            
        print(f"User found: {user.email}")
        
        is_valid = verify_password(password, user.hashed_password)
        print(f"Password valid? {is_valid}")
        
if __name__ == "__main__":
    asyncio.run(test_login())
