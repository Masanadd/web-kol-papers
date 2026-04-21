from flask import Blueprint, render_template, current_app, send_file, abort, request, jsonify
from flask_login import login_required, current_user
from .models import Paper, AccessGrant, Session
from . import db
import os

main_bp = Blueprint("main", __name__, template_folder="templates")


@main_bp.route("/")
def home():
    return render_template("login.html")


@main_bp.route("/viewer")
@login_required
def viewer():
    paper = Paper.query.first()
    if not paper:
        abort(404)

    grant = AccessGrant.query.filter_by(user_id=current_user.id, paper_id=paper.id).first()
    if not grant:
        abort(403)

    session_entry = Session(user_id=current_user.id, paper_id=paper.id)
    db.session.add(session_entry)
    db.session.commit()

    return render_template("viewer.html", paper=paper, session_id=session_entry.id)


@main_bp.route("/paper/<int:paper_id>/download")
@login_required
def paper_download(paper_id):
    paper = Paper.query.get_or_404(paper_id)
    if not AccessGrant.query.filter_by(user_id=current_user.id, paper_id=paper_id).first():
        abort(403)

    path = current_app.config["PAPER_PATH"]
    if not os.path.exists(path):
        abort(404)

    return send_file(path, mimetype="application/pdf", as_attachment=False, download_name=os.path.basename(path))


@main_bp.route("/metrics")
@login_required
def metrics():
    return render_template("metrics.html")


@main_bp.route("/paper/<int:paper_id>/hotspots", methods=["GET"])
@login_required
def get_hotspots(paper_id):
    paper = Paper.query.get_or_404(paper_id)
    if not AccessGrant.query.filter_by(user_id=current_user.id, paper_id=paper_id).first():
        abort(403)
    return jsonify(paper.hotspots_config or {})


@main_bp.route("/paper/<int:paper_id>/hotspots", methods=["POST"])
@login_required
def save_hotspots(paper_id):
    paper = Paper.query.get_or_404(paper_id)
    if not AccessGrant.query.filter_by(user_id=current_user.id, paper_id=paper_id).first():
        abort(403)

    data = request.get_json()
    paper.hotspots_config = data
    db.session.commit()
    return jsonify({"status": "ok", "message": "Hotspots guardados"})
