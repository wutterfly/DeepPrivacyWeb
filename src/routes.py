import json
import os

from fastapi import APIRouter
from fastapi.exceptions import HTTPException
from fastapi.responses import JSONResponse, Response

from src.analysis import run_pipeline, save_analysis_result
from src.models import AnalysisRequest

router = APIRouter()


@router.post("/api/analysis")
def start_analysis(data: AnalysisRequest):

    result = run_pipeline(url=data.url, name=data.name)

    if isinstance(result, Exception):
        return {"error": str(result)}

    save_analysis_result(result, folder=os.path.join("data", data.name))

    return {"result": data.name}


@router.get("/api/analysis/list")
def get_analysis_list():

    # list all folders in data folder

    files = os.listdir("data")
    files = [f for f in files if os.path.isdir(os.path.join("data", f))]

    # return list of folders

    return {"analyses": files}


@router.get("/api/analysis/{name}/meta")
def get_analysis_meta(name: str) -> Response:

    folder = os.path.join("data", name)

    # check if folder exists
    if not os.path.exists(folder):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # prefer the lightweight meta file
    meta_path = os.path.join(folder, "meta.json")
    if os.path.exists(meta_path):
        with open(meta_path, "r", encoding="utf-8") as f:
            return JSONResponse(content=json.load(f))

    # fall back to the source url stored in result.json (older analyses)
    with open(os.path.join(folder, "result.json"), "r", encoding="utf-8") as f:
        result = json.load(f)

    return JSONResponse(content={"name": name, "url": result.get("source")})


@router.get("/api/analysis/{name}/label")
def get_analysis_label(name: str) -> Response:

    # check if folder exists
    if not os.path.exists(os.path.join("data", name)):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # load result from json file
    path = os.path.join("data", name, "label.svg")
    with open(path, "r", encoding="utf-8") as f:
        result = f.read()

    return Response(content=result, media_type="image/svg+xml")


@router.get("/api/analysis/{name}/result")
def get_analysis_result(name: str) -> Response:

    # check if folder exists
    if not os.path.exists(os.path.join("data", name)):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # load result from json file
    path = os.path.join("data", name, "result.json")
    with open(path, "r", encoding="utf-8") as f:
        result = json.load(f)

    return JSONResponse(content=result, media_type="application/json")


@router.get("/api/analysis/{name}/summary")
def get_analysis_summary(name: str) -> Response:

    # check if folder exists
    if not os.path.exists(os.path.join("data", name)):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # load result from json file
    path = os.path.join("data", name, "summary.json")
    with open(path, "r", encoding="utf-8") as f:
        result = json.load(f)

    return JSONResponse(content=result, media_type="application/json")


@router.get("/api/analysis/{name}/topics")
def get_analysis_topics(name: str) -> Response:

    # check if folder exists
    if not os.path.exists(os.path.join("data", name)):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # load result from json file
    path = os.path.join("data", name, "topic_map.png")
    with open(path, "rb") as f:
        result = f.read()

    return Response(content=result, media_type="image/png")


@router.get("/api/analysis/{name}/scopes")
def get_analysis_scopes(name: str) -> Response:

    # check if folder exists
    if not os.path.exists(os.path.join("data", name)):
        raise HTTPException(status_code=404, detail="Analysis not found")

    # load result from json file
    path = os.path.join("data", name, "context_map.png")
    with open(path, "rb") as f:
        result = f.read()

    return Response(content=result, media_type="image/png")
