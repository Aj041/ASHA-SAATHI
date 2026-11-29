# Frontend development

The React and Vite client supports direct backend integration and in-memory mock mode. Use fictional data in both modes. For installation and backend setup, see the [project README](../README.md#develop-locally).

## Configuration

Use Node.js 22 and install with `npm ci` from `frontend/`. Vite reads `frontend/.env.local` for local overrides.

| Variable | Behavior |
| --- | --- |
| `VITE_API_BASE_URL` | Default development URL is `http://localhost:8000`. The default production API base is same-origin. |
| `VITE_USE_MOCKS` and `VITE_USE_MOCK_API` | Either flag set to `false` selects the real backend. With neither set to `false`, the frontend uses mocks. |

Vite values are public client configuration. Keep Groq keys in the backend runtime.

## Run, test, and build

From `frontend/`:

```sh
npm ci
npm run dev -- --host 127.0.0.1
npm test
npm run build
```

The dev server normally listens on port 5173. Open `http://127.0.0.1:5173` when using the host flag above. Ensure the backend is healthy before exercising real-mode calls. For a real-API build, set both mock flags to `false` before running the build. Set `VITE_API_BASE_URL=/` for a same-origin build. Vite resolves these settings at build time, so rebuild after changes. The build writes `frontend/dist/`. The frontend tests use mocks, and CI sets both mock flags to `true` for that step. The verified suite contains 69 tests.

## Review screens

The client submits the original transcript and adapts the backend draft into display fields. It shows supplied verbatim excerpts and their field sources. A missing excerpt leaves the evidence area empty. The overall mode and individual field sources can differ. An ambiguous measurement remains uncertain until corrected. The server still verifies its own clarification blockers when saving.

The client stores unsaved edits in browser session storage. The backend also stores a temporary draft and assigns its own expiry. For an uncertain network save outcome, check beneficiary history. A retry that returns `draft_consumed` indicates the draft already saved. See [integration details](../backend/CONTRACT_ALIGNMENT.md).

## Speech and device checks

Speech recognition and synthesis depend on browser APIs, permissions, voices, and the network. Test on the actual demo device. The sound meter indicates microphone activity. Keep the typed or pasted transcript and visible read-back available when speech features are unavailable. On mobile, verify your local setup without exposing the unauthenticated API to untrusted networks.

Use the [manual checklist](FINAL_CHECK.md) before recording a demo.
