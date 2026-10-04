from flask import Blueprint, request, jsonify
from config.db import get_db_connection
from routes.auth import get_user_id
from config.azure_blob import upload_to_azure_blob, delete_from_azure_blob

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

        return jsonify(files), 200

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

        return jsonify(dict(file_record)), 200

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

        result = dict(file_record)
        result['view_url'] = file_record['file_url']

        return jsonify(result), 200

    except Exception as e:
        print(f"Error in get_file_content: {e}")
        return jsonify({'error': 'Error al visualizar el archivo', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 4. Upload file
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
        original_name = ''
        file_type = ''
        file_size = 0
        file_url = ''

        if 'file' in request.files and request.files['file'].filename != '':
            file = request.files['file']
            original_name = file.filename
            file_type = file.content_type or 'application/octet-stream'
            file_bytes = file.read()
            file_size = len(file_bytes)

            file_url = upload_to_azure_blob(
                file_bytes,
                original_name,
                file_type,
                f'files/user_{user_id}'
            )
        else:
            original_name = data.get('filename') or data.get('original_name') or 'document.txt'
            file_type = data.get('file_type') or 'text/plain'
            file_content = data.get('file_content') or data.get('file_base64') or ''
            file_bytes = file_content.encode('utf-8')
            file_size = int(data.get('file_size') or len(file_bytes))

            if file_content:
                file_url = upload_to_azure_blob(
                    file_bytes,
                    original_name,
                    file_type,
                    f'files/user_{user_id}'
                )
            else:
                file_url = data.get('file_url') or original_name

        filename = original_name

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO files (user_id, filename, original_name, file_type, file_url, file_size) VALUES (%s, %s, %s, %s, %s, %s) RETURNING *",
                (user_id, filename, original_name, file_type, file_url, file_size)
            )
            connection.commit()
            saved_file = cursor.fetchone()

        return jsonify({
            'message': 'Archivo cargado exitosamente',
            'file': dict(saved_file)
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
            file_row = cursor.fetchone()

            if not file_row:
                return jsonify({'error': 'Archivo no encontrado'}), 404

            file_url = file_row['file_url']

            cursor.execute("DELETE FROM files WHERE id = %s AND user_id = %s RETURNING id", (file_id, user_id))
            deleted = cursor.fetchone()
            connection.commit()

        # Delete from Azure Blob Storage
        delete_from_azure_blob(file_url)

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

