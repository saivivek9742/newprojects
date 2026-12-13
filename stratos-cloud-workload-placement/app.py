import pandas as pd
import plotly.express as px
import streamlit as st

import stratos

st.set_page_config(page_title="Project STRATOS", layout="wide")
st.title("Project STRATOS: Cloud Workload Placement")

file = st.sidebar.file_uploader("server_usage.csv (optional)", type="csv")
weights = [st.sidebar.slider(n + " weight", 0.0, 1.0, v) for n, v in
           [("Cost", 0.4), ("Latency", 0.3), ("Risk", 0.3)]]

try:
    df = stratos.load_trace(file) if file else stratos.sample_data()
    if not file:
        st.info("Showing synthetic sample data, not the Alibaba trace.")
    machine = st.sidebar.selectbox("Machine", sorted(df.machine_id.unique()))
    s = stratos.machine_series(df, machine)
    result = stratos.forecast(s.cpu)
    s["anomaly"] = stratos.anomalies(s)
    ranked = stratos.rank_regions(result["next"], s.anomaly.mean(), weights)
except ValueError as e:
    st.error(str(e))
    st.stop()

a, b, c, d = st.columns(4)
a.metric("Next CPU forecast", f"{result['next']:.1f}%")
b.metric("Model error (MAE)", f"{result['mae']:.2f}")
c.metric("Baseline error (MAE)", f"{result['baseline_mae']:.2f}")
d.metric("Recommended region", ranked.region[0])

fig = px.line(s, x="timestamp", y="cpu", title="CPU load and anomalies")
flagged = s[s.anomaly]
fig.add_scatter(x=flagged.timestamp, y=flagged.cpu, mode="markers", name="Anomaly")
st.plotly_chart(fig)

test = pd.DataFrame({"Actual": result["actual"], "Predicted": result["predicted"]})
st.plotly_chart(px.line(test, title="Forecast on unseen data"))

st.subheader("Simulated regions")
st.dataframe(ranked, hide_index=True)
