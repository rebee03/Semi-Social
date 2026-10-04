import base64
import io
import re
from flask import Blueprint, request, jsonify
from werkzeug.datastructures import FileStorage
from config.db import get_db_connection
from config.s3 import upload_to_s3, upload_bytes_to_s3, get_s3_url, delete_from_s3
from routes.auth import get_user_id

files_bp = Blueprint('files', __name__, url_prefix='/files')

# 1. Get all files for user
@files_bp.route('', methods=['GET'])
@files_bp.route('/', methods=['GET'])
def get_files():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user_id,)
            )
            files = cursor.fetchall()

        formatted_files = []
        for f in files:
            item = dict(f)
            item['file_url_full'] = get_s3_url(item['file_url'])
            formatted_files.append(item)

        return jsonify(formatted_files), 200

    except Exception as e:
        print(f"Error in get_files: {e}")
        return jsonify({'error': 'Error al obtener los archivos', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 2. Get file by ID
@files_bp.route('/<int:file_id>', methods=['GET'])
def get_file_by_id(file_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE id = %s AND user_id = %s",
                (file_id, user_id)
            )
            file_record = cursor.fetchone()

        if not file_record:
            return jsonify({'error': 'Archivo no encontrado'}), 404

        result = dict(file_record)
        result['file_url_full'] = get_s3_url(result['file_url'])

        return jsonify(result), 200

    except Exception as e:
        print(f"Error in get_file_by_id: {e}")
        return jsonify({'error': 'Error al obtener el archivo', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 3. View file details / content URL
@files_bp.route('/<int:file_id>/content', methods=['GET'])
def get_file_content(file_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id, user_id, filename, original_name, file_type, file_url, file_size, created_at FROM files WHERE id = %s AND user_id = %s",
                (file_id, user_id)
            )
            file_record = cursor.fetchone()

        if not file_record:
            return jsonify({'error': 'Archivo no encontrado'}), 404

        full_url = get_s3_url(file_record['file_url'])
        result = dict(file_record)
        result['file_url_full'] = full_url
        result['view_url'] = full_url

        return jsonify(result), 200

    except Exception as e:
        print(f"Error in get_file_content: {e}")
        return jsonify({'error': 'Error al visualizar el archivo', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 4. Upload file (supports multipart or base64 / text)
@files_bp.route('', methods=['POST'])
@files_bp.route('/', methods=['POST'])
@files_bp.route('/upload', methods=['POST'])
def upload_file():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        data = request.json if request.is_json and request.json else request.form
        s3_key = None
        original_name = ''
        file_type = ''
        file_size = 0

        if 'file' in request.files and request.files['file'].filename != '':
            file = request.files['file']
            original_name = file.filename
            file_type = file.content_type or 'application/octet-stream'
            
            # Read size
            file.seek(0, 2)
            file_size = file.tell()
            file.seek(0)
            
            s3_key = upload_to_s3(file, 'Archivos')

        elif data.get('file_base64') or data.get('file') or data.get('file_content'):
            raw_content = data.get('file_base64') or data.get('file') or data.get('file_content')
            original_name = data.get('filename') or data.get('original_name') or 'document.txt'
            file_type = data.get('file_type') or data.get('mimetype') or 'text/plain'

            if isinstance(raw_content, str) and raw_content.startswith('data:'):
                matches = re.match(r'^data:([A-Za-z-+/]+);base64,(.+)$', raw_content)
                if matches:
                    file_type = matches.group(1)
                    raw_bytes = base64.b64decode(matches.group(2))
                else:
                    raw_bytes = raw_content.encode('utf-8')
            elif isinstance(raw_content, str) and data.get('is_base64'):
                raw_bytes = base64.b64decode(raw_content)
            elif isinstance(raw_content, str):
                raw_bytes = raw_content.encode('utf-8')
            else:
                raw_bytes = bytes(raw_content)

            file_size = len(raw_bytes)
            s3_key = upload_bytes_to_s3(raw_bytes, original_name, file_type, 'Archivos')

        else:
            return jsonify({'error': 'Debe proporcionar un archivo (multipart) o contenido en Base64/Texto'}), 400

        filename = original_name

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO files (user_id, filename, original_name, file_type, file_url, file_size) VALUES (%s, %s, %s, %s, %s, %s) RETURNING *",
                (user_id, filename, original_name, file_type, s3_key, file_size)
            )
            connection.commit()
            saved_file = cursor.fetchone()

        result = dict(saved_file)
        result['file_url_full'] = get_s3_url(result['file_url'])

        return jsonify({
            'message': 'Archivo cargado exitosamente',
            'file': result
        }), 201

    except Exception as e:
        print(f"Error in upload_file: {e}")
        return jsonify({'error': 'Error al cargar el archivo', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 5. Delete file
@files_bp.route('/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT file_url FROM files WHERE id = %s AND user_id = %s", (file_id, user_id))
            file_record = cursor.fetchone()

            if not file_record:
                return jsonify({'error': 'Archivo no encontrado'}), 404

            file_key = file_record['file_url']
            cursor.execute("DELETE FROM files WHERE id = %s AND user_id = %s", (file_id, user_id))
            connection.commit()

        if file_key:
            delete_from_s3(file_key)

        return jsonify({
            'message': 'Archivo eliminado exitosamente',
            'id': file_id
        }), 200

    except Exception as e:
        print(f"Error in delete_file: {e}")
        return jsonify({'error': 'Error al eliminar el archivo', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
