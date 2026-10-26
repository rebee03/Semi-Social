from typing import Protocol

from app.errors import AppError


class ImageLabelGateway(Protocol):
    async def detect_labels(self, image_key: str) -> list[str]: ...


class PendingImageLabelGateway:
    async def detect_labels(self, _image_key: str) -> list[str]:
        raise AppError(
            501,
            "El etiquetado con Rekognition esta pendiente del Integrante 3",
            "REKOGNITION_NOT_CONFIGURED",
        )


def get_image_label_gateway() -> ImageLabelGateway:
    return PendingImageLabelGateway()
