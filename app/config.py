import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "cambia_esto_ya")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", f"sqlite:///{BASE_DIR / 'app.db'}")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    PAPER_PATH = os.environ.get("PAPER_PATH", str(BASE_DIR / "papers" / "paper.pdf"))
    DEFAULT_USER_EMAIL = os.environ.get("DEFAULT_USER_EMAIL", "kol1@example.com")
    DEFAULT_USER_PASS = os.environ.get("DEFAULT_USER_PASS", "password123")
    PERMANENT_SESSION_LIFETIME = int(os.environ.get("SESSION_LIFETIME", 604800))  # 7 days default
