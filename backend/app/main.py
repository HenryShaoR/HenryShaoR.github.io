from fastapi import FastAPI

from app.core.module import DemoModule
from app.demos.citadels import CitadelsDemo
from app.demos.comp2017 import Comp2017Demo
from app.demos.fungi import FungiDemo


def create_app() -> FastAPI:
    """Build the unified demo backend with every demo module mounted."""
    citadels = CitadelsDemo()
    demos: list[DemoModule] = [citadels, FungiDemo(), Comp2017Demo()]

    app = FastAPI(title="PersonalWebsite Unified Demo Backend")
    for demo in demos:
        app.include_router(demo.router)

    @app.get("/api/health")
    def health() -> dict[str, object]:
        """Report unified backend health and active demo session metrics."""
        return {
            "status": "OK",
            "citadels": citadels.session_stats(),
        }

    return app


app = create_app()
