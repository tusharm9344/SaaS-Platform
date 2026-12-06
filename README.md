# RuntimeRCA

**Application Error Monitoring, Container Observability & AI-Assisted Incident Investigation**

RuntimeRCA is a self-hosted monitoring and incident investigation platform that helps developers monitor application errors, discover Docker containers, observe infrastructure health, and investigate incidents using application events, logs, metrics, and AI-assisted analysis.

Instead of manually searching through logs and metrics whenever an application fails, RuntimeRCA brings relevant information together in one dashboard.

---

## Screenshots

## Authentication & Onboarding

### Login

Sign in using Google authentication or email and password.

![RuntimeRCA Login](docs/screenshots/login.png)

### Organization Setup

Create a workspace to start monitoring applications and infrastructure.

![Create Organization](docs/screenshots/organization-setup.png)

### Dashboard

An overview of application incidents and infrastructure health.

![RuntimeRCA Dashboard](docs/screenshots/dashboard.png)

### Applications

Register and manage applications connected to RuntimeRCA.

![Applications](docs/screenshots/applications.png)

### Services

View discovered services, their associated applications, environments, and status.

![Services](docs/screenshots/services.png)

### Container Monitoring

Discover Docker containers, inspect their status, and enable or disable anomaly monitoring.

![Container Monitoring](docs/screenshots/containers.png)

### Incident Management

View, search, filter, and manage application and infrastructure incidents.

![Incidents](docs/screenshots/incidents.png)

### AI Provider Configuration

Configure the AI provider and model used for incident investigation.

![AI Configuration](docs/screenshots/settings-ai-configuration.png)

### Global Incident Search

Quickly search for incidents and services across the workspace.

![Global Search](docs/screenshots/global-incident-search.png)

### Workspace Navigation

Navigate between the main monitoring and configuration sections.

![Workspace Navigation](docs/screenshots/navigation-sidebar.png)

---

## Key Features

### 1. Application Error Monitoring

- Integrate Python applications using the RuntimeRCA SDK.
- Capture application exceptions and custom error messages.
- Send events to the RuntimeRCA ingestion API.
- Group similar errors into incidents using fingerprints.
- Track incident occurrences and status.

### 2. Incident Investigation

- Investigate application incidents.
- Collect relevant application event information.
- Retrieve supporting metrics and logs where available.
- Generate investigation reports containing findings and hypotheses.
- Use an optional configured AI provider for additional analysis.

### 3. Docker Container Discovery

- Discover containers through the Docker discovery agent.
- Track container names, images, services, and statuses.
- View CPU and memory utilization where metrics are available.
- Enable or disable monitoring for individual containers.
- Detect container-related anomalies.

### 4. Infrastructure Observability

RuntimeRCA integrates with:

- **Prometheus** — metrics collection and querying.
- **cAdvisor** — container resource metrics.
- **Grafana Alloy** — log collection.
- **Loki** — log storage and querying.
- **Grafana** — observability dashboards.

### 5. AI-Assisted Analysis

- Configure an AI provider from workspace settings.
- Select the provider and model.
- Store provider API credentials encrypted.
- Use the configured model during supported incident investigations.

### 6. Workspace and Application Management

- User authentication.
- Google authentication support.
- Organization and workspace management.
- Application registration.
- Application API key generation and revocation.
- Service discovery and management.

---

## Architecture

RuntimeRCA is implemented as a Django modular monolith with a React frontend and supporting background services.

### High-Level Architecture

```text
                   ┌──────────────────────┐
                   │      React UI        │
                   │    React + Vite      │
                   └──────────┬───────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │     Django API       │
                   │   Django REST API    │
                   └──────────┬───────────┘
                              │
              ┌───────────────┼────────────────┐
              │               │                │
              ▼               ▼                ▼
       ┌────────────┐  ┌─────────────┐  ┌──────────────┐
       │ PostgreSQL │  │    Redis    │  │  Prometheus  │
       │            │  │             │  │              │
       └────────────┘  └──────┬──────┘  └──────────────┘
                              │
                              ▼
                       ┌─────────────┐
                       │   Celery    │
                       │   Worker    │
                       └─────────────┘
```

### Application Error Investigation Flow

