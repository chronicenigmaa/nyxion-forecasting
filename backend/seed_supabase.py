"""
seed_supabase.py — Load Kaggle Store Sales data into Supabase

Steps:
  1. Download the dataset:
     kaggle competitions download -c store-sales-time-series-forecasting
     unzip store-sales-time-series-forecasting.zip -d data/

  2. Install deps:
     pip install pandas supabase python-dotenv tqdm

  3. Run:
     python seed_supabase.py

This seeds: stores, product_families, and sales_history tables.
We load 1 year of data for the first 5 stores to keep it fast.
Adjust STORES_TO_LOAD and DATE_START as needed.
"""

import os
import pandas as pd
from supabase import create_client
from dotenv import load_dotenv
from tqdm import tqdm

load_dotenv()

SUPABASE_URL = "https://qmndlkfdhwcxfpznrvaz.supabase.co"
SUPABASE_SERVICE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFtbmRsa2ZkaHdjeGZwem5ydmF6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDg4Njk4MiwiZXhwIjoyMDkwNDYyOTgyfQ.M7UEp68PY7EjRRwBIeFb8N-3WmLIsELIT2wCTXt4ZV0"
DATA_DIR = "./data"

# How much data to seed (tune to avoid timeouts)
STORES_TO_LOAD = ["1", "2", "3", "4", "5"]
DATE_START = "2016-01-01"
DATE_END   = "2017-08-15"   # last date in Kaggle dataset
CHUNK_SIZE = 500             # rows per Supabase insert

client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)


def seed_stores():
    print("Seeding stores...")
    stores_df = pd.read_csv(f"{DATA_DIR}/stores.csv")
    stores_df["id"] = stores_df["store_nbr"].astype(str)
    stores_df = stores_df.rename(columns={
        "city": "city",
        "state": "state",
        "type": "store_type",
        "cluster": "cluster",
    })
    records = stores_df[["id", "city", "state", "store_type", "cluster"]].to_dict("records")
    client.table("stores").upsert(records, on_conflict="id").execute()
    print(f"  → {len(records)} stores seeded")


def seed_families(train_df: pd.DataFrame):
    print("Seeding product families...")
    families = [{"name": f} for f in sorted(train_df["family"].unique())]
    client.table("product_families").upsert(families, on_conflict="name").execute()
    print(f"  → {len(families)} families seeded")


def seed_sales(train_df: pd.DataFrame):
    print("Seeding sales history...")
    df = train_df[
        (train_df["store_nbr"].astype(str).isin(STORES_TO_LOAD)) &
        (train_df["date"] >= DATE_START) &
        (train_df["date"] <= DATE_END)
    ].copy()

    df["store_id"] = df["store_nbr"].astype(str)
    df["sales"] = df["sales"].fillna(0).round(4)
    df["onpromotion"] = df["onpromotion"].fillna(0).astype(int)
    df["date"] = df["date"].astype(str)

    records = df[["store_id", "family", "date", "sales", "onpromotion"]].to_dict("records")
    print(f"  → Inserting {len(records):,} rows in chunks of {CHUNK_SIZE}...")

    for i in tqdm(range(0, len(records), CHUNK_SIZE)):
        chunk = records[i : i + CHUNK_SIZE]
        client.table("sales_history").insert(chunk).execute()

    print(f"  → Done: {len(records):,} sales rows seeded")


if __name__ == "__main__":
    print("Loading Kaggle CSV...")
    train_df = pd.read_csv(f"{DATA_DIR}/train.csv", parse_dates=["date"])
    print(f"  → {len(train_df):,} rows loaded")

    seed_stores()
    seed_families(train_df)
    seed_sales(train_df)
    print("\n✅ Supabase seeding complete!")
