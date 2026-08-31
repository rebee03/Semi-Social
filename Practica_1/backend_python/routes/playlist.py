from flask import Blueprint, request, jsonify
from config.db import get_db_connection
from config.s3 import get_s3_url

playlist_bp = Blueprint('playlist', __name__)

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

# Get User Playlist route
@playlist_bp.route('/playlist', methods=['GET'])
def get_playlist():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            sql = """
                SELECT m.*, p.added_at 
                FROM playlist p 
                JOIN movies m ON p.movie_id = m.id 
                WHERE p.user_id = %s 
                ORDER BY p.added_at DESC
            """
            cursor.execute(sql, (user_id,))
            playlist = cursor.fetchall()

        formatted_playlist = []
        for movie in playlist:
            movie_copy = {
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
            }
            if movie.get('added_at'):
                movie_copy['added_at'] = movie['added_at'].isoformat()
            formatted_playlist.append(movie_copy)

        return jsonify(formatted_playlist), 200

    except Exception as e:
        print('Error in GET /playlist:', str(e))
        return jsonify({'error': 'Error al obtener la lista de reproducción', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Add Movie to Playlist route
@playlist_bp.route('/playlist', methods=['POST'])
def add_to_playlist():
    connection = None
    try:
        data = request.json if request.is_json else request.form
        user_id = get_user_id()
        movie_id = data.get('movieId')

        if not user_id or not movie_id:
            return jsonify({'error': 'Se requieren userId y movieId'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT id, status FROM movies WHERE id = %s", (movie_id,))
            movie = cursor.fetchone()

            if not movie:
                return jsonify({'error': 'Película no encontrada'}), 404

            if movie['status'].upper() != 'DISPONIBLE':
                return jsonify({'error': 'No se puede agregar a la lista de reproducción una película en estado "PROXIMO_ESTRENO"'}), 400

            cursor.execute("SELECT user_id FROM playlist WHERE user_id = %s AND movie_id = %s", (user_id, movie_id))
            existing = cursor.fetchone()
            if existing:
                return jsonify({'error': 'La película ya está en tu lista de reproducción'}), 400

            cursor.execute("INSERT INTO playlist (user_id, movie_id) VALUES (%s, %s)", (user_id, movie_id))
            connection.commit()

        return jsonify({'message': 'Película agregada exitosamente a la lista de reproducción'}), 201

    except Exception as e:
        print('Error in POST /playlist:', str(e))
        return jsonify({'error': 'Error al agregar la película a la lista de reproducción', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# Remove Movie from Playlist route
@playlist_bp.route('/playlist', methods=['DELETE'])
def remove_from_playlist():
    connection = None
    try:
        user_id = get_user_id()
        
        movie_id = request.args.get('movieId')
        if not movie_id:
            data = request.json if request.is_json else request.form
            movie_id = data.get('movieId')

        if not user_id or not movie_id:
            return jsonify({'error': 'Se requieren userId y movieId'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM playlist WHERE user_id = %s AND movie_id = %s", (user_id, movie_id))
            affected_rows = cursor.rowcount
            connection.commit()

        if affected_rows == 0:
            return jsonify({'error': 'La película no se encontraba en la lista de reproducción'}), 404

        return jsonify({'message': 'Película eliminada exitosamente de la lista de reproducción'}), 200

    except Exception as e:
        print('Error in DELETE /playlist:', str(e))
        return jsonify({'error': 'Error al eliminar la película de la lista de reproducción', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
