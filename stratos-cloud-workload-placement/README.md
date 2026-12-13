# Project STRATOS

Research prototype: forecasts CPU load (Random Forest), flags anomalies (Isolation Forest) and ranks simulated cloud regions by cost, latency and risk.

The demo uses synthetic data. Upload `server_usage.csv` from the Alibaba Cluster Trace 2017 to use real readings (take a small extract; the full file is large). Region values are illustrative and nothing is deployed to a real cloud.

```
pip install -r requirements.txt
streamlit run app.py
pip install pytest && pytest
```
