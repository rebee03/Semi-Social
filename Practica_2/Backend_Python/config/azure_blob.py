import os
import re
import time
from azure.storage.blob import BlobServiceClient, ContentSettings

def clean_val(val):
    if not val:
        return ''
    return val.strip().strip('"\'')

connection_string = clean_val(os.getenv('AZURE_STORAGE_CONNECTION_STRING'))
container_name = clean_val(os.getenv('AZURE_STORAGE_CONTAINER_NAME')) or 'practica2semi1b1s2026archivosg12'

blob_service_client = None
container_client = None

if connection_string:
    try:
        blob_service_client = BlobServiceClient.from_connection_string(connection_string)
        container_client = blob_service_client.get_container_client(container_name)
        print(f"[Azure Blob] Initialized container client for: {container_name}", flush=True)
    except Exception as e:
        print(f"[Azure Blob Init Error]: {str(e)}", flush=True)
else:
    print(f"[Azure Blob] AZURE_STORAGE_CONNECTION_STRING not set. Using fallback mode.", flush=True)

def upload_to_azure_blob(file_stream_or_bytes, original_filename, content_type='application/octet-stream', folder='uploads'):
    if container_client:
        try:
            sanitized_name = re.sub(r'[^a-zA-Z0-9._-]', '_', original_filename)
            blob_name = f"{folder}/{int(time.time() * 1000)}_{sanitized_name}"
            blob_client = container_client.get_blob_client(blob_name)

            content_settings = ContentSettings(content_type=content_type)
            blob_client.upload_blob(file_stream_or_bytes, overwrite=True, content_settings=content_settings)

            print(f"[Azure Blob Uploaded]: {blob_client.url}", flush=True)
            return blob_client.url
        except Exception as e:
            print(f"[Azure Blob Upload Error]: {str(e)}", flush=True)
            raise e

    return original_filename

def delete_from_azure_blob(blob_url_or_name):
    if not container_client or not blob_url_or_name:
        return False
    try:
        blob_name = blob_url_or_name
        if '.blob.core.windows.net/' in blob_url_or_name:
            parts = blob_url_or_name.split('.blob.core.windows.net/')[1].split('/')
            parts.pop(0)  # remove container name
            blob_name = '/'.join(parts)
        blob_client = container_client.get_blob_client(blob_name)
        blob_client.delete_blob()
        print(f"[Azure Blob Deleted]: {blob_name}", flush=True)
        return True
    except Exception as e:
        print(f"[Azure Blob Delete Error]: {str(e)}", flush=True)
        return False
