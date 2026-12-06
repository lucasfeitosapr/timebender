"""Time API (step 02): the HTTP shell over the time log."""

from __future__ import annotations

import datetime as dt
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from timebender.api.app import create_app
from timebender.config import ConfigError, Settings

EXAMPLE = Path(__file__).parent / "fixtures" / "example-vault"
TASK = "cards/garden/plant-tomatoes.md"  # title "Plant tomatoes", project "garden"
UTC = dt.timezone.utc


class Clock:
    def __init__(self) -> None:
        self.now = dt.datetime(2026, 12, 5, 12, 0, tzinfo=UTC)

    def __call__(self) -> dt.datetime:
        return self.now

    def advance(self, **kw: float) -> None:
        self.now += dt.timedelta(**kw)


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def client(tmp_path: Path, clock: Clock) -> TestClient:
    settings = Settings.build(EXAMPLE, data=tmp_path / "data")
    return TestClient(create_app(settings, clock=clock))


def start(client: TestClient, **body: Any) -> dict[str, Any]:
    res = client.post("/api/time/entries", json=body)
    assert res.status_code == 200, res.text
    return res.json()  # type: ignore[no-any-return]


def day(client: TestClient, date: str = "2026-12-05", tz_offset: int = 0) -> dict[str, Any]:
    res = client.get("/api/time/day", params={"date": date, "tz_offset": tz_offset})
    assert res.status_code == 200, res.text
    return res.json()  # type: ignore[no-any-return]


def test_starting_the_server_creates_no_data_folder(tmp_path: Path) -> None:
    client = TestClient(create_app(Settings.build(EXAMPLE, data=tmp_path / "data")))
    assert client.get("/api/vault").status_code == 200
    assert not (tmp_path / "data").exists()


def test_start_with_nothing_attached_now(client: TestClient) -> None:
    e = start(client)
    assert e["kind"] == "task" and e["running"] is True
    assert e["start"] == "2026-12-05T12:00:00Z"
    assert (e["task_id"], e["task_title"], e["project"], e["note"]) == (None, None, None, None)


def test_start_on_a_task_takes_title_and_project_from_the_vault(client: TestClient) -> None:
    e = start(client, task_id=TASK, note="seedlings")
    assert (e["task_title"], e["project"], e["note"]) == ("Plant tomatoes", "garden", "seedlings")


def test_unknown_task_is_refused(client: TestClient) -> None:
    res = client.post("/api/time/entries", json={"task_id": "cards/nope.md"})
    assert res.status_code == 422


def test_several_run_at_once_and_seconds_count_until_now(client: TestClient, clock: Clock) -> None:
    start(client)
    clock.advance(minutes=30)
    start(client, project="kitchen")
    clock.advance(minutes=30)
    running = day(client)["running"]
    assert [r["seconds"] for r in running] == [3600, 1800]


def test_one_session_timer_at_a_time(client: TestClient) -> None:
    start(client, kind="session")
    res = client.post("/api/time/entries", json={"kind": "session"})
    assert res.status_code == 409
    assert "session" in res.json()["detail"]


def test_stop_now_and_stop_at_an_earlier_time(client: TestClient, clock: Clock) -> None:
    a, b = start(client), start(client)
    clock.advance(hours=3)
    assert client.post(f"/api/time/entries/{a['id']}/stop", json={}).json()["stop"] == (
        "2026-12-05T15:00:00Z"
    )
    late = client.post(
        f"/api/time/entries/{b['id']}/stop", json={"at": "2026-12-05T13:15:00+00:00"}
    ).json()
    assert late["seconds"] == 75 * 60 and late["running"] is False


def test_times_in_the_future_are_refused(client: TestClient) -> None:
    a = start(client)
    res = client.post(f"/api/time/entries/{a['id']}/stop", json={"at": "2026-12-05T13:00:00+00:00"})
    assert res.status_code == 422


def test_stop_before_start_is_a_conflict(client: TestClient) -> None:
    a = start(client)
    res = client.post(f"/api/time/entries/{a['id']}/stop", json={"at": "2026-12-05T11:00:00+00:00"})
    assert res.status_code == 409


def test_unknown_entry_is_404(client: TestClient) -> None:
    assert client.post("/api/time/entries/nope/stop", json={}).status_code == 404


def test_attach_later_and_detach(client: TestClient) -> None:
    a = start(client)
    on = client.post(f"/api/time/entries/{a['id']}/attach", json={"task_id": TASK}).json()
    assert (on["task_title"], on["project"]) == ("Plant tomatoes", "garden")
    only = client.post(f"/api/time/entries/{a['id']}/attach", json={"project": "kitchen"}).json()
    assert (only["task_id"], only["project"]) == (None, "kitchen")
    off = client.post(f"/api/time/entries/{a['id']}/attach", json={}).json()
    assert (off["task_id"], off["project"]) == (None, None)