```text
Python Application
        │
        ▼
RuntimeRCA Python SDK
        │
        ▼
Ingestion API
        │
        ▼
Event Validation and Storage
        │
        ▼
Incident Fingerprinting
        │
        ▼
Incident Creation / Grouping
        │
        ▼
Celery Investigation Task
        │
        ├──────────────► Application Events
        │
        ├──────────────► Prometheus Metrics
        │
        ├──────────────► Loki Logs
        │
        └──────────────► AI Provider (Optional)
        │
        ▼
Investigation Report
        │
        ▼
React Dashboard
```

### Docker Discovery Flow

```text
Docker Host
     │
     ▼
RuntimeRCA Discovery Agent
     │
     ▼
Container Discovery API
     │
     ▼
Container Inventory
     │
     ▼
Container Metrics and Status
     │
     ▼
Anomaly Detection
     │
     ▼
Infrastructure Incidents
```

### Observability Flow

```text
Docker Containers
       │
       ├──────────────► cAdvisor
       │                    │
       │                    ▼
       │                Prometheus
       │
       └──────────────► Grafana Alloy
                            │
                            ▼
                           Loki
```

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite |
| Styling | CSS |
| Backend | Python, Django 5.2 |
| API | Django REST Framework |
| Database | PostgreSQL 17 |
| Background Tasks | Celery |
| Message Broker | Redis |
| Application SDK | Python |
| Container Discovery | Docker SDK for Python |
| Metrics | Prometheus |
| Container Metrics | cAdvisor |
| Log Collection | Grafana Alloy |
| Log Storage | Loki |
| Visualization | Grafana |
| AI Integration | LiteLLM |
| Reverse Proxy | Nginx |
| Containerization | Docker |
| Orchestration | Docker Compose |

---

## Project Structure

```text
RuntimeRCA/
│
├── backend/
│   ├── accounts/
│   ├── organizations/
│   ├── applications/
│   ├── ingestion/
│   ├── incidents/
│   ├── investigations/
│   ├── services/
│   ├── containers/
│   ├── config/
│   └── manage.py
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── sdk/
│   └── python/
│
├── monitoring/
│   ├── prometheus/
│   ├── loki/
│   └── alloy/
│
├── docker-compose.yml
├── .env.example
├── README.md
│
└── docs/
    └── screenshots/
```

*The structure above is a high-level overview; individual files and folders may vary.*

---

## Getting Started

### Prerequisites

Install the following:

- Docker
- Docker Compose
- Git

For local SDK development:

- Python 3.12+

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd RuntimeRCA
```

### 2. Configure Environment Variables

Create your environment file:

```bash
cp .env.example .env
```

Open `.env` and configure the required values.

Example configuration:

```env
DEBUG=True
SECRET_KEY=replace-with-a-secure-secret

DATABASE_URL=postgresql://postgres:postgres@postgres:5432/runtimerca

REDIS_URL=redis://redis:6379/0

ALLOWED_HOSTS=localhost,127.0.0.1
```

Use the actual variable names and defaults from `.env.example` when configuring your environment.

### 3. Start the Platform

```bash
docker compose up --build -d
```

Check running services:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f
```

### 4. Apply Database Migrations

```bash
docker compose exec backend python manage.py migrate
```

### 5. Access the Application

Open:

```text
http://localhost
```

The frontend is served through the configured Nginx service.

The backend API is available through the configured API route.

---

## Integrating a Python Application

RuntimeRCA provides a Python SDK to connect external Python applications.

### 1. Install the SDK

From the repository root:

```bash
pip install -e ./sdk/python
```

### 2. Register an Application

1. Create an account.
2. Create or select a workspace.
3. Open Applications.
4. Register a new application.
5. Generate an application API key.

Keep the generated API key private.

### 3. Initialize the SDK

```python
from runtime_rca import RuntimeRCA

client = RuntimeRCA(
    api_key="YOUR_APPLICATION_API_KEY",
    service_name="payment-service",
    environment="development",
    base_url="http://localhost:8000",
)
```

Use the appropriate API base URL for your deployment.

### 4. Capture Exceptions

```python
try:
    process_payment()
except Exception as exc:
    client.capture_exception(exc)
    raise
```

### 5. Capture Custom Messages

```python
client.capture_message(
    "Payment processing failed",
    level="error"
)
```

### 6. Enable Automatic Exception Hooks

```python
client.install_exception_hooks()
```

This enables the SDK's supported exception hooks for capturing uncaught exceptions.

### 7. Flush and Close

Before shutting down the application:

```python
client.flush()
client.close()
```

**Important:** The SDK uses an in-memory event queue. Events waiting to be delivered may be lost if the process exits unexpectedly.

---

## Docker Container Discovery

