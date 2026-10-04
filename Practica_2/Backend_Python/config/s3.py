import os
import time
import random
import string
import boto3

# AWS S3 Client Configuration
session_token = os.getenv('AWS_SESSION_TOKEN')
s3_client_args = {
    'region_name': os.getenv('AWS_REGION', 'us-east-1')
}

aws_access_key = os.getenv('AWS_ACCESS_KEY_ID')
aws_secret_key = os.getenv('AWS_SECRET_ACCESS_KEY')

# Only pass credentials if they are provided and are not placeholders
if (
    aws_access_key and aws_access_key.strip() and not aws_access_key.startswith('your_') and
    aws_secret_key and aws_secret_key.strip() and not aws_secret_key.startswith('your_')
):
    s3_client_args['aws_access_key_id'] = aws_access_key
    s3_client_args['aws_secret_access_key'] = aws_secret_key
    if session_token and session_token.strip() and not session_token.startswith('your_'):
        s3_client_args['aws_session_token'] = session_token

s3_client = boto3.client('s3', **s3_client_args)

# Helper to get full S3 URL
def get_s3_url(key):
    if not key:
        return None
    if key.startswith('http://') or key.startswith('https://'):
        return key
    bucket = os.getenv('AWS_BUCKET_NAME', 'practica2semi1b1s2026archivosg12')
    region = os.getenv('AWS_REGION', 'us-east-1')
    return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"

# Helper to upload FileStorage object to S3
def upload_to_s3(file_storage, folder):
    filename = file_storage.filename or 'file.dat'
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'dat'
    
    # Generate unique key
    random_str = ''.join(random.choices(string.ascii_lowercase + string.digits, k=9))
    s3_key = f"{folder}/{int(time.time() * 1000)}_{random_str}.{ext}"

    if not os.getenv('AWS_ACCESS_KEY_ID') or os.getenv('AWS_ACCESS_KEY_ID').startswith('your_'):
        print(f"[S3 Warning] AWS credentials not set. Using local mock key: {s3_key}")
        return s3_key
    
    content_type = file_storage.content_type or 'application/octet-stream'
    
    try:
        s3_client.upload_fileobj(
            file_storage,
            os.getenv('AWS_BUCKET_NAME', 'practica2semi1b1s2026archivosg12'),
            s3_key,
            ExtraArgs={
                'ContentType': content_type
            }
        )
    except Exception as e:
        print(f"[S3 Warning] Could not upload to S3 ({e}). Fallback to mock key.")
    return s3_key

# Helper to upload raw bytes/stream to S3
def upload_bytes_to_s3(bytes_data, filename, content_type, folder):
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'dat'
    random_str = ''.join(random.choices(string.ascii_lowercase + string.digits, k=9))
    s3_key = f"{folder}/{int(time.time() * 1000)}_{random_str}.{ext}"

    if not os.getenv('AWS_ACCESS_KEY_ID') or os.getenv('AWS_ACCESS_KEY_ID').startswith('your_'):
        print(f"[S3 Warning] AWS credentials not set. Using local mock key: {s3_key}")
        return s3_key
    
    try:
        s3_client.put_object(
            Bucket=os.getenv('AWS_BUCKET_NAME', 'practica2semi1b1s2026archivosg12'),
            Key=s3_key,
            Body=bytes_data,
            ContentType=content_type or 'application/octet-stream'
        )
    except Exception as e:
        print(f"[S3 Warning] Could not upload to S3 ({e}). Fallback to mock key.")
    return s3_key

# Helper to delete object from S3
def delete_from_s3(key):
    if not key or key.startswith('http://') or key.startswith('https://'):
        return
    try:
        s3_client.delete_object(
            Bucket=os.getenv('AWS_BUCKET_NAME'),
            Key=key
        )
    except Exception as e:
        print(f"Error deleting {key} from S3: {e}")
