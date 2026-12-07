"""Pure stdlib helpers for active learning annotation validation and status calculation."""


def clamp_min_threshold(min_count: int) -> int:
    """Ensure minimum retraining threshold is always at least 1."""
    return max(1, int(min_count))


def count_corrections(corrections: object) -> int:
    """Safely count bounding-box corrections from either dict or list payloads."""
    if isinstance(corrections, dict):
        boxes = corrections.get("bounding_boxes", [])
        return len(boxes) if isinstance(boxes, list) else 0
    if isinstance(corrections, list):
        return len(corrections)
    return 0


def sanitize_annotation_user_id(raw_user_id: str, current_user: dict | None) -> str:
    """Resolve a non-empty annotator identifier, falling back to authenticated user metadata."""
    cleaned = (raw_user_id or "").strip()
    if cleaned:
        return cleaned
    if isinstance(current_user, dict):
        user_id = current_user.get("id")
        if isinstance(user_id, str) and user_id.strip():
            return user_id.strip()
    return "unknown"
