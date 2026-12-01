from fastapi import Header, HTTPException, status
from app.core.config import settings


def verify_internal_secret(x_internal_secret: str = Header(default="")) -> None:
    """
    Xác thực mọi cuộc gọi nội bộ từ Backend_nodejs sang Rag_Chat_AI
    bằng secret header dùng chung (giống Face_ai).
    """
    if not x_internal_secret or x_internal_secret != settings.INTERNAL_AI_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal request: invalid x-internal-secret header.",
        )
