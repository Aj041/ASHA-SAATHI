"""Run from inside a fresh, keyless app container."""

import json
import os
import time
from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, Request, build_opener


BASE_URL = "http://127.0.0.1:3000"
OPENER = build_opener(ProxyHandler({}))


def request(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {} if data is None else {"Content-Type": "application/json"}
    try:
        response = OPENER.open(Request(BASE_URL + path, data=data, headers=headers), timeout=3)
    except HTTPError as error:
        response = error
    with response:
        return response.status, response.headers.get_content_type(), response.read()


def expect_json(path, status, payload=None):
    actual, content_type, body = request(path, payload)
    assert actual == status, f"{path}: expected {status}, got {actual}: {body!r}"
    assert content_type == "application/json", f"{path}: got {content_type}"
    return json.loads(body)


def wait_for_health():
    deadline = time.monotonic() + 45
    while True:
        try:
            status, _, body = request("/api/health")
            if status == 200:
                assert json.loads(body)["database"] == "connected", "SQLite health check failed"
                return
            last_error = f"HTTP {status}"
        except (URLError, TimeoutError) as error:
            last_error = str(error)
        if time.monotonic() >= deadline:
            raise RuntimeError(f"Container did not become healthy: {last_error}")
        time.sleep(1)


def main():
    assert os.environ.get("AI_ENABLED") == "false"
    assert not os.environ.get("GROQ_API_KEY")
    assert os.geteuid() != 0
    wait_for_health()

    for path in ("/", "/confirm"):
        status, content_type, body = request(path)
        assert status == 200 and content_type == "text/html" and b'id="root"' in body, path
    assert request("/.env")[0] == 404

    extraction = expect_json("/api/visits/extract", 200, {
        "transcript": "Fictional Anita, BP 120/80, follow-up tomorrow.",
        "visit_date": "2026-11-30",
    })
    assert extraction["extraction_source"] == "deterministic"
    assert extraction["mode"] == "demo"
    assert extraction["field_evidence"]["observations.systolic_bp"] == "BP 120/80"

    payload = {
        "draft_id": extraction["draft_id"],
        "visit": extraction["extracted_data"],
        "confirmed": False,
        "create_beneficiary": True,
    }
    assert expect_json("/api/visits", 400, payload)["detail"]["code"] == "unconfirmed_save"
    payload["confirmed"] = True
    saved = expect_json("/api/visits", 201, payload)
    assert saved["visit"]["confirmed"] is True
    assert [followup["due_date"] for followup in saved["followups"]] == ["2026-12-01"]
    assert expect_json("/api/visits", 409, payload)["detail"]["code"] == "draft_consumed"

    history = expect_json(f"/api/beneficiaries/{saved['beneficiary_id']}/history", 200)
    assert [visit["id"] for visit in history["visits"]] == [saved["visit"]["id"]]
    print("Keyless Docker smoke test passed")


if __name__ == "__main__":
    main()
