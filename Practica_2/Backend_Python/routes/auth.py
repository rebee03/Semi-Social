import re
import hashlib
import base64
import io
from flask import Blueprint, request, jsonify
from werkzeug.datastructures import FileStorage
from config.db import get_db_connection
from config.s3 import upload_to_s3, get_s3_url

auth_bp = Blueprint('auth', __name__)

# Utility: Hash password to MD5
def md5_hash(text):
    return hashlib.md5(text.encode('utf-8')).hexdigest()

# Helper to extract userId from headers, query parameters, or body
def get_user_id():
    user_id = request.headers.get('x-user-id')
    if user_id:
        return user_id
    user_id = request.args.get('userId')
    if user_id:
        return user_id
    if request.is_json and request.json:
        user_id = request.json.get('userId')
        if user_id:
            return user_id
    return request.form.get('userId')

# 1. Register User
@auth_bp.route('/register', methods=['POST'])
def register():
    connection = None
    try:
        data = request.json if request.is_json else request.form
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        confirm_password = data.get('confirmPassword')

        # Validations
        if not username or not email or not password or not confirm_password:
            return jsonify({'error': 'Todos los campos son requeridos (username, email, password, confirmPassword)'}), 400

        if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
            return jsonify({'error': 'Formato de correo electrónico no válido'}), 400

        if password != confirm_password:
            return jsonify({'error': 'Las contraseñas no coinciden'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check unique username
            cursor.execute("SELECT id FROM users WHERE username = %s", (username,))
            if cursor.fetchone():
                return jsonify({'error': 'El nombre de usuario ya está en uso'}), 400

            # Check unique email
            cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
            if cursor.fetchone():
                return jsonify({'error': 'El correo electrónico ya está registrado'}), 400

            # Upload photo to S3
            s3_key = 'Fotos_Perfil/default_avatar.png'
            if 'foto_perfil' in request.files and request.files['foto_perfil'].filename != '':
                file = request.files['foto_perfil']
                s3_key = upload_to_s3(file, 'Fotos_Perfil')
            elif data.get('foto_perfil'):
                foto_base64 = data.get('foto_perfil')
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
                mock_file = FileStorage(stream=file_io, filename=f"profile.{ext}", content_type=mimetype)
                s3_key = upload_to_s3(mock_file, 'Fotos_Perfil')

            # Hash password to MD5
            hashed_password = md5_hash(password)

            # Insert into database
            sql = "INSERT INTO users (username, email, password_md5, profile_photo_url) VALUES (%s, %s, %s, %s) RETURNING id, created_at"
            cursor.execute(sql, (username, email, hashed_password, s3_key))
            connection.commit()
            row = cursor.fetchone()
            insert_id = row['id']
            created_at = row['created_at']

        return jsonify({
            'message': 'Usuario registrado exitosamente',
            'user': {
                'id': insert_id,
                'username': username,
                'email': email,
                'profile_photo_url': s3_key,
                'profile_photo_url_full': get_s3_url(s3_key),
                'created_at': created_at
            }
        }), 201

    except Exception as e:
        print(f"Error in register: {e}")
        return jsonify({'error': 'Error interno del servidor', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 2. Login User
@auth_bp.route('/login', methods=['POST'])
def login():
    connection = None
    try:
        data = request.json if request.is_json else request.form
        username = data.get('username')
        email = data.get('email')
        username_or_email = data.get('username_or_email')
        password = data.get('password')

        identifier = username or email or username_or_email

        if not identifier or not password:
            return jsonify({'error': 'Nombre de usuario/correo y contraseña son requeridos'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE username = %s OR email = %s", (identifier, identifier))
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'Credenciales incorrectas'}), 401

        # Check MD5 password
        if user['password_md5'] != md5_hash(password):
            return jsonify({'error': 'Credenciales incorrectas'}), 401

        return jsonify({
            'message': 'Login exitoso',
            'user': {
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'profile_photo_url': user['profile_photo_url'],
                'profile_photo_url_full': get_s3_url(user['profile_photo_url'])
            }
        }), 200

    except Exception as e:
        print(f"Error in login: {e}")
        return jsonify({'error': 'Error interno del servidor', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 3. Get User Profile
@auth_bp.route('/profile', methods=['GET'])
def get_profile():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId en headers, query o body)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, username, email, profile_photo_url, created_at, updated_at FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'Usuario no encontrado'}), 404

        return jsonify({
            'id': user['id'],
            'username': user['username'],
            'email': user['email'],
            'profile_photo_url': user['profile_photo_url'],
            'profile_photo_url_full': get_s3_url(user['profile_photo_url']),
            'created_at': user['created_at'],
            'updated_at': user['updated_at']
        }), 200

    except Exception as e:
        print(f"Error in get_profile: {e}")
        return jsonify({'error': 'Error al obtener el perfil', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 4. Update User Profile
@auth_bp.route('/profile', methods=['PUT'])
def update_profile():
    connection = None
    try:
        user_id = get_user_id()
        data = request.json if request.is_json else request.form
        username = data.get('username')
        current_password = data.get('current_password')
        new_password = data.get('new_password')

        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()

            if not user:
                return jsonify({'error': 'Usuario no encontrado'}), 404

            # Check uniqueness if username changed
            if username and username != user['username']:
                cursor.execute("SELECT id FROM users WHERE username = %s AND id != %s", (username, user_id))
                if cursor.fetchone():
                    return jsonify({'error': 'El nombre de usuario ya está en uso'}), 400

            password_to_save = user['password_md5']
            if new_password:
                if not current_password:
                    return jsonify({'error': 'Se requiere la contraseña actual para cambiar la contraseña'}), 400
                if user['password_md5'] != md5_hash(current_password):
                    return jsonify({'error': 'La contraseña actual es incorrecta'}), 401
                password_to_save = md5_hash(new_password)

            s3_key = user['profile_photo_url']
            if 'foto_perfil' in request.files and request.files['foto_perfil'].filename != '':
                file = request.files['foto_perfil']
                s3_key = upload_to_s3(file, 'Fotos_Perfil')
            elif data.get('foto_perfil'):
                foto_base64 = data.get('foto_perfil')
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
                mock_file = FileStorage(stream=file_io, filename=f"profile.{ext}", content_type=mimetype)
                s3_key = upload_to_s3(mock_file, 'Fotos_Perfil')

            updated_username = username or user['username']

            cursor.execute(
                "UPDATE users SET username = %s, password_md5 = %s, profile_photo_url = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (updated_username, password_to_save, s3_key, user_id)
            )
            connection.commit()

        return jsonify({
            'message': 'Perfil actualizado exitosamente',
            'user': {
                'id': user['id'],
                'username': updated_username,
                'email': user['email'],
                'profile_photo_url': s3_key,
                'profile_photo_url_full': get_s3_url(s3_key)
            }
        }), 200

    except Exception as e:
        print(f"Error in update_profile: {e}")
        return jsonify({'error': 'Error al actualizar el perfil', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
