import os

import pytest

from runtime_rca import RuntimeRCA


@pytest.mark.integration
def test_live_sdk_captures_and_flushes_exception():
    api_key = os.getenv("RCA_API_KEY", "").strip()
    base_url = os.getenv("RUNTIMERCA_URL", "").strip()

    if not api_key or not base_url:
        pytest.skip(
            "Set RCA_API_KEY and RUNTIMERCA_URL to run this integration test."
        )

    rca = RuntimeRCA(
        api_key=api_key,
        service_name="test-service",
        environment="development",
        base_url=base_url,
    )

    try:
        try:
            raise ValueError("RuntimeRCA SDK integration test")
        except ValueError as error:
            assert rca.capture_exception(error)

        assert rca.flush(timeout=10)
    finally:
        rca.close()