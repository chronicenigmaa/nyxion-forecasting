"""
Nyxion Labs — Demand Forecasting API
FastAPI + Clerk JWT auth + Supabase
"""

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from typing import Optional, List
import pandas as pd
import numpy as np
import json
import os
from datetime import datetime
from dotenv import load_dotenv

from auth import verify_clerk_token
from forecaster import DemandForecaster
from database import get_supabase

load_dotenv()

app = FastAPI(
    title="Nyxion Labs — Demand Forecasting API",
    version="1.0.0",
    docs_url="/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to Vercel URL in prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()


# ── Auth dependency ────────────────────────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    token = credentials.credentials
    payload = verify_clerk_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload  # dict with 'sub' (clerk user_id), 'email', etc.


# ── Schemas ────────────────────────────────────────────────────────────────────

class ForecastRequest(BaseModel):
    store_id: str
    family: str
    horizon_days: int = 30
    use_promotions: bool = True


class ForecastPoint(BaseModel):
    date: str
    predicted_sales: float
    lower_bound: float
    upper_bound: float


class ForecastResponse(BaseModel):
    forecast_id: str
    store_id: str
    family: str
    generated_at: str
    model_used: str
    mae: float
    mape: float
    horizon_days: int
    forecast: List[ForecastPoint]


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "nyxion-forecasting-api"}


@app.get("/api/stores")
async def list_stores(user=Depends(get_current_user)):
    supabase = get_supabase()
    res = supabase.table("stores").select("*").execute()
    return {"stores": res.data}


@app.get("/api/families")
async def list_families(user=Depends(get_current_user)):
    supabase = get_supabase()
    res = supabase.table("product_families").select("*").execute()
    return {"families": res.data}


@app.post("/api/forecast", response_model=ForecastResponse)
async def run_forecast(body: ForecastRequest, user=Depends(get_current_user)):
    supabase = get_supabase()
    clerk_user_id = user["sub"]

    # Pull historical sales for this store+family
    res = (
        supabase.table("sales_history")
        .select("*")
        .eq("store_id", body.store_id)
        .eq("family", body.family)
        .order("date")
        .execute()
    )

    if not res.data:
        raise HTTPException(
            status_code=404,
            detail=f"No history for store={body.store_id} family={body.family}",
        )

    df = pd.DataFrame(res.data)
    df["date"] = pd.to_datetime(df["date"])
    df = df.sort_values("date")

    # Run ensemble forecast
    forecaster = DemandForecaster()
    result = forecaster.fit_predict(
        df=df,
        horizon=body.horizon_days,
        use_promotions=body.use_promotions,
    )

    # Persist to Supabase
    forecast_record = {
        "user_id": clerk_user_id,
        "store_id": body.store_id,
        "family": body.family,
        "horizon_days": body.horizon_days,
        "model_used": result["model_used"],
        "mae": result["mae"],
        "mape": result["mape"],
        "forecast_json": json.dumps(result["forecast"]),
        "created_at": datetime.utcnow().isoformat(),
    }
    insert_res = supabase.table("forecast_runs").insert(forecast_record).execute()
    forecast_id = insert_res.data[0]["id"]

    return ForecastResponse(
        forecast_id=str(forecast_id),
        store_id=body.store_id,
        family=body.family,
        generated_at=datetime.utcnow().isoformat(),
        model_used=result["model_used"],
        mae=round(result["mae"], 4),
        mape=round(result["mape"], 4),
        horizon_days=body.horizon_days,
        forecast=[ForecastPoint(**p) for p in result["forecast"]],
    )


@app.get("/api/forecasts/history")
async def forecast_history(user=Depends(get_current_user)):
    supabase = get_supabase()
    res = (
        supabase.table("forecast_runs")
        .select("id, store_id, family, model_used, mae, mape, horizon_days, created_at")
        .eq("user_id", user["sub"])
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    return {"runs": res.data}


@app.get("/api/forecasts/{forecast_id}")
async def get_forecast(forecast_id: str, user=Depends(get_current_user)):
    supabase = get_supabase()
    res = (
        supabase.table("forecast_runs")
        .select("*")
        .eq("id", forecast_id)
        .eq("user_id", user["sub"])
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Forecast not found")
    row = res.data[0]
    row["forecast_json"] = json.loads(row["forecast_json"])
    return row


@app.get("/api/metrics/summary")
async def metrics_summary(user=Depends(get_current_user)):
    supabase = get_supabase()
    res = (
        supabase.table("forecast_runs")
        .select("mae, mape, store_id, family, created_at")
        .eq("user_id", user["sub"])
        .execute()
    )
    runs = res.data
    if not runs:
        return {
            "total_forecasts": 0,
            "avg_mape": None,
            "avg_mae": None,
            "unique_stores": 0,
            "unique_families": 0,
        }
    df = pd.DataFrame(runs)
    return {
        "total_forecasts": len(df),
        "avg_mape": round(df["mape"].mean(), 4),
        "avg_mae": round(df["mae"].mean(), 4),
        "unique_stores": int(df["store_id"].nunique()),
        "unique_families": int(df["family"].nunique()),
    }
