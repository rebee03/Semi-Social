from flask import Blueprint, jsonify, request
from config.db import get_db_connection
from config.s3 import upload_to_s3, get_s3_url

movies_bp = Blueprint('movies', __name__)

# Movies Catalog route
@movies_bp.route('/movies', methods=['GET'])
def get_movies():
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM movies")
            movies = cursor.fetchall()
        
        # Construct full poster URL, mapping for frontend compatibility
        formatted_movies = []
        for movie in movies:
            formatted_movies.append({
                'id': movie['id'],
                'titulo': movie['title'],
                'title': movie['title'],
                'director': movie['director'],
                'anio': movie['release_year'],
                'release_year': movie['release_year'],
                'poster': movie['poster_url'],
                'poster_url': get_s3_url(movie['poster_url']),
                'url_contenido': movie['content_url'],
                'content_url': movie['content_url'],
                'estado': movie['status'],
                'status': movie['status']
            })

        return jsonify(formatted_movies), 200

    except Exception as e:
        print('Error in /movies:', str(e))
        return jsonify({'error': 'Error al obtener las películas', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Create / Upload Movie route
@movies_bp.route('/movies', methods=['POST'])
def create_movie():
    connection = None
    try:
        data = request.json if request.is_json else request.form
        
        title = data.get('title') or data.get('titulo')
        director = data.get('director')
        release_year = data.get('release_year') or data.get('anio')
        content_url = data.get('content_url') or data.get('url_contenido')
        status = data.get('status') or data.get('estado') or 'DISPONIBLE'
        status = status.upper()

        try:
            release_year = int(release_year)
        except (TypeError, ValueError):
            return jsonify({'error': 'release_year debe ser un número válido'}), 400

        if not title or not director or not content_url:
            return jsonify({'error': 'Campos requeridos faltantes: title, director, release_year, content_url'}), 400

        if status not in ['DISPONIBLE', 'PROXIMO_ESTRENO']:
            return jsonify({'error': 'status debe ser DISPONIBLE o PROXIMO_ESTRENO'}), 400

        s3_key = None
        if 'poster' in request.files and request.files['poster'].filename != '':
            file = request.files['poster']
            s3_key = upload_to_s3(file, 'Fotos_Peliculas')
        else:
            poster_base64 = data.get('poster')
            if poster_base64:
                import base64
                import io
                import re
                from werkzeug.datastructures import FileStorage
                
                mimetype = 'image/jpeg'
                ext = 'jpg'
                if ',' in poster_base64:
                    header, base64_str = poster_base64.split(',', 1)
                    match = re.search(r'data:(.*?);base64', header)
                    if match:
                        mimetype = match.group(1)
                        ext = mimetype.split('/')[-1]
                else:
                    base64_str = poster_base64
                    
                image_bytes = base64.b64decode(base64_str)
                file_io = io.BytesIO(image_bytes)
                mock_file = FileStorage(stream=file_io, filename=f"poster.{ext}", content_type=mimetype)
                s3_key = upload_to_s3(mock_file, 'Fotos_Peliculas')
            else:
                return jsonify({'error': 'El poster de la película es obligatorio (debe ser un archivo o string Base64 en el campo "poster")'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            sql = """
                INSERT INTO movies (title, director, release_year, poster_url, content_url, status) 
                VALUES (%s, %s, %s, %s, %s, %s) 
                RETURNING id
            """
            cursor.execute(sql, (title, director, release_year, s3_key, content_url, status))
            connection.commit()
            insert_id = cursor.fetchone()['id']

        return jsonify({
            'message': 'Película agregada exitosamente',
            'movie': {
                'id': insert_id,
                'title': title,
                'director': director,
                'release_year': release_year,
                'poster_url': get_s3_url(s3_key),
                'content_url': content_url,
                'status': status
            }
        }), 201

    except Exception as e:
        print('Error in create_movie:', str(e))
        return jsonify({'error': 'Error al agregar la película', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
