from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from src.analysis import init_pipeline
from src.routes import router

STATIC_DIR = Path(__file__).parent / "static"


@asynccontextmanager
async def lifetime(_app: FastAPI) -> AsyncGenerator[None, None]:
    # startup

    init_pipeline()

    yield

    # shutdown


app = FastAPI(lifespan=lifetime)

app.include_router(router)

app.mount("/", StaticFiles(directory=STATIC_DIR), name="static")
