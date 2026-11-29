import os

from runtime_rca import RuntimeRCA

rca = RuntimeRCA(
    api_key=os.environ["RCA_API_KEY"],
    service_name="test-service",
    environment="development",
    base_url="http://localhost",
)

try:
    raise ValueError("RuntimeRCA infrastructure correlation test 2026-11-29-133500")

except Exception as error:
    result = rca.capture_exception(error)
    print("Event queued:", result)

print("Flushing events...")
print("Delivered:", rca.flush(timeout=10))

rca.close()