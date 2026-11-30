# Docker verification runbook

Use fictional data only. Docker Compose serves one local origin at `http://127.0.0.1:3000`. The backend has no production authentication or authorization. Keep the default loopback bind.

## Start and check health

From the repository root with Docker Engine or Docker Desktop and Compose v2:

```sh
docker compose version
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

Run this with AI disabled for keyless verification. On Windows PowerShell use `curl.exe`. Health should return HTTP 200 with `status: healthy` and `database: connected`. Open the dashboard and refresh `/record` and `/confirm` to check browser routing. The persistent banner says to use fictional data only.

## Verify a confirmed save and persistence

1. Enter a fictional transcript such as `Fictional Anita, BP 120/80, weight 54 kg, follow-up tomorrow.`
2. Open review, confirm the supporting evidence and source labels, and explicitly select an existing beneficiary or create a new one. Fresh databases may be empty.
3. Confirm and save. Open the beneficiary history using the returned record ID. Record the URL for the next step.
4. Run `docker compose down`, then `docker compose up -d --wait` using the same Compose project. Confirm the same saved visit remains in history.

The `asha_saathi_data` volume persists `/data/asha_saathi.db`. Compose project names determine the actual volume names. `docker compose down -v` deletes the project's data and is reserved for an intentional demo reset.

## Run the keyless CI smoke test

See the [Docker CI job](../.github/workflows/ci.yml) for the command sequence. It builds the deployment image and executes [the smoke script](../scripts/docker_smoke.py) in a disposable, network-isolated container. The test uses writable temporary SQLite storage, checks assets and health, gets a deterministic draft, verifies confirmation and replay protection, and reads back the saved record.

## Diagnose a failure

```sh
docker compose ps
docker compose logs --tail=100 app
```

Check port availability and the health endpoint. Verify runtime settings privately and use `docker compose config --quiet` so resolved environment values are not printed. When reporting a failure, share the status, sanitized error code, and a synthetic reproducer. Leave credentials and raw request payloads out of diagnostic artifacts.
