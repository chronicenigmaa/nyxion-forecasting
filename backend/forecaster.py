"""
DemandForecaster — XGBoost + SARIMA ensemble
Trained on Corporación Favorita-style data (date, sales, onpromotion columns).
"""

import pandas as pd
import numpy as np
from datetime import timedelta
from typing import Dict, Any

# XGBoost
import xgboost as xgb
from sklearn.metrics import mean_absolute_error
from sklearn.preprocessing import LabelEncoder

# SARIMA
from statsmodels.tsa.statespace.sarimax import SARIMAX
import warnings
warnings.filterwarnings("ignore")


class DemandForecaster:
    """
    Ensemble of XGBoost (feature-rich) + SARIMA (seasonality).
    Blend weight: 0.6 XGB + 0.4 SARIMA (tunable).
    """

    XGB_WEIGHT = 0.6
    SARIMA_WEIGHT = 0.4

    # ── Feature engineering ────────────────────────────────────────────────────

    @staticmethod
    def _make_features(df: pd.DataFrame) -> pd.DataFrame:
        df = df.copy()
        df["dayofweek"] = df["date"].dt.dayofweek
        df["month"] = df["date"].dt.month
        df["day"] = df["date"].dt.day
        df["weekofyear"] = df["date"].dt.isocalendar().week.astype(int)
        df["quarter"] = df["date"].dt.quarter
        df["is_weekend"] = (df["dayofweek"] >= 5).astype(int)
        df["is_month_start"] = df["date"].dt.is_month_start.astype(int)
        df["is_month_end"] = df["date"].dt.is_month_end.astype(int)

        # Lag features
        for lag in [7, 14, 28]:
            df[f"lag_{lag}"] = df["sales"].shift(lag)

        # Rolling stats
        for window in [7, 28]:
            df[f"rolling_mean_{window}"] = df["sales"].shift(1).rolling(window).mean()
            df[f"rolling_std_{window}"] = df["sales"].shift(1).rolling(window).std()

        df = df.dropna()
        return df

    # ── XGBoost ────────────────────────────────────────────────────────────────

    def _train_xgb(self, df: pd.DataFrame, use_promotions: bool):
        features = self._make_features(df)

        feature_cols = [
            "dayofweek", "month", "day", "weekofyear", "quarter",
            "is_weekend", "is_month_start", "is_month_end",
            "lag_7", "lag_14", "lag_28",
            "rolling_mean_7", "rolling_std_7",
            "rolling_mean_28", "rolling_std_28",
        ]
        if use_promotions and "onpromotion" in features.columns:
            feature_cols.append("onpromotion")

        # Train / val split — last 30 days as val
        split = len(features) - 30
        train = features.iloc[:split]
        val = features.iloc[split:]

        X_train = train[feature_cols]
        y_train = train["sales"]
        X_val = val[feature_cols]
        y_val = val["sales"]

        model = xgb.XGBRegressor(
            n_estimators=400,
            learning_rate=0.05,
            max_depth=6,
            subsample=0.8,
            colsample_bytree=0.8,
            min_child_weight=3,
            reg_alpha=0.1,
            reg_lambda=1.0,
            random_state=42,
            verbosity=0,
        )
        model.fit(
            X_train, y_train,
            eval_set=[(X_val, y_val)],
            verbose=False,
        )

        val_preds = model.predict(X_val)
        mae = mean_absolute_error(y_val, val_preds)

        return model, feature_cols, features, mae

    def _predict_xgb(self, model, feature_cols, df: pd.DataFrame, horizon: int, use_promotions: bool) -> np.ndarray:
        """Recursive multi-step prediction."""
        history = df["sales"].tolist()
        future_dates = pd.date_range(
            start=df["date"].max() + timedelta(days=1),
            periods=horizon,
        )
        preds = []

        for i, d in enumerate(future_dates):
            row = {
                "dayofweek": d.dayofweek,
                "month": d.month,
                "day": d.day,
                "weekofyear": d.isocalendar()[1],
                "quarter": (d.month - 1) // 3 + 1,
                "is_weekend": int(d.dayofweek >= 5),
                "is_month_start": int(d.day == 1),
                "is_month_end": int(d.day == pd.Timestamp(d.year, d.month, 1).days_in_month),
                "lag_7": history[-7] if len(history) >= 7 else np.mean(history),
                "lag_14": history[-14] if len(history) >= 14 else np.mean(history),
                "lag_28": history[-28] if len(history) >= 28 else np.mean(history),
                "rolling_mean_7": np.mean(history[-7:]),
                "rolling_std_7": np.std(history[-7:]),
                "rolling_mean_28": np.mean(history[-28:]) if len(history) >= 28 else np.mean(history),
                "rolling_std_28": np.std(history[-28:]) if len(history) >= 28 else np.std(history),
            }
            if use_promotions and "onpromotion" in feature_cols:
                row["onpromotion"] = 0  # assume no promo in forecast horizon

            X = pd.DataFrame([row])[feature_cols]
            p = float(model.predict(X)[0])
            p = max(0, p)
            preds.append(p)
            history.append(p)

        return np.array(preds)

    # ── SARIMA ─────────────────────────────────────────────────────────────────

    def _train_sarima(self, df: pd.DataFrame, horizon: int) -> np.ndarray:
        ts = df.set_index("date")["sales"].asfreq("D").fillna(method="ffill")
        try:
            model = SARIMAX(
                ts,
                order=(1, 1, 1),
                seasonal_order=(1, 1, 0, 7),
                enforce_stationarity=False,
                enforce_invertibility=False,
            )
            result = model.fit(disp=False, maxiter=100)
            forecast = result.forecast(steps=horizon)
            return np.maximum(0, forecast.values)
        except Exception:
            # Fallback: simple seasonal naive
            season = 7
            last_season = ts.values[-season:]
            reps = (horizon // season) + 1
            naive = np.tile(last_season, reps)[:horizon]
            return np.maximum(0, naive)

    # ── Ensemble ───────────────────────────────────────────────────────────────

    def fit_predict(self, df: pd.DataFrame, horizon: int = 30, use_promotions: bool = True) -> Dict[str, Any]:
        """
        df must have columns: date (datetime), sales (float), onpromotion (int, optional)
        Returns dict with forecast list + metrics.
        """
        df = df.copy()
        df["sales"] = pd.to_numeric(df["sales"], errors="coerce").fillna(0)

        # Train both models
        xgb_model, feature_cols, features_df, xgb_mae = self._train_xgb(df, use_promotions)
        xgb_preds = self._predict_xgb(xgb_model, feature_cols, df, horizon, use_promotions)
        sarima_preds = self._train_sarima(df, horizon)

        # Blend
        ensemble = self.XGB_WEIGHT * xgb_preds + self.SARIMA_WEIGHT * sarima_preds

        # Confidence interval: ±1.5 * rolling std of last 28 days
        recent_std = df["sales"].tail(28).std()
        lower = np.maximum(0, ensemble - 1.5 * recent_std)
        upper = ensemble + 1.5 * recent_std

        # MAPE on XGB val set (proxy for ensemble)
        val_true = features_df.iloc[-30:]["sales"].values
        xgb_val_preds = xgb_model.predict(features_df.iloc[-30:][[c for c in feature_cols if c in features_df.columns]])
        mape = float(np.mean(np.abs((val_true - xgb_val_preds) / (val_true + 1e-8))) * 100)

        # Build forecast list
        future_dates = pd.date_range(
            start=df["date"].max() + timedelta(days=1),
            periods=horizon,
        )
        forecast = [
            {
                "date": str(d.date()),
                "predicted_sales": round(float(ensemble[i]), 2),
                "lower_bound": round(float(lower[i]), 2),
                "upper_bound": round(float(upper[i]), 2),
            }
            for i, d in enumerate(future_dates)
        ]

        return {
            "model_used": "XGBoost+SARIMA Ensemble (0.6/0.4)",
            "mae": round(float(xgb_mae), 4),
            "mape": round(mape, 4),
            "forecast": forecast,
        }
