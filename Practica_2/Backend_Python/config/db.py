import os
import psycopg2
from psycopg2.extras import RealDictCursor

def clean_val(val):
    if not val:
        return ''
    return val.strip().strip('"\'')

# Get connection client for PostgreSQL
def get_db_connection():
    return psycopg2.connect(
        host=clean_val(os.getenv('DB_HOST', 'localhost')),
        user=clean_val(os.getenv('DB_USER', 'postgres')),
        password=clean_val(os.getenv('DB_PASSWORD', '')),
        database=clean_val(os.getenv('DB_NAME', 'postgres')),
        port=int(clean_val(os.getenv('DB_PORT', '5432'))),
        sslmode='require',
        cursor_factory=RealDictCursor
    )

def test_db_connection():
    try:
        host = clean_val(os.getenv('DB_HOST', 'localhost'))
        user = clean_val(os.getenv('DB_USER', 'postgres'))
        database = clean_val(os.getenv('DB_NAME', 'postgres'))
        port = int(clean_val(os.getenv('DB_PORT', '5432')))
        print(f"[Database Config] Host: {host}, User: {user}, DB: {database}, Port: {port}", flush=True)

        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT NOW() as current_time;")
        row = cur.fetchone()
        print(f"[Database Connected] PostgreSQL connected successfully! DB Time: {row['current_time']}", flush=True)

        # Ensure schema tables exist
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id BIGSERIAL PRIMARY KEY,
                username VARCHAR(100) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_md5 CHAR(32) NOT NULL,
                profile_photo_url TEXT,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                completed BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_tasks_user
                    FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS files (
                id BIGSERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL,
                filename VARCHAR(255) NOT NULL,
                original_name VARCHAR(255) NOT NULL,
                file_type VARCHAR(100) NOT NULL,
                file_url TEXT NOT NULL,
                file_size BIGINT DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT fk_files_user
                    FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            );
        """)
        conn.commit()
        cur.close()
        conn.close()
        print(f"[Database Schema] Tables verified / created successfully.", flush=True)
    except Exception as e:
        print(f"[Database Auth/Connection Error]: {str(e)}", flush=True)

