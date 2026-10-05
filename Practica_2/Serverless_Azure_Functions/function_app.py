import logging
import os
import time
import re
import azure.functions as func
from azure.storage.blob import BlobServiceClient, ContentSettings

app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)

# 1. Función para Cargar Imágenes
@app.route(route="upload-image", methods=["POST", "OPTIONS"])
def upload_image(req: func.HttpRequest) -> func.HttpResponse:
    if req.method == "OPTIONS":
        return func.HttpResponse(
            status_code=200,
            headers={
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "*"
            }
        )
    logging.info("Procesando subida de imagen en Azure Function...")
    try:
        connection_string = os.environ.get("AZURE_STORAGE_CONNECTION_STRING")
        container_name = os.environ.get("AZURE_STORAGE_CONTAINER_NAME", "practica2semi1b1s2026archivosg12")

        if not connection_string:
            return func.HttpResponse(
                '{"error": "AZURE_STORAGE_CONNECTION_STRING no está configurada"}',
                status_code=500,
                headers={"Access-Control-Allow-Origin": "*"},
                mimetype="application/json"
            )

        file_bytes = None
        filename = f"image_{int(time.time() * 1000)}.jpg"
        content_type = "image/jpeg"

        if req.files and "file" in req.files:
            uploaded_file = req.files["file"]
            file_bytes = uploaded_file.read()
            filename = uploaded_file.filename
            content_type = uploaded_file.content_type or "image/jpeg"
        else:
            file_bytes = req.get_body()

        if not file_bytes:
            return func.HttpResponse(
                '{"error": "No se envió ninguna imagen"}',
                status_code=400,
                headers={"Access-Control-Allow-Origin": "*"},
                mimetype="application/json"
            )

        sanitized_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        blob_name = f"images/{int(time.time() * 1000)}_{sanitized_name}"

        blob_service_client = BlobServiceClient.from_connection_string(connection_string)
        container_client = blob_service_client.get_container_client(container_name)
        blob_client = container_client.get_blob_client(blob_name)

        blob_client.upload_blob(
            file_bytes,
            overwrite=True,
            content_settings=ContentSettings(content_type=content_type)
        )

        return func.HttpResponse(
            f'{{"message": "Imagen subida exitosamente", "url": "{blob_client.url}", "filename": "{filename}", "file_type": "{content_type}", "file_size": {len(file_bytes)}}}',
            status_code=201,
            headers={"Access-Control-Allow-Origin": "*"},
            mimetype="application/json"
        )

    except Exception as e:
        logging.error(f"Error al subir imagen: {str(e)}")
        return func.HttpResponse(
            f'{{"error": "Error interno", "details": "{str(e)}"}}',
            status_code=500,
            headers={"Access-Control-Allow-Origin": "*"},
            mimetype="application/json"
        )

# 2. Función para Cargar Archivos de Texto
@app.route(route="upload-text", methods=["POST", "OPTIONS"])
def upload_text(req: func.HttpRequest) -> func.HttpResponse:
    if req.method == "OPTIONS":
        return func.HttpResponse(
            status_code=200,
            headers={
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "*"
            }
        )
    logging.info("Procesando subida de archivo de texto en Azure Function...")
    try:
        connection_string = os.environ.get("AZURE_STORAGE_CONNECTION_STRING")
        container_name = os.environ.get("AZURE_STORAGE_CONTAINER_NAME", "practica2semi1b1s2026archivosg12")

        if not connection_string:
            return func.HttpResponse(
                '{"error": "AZURE_STORAGE_CONNECTION_STRING no está configurada"}',
                status_code=500,
                headers={"Access-Control-Allow-Origin": "*"},
                mimetype="application/json"
            )

        file_bytes = None
        filename = f"document_{int(time.time() * 1000)}.txt"
        content_type = "text/plain"

        if req.files and "file" in req.files:
            uploaded_file = req.files["file"]
            file_bytes = uploaded_file.read()
            filename = uploaded_file.filename
            content_type = uploaded_file.content_type or "text/plain"
        else:
            try:
                req_json = req.get_json()
                filename = req_json.get("filename", filename)
                content = req_json.get("content", "")
                file_bytes = content.encode("utf-8")
            except ValueError:
                file_bytes = req.get_body()

        if not file_bytes:
            return func.HttpResponse(
                '{"error": "No se envió contenido de texto"}',
                status_code=400,
                headers={"Access-Control-Allow-Origin": "*"},
                mimetype="application/json"
            )

        sanitized_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename)
        blob_name = f"documents/{int(time.time() * 1000)}_{sanitized_name}"

        blob_service_client = BlobServiceClient.from_connection_string(connection_string)
        container_client = blob_service_client.get_container_client(container_name)
        blob_client = container_client.get_blob_client(blob_name)

        blob_client.upload_blob(
            file_bytes,
            overwrite=True,
            content_settings=ContentSettings(content_type=content_type)
        )

        return func.HttpResponse(
            f'{{"message": "Documento subido exitosamente", "url": "{blob_client.url}", "filename": "{filename}", "file_type": "{content_type}", "file_size": {len(file_bytes)}}}',
            status_code=201,
            headers={"Access-Control-Allow-Origin": "*"},
            mimetype="application/json"
        )

    except Exception as e:
        logging.error(f"Error al subir documento: {str(e)}")
        return func.HttpResponse(
            f'{{"error": "Error interno", "details": "{str(e)}"}}',
            status_code=500,
            headers={"Access-Control-Allow-Origin": "*"},
            mimetype="application/json"
        )
