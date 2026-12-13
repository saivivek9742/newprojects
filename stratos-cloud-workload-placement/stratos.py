"""Forecasting, anomaly detection and region scoring for Project STRATOS."""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestRegressor

# Column order of server_usage.csv in the Alibaba Cluster Trace 2017 (no header row)
COLUMNS = ["timestamp", "machine_id", "cpu", "mem", "disk", "load1", "load5", "load15"]
LAGS = 6

# Simulated regions: illustrative values, not real provider prices
REGIONS = pd.DataFrame({
    "region": ["Mumbai", "Singapore", "Frankfurt", "Virginia"],
    "cost": [0.052, 0.061, 0.058, 0.047],
    "latency_ms": [20, 65, 130, 210],
    "capacity_used": [72, 55, 48, 35],
})


def sample_data(points=600, seed=42):
    """Synthetic data for demos; NOT the Alibaba trace."""
    rng = np.random.default_rng(seed)
    t = np.arange(points)
    cpu = 40 + 15 * np.sin(t / 30) + rng.normal(0, 3, points)
    cpu[rng.choice(points, 10, replace=False)] += 35
    df = pd.DataFrame({"timestamp": t * 300, "machine_id": 1, "cpu": cpu.clip(0, 100)})
    df["mem"] = (50 + rng.normal(0, 4, points)).clip(0, 100)
    df["disk"] = (45 + rng.normal(0, 1, points)).clip(0, 100)
    for c in ["load1", "load5", "load15"]:
        df[c] = df.cpu / 10
    return df[COLUMNS]


def load_trace(file):
    df = pd.read_csv(file, header=None)
    if df.shape[1] != len(COLUMNS):
        raise ValueError("Expected 8 columns, as in server_usage.csv, with no header row")
    df.columns = COLUMNS
    return df.apply(pd.to_numeric, errors="coerce").dropna(subset=["timestamp", "machine_id", "cpu", "mem"])


def machine_series(df, machine_id):
    s = df[df.machine_id == machine_id].sort_values("timestamp").reset_index(drop=True)
    if len(s) < 50:
        raise ValueError("Need at least 50 readings for this machine")
    return s


def forecast(cpu):
    """Train on the first 80%, test on the last 20%, then predict the next value."""
    values = np.asarray(cpu, dtype=float)
    X = np.array([values[i - LAGS:i] for i in range(LAGS, len(values))])
    y = values[LAGS:]
    cut = int(len(y) * 0.8)
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X[:cut], y[:cut])
    predicted = model.predict(X[cut:])
    return {
        "actual": y[cut:],
        "predicted": predicted,
        "mae": float(np.mean(np.abs(predicted - y[cut:]))),
        # Baseline: assume the next value equals the previous one
        "baseline_mae": float(np.mean(np.abs(X[cut:, -1] - y[cut:]))),
        "next": float(model.predict(values[-LAGS:].reshape(1, -1))[0]),
    }


def anomalies(series):
    model = IsolationForest(contamination=0.02, random_state=42)
    return model.fit_predict(series[["cpu", "mem"]]) == -1


def rank_regions(next_cpu, anomaly_rate, weights=(0.4, 0.3, 0.3)):
    """Lower score is better. Weights are for cost, latency and risk."""
    if sum(weights) <= 0:
        raise ValueError("At least one weight must be above zero")
    r = REGIONS.copy()
    # Risk: how full the region would be after adding this workload
    r["risk"] = (r.capacity_used + next_cpu * 0.3) / 100 + anomaly_rate
    score = sum(w * r[c] / r[c].max() for w, c in zip(weights, ["cost", "latency_ms", "risk"]))
    r["score"] = score / sum(weights)
    return r.sort_values("score").reset_index(drop=True)
