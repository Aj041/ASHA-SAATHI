# Repository hygiene and privacy checks

Keep runtime secrets and SQLite data out of source control. Use [example environment files](../backend/.env.example) for configuration names and placeholders. Vite variables are browser-visible. Keep Groq credentials in the backend runtime only.

Run these checks from the repository root. They list paths rather than credential values:

```sh
git status --short
git ls-files '*env*' '*.db' '*.sqlite*' '*.pem' '*.key' '*.pfx'
git log --all --format= --name-only --diff-filter=ACM -- '*env*' '*.db' '*.sqlite*' '*.pem' '*.key' '*.pfx'
git check-ignore .env backend/.env frontend/.env.local backend/data/asha_saathi.db
```

Review tracked configuration matches for placeholder values. Paths and pattern checks are useful screening and cannot prove that the repository contains no secrets. If a credential is exposed, revoke and rotate it and coordinate any history cleanup with repository maintainers.

See the [README security notes](../README.md#security-and-limitations) for the deployment boundary. When sharing diagnostics, include synthetic reproductions, status codes, and fallback reasons. Exclude credentials, request bodies, and database files.
