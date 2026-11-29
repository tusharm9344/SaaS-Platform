import unittest
from unittest.mock import MagicMock

import docker

from runtime_rca.discovery import DockerDiscoveryAgent


class ImageStub:
    def __init__(self, tags=(), image_id=None, tags_error=None):
        self._tags = tags
        self.id = image_id
        self.tags_error = tags_error

    @property
    def tags(self):
        if self.tags_error:
            raise self.tags_error
        return self._tags


class ContainerStub:
    def __init__(
        self,
        name,
        image=None,
        image_error=None,
        config_image=None,
        container_image_id=None,
    ):
        self.id = f"id-{name}"
        self.name = name
        self.status = "exited"
        self._image = image
        self.image_error = image_error
        self.attrs = {
            "Image": container_image_id,
            "Config": {
                "Image": config_image,
                "Labels": {},
            },
            "State": {},
        }

    @property
    def image(self):
        if self.image_error:
            raise self.image_error
        return self._image


class DockerDiscoveryTests(unittest.TestCase):
    def make_agent(self, containers):
        agent = object.__new__(DockerDiscoveryAgent)
        agent.environment = "testing"
        agent.docker = MagicMock()
        agent.docker.containers.list.return_value = containers
        return agent

    def test_missing_image_uses_config_image_and_continues_discovery(self):
        missing_image = ContainerStub(
            name="missing-image",
            image_error=docker.errors.ImageNotFound("image not found"),
            config_image="runtime-celery:latest",
        )
        tagged_image = ContainerStub(
            name="healthy",
            image=ImageStub(tags=["postgres:17-alpine"]),
            config_image="postgres",
        )
        agent = self.make_agent([missing_image, tagged_image])

        with self.assertLogs("runtime_rca.discovery", level="WARNING"):
            discovered = agent.discover_containers()

        self.assertEqual(len(discovered), 2)
        self.assertEqual(discovered[0]["image"], "runtime-celery:latest")
        self.assertEqual(discovered[1]["image"], "postgres:17-alpine")

    def test_other_image_inspection_error_uses_config_image(self):
        container = ContainerStub(
            name="inspection-error",
            image=ImageStub(
                tags_error=RuntimeError("image metadata unavailable")
            ),
            config_image="runtime-worker:latest",
        )
        agent = self.make_agent([container])

        with self.assertLogs("runtime_rca.discovery", level="WARNING"):
            discovered = agent.discover_containers()

        self.assertEqual(discovered[0]["image"], "runtime-worker:latest")

    def test_untagged_image_uses_config_image(self):
        container = ContainerStub(
            name="untagged",
            image=ImageStub(tags=[], image_id="sha256:image-id"),
            config_image="registry.example/app:latest",
        )
        agent = self.make_agent([container])

        discovered = agent.discover_containers()

        self.assertEqual(
            discovered[0]["image"],
            "registry.example/app:latest",
        )

    def test_image_id_is_used_when_config_image_is_unavailable(self):
        container = ContainerStub(
            name="image-id-fallback",
            image=ImageStub(tags=[], image_id="sha256:image-id"),
            container_image_id="sha256:container-image-id",
        )
        agent = self.make_agent([container])

        discovered = agent.discover_containers()

        self.assertEqual(discovered[0]["image"], "sha256:image-id")

    def test_container_image_id_is_used_when_image_cannot_be_inspected(self):
        container = ContainerStub(
            name="container-image-id-fallback",
            image_error=docker.errors.ImageNotFound("image not found"),
            container_image_id="sha256:container-image-id",
        )
        agent = self.make_agent([container])

        with self.assertLogs("runtime_rca.discovery", level="WARNING"):
            discovered = agent.discover_containers()

        self.assertEqual(
            discovered[0]["image"],
            "sha256:container-image-id",
        )

    def test_tagged_image_is_preferred_over_config_and_image_id(self):
        container = ContainerStub(
            name="tagged",
            image=ImageStub(
                tags=["registry.example/app:v2"],
                image_id="sha256:image-id",
            ),
            config_image="registry.example/app:latest",
            container_image_id="sha256:container-image-id",
        )
        agent = self.make_agent([container])

        discovered = agent.discover_containers()

        self.assertEqual(
            discovered[0]["image"],
            "registry.example/app:v2",
        )


if __name__ == "__main__":
    unittest.main()
