"""Turns the Admin Panel on (or off) for one account.

This is deliberately a command-line script and not a web route: nothing a signed-in user, or an attacker holding a normal login, can
call is able to make an account an admin. Run it on the server, by someone who already controls the database.

    cd backend
    .venv\\Scripts\\python.exe scripts\\make_super_admin.py someone@example.com            # grant access
    .venv\\Scripts\\python.exe scripts\\make_super_admin.py someone@example.com --revoke   # take it away
    .venv\\Scripts\\python.exe scripts\\make_super_admin.py --list                        # who has it now

The account must already exist and have a verified email address. It then signs in through the normal login page with its own
password and is taken to /admin. Nothing about the account's password, plan or data is changed.
"""

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.database import SessionLocal  # noqa: E402
from app.models import User  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Grant or revoke Admin Panel access for one account.")
    parser.add_argument("email", nargs="?", help="email address of an existing, verified account")
    parser.add_argument("--revoke", action="store_true", help="remove Admin Panel access instead of granting it")
    parser.add_argument("--list", action="store_true", help="list every account that has Admin Panel access")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.list:
            admins = db.query(User).filter(User.is_super_admin.is_(True)).order_by(User.created_at).all()
            print(f"{len(admins)} super admin account(s):")
            for u in admins:
                print(f"  {u.email}  ({u.name})")
            return
        if not args.email:
            parser.error("give the account's email address (or use --list)")

        user = db.query(User).filter(User.email == args.email.strip().lower()).first()
        if user is None:
            sys.exit(f"No account with the email {args.email!r}. Register it first, then run this again.")

        if args.revoke:
            if not user.is_super_admin:
                print(f"{user.email} did not have Admin Panel access. Nothing changed.")
                return
            remaining = db.query(User).filter(User.is_super_admin.is_(True), User.id != user.id).count()
            if remaining == 0:
                print("Note: this was the last super admin, so nobody can open the Admin Panel until you grant access again.")
            user.is_super_admin = False
            db.commit()
            print(f"Admin Panel access removed from {user.email}.")
            return

        if not user.email_verified:
            sys.exit(f"{user.email} has not verified its email address yet. Verify it first (it cannot sign in otherwise).")
        if user.is_super_admin:
            print(f"{user.email} already has Admin Panel access. Nothing changed.")
            return
        user.is_super_admin = True
        db.commit()
        print(f"Admin Panel access granted to {user.email}. They sign in as usual and open /admin.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