def test_note_and_retime(client: TestClient, clock: Clock) -> None:
    a = start(client)
    clock.advance(hours=2)
    client.post(f"/api/time/entries/{a['id']}/stop", json={})
    noted = client.post(f"/api/time/entries/{a['id']}/note", json={"note": "call"}).json()
    assert noted["note"] == "call"
    fixed = client.post(
        f"/api/time/entries/{a['id']}/retime",
        json={"start": "2026-12-05T12:30:00+00:00", "stop": "2026-12-05T13:00:00+00:00"},
    ).json()
    assert fixed["seconds"] == 1800


def test_add_a_past_entry(client: TestClient) -> None:
    e = start(
        client,
        task_id=TASK,
        start="2026-12-05T08:00:00+00:00",
        stop="2026-12-05T09:30:00+00:00",
    )
    assert e["running"] is False and e["seconds"] == 90 * 60


def test_continue_starts_a_new_entry_like_the_old_one(client: TestClient, clock: Clock) -> None:
    a = start(client, task_id=TASK, note="seedlings")
    clock.advance(hours=1)
    client.post(f"/api/time/entries/{a['id']}/stop", json={})
    clock.advance(hours=1)
    b = client.post(f"/api/time/entries/{a['id']}/continue", json={}).json()
    assert b["id"] != a["id"] and b["running"] is True
    assert (b["task_id"], b["note"], b["start"]) == (TASK, "seedlings", "2026-12-05T14:00:00Z")


def test_delete_and_undo(client: TestClient) -> None:
    a = start(client)
    client.post(f"/api/time/entries/{a['id']}/delete", json={})
    assert day(client)["entries"] == [] and day(client)["running"] == []
    back = client.post(f"/api/time/entries/{a['id']}/restore", json={}).json()
    assert back["running"] is True and len(day(client)["entries"]) == 1


def test_day_lists_entries_of_that_local_day_with_spent(client: TestClient) -> None:
    # local = UTC-3. 01:00-02:30 UTC on the 5th is 22:00-23:30 on the 4th locally.
    start(
        client,
        project="kitchen",
        start="2026-12-05T01:00:00+00:00",
        stop="2026-12-05T02:30:00+00:00",
    )
    start(client, task_id=TASK, start="2026-12-05T09:00:00+00:00", stop="2026-12-05T10:00:00+00:00")
    start(client, task_id=TASK, start="2026-12-05T10:00:00+00:00", stop="2026-12-05T10:30:00+00:00")
    start(
        client, kind="session", start="2026-12-05T08:00:00+00:00", stop="2026-12-05T11:00:00+00:00"
    )
    body = day(client, tz_offset=-180)
    assert body["date"] == "2026-12-05"
    assert len(body["entries"]) == 3  # the kitchen entry belongs to the 4th
    assert body["spent"] == {
        "tasks": 5400,
        "session": 10800,
        "by_task": {TASK: 5400},
        "by_project": {"garden": 5400},
    }
    assert day(client, date="2026-12-04", tz_offset=-180)["spent"]["by_project"] == {
        "kitchen": 5400
    }


def test_day_clips_an_entry_crossing_midnight(client: TestClient) -> None:
    start(client, project="p", start="2026-12-04T23:00:00+00:00", stop="2026-12-05T01:00:00+00:00")
    assert day(client)["spent"]["by_project"] == {"p": 3600}
    assert day(client, date="2026-12-04")["spent"]["by_project"] == {"p": 3600}


def test_day_needs_a_sane_offset(client: TestClient) -> None:
    res = client.get("/api/time/day", params={"date": "2026-12-05", "tz_offset": 9999})
    assert res.status_code == 422


# --- Range (step 06b: the History tab) -----------------------------------------------------


def span(client: TestClient, start: str, end: str, tz_offset: int = 0) -> dict[str, Any]:
    res = client.get("/api/time/range", params={"start": start, "end": end, "tz_offset": tz_offset})
    assert res.status_code == 200, res.text
    return res.json()  # type: ignore[no-any-return]


def test_range_sums_a_week_and_lists_its_entries(client: TestClient) -> None:
    # Mon 30 Nov .. Sun 6 Dec 2026, UTC
    start(client, task_id=TASK, start="2026-11-30T09:00:00+00:00", stop="2026-11-30T10:00:00+00:00")
    start(
        client,
        project="kitchen",
        start="2026-12-02T09:00:00+00:00",
        stop="2026-12-02T09:30:00+00:00",
    )
    start(
        client, kind="session", start="2026-12-02T08:00:00+00:00", stop="2026-12-02T12:00:00+00:00"
    )
    start(
        client,
        project="kitchen",
        start="2026-11-29T09:00:00+00:00",
        stop="2026-11-29T10:00:00+00:00",
    )
    body = span(client, "2026-11-30", "2026-12-06")
    assert (body["start"], body["end"]) == ("2026-11-30", "2026-12-06")
    assert len(body["entries"]) == 3  # the 29 Nov one is the week before
    assert body["spent"] == {
        "tasks": 5400,
        "session": 14400,
        "by_task": {TASK: 3600},
        "by_project": {"garden": 3600, "kitchen": 1800},
    }
    assert body["by_day"] == {"2026-11-30": 3600, "2026-12-02": 1800}


