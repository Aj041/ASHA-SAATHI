# ASHA-SAATHI
Voice-first documentation and follow-up companion for ASHA workers

## Docker deployment

Docker Compose builds the backend and the production frontend, then serves both
from one origin at <http://localhost:3000>. The SQLite database is stored in the
persistent `asha_saathi_data` Docker volume. Extraction drafts are required by
default in this deployment.

From the repository root, run:

```sh
docker compose up --build -d
```

Open <http://localhost:3000>. Check startup with:

```sh
docker compose ps
curl http://localhost:3000/api/health
```

No `.env` file or API key is needed; keyless extraction uses the deterministic
backend. To enable Groq, set `AI_ENABLED=true` and `GROQ_API_KEY` in the shell or
in a root `.env` file before starting Compose. `GROQ_MODEL` defaults to
`openai/gpt-oss-20b`, and `AI_TIMEOUT_SECONDS` defaults to `8`. The deployment
uses the same-origin frontend API base, so browser requests go to `/api/...` on
port 3000.

The Dockerfile builds the local `frontend/` source and records the tested
frontend revision `32b82caaa5f781439eb362bafde3f3aedf1a58e2` in the image metadata.
Merge that revision or a reviewed successor before building the final repository.
Docker needs npm registry access during the first build, but does not fetch a
frontend branch or use a network checkout.

To stop the service while keeping database data, run `docker compose down`. To
remove the persistent database volume as well, run `docker compose down -v`.