RuntimeRCA includes a separate discovery agent that communicates with the Docker daemon and reports container information to the backend.

### 1. Install the Required Dependency

```bash
pip install "docker>=7.1.0"
```

### 2. Configure the Agent

Set the required environment variables:

```bash
export RUNTIMERCA_API_KEY="YOUR_APPLICATION_API_KEY"
export RUNTIMERCA_URL="http://localhost:8000"
```

The agent needs access to the Docker daemon.

### 3. Start Discovery

```bash
python -m runtime_rca.agent --interval 30 --environment development
```

The agent periodically discovers containers and submits inventory information to RuntimeRCA.

**Note:** The discovery agent is run separately; it is not automatically scheduled by the main Docker Compose stack.

---

## AI Provider Configuration

RuntimeRCA supports optional AI-assisted investigation through LiteLLM.

To configure it:

1. Open Settings.
2. Navigate to AI Provider Configuration.
3. Enable AI investigations.
4. Select a supported provider.
5. Enter the provider API key.
6. Specify the model name.
7. Test the connection.
8. Save the configuration.

API credentials are encrypted before being stored.

AI-assisted investigation requires valid provider credentials and network access to the configured provider.

---

## API Overview

The backend exposes REST APIs for the platform's main workflows.

| Area | Functionality |
|---|---|
| Authentication | Registration, login, Google authentication, current user |
| Organizations | Workspace creation and membership |
| Applications | Application registration and management |
| API Keys | Application key generation and revocation |
| Ingestion | Application event ingestion |
| Incidents | Incident listing, filtering and status management |
| Investigations | Incident investigation and report retrieval |
| Containers | Container discovery and inventory |
| Monitoring | Enable or disable container monitoring |
| Services | Discovered service management |
| AI Configuration | AI provider and model configuration |

For exact endpoint paths and request schemas, refer to the backend URL configuration and API views.

---

## Testing

### Backend Tests

```bash
docker compose exec backend python manage.py test
```

### SDK Tests

Run from the SDK directory using its configured test command.

For example:

```bash
cd sdk/python
pytest
```

### Frontend Tests

Run from the frontend directory:

```bash
cd frontend
npm install
npm run build
```

If a test script is configured:

```bash
npm test
```

---

## Useful Docker Commands

### Start Services

```bash
docker compose up -d
```

### Rebuild Services

```bash
docker compose up --build -d
```

### Stop Services

```bash
docker compose down
```

### Stop and Remove Volumes

```bash
docker compose down -v
```

**Warning:** Removing volumes deletes persisted database and service data.

### View Logs

```bash
docker compose logs -f backend
```

```bash
docker compose logs -f frontend
```

```bash
docker compose logs -f celery
```

### Restart a Service

```bash
docker compose restart backend
```

---

## Security Considerations

- Application API keys should be treated as secrets.
- Generated API keys should not be committed to source control.
- AI provider credentials are encrypted before storage.
- Use strong Django secret keys and database credentials.
- Restrict Docker socket access.
- Avoid exposing internal monitoring services publicly.
- Configure HTTPS and production security settings before public deployment.
- Configure appropriate access controls and request throttling before production use.

---

## Current Limitations

RuntimeRCA is a portfolio-level MVP and is not intended to be presented as a fully production-ready observability platform.

Current limitations include:

- Investigation reports provide evidence and hypotheses; they do not guarantee a definitive root cause.
- AI-assisted analysis depends on external provider configuration and availability.
- Automatic code correction and remediation are not implemented.
- Infrastructure anomaly detection is separate from the application-error investigation workflow.
- Infrastructure incidents are not automatically submitted to the same Celery investigation workflow as application-error incidents.
- Container monitoring controls anomaly detection and investigation inclusion, not the collection of all underlying telemetry.
- The SDK uses an in-memory queue rather than durable disk-backed delivery.
- Prometheus and Loki correlation depends on available container identity and timestamp information.
- Kubernetes monitoring and distributed tracing are not implemented.

---

## Future Improvements

Potential future enhancements include:

- Kubernetes discovery and monitoring.
- Durable SDK event delivery.
- Improved cross-service correlation.
- More advanced root-cause analysis.
- Scheduled container discovery.
- Role-based access control improvements.
- Expanded end-to-end testing.
- Alerting and notification integrations.
- Automated remediation workflows.

---

## Author

**Tushar Malik**

B.Tech — Information Technology

---

## License

This project is available under the license specified in the repository.
