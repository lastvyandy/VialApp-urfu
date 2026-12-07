def passed_exam(correct: int, total: int) -> bool:
    if total <= 0:
        return False
    return total - correct <= (1 if total <= 15 else 2)
