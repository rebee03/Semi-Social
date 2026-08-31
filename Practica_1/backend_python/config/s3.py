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
if aws_access_key and aws_access_key.strip() and not aws_access_key.startswith('your_') and \
   aws_secret_key and aws_secret_key.strip() and not aws_secret_key.startswith('your_'):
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
    bucket = os.getenv('AWS_BUCKET_NAME')
    region = os.getenv('AWS_REGION', 'us-east-1')
    return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"

# Helper to upload file to S3
def upload_to_s3(file_storage, folder):
    filename = file_storage.filename
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'jpg'
    
    # Generate unique filename
    random_str = ''.join(random.choices(string.ascii_lowercase + string.digits, k=9))
    s3_key = f"{folder}/{int(time.time() * 1000)}_{random_str}.{ext}"
    
    s3_client.upload_fileobj(
        file_storage,
        os.getenv('AWS_BUCKET_NAME'),
        s3_key,
        ExtraArgs={
            'ContentType': file_storage.content_type
        }
    )
    return s3_key
