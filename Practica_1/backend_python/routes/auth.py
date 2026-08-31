import re
import hashlib
from flask import Blueprint, request, jsonify
from config.db import get_db_connection
from config.s3 import upload_to_s3, get_s3_url

auth_bp = Blueprint('auth', __name__)

# Utility: Hash password to MD5
def md5_hash(text):
    return hashlib.md5(text.encode('utf-8')).hexdigest()

# Helper to extract userId
def get_user_id():
    user_id = request.headers.get('x-user-id')
    if user_id:
        return user_id
    user_id = request.args.get('userId')
    if user_id:
        return user_id
    if request.is_json:
        user_id = request.json.get('userId')
        if user_id:
            return user_id
    return request.form.get('userId')

# Register route
@auth_bp.route('/register', methods=['POST'])
def register():
    connection = None
    try:
        # Support JSON or form-data
        data = request.json if request.is_json else request.form
        email = data.get('email')
        nombre = data.get('nombre')
        password = data.get('password')
        confirm_password = data.get('confirmPassword')
        
        # Validations
        if not email or not nombre or not password or not confirm_password:
            return jsonify({'error': 'Todos los campos son requeridos'}), 400
            
        if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
            return jsonify({'error': 'Formato de correo electrónico no válido'}), 400

        if password != confirm_password:
            return jsonify({'error': 'Las contraseñas no coinciden'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check unique email
            cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
            existing = cursor.fetchone()
            if existing:
                return jsonify({'error': 'El correo electrónico ya está registrado'}), 400

            # Upload photo (either file or Base64 string)
            s3_key = None
            if 'foto_perfil' in request.files and request.files['foto_perfil'].filename != '':
                file = request.files['foto_perfil']
                s3_key = upload_to_s3(file, 'Fotos_Perfil')
            else:
                foto_base64 = data.get('foto_perfil')
                if foto_base64:
                    import base64
                    import io
                    from werkzeug.datastructures import FileStorage
                    
                    mimetype = 'image/jpeg'
                    ext = 'jpg'
                    if ',' in foto_base64:
                        header, base64_str = foto_base64.split(',', 1)
                        match = re.search(r'data:(.*?);base64', header)
                        if match:
                            mimetype = match.group(1)
                            ext = mimetype.split('/')[-1]
                    else:
                        base64_str = foto_base64
                        
                    image_bytes = base64.b64decode(base64_str)
                    file_io = io.BytesIO(image_bytes)
                    mock_file = FileStorage(stream=file_io, filename=f"upload.{ext}", content_type=mimetype)
                    s3_key = upload_to_s3(mock_file, 'Fotos_Perfil')
                else:
                    return jsonify({'error': 'La foto de perfil es obligatoria (debe ser un archivo o string Base64)'}), 400

            # Hash password to MD5
            hashed_password = md5_hash(password)

            # Insert into DB
            sql = "INSERT INTO users (email, name, password_md5, profile_photo_url) VALUES (%s, %s, %s, %s) RETURNING id"
            cursor.execute(sql, (email, nombre, hashed_password, s3_key))
            connection.commit()
            insert_id = cursor.fetchone()['id']

        return jsonify({
            'message': 'Usuario registrado exitosamente',
            'user': {
                'id': insert_id,
                'email': email,
                'name': nombre,
                'profile_photo_url': s3_key,
                'profile_photo_url_full': get_s3_url(s3_key)
            }
        }), 201

    except Exception as e:
        print('Error in /register:', str(e))
        return jsonify({'error': 'Error interno del servidor', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Login route
@auth_bp.route('/login', methods=['POST'])
def login():
    connection = None
    try:
        data = request.json if request.is_json else request.form
        email = data.get('email')
        password = data.get('password')

        if not email or not password:
            return jsonify({'error': 'Correo y contraseña son requeridos'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'Credenciales incorrectas'}), 401

        hashed_password = md5_hash(password)
        if user['password_md5'] != hashed_password:
            return jsonify({'error': 'Credenciales incorrectas'}), 401

        return jsonify({
            'message': 'Login exitoso',
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user['name'],
                'profile_photo_url': user['profile_photo_url'],
                'profile_photo_url_full': get_s3_url(user['profile_photo_url'])
            }
        }), 200

    except Exception as e:
        print('Error in /login:', str(e))
        return jsonify({'error': 'Error interno del servidor', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Get User Profile route
@auth_bp.route('/profile', methods=['GET'])
def get_profile():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, email, name, profile_photo_url FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'Usuario no encontrado'}), 404

        return jsonify({
            'id': user['id'],
            'email': user['email'],
            'name': user['name'],
            'nombre': user['name'], # compatibility
            'profile_photo_url': user['profile_photo_url'],
            'profile_photo_url_full': get_s3_url(user['profile_photo_url'])
        }), 200

    except Exception as e:
        print('Error in GET /profile:', str(e))
        return jsonify({'error': 'Error al obtener el perfil', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Update User Profile route
@auth_bp.route('/profile', methods=['PUT'])
def update_profile():
    connection = None
    try:
        user_id = get_user_id()
        data = request.json if request.is_json else request.form
        nombre = data.get('nombre')
        name = data.get('name')
        password = data.get('password')

        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400
        if not password:
            return jsonify({'error': 'Se requiere la contraseña actual para guardar los cambios'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()

            if not user:
                return jsonify({'error': 'Usuario no encontrado'}), 404

            hashed_current_password = md5_hash(password)
            if user['password_md5'] != hashed_current_password:
                return jsonify({'error': 'Contraseña actual incorrecta. No se pueden guardar los cambios.'}), 401

            s3_key = user['profile_photo_url']
            if 'foto_perfil' in request.files and request.files['foto_perfil'].filename != '':
                file = request.files['foto_perfil']
                s3_key = upload_to_s3(file, 'Fotos_Perfil')
            else:
                foto_base64 = data.get('foto_perfil')
                if foto_base64:
                    import base64
                    import io
                    from werkzeug.datastructures import FileStorage
                    
                    mimetype = 'image/jpeg'
                    ext = 'jpg'
                    if ',' in foto_base64:
                        header, base64_str = foto_base64.split(',', 1)
                        match = re.search(r'data:(.*?);base64', header)
                        if match:
                            mimetype = match.group(1)
                            ext = mimetype.split('/')[-1]
                    else:
                        base64_str = foto_base64
                        
                    image_bytes = base64.b64decode(base64_str)
                    file_io = io.BytesIO(image_bytes)
                    mock_file = FileStorage(stream=file_io, filename=f"upload.{ext}", content_type=mimetype)
                    s3_key = upload_to_s3(mock_file, 'Fotos_Perfil')

            updated_nombre = name if name else (nombre if nombre else user['name'])

            cursor.execute(
                "UPDATE users SET name = %s, profile_photo_url = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (updated_nombre, s3_key, user_id)
            )
            connection.commit()

        return jsonify({
            'message': 'Perfil actualizado exitosamente',
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': updated_nombre,
                'nombre': updated_nombre, # compatibility
                'profile_photo_url': s3_key,
                'profile_photo_url_full': get_s3_url(s3_key)
            }
        }), 200

    except Exception as e:
        print('Error in PUT /profile:', str(e))
        return jsonify({'error': 'Error al actualizar el perfil', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
