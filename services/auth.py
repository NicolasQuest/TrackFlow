import os
import uuid
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from db import get_db
from models import User


JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET debe tener al menos 32 caracteres")
JWT_ALGORITHM = "HS256"
JWT_EXPIRES_MINUTES = int(os.environ["JWT_EXPIRE_MINUTES"])

password_hash = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)
DUMMY_HASH = password_hash.hash("dummy")

def authenticate_user(db: Session, username: str, password: str) -> User | None:
    """Devuelve el usuario si las credenciales son correctas, o `None`.

    Si el usuario no existe también se verifica un hash falso, para que la
    respuesta tarde lo mismo y no se pueda averiguar qué usuarios existen.
    """
    user = db.scalar(select(User).where(User.username == username))
    if user is None:
        password_hash.verify(password, DUMMY_HASH)
        return None
    if not password_hash.verify(password, user.hashed_password):
        return None
    
    return user
    

def create_access_token(user:User) -> str:
    """Crea el JWT del usuario (HS256) con `sub`, `brand_id`, `jti`, `iat` y `exp`."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "brand_id": user.brand_id,
        "jti": uuid.uuid4().hex,
        "iat":now,
        "exp": now + timedelta(minutes=JWT_EXPIRES_MINUTES)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def unauthorized() -> HTTPException:
    """Construye el 401 con `WWW-Authenticate: Bearer` que usan todas las rutas privadas."""
    return HTTPException(
        status_code= status.HTTP_401_UNAUTHORIZED,
        detail= "No autenticado",
        headers={"WWW-Authenticate":"Bearer"}
    )

def get_current_user(
        credentials: HTTPAuthorizationCredentials |  None = Depends(bearer_scheme),
        db: Session = Depends(get_db)
    ) -> User:

    """Dependencia de FastAPI: devuelve el usuario del token `Bearer` o lanza 401.

    Falla si falta el token, es inválido o está caducado, o si el usuario ya no existe.
    """
    if credentials is None:
        raise unauthorized()

    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["exp", "sub", "jti"]},
        )
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise unauthorized()

    user = db.get(User, user_id)
    if user is None:
        raise unauthorized()
    
    return user

def get_current_brand_id(user: User = Depends(get_current_user)) -> int:
    """Devuelve la marca del usuario autenticado (viene de la base de datos)."""
    return user.brand_id