import os
import psycopg2
from psycopg2.extras import RealDictCursor

# Get connection pool/client for PostgreSQL
def get_db_connection():
    return psycopg2.connect(
        host=os.getenv('DB_HOST'),
        user=os.getenv('DB_USER'),
        password=os.getenv('DB_PASSWORD'),
        database=os.getenv('DB_NAME'),
        port=int(os.getenv('DB_PORT', 5432)),
        sslmode='require',
        cursor_factory=RealDictCursor
    )
