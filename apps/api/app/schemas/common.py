from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    supabase_configured: bool


class AuthHealthResponse(BaseModel):
    status: str
    supabase_auth_configured: bool


class MessageResponse(BaseModel):
    message: str
