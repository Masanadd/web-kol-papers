from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from .models import Event, Session
from . import db
from datetime import datetime

tracking_bp = Blueprint("tracking", __name__, url_prefix="/api")

VALID_EVENTS = {
    "document_open", "document_close", "session_start", "session_end", "page_view",
    "page_change", "time_on_page", "active_time", "idle_time", "zoom_change",
    "zoom_in", "zoom_out", "scroll", "text_selection",
    "highlight_created", "highlight_deleted",
    "figure_open", "figure_close", "figure_zoom"
}


@tracking_bp.route("/track", methods=["POST"])
@login_required
def track():
    payload = request.get_json(silent=True)
    if not payload:
        return jsonify({"error": "JSON inválido"}), 400

    event_type = payload.get("event")
    if event_type not in VALID_EVENTS:
        return jsonify({"error": "Evento no permitido"}), 400

    session_id = payload.get("session_id")
    session = Session.query.filter_by(id=session_id, user_id=current_user.id).first()
    if not session:
        return jsonify({"error": "Session inválida"}), 400

    event = Event(
        session_id=session.id,
        event_type=event_type,
        page_number=payload.get("page"),
        details=payload.get("details") or {}
    )
    db.session.add(event)

    if event_type == "session_end":
        session.ended_at = db.func.now()

    db.session.commit()
    return jsonify({"status": "ok"}), 200


@tracking_bp.route("/metrics")
@login_required
def metrics():
    sessions = Session.query.filter_by(user_id=current_user.id).order_by(Session.started_at.desc()).all()
    session_ids = [s.id for s in sessions]
    events = Event.query.filter(Event.session_id.in_(session_ids)).all()

    # Resumen por tipo
    counts = {}
    for ev in events:
        counts[ev.event_type] = counts.get(ev.event_type, 0) + 1

    # Duraciones de sesión
    session_rows = []
    total_session_seconds = 0
    for s in sessions:
        if s.ended_at:
            duration = (s.ended_at - s.started_at).total_seconds()
        else:
            duration = (datetime.utcnow() - s.started_at).total_seconds()
        total_session_seconds += duration
        session_rows.append({
            "session_id": s.id,
            "started_at": s.started_at.isoformat(),
            "ended_at": s.ended_at.isoformat() if s.ended_at else None,
            "duration_sec": round(duration, 2)
        })

    avg_session = (total_session_seconds / len(sessions)) if sessions else 0

    # Por página
    page_views = {}
    for ev in events:
        if ev.event_type == 'page_view' and ev.page_number is not None:
            page_views[ev.page_number] = page_views.get(ev.page_number, 0) + 1

    pages = sorted([{"page": p, "views": v} for p, v in page_views.items()], key=lambda x: -x['views'])

    # Por figura
    figure_opens = {}
    figure_time = {}
    for ev in events:
        if ev.event_type == 'figure_open' and ev.details:
            fid = ev.details.get('figure_id') or (ev.details.get('figure_id') if ev.details else None)
            if fid:
                figure_opens[fid] = figure_opens.get(fid, 0) + 1
        if ev.event_type == 'figure_close' and ev.details:
            fid = ev.details.get('figure_id')
            t = float(ev.details.get('view_time_sec', 0))
            if fid:
                figure_time[fid] = figure_time.get(fid, 0) + t

    figures = []
    for fid, opens in figure_opens.items():
        figures.append({
            "figure_id": fid,
            "opens": opens,
            "total_view_time_sec": round(figure_time.get(fid, 0), 2)
        })
    figures.sort(key=lambda x: -x['opens'])

    # engagement
    active_events = counts.get('active_time', 0)
    idle_events = counts.get('idle_time', 0)
    zooms = counts.get('zoom_in', 0) + counts.get('zoom_out', 0) + counts.get('zoom_change', 0)
    selections = counts.get('text_selection', 0)
    highlights = counts.get('highlight_created', 0)
    figure_open_events = counts.get('figure_open', 0)

    active_time = active_events * 5.0
    idle_time = idle_events * 5.0

    pages_viewed = len(page_views)
    base_score = (pages_viewed * 1.5) + (active_time / 60.0 * 2.0) + (zooms * 0.5) + (selections * 0.7) + (highlights * 1.5) + (figure_open_events * 2.0)
    penalty = (idle_time / 60.0) * 0.5
    raw_score = max(0, base_score - penalty)
    engagement_score = min(100, round((raw_score / 50.0) * 100, 2))

    return jsonify({
        "user_summary": {
            "last_access": sessions[0].started_at.isoformat() if sessions else None,
            "total_sessions": len(sessions),
            "avg_session_duration_sec": round(avg_session, 2),
            "total_session_duration_sec": round(total_session_seconds, 2)
        },
        "session_summary": session_rows,
        "page_summary": pages,
        "figure_summary": figures,
        "event_summary": {
            "total_events": len(events),
            "page_views": sum(page_views.values()),
            "zoom_events": zooms,
            "text_selections": selections,
            "highlights_created": highlights,
            "figure_opens": figure_open_events,
            "active_time_assumed_sec": round(active_time, 2),
            "idle_time_assumed_sec": round(idle_time, 2)
        },
        "engagement": {
            "score": engagement_score,
            "details": {
                "pages_viewed": pages_viewed,
                "active_time_sec": round(active_time, 2),
                "idle_time_sec": round(idle_time, 2),
                "zooms": zooms,
                "text_selections": selections,
                "highlights": highlights,
                "figure_opens": figure_open_events
            }
        }
    })
