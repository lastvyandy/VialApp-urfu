from collections import Counter
from datetime import timedelta
from app.core.scoring import passed_exam
from app.core.time import as_utc


def latest_mistakes(history):
    """History is newest first; a correct retry clears a previous mistake."""
    latest = {}
    for result in history:
        for item in result.detalles or []:
            if item.get("question_id") is not None:
                latest.setdefault(item["question_id"], bool(item.get("is_correct")))
    return [question_id for question_id, correct in latest.items() if not correct]


def calculate_progress(history, days, now, available_categories):
    cutoff = now - timedelta(days=days) if days else None
    selected = [r for r in history if cutoff is None or as_utc(r.fecha) >= cutoff]
    total = len(selected)
    passed = sum(passed_exam(r.correctas, r.total_preguntas) for r in selected)
    average = round(sum(r.puntaje for r in selected) / total) if total else 0
    counts = {}
    frequent = Counter()
    answered = sum(r.total_preguntas for r in selected)
    correct = sum(r.correctas for r in selected)
    for result in selected:
        for item in result.detalles or []:
            category = item.get("categoria") or "General"
            values = counts.setdefault(category, {"correctas": 0, "total": 0})
            values["total"] += 1
            if item.get("is_correct"):
                values["correctas"] += 1
            elif item.get("question_id") is not None:
                frequent[item["question_id"]] += 1

    categories = [
        {"categoria": category, **values, "porcentaje": round(values["correctas"] * 100 / values["total"])}
        for category, values in counts.items()
    ]
    categories.sort(key=lambda c: (c["correctas"] / c["total"], -c["total"], c["categoria"]))
    streak = 0
    for result in selected:
        if not passed_exam(result.correctas, result.total_preguntas):
            break
        streak += 1

    previous = [r for r in history if cutoff and cutoff - timedelta(days=days) <= as_utc(r.fecha) < cutoff]
    previous_average = round(sum(r.puntaje for r in previous) / len(previous)) if previous else None
    activity = Counter(as_utc(r.fecha).date() for r in selected)
    week = [(now - timedelta(days=i)).date() for i in range(6, -1, -1)]
    return {
        "summary": {
            "total_tests": total, "aprobados": passed, "reprobados": total - passed,
            "promedio_puntaje": average, "tasa_aprobacion": round(passed * 100 / total) if total else 0,
            "mejor_puntaje": max((r.puntaje for r in selected), default=None),
            "total_preguntas": answered, "correctas": correct, "incorrectas": answered - correct,
            "precision": round(correct * 100 / answered) if answered else 0,
            "racha_aprobados": streak,
            "peor_categoria": categories[0]["categoria"] if categories else None,
            "mejor_categoria": categories[-1]["categoria"] if categories else None,
            "cambio_promedio": average - previous_average if total and previous_average is not None else None,
        },
        "categorias": categories,
        "sin_practicar": sorted(set(available_categories) - set(counts)),
        "evolucion": [{"id": r.id, "fecha": as_utc(r.fecha), "puntaje": r.puntaje}
                      for r in reversed(selected[:10])],
        "actividad": [{"fecha": day.isoformat(), "total": activity[day]} for day in week],
        "errores_frecuentes": [{"question_id": qid, "errores": count}
                              for qid, count in frequent.most_common(5)],
    }
