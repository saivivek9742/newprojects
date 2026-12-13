import io

import pytest
from streamlit.testing.v1 import AppTest

import stratos


def test_pipeline():
    s = stratos.machine_series(stratos.sample_data(), 1)
    result = stratos.forecast(s.cpu)
    assert 0 <= result["next"] <= 100
    assert len(result["actual"]) == len(result["predicted"])
    assert 0 < stratos.anomalies(s).sum() < len(s) * 0.05
    assert stratos.rank_regions(result["next"], 0.02).score.is_monotonic_increasing


def test_weights_change_choice():
    assert stratos.rank_regions(40, 0, (1, 0, 0)).region[0] == "Virginia"
    assert stratos.rank_regions(40, 0, (0, 1, 0)).region[0] == "Mumbai"


def test_bad_input():
    with pytest.raises(ValueError):
        stratos.rank_regions(40, 0, (0, 0, 0))
    with pytest.raises(ValueError):
        stratos.load_trace(io.StringIO("a,b\n1,2\n"))
    with pytest.raises(ValueError):
        stratos.machine_series(stratos.sample_data(20), 1)


def test_load_trace():
    text = stratos.sample_data(60).to_csv(index=False, header=False)
    assert len(stratos.load_trace(io.StringIO(text))) == 60


def test_app_runs_and_handles_zero_weights():
    at = AppTest.from_file("app.py", default_timeout=60).run()
    assert not at.exception and len(at.metric) == 4
    for slider in at.slider:
        slider.set_value(0.0)
    at.run()
    assert not at.exception and at.error
