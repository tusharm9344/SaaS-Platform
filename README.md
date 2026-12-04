[README_Runtime_RCA_Final .md](https://github.com/user-attachments/files/35879973/README_Runtime_RCA_Final.1.md)
# Runtime RCA

**Application error monitoring, Docker container discovery, and AI-assisted incident investigation.**

Runtime RCA is a monitoring platform that captures Python application errors through a Python SDK, groups related events into incidents, discovers Docker containers, detects basic infrastructure anomalies, and generates investigation reports using available application events, Prometheus metrics, Loki logs, rule-based analysis, and an optional LLM provider.

## Features

- **Python error monitoring:** Capture exceptions and custom error messages through the Runtime RCA SDK.
- **Exception hooks:** Capture uncaught exceptions from the main Python thread and ordinary background threads.
- **Event ingestion:** Authenticate application events using application API keys, validate payloads, redact selected sensitive patterns, and handle duplicate event IDs.
- **Incident grouping:** Group similar errors using fingerprints and track repeated occurrences.
- **Docker discovery:** Inventory containers visible to the Docker Engine through a separate discovery agent.
- **Infrastructure anomaly detection:** Detect high CPU usage, high memory usage, unhealthy containers, and stopped/exited containers.
- **Asynchronous investigations:** Use Celery and Redis to run application-error investigations outside the request cycle.
- **Observability evidence:** Query Prometheus metrics and Loki logs as investigation inputs.
- **AI-assisted analysis:** Generate summaries, likely-cause hypotheses, and recommended actions using a configured LLM provider, with rule-based fallback analysis.
- **Dashboard:** Manage applications and review services, containers, incidents, investigation details, and settings.
- **Authentication and workspaces:** Email/password registration, Google authentication, membership-scoped data, and automatic creation of a personal workspace.

> Investigation reports present evidence-based hypotheses and recommendations. They do not guarantee a confirmed root cause and do not automatically modify or remediate application code.

## Architecture

### Application error investigation

```text
Python Application
       |
       v
Runtime RCA Python SDK
       |
       |  X-API-Key
       v
Django REST API
       |
       v
Event Validation / Redaction
       |
       v
Event Storage + Fingerprinting
       |
       v
Incident Grouping
       |
       v
Celery Task  <------>  Redis
       |
       v
Investigation Worker
       |
       +------> Prometheus / cAdvisor metrics
       |
       +------> Loki logs (collected by Grafana Alloy)
       |
       +------> Rule-based analysis
       |
       +------> Optional LLM through LiteLLM
       |
       v
Investigation Report
       |
       v
React Dashboard
```

### Docker discovery and anomaly detection

```text
Docker Engine
     |
     v
Runtime RCA Discovery Agent
     |
     v
Container Discovery API
     |
     v
Container / Service Inventory
     |
     v
CPU, Memory, Health and State Checks
     |
     v
Infrastructure Incident
```

The Docker discovery and anomaly-detection path creates infrastructure incidents. **Automatic Celery investigation is currently connected to SDK-ingested application errors; infrastructure anomaly incidents are not yet automatically enqueued for investigation.**

### Observability pipeline

```text
Docker Engine -----> cAdvisor -----> Prometheus
      |
      +------------> Grafana Alloy -----> Loki

Prometheus + Loki -----> Investigation Service
Grafana ----------------> Observability UI
```

Prometheus and Loki are investigation evidence sources. Successful correlation depends on container identity and time-range mapping in the running environment.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Axios, Nginx |
| Backend | Python 3.12, Django 5.2, Django REST Framework |
| Database | PostgreSQL 17; SQLite fallback for local development |
| Background processing | Celery, Redis |
| SDK | Python |
| Container discovery | Docker SDK for Python |
| Metrics | Prometheus, cAdvisor |
| Logs | Grafana Alloy, Loki |
| Visualisation | Grafana |
| AI integration | LiteLLM with configurable provider/model |
| Local orchestration | Docker Compose |

The backend is a **Django modular monolith**.

## Repository structure

```text
.
├── accounts/                    # User authentication
├── applications/                # Applications, API keys, services, containers
├── config/                      # Django settings, URLs, Celery configuration
├── incidents/                   # Incident management and anomaly detection
├── ingestion/                   # Application event ingestion
├── investigations/              # Investigation tasks, services and clients
├── organizations/                # Workspaces, memberships and AI provider settings
├── frontend/                    # React + Vite dashboard and Nginx configuration
├── sdk/
│   └── python/
│       ├── runtime_rca/         # Python SDK and Docker discovery agent
│       ├── tests/               # SDK tests
│       └── README.md            # SDK-specific usage
├── observability/
│   ├── alloy/config.alloy
│   ├── loki/loki-config.yaml
│   └── prometheus/prometheus.yml
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
└── manage.py
```

## Prerequisites

For the complete local stack:

- Git
- Docker Desktop or Docker Engine
- Docker Compose v2
- Sufficient disk space for application and observability images/data

For local SDK or discovery-agent development:

- Python 3.10 or later
- Access to a running Runtime RCA API
- Docker Engine access for the discovery agent

For frontend development outside Docker:

- Node.js compatible with the Vite version in `frontend/package.json`
- npm

---

## Quick start: run the full platform

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd <YOUR_REPOSITORY_DIRECTORY>
```

### 2. Create the root environment file

Create `.env` in the repository root:

```dotenv
# Django
DEBUG=True
DJANGO_SECRET_KEY=replace-with-a-long-random-secret
ALLOWED_HOSTS=localhost,127.0.0.1
SECURE_SSL_REDIRECT=false
CORS_ALLOWED_ORIGINS=

# PostgreSQL
DB_NAME=runtime_rca
DB_USER=runtime_rca
DB_PASSWORD=replace-with-a-local-database-password

# Grafana
GF_SECURITY_ADMIN_USER=admin
GF_SECURITY_ADMIN_PASSWORD=replace-with-a-local-grafana-password

# Optional Google OAuth
GOOGLE_CLIENT_ID=

# Observability service URLs (Docker Compose network)
PROMETHEUS_URL=http://prometheus:9090
LOKI_URL=http://loki:3100

# Required when encrypting/storing AI provider credentials
# Generate a Fernet-compatible key; keep it secret.
RUNTIMERCA_ENCRYPTION_KEY=
```

Generate a Django secret key:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Generate an encryption key for provider credentials:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

If the `cryptography` package is not installed in your local Python environment, generate the key inside the backend container after the image is built, or install `cryptography` in a temporary environment. Do not reuse the Django secret as the encryption key.

**Environment notes**

- Compose requires `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DJANGO_SECRET_KEY`, `ALLOWED_HOSTS`, `GF_SECURITY_ADMIN_USER`, and `GF_SECURITY_ADMIN_PASSWORD`.
- Compose configures `DB_HOST`, `DB_PORT`, `CELERY_BROKER_URL`, and `CELERY_RESULT_BACKEND` for the backend and worker.
- Inside Compose, use `prometheus` and `loki` as hostnames, not `localhost`.
- `RUNTIMERCA_ENCRYPTION_KEY` is needed for encrypted AI provider credentials.
- Google sign-in requires a valid OAuth client ID.
- Never commit the real `.env` file.

### 3. Build and start all services

```bash
docker compose up --build -d
```

### 4. Apply database migrations

```bash
docker compose exec backend python manage.py migrate
```

### 5. (Optional) Create a Django superuser

```bash
docker compose exec backend python manage.py createsuperuser
```

### 6. Check service health and logs

```bash
docker compose ps
docker compose logs -f backend celery-worker
```

### 7. Open the applications

| Service | URL |
|---|---|
| Runtime RCA dashboard and API proxy | http://localhost |
| Grafana | http://localhost:3000 |

Grafana is published on `127.0.0.1:3000` on the host. Sign in with the Grafana credentials configured in `.env`.

### 8. Create an application and API key

1. Open the Runtime RCA dashboard.
2. Register an account or sign in.
3. Open **Applications** and create an application.
4. Generate an application API key.
5. Copy and store the key securely. The raw key should be treated as a secret.

---

## Integrate the Python SDK

The SDK is included in this repository and is installed locally in editable mode. It is not currently documented as a published PyPI package.

### 1. Install the SDK

From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ./sdk/python
```

On Windows PowerShell, activate the environment with:

```powershell
.venv\Scripts\Activate.ps1
```

### 2. Set the application API key

Use the key generated for your application:

```bash
export RCA_API_KEY="YOUR_APPLICATION_API_KEY"
```

PowerShell:

```powershell
$env:RCA_API_KEY="YOUR_APPLICATION_API_KEY"
```

### 3. Capture an exception

When using the full Docker Compose stack from the host, the API is available through the frontend Nginx proxy at `http://localhost`:

```python
import os
from runtime_rca import RuntimeRCA

rca = RuntimeRCA(
    api_key=os.environ["RCA_API_KEY"],
    service_name="payment-service",
    environment="development",
    base_url="http://localhost",
)

try:
    process_payment()
except Exception as error:
    rca.capture_exception(error)
finally:
    rca.flush(timeout=10)
    rca.close()
```

### 4. Capture a custom message

```python
rca.capture_message(
    "Payment gateway connection failed",
    severity="error",
)
```

### 5. Capture uncaught exceptions

```python
import os
from runtime_rca import RuntimeRCA

rca = RuntimeRCA(
    api_key=os.environ["RCA_API_KEY"],
    service_name="worker-service",
    environment="production",
    base_url="http://localhost",
)

rca.install_exception_hooks()

def run_job():
    raise RuntimeError("Background job failed")

run_job()
```

The hooks capture uncaught exceptions from the main Python thread and ordinary Python background threads. Exceptions caught and handled by application code must be explicitly reported with `capture_exception()`.

### SDK configuration

| Parameter | Required | Default | Description |
|---|---:|---|---|
| `api_key` | Yes | — | Application API key |
| `service_name` | Yes | — | Service identifier |
| `environment` | No | `production` | Environment name |
| `base_url` | No | `http://127.0.0.1:8000` | Runtime RCA API base URL |
| `timeout` | No | `5` | HTTP request timeout in seconds |
| `max_retries` | No | `3` | Maximum transport retries |
| `max_queue_size` | No | `1000` | Maximum in-memory queue size |

### SDK lifecycle methods

```python
rca.flush(timeout=10)              # Wait for queued events to be processed
rca.close(timeout=10)              # Stop hooks/worker and close the client
rca.uninstall_exception_hooks()    # Restore previous Python exception hooks
```

The SDK delivers events through an in-memory background queue. A successful capture call means the event was accepted into the local queue; it does not prove backend delivery. Pending events may be lost if the process exits before delivery completes.

See [`sdk/python/README.md`](sdk/python/README.md) for the SDK-specific guide.

---

## Run the Docker Discovery Agent

The Docker discovery agent is a separate process from the application SDK. It requires access to the Docker Engine and an application API key.

### 1. Install the SDK package and its dependencies

From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e ./sdk/python
```

### 2. Configure the agent

Use the application API key generated in the Runtime RCA dashboard:

```bash
export RUNTIMERCA_API_KEY="YOUR_APPLICATION_API_KEY"
export RUNTIMERCA_URL="http://localhost"
```

PowerShell:

```powershell
$env:RUNTIMERCA_API_KEY="YOUR_APPLICATION_API_KEY"
$env:RUNTIMERCA_URL="http://localhost"
```

### 3. Start discovery

From the repository root:

```bash
python -m runtime_rca.agent --interval 30 --environment development
```

The agent runs continuously and submits a Docker inventory every 30 seconds. Stop it with `Ctrl+C`.

The agent also supports:

```bash
python -m runtime_rca.agent --help
```

### Container service labels

The agent derives a service name in this order:

1. `runtime_rca.service`
2. `com.docker.compose.service`
3. Container name

The environment is read from `runtime_rca.environment`; otherwise the agent's `--environment` value is used.

Example Compose labels:

```yaml
services:
  payments:
    image: your-payments-image
    labels:
      runtime_rca.service: payments-api
      runtime_rca.environment: development
```

The discovery agent inventories all containers visible through its Docker connection. It does not currently provide a complete user-configurable container selection mechanism.

---

## Configure AI investigations

AI analysis is optional. The investigation engine supports rule-based analysis when an AI provider is not configured or cannot be used.

To enable provider-backed analysis:

1. Set `RUNTIMERCA_ENCRYPTION_KEY` in the backend environment.
2. Start or restart the backend after setting the key.
3. Sign in to Runtime RCA.
4. Open the workspace settings.
5. Configure an available AI provider and model using the settings UI.
6. Save the provider configuration and use the provider test action if available.

Provider credentials are sensitive. Do not commit them, paste them into source files, or include them in screenshots or logs.

The generated report can include a summary, hypotheses, evidence/reasoning, and recommended actions. The report is an aid to debugging, not a guarantee that the underlying cause has been conclusively identified.

---

## Useful Docker Compose commands

```bash
# Start services
docker compose up -d

# Rebuild images and start services
docker compose up --build -d

# Stop services (keep named volumes/data)
docker compose down

# Stop services and delete named volumes/data
# WARNING: this deletes PostgreSQL and observability data.
docker compose down -v

# List service status
docker compose ps

# Follow all logs
docker compose logs -f

# Follow selected services
docker compose logs -f backend celery-worker redis postgres

# Follow observability services
docker compose logs -f prometheus cadvisor loki alloy grafana

# Run migrations
docker compose exec backend python manage.py migrate

# Open Django shell
docker compose exec backend python manage.py shell

# Run Django tests
docker compose exec backend python manage.py test

# Rebuild only the backend image
docker compose build backend
```

## Run tests

### Backend tests

With the full stack running:

```bash
docker compose exec backend python manage.py test
```

Or, with a local Python environment configured for the backend:

```bash
python manage.py test
```

Run tests for individual apps:

```bash
python manage.py test ingestion
python manage.py test incidents
python manage.py test investigations
python manage.py test applications
```

### Python SDK tests

From the repository root:

```bash
cd sdk/python
python -m unittest discover -s tests -v
```

### Frontend checks

```bash
cd frontend
npm ci
npm run lint
npm run build
```

For local frontend development:

```bash
npm run dev
```

The Vite development server may require a suitable API proxy or backend URL configuration. The Docker Compose setup is the recommended integrated configuration because Nginx proxies `/api/` requests to Django.

---

## Run the backend without Docker

This mode is useful for backend development. It does not start Redis, Celery, Prometheus, Loki, cAdvisor, Alloy, or Grafana.

### 1. Create and activate a virtual environment

```bash
python3.12 -m venv .venv
source .venv/bin/activate
```

### 2. Install backend dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure Django

Set a development secret and allowed hosts:

```bash
export DEBUG=True
export DJANGO_SECRET_KEY="replace-with-a-long-random-secret"
export ALLOWED_HOSTS="localhost,127.0.0.1"
```

If `DB_NAME` is not configured, the project settings use SQLite for local development.

### 4. Apply migrations and start Django

```bash
python manage.py migrate
python manage.py runserver
```

The development API is available at:

```text
http://127.0.0.1:8000/
```

For asynchronous investigations and observability evidence collection, start the supporting services and a Celery worker. The full Docker Compose setup is the recommended way to run the integrated platform.

---

## API overview

The API is versioned under `/api/v1/`.

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/register/` | Register a user |
| `POST /api/v1/auth/login/` | Log in |
| `POST /api/v1/auth/google/` | Google authentication |
| `GET /api/v1/auth/me/` | Retrieve current user context |
| `GET /api/v1/organizations/` | List organizations available to the user |
| `GET, POST /api/v1/applications/` | List or create applications |
| `POST /api/v1/applications/{application_id}/api-keys/` | Generate an application API key |
| `POST /api/v1/events/` | Ingest an application event using `X-API-Key` |
| `POST /api/v1/containers/discover/` | Submit Docker inventory using `X-API-Key` |
| `GET /api/v1/incidents/` | List incidents |
| `GET /api/v1/incidents/{incident_id}/` | Retrieve an incident |
| `GET /api/v1/incidents/{incident_id}/investigations/` | Retrieve investigation records |

User-facing API endpoints use the configured user authentication. Application event ingestion and container discovery use the application's API key in the `X-API-Key` header. The SDK and discovery agent handle these headers.

For exact request and response schemas, refer to the corresponding Django serializers, views, and URL configuration.

## Current scope and limitations

- Automatic investigation scheduling is connected to application-error ingestion. Infrastructure anomaly incidents are not yet automatically scheduled for Celery investigation.
- Container inventory and anomaly detection exist, but complete user-facing monitoring selection is not implemented. Container monitoring state is not consistently enforced by anomaly detection.
- Discovery currently reactivates discovered services during inventory updates.
- Users receive an automatically created personal workspace. Additional organization creation and complete global workspace switching are not implemented.
- Organization selection is not consistently applied across all frontend requests and views.
- Prometheus container-ID matching and Loki log correlation require end-to-end validation in the target Docker environment.
- The frontend has a Loki timestamp conversion issue that should be corrected.
- SDK event delivery uses an in-memory queue; it is not a durable queue.
- The SDK is Python-only.
- Kubernetes monitoring, distributed tracing, automatic code correction, and automatic remediation are not implemented.

## Security

- Never commit `.env`, API keys, OAuth secrets, database passwords, or LLM provider credentials.
- Use strong, unique secrets for Django, PostgreSQL, Grafana, and provider encryption.
- Use `DEBUG=False`, HTTPS, restricted `ALLOWED_HOSTS`, and appropriate CORS settings outside local development.
- The discovery agent requires Docker Engine access. Docker socket access can grant extensive control over the host; run it only in environments where that access is acceptable.
- cAdvisor uses privileged host-level mounts in the supplied Compose configuration. Review these permissions before using the stack beyond a trusted development machine.
- Rotate any credential that has accidentally been committed or shared.

## License

See [LICENSE](LICENSE) for license information.
