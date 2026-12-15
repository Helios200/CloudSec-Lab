"""Opt-in local presentation. The production API and container stay unchanged."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.main import app as api

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/explorer")
def explorer() -> RedirectResponse:
    return RedirectResponse("/explorer/")


assets = Path(__file__).parent / "static"
app.mount("/explorer", StaticFiles(directory=assets, html=True), name="explorer")
app.mount("/", api)
