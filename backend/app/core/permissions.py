from fastapi import HTTPException, status

ROLE_ALIASES = {
    "admin": "org_admin",  # backward-compatible with initial register flow
}

ROLE_SUPER_ADMIN = "super_admin"
ROLE_ORG_ADMIN = "org_admin"
ROLE_FARM_MANAGER = "farm_manager"
ROLE_AGRONOMIST = "agronomist"
ROLE_FIELD_OPERATOR = "field_operator"
ROLE_VIEWER = "viewer"

KNOWN_ROLES = {
    ROLE_SUPER_ADMIN,
    ROLE_ORG_ADMIN,
    ROLE_FARM_MANAGER,
    ROLE_AGRONOMIST,
    ROLE_FIELD_OPERATOR,
    ROLE_VIEWER,
}

ROLE_LABELS = {
    ROLE_SUPER_ADMIN: "Super Admin",
    ROLE_ORG_ADMIN: "Administrador da Organização",
    ROLE_FARM_MANAGER: "Gestor de Exploração",
    ROLE_AGRONOMIST: "Agrónomo",
    ROLE_FIELD_OPERATOR: "Operador de Campo",
    ROLE_VIEWER: "Visualizador",
}

PERMISSIONS = {
    "users:read": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN},
    "users:manage": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN},
    "farms:read": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN, ROLE_FARM_MANAGER, ROLE_AGRONOMIST, ROLE_FIELD_OPERATOR, ROLE_VIEWER},
    "farms:write": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN, ROLE_FARM_MANAGER},
    "parcels:read": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN, ROLE_FARM_MANAGER, ROLE_AGRONOMIST, ROLE_FIELD_OPERATOR, ROLE_VIEWER},
    "parcels:write": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN, ROLE_FARM_MANAGER, ROLE_AGRONOMIST},
    "orgs:read": {ROLE_SUPER_ADMIN, ROLE_ORG_ADMIN, ROLE_FARM_MANAGER, ROLE_AGRONOMIST, ROLE_FIELD_OPERATOR, ROLE_VIEWER},
    "orgs:write": {ROLE_SUPER_ADMIN},
}


def normalize_role(role: str) -> str:
    return ROLE_ALIASES.get(role, role)


def has_permission(role: str, permission: str) -> bool:
    normalized = normalize_role(role)
    allowed = PERMISSIONS.get(permission, set())
    return normalized in allowed


def require_permission(role: str, permission: str) -> None:
    if not has_permission(role, permission):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