def test_range_clips_entries_at_its_edges_and_counts_running_ones(
    client: TestClient, clock: Clock
) -> None:
    start(client, project="p", start="2026-11-29T23:00:00+00:00", stop="2026-11-30T01:00:00+00:00")
    start(client, project="p", start="2026-12-05T11:00:00+00:00")  # running, now = 12:00
    body = span(client, "2026-11-30", "2026-12-06")
    assert body["spent"]["by_project"] == {"p": 3600 + 3600}
    assert body["by_day"] == {"2026-11-30": 3600, "2026-12-05": 3600}


def test_range_uses_the_local_days(client: TestClient) -> None:
    # 01:00-02:30 UTC on 30 Nov is 22:00-23:30 on 29 Nov at UTC-3: outside the week.
    start(client, project="k", start="2026-11-30T01:00:00+00:00", stop="2026-11-30T02:30:00+00:00")
    assert span(client, "2026-11-30", "2026-12-06", tz_offset=-180)["entries"] == []


def test_range_refuses_an_end_before_the_start_or_a_huge_span(client: TestClient) -> None:
    for a, b in [("2026-12-06", "2026-11-30"), ("2020-01-01", "2026-12-06")]:
        res = client.get("/api/time/range", params={"start": a, "end": b})
        assert res.status_code == 422


# --- Backups and CSV export (step 08) -------------------------------------------------------


def test_backups_daily_and_on_demand(client: TestClient, clock: Clock, tmp_path: Path) -> None:
    assert client.get("/api/time/backups").json() == {"backups": [], "keep_days": 14}
    assert client.post("/api/time/backups").status_code == 409  # nothing recorded yet
    start(client, note="x")  # creates the log: no copy yet, there was nothing before
    listed = client.get("/api/time/backups").json()["backups"]
    assert len(listed) == 1  # the day's copy, made the first time the log was used today
    assert set(listed[0]) == {"name", "size", "created"}
    made = client.post("/api/time/backups")
    assert made.status_code == 200
    clock.advance(hours=1)
    client.get("/api/time/day", params={"date": "2026-12-05"})
    assert len(client.get("/api/time/backups").json()["backups"]) == 2  # still one daily
    clock.advance(days=1)
    client.get("/api/time/day", params={"date": "2026-12-06"})
    assert len(client.get("/api/time/backups").json()["backups"]) == 3
    assert len(list((tmp_path / "data" / "backups").glob("timebender-*.db"))) == 3


def test_backups_folder_can_be_moved(tmp_path: Path, clock: Clock) -> None:
    settings = Settings.build(EXAMPLE, data=tmp_path / "data", backups=tmp_path / "elsewhere")
    client = TestClient(create_app(settings, clock=clock))
    start(client, note="x")
    assert client.post("/api/time/backups").status_code == 200
    assert len(list((tmp_path / "elsewhere").glob("*.db"))) >= 1


def test_backups_never_inside_the_vault(tmp_path: Path) -> None:
    with pytest.raises(ConfigError):
        Settings.build(EXAMPLE, data=tmp_path / "data", backups=EXAMPLE / "backups")


def test_export_csv(client: TestClient, clock: Clock) -> None:
    start(client, task_id=TASK, start="2026-12-05T09:00:00Z", stop="2026-12-05T10:00:00Z")
    start(client, note="old", start="2026-11-20T09:00:00Z", stop="2026-11-20T09:30:00Z")
    res = client.get("/api/time/export.csv", params={"start": "2026-11-30", "end": "2026-12-06"})
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/csv")
    assert (
        'filename="timebender-2026-11-30-to-2026-12-06.csv"' in res.headers["content-disposition"]
    )
    lines = res.content.decode("utf-8-sig").splitlines()
    assert lines[0].startswith("date,start,stop,minutes")
    assert len(lines) == 2 and "Plant tomatoes" in lines[1]
    everything = client.get("/api/time/export.csv")
    assert everything.content.decode("utf-8-sig").count("\n") == 3
    assert 'filename="timebender-all.csv"' in everything.headers["content-disposition"]


def test_export_csv_bad_ranges(client: TestClient) -> None:
    only_start = client.get("/api/time/export.csv", params={"start": "2026-12-01"})
    assert only_start.status_code == 422
    backwards = client.get(
        "/api/time/export.csv", params={"start": "2026-12-02", "end": "2026-12-01"}
    )
    assert backwards.status_code == 422
