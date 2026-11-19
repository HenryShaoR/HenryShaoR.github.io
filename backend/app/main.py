from fastapi import FastAPI

from app.routers import citadels, fungi

app = FastAPI(title="PersonalWebsite Unified Demo Backend")
app.include_router(citadels.router)
app.include_router(fungi.router)


@app.get("/api/health")
def health() -> dict[str, object]:
    """Report unified backend health and active demo session metrics."""
    return {
        "status": "OK",
        "citadels": {
            "activeSessions": len(citadels.active_sessions),
            "maxSessions": citadels.MAX_SESSIONS,
        },
    }
