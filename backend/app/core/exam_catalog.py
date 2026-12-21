from collections import Counter
from random import Random

EXAMS_PER_CATEGORY = 20
FREE_EXAMS = 3


def exam_name(number, license_class, category):
    topic = "" if category == "Mixto" else f" - {category}"
    return f"Ensayo #{number}{topic} - {license_class}"


def select_questions(pool, size, used, seen, rng, mixed=False):
    """Prefer less-used questions; never repeat an entire question set."""
    if len(pool) < size:
        raise ValueError("Not enough questions to build an exam")
    groups = {}
    for question in pool:
        groups.setdefault(question.categoria, []).append(question)

    for attempt in range(500):
        selected = []
        if mixed:
            for group in groups.values():
                selected.append(min(group, key=lambda q: (used[q.id], rng.random())) if attempt < 50 else rng.choice(group))
        remaining = [q for q in pool if q not in selected]
        count = size - len(selected)
        if attempt < 50:
            selected.extend(sorted(remaining, key=lambda q: (used[q.id], rng.random()))[:count])
        else:
            selected.extend(rng.sample(remaining, count))
        signature = frozenset(q.id for q in selected)
        if signature not in seen:
            seen.add(signature)
            used.update(signature)
            rng.shuffle(selected)
            return selected
    raise ValueError("Could not build a distinct exam")


def plan_catalog(questions, exams):
    """Return new exam specifications and access changes for existing slots."""
    planned = []
    access_updates = []
    categories = sorted({q.categoria for q in questions})
    for license_class in ("Clase B", "Clase C"):
        eligible = [q for q in questions if license_class in q.clase_licencia]
        for category in ["Mixto", *categories]:
            size = 35 if category == "Mixto" else 10
            pool = [q for q in eligible if category == "Mixto" or q.categoria == category]
            allowed = {q.id for q in pool}
            group = [e for e in exams if e.clase_licencia == license_class and e.categoria == category]
            valid = {}
            seen = set()
            used = Counter()
            for exam in group:
                ids = frozenset(link.question_id for link in exam.exam_questions)
                if len(ids) == size and len(exam.exam_questions) == size and ids <= allowed:
                    seen.add(ids)
                    used.update(ids)
                    valid.setdefault(exam.nombre, exam)
            rng = Random(f"vialapp:{license_class}:{category}")
            occupied = {e.nombre for e in group}
            for number in range(1, EXAMS_PER_CATEGORY + 1):
                name = exam_name(number, license_class, category)
                free = number <= FREE_EXAMS
                # An older admin-created exam may already use this name with another size.
                # Keep that record and use a separate name for the standard catalog slot.
                original_name = name
                replacement = 1
                while name in occupied and name not in valid:
                    prefix = "Catálogo" if replacement == 1 else f"Catálogo {replacement}"
                    name = f"{prefix} - {original_name}"
                    replacement += 1
                if name in valid:
                    if valid[name].is_free != free:
                        access_updates.append((valid[name], free))
                    continue
                selected = select_questions(pool, size, used, seen, rng, category == "Mixto")
                planned.append((name, license_class, category, free, [q.id for q in selected]))
    return planned, access_updates
