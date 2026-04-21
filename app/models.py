from datetime import datetime
from flask_login import UserMixin
from . import db, bcrypt


class User(db.Model, UserMixin):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    password_hash = db.Column(db.String(128), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    sessions = db.relationship("Session", back_populates="user", cascade="all, delete-orphan")
    grants = db.relationship("AccessGrant", back_populates="user", cascade="all, delete-orphan")

    @staticmethod
    def hash_password(password):
        return bcrypt.generate_password_hash(password).decode("utf-8")

    @classmethod
    def verify_password(cls, password_hash, password):
        return bcrypt.check_password_hash(password_hash, password)

    @classmethod
    def create_default_user(cls, email, password):
        return cls(email=email, password_hash=cls.hash_password(password))


class Paper(db.Model):
    __tablename__ = "papers"
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    filename = db.Column(db.String(255), nullable=False)
    description = db.Column(db.String(512))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    hotspots_config = db.Column(db.JSON, nullable=True, default=dict)

    grants = db.relationship("AccessGrant", back_populates="paper", cascade="all, delete-orphan")
    sessions = db.relationship("Session", back_populates="paper", cascade="all, delete-orphan")


class AccessGrant(db.Model):
    __tablename__ = "access_grants"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    paper_id = db.Column(db.Integer, db.ForeignKey("papers.id"), nullable=False)
    granted_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User", back_populates="grants")
    paper = db.relationship("Paper", back_populates="grants")


class Session(db.Model):
    __tablename__ = "sessions"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    paper_id = db.Column(db.Integer, db.ForeignKey("papers.id"), nullable=False)
    started_at = db.Column(db.DateTime, default=datetime.utcnow)
    ended_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship("User", back_populates="sessions")
    paper = db.relationship("Paper", back_populates="sessions")
    events = db.relationship("Event", back_populates="session", cascade="all, delete-orphan")


class Event(db.Model):
    __tablename__ = "events"
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey("sessions.id"), nullable=False)
    event_type = db.Column(db.String(50), nullable=False)
    event_time = db.Column(db.DateTime, default=datetime.utcnow)
    page_number = db.Column(db.Integer, nullable=True)
    details = db.Column(db.JSON, nullable=True)

    session = db.relationship("Session", back_populates="events")


class Highlight(db.Model):
    __tablename__ = "highlights"
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey("sessions.id"), nullable=False)
    page_number = db.Column(db.Integer, nullable=False)
    text = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    deleted_at = db.Column(db.DateTime, nullable=True)

    session = db.relationship("Session")
