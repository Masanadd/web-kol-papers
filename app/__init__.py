from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
from flask_bcrypt import Bcrypt
from datetime import timedelta
from .config import Config

# Extensiones
db = SQLAlchemy()
login_manager = LoginManager()
bcrypt = Bcrypt()

@login_manager.user_loader
def load_user(user_id):
    from .models import User
    return User.query.get(int(user_id))


def create_app():
    app = Flask(__name__)  # static_folder en app/static se habilita para url_for('static')
    app.config.from_object(Config)

    db.init_app(app)
    login_manager.init_app(app)
    bcrypt.init_app(app)

    login_manager.login_view = "auth.login"
    login_manager.login_message = "Por favor inicia sesión para continuar."

    app.permanent_session_lifetime = timedelta(seconds=app.config["PERMANENT_SESSION_LIFETIME"])

    with app.app_context():
        from .models import User, Paper, AccessGrant, Session, Event, Highlight
        from .auth import auth_bp
        from .main import main_bp
        from .tracking import tracking_bp

        app.register_blueprint(auth_bp)
        app.register_blueprint(main_bp)
        app.register_blueprint(tracking_bp)

        db.create_all()

        # Usuario+Paper inicial de prueba
        if not User.query.filter_by(email=app.config["DEFAULT_USER_EMAIL"]).first():
            u = User.create_default_user(app.config["DEFAULT_USER_EMAIL"], app.config["DEFAULT_USER_PASS"])
            db.session.add(u)
            db.session.commit()

            p = Paper(title="Paper KOL", filename="paper.pdf", description="Documento de prueba")
            db.session.add(p)
            db.session.commit()

            ag = AccessGrant(user_id=u.id, paper_id=p.id)
            db.session.add(ag)
            db.session.commit()

    return app
