from flask import Blueprint, request, jsonify
from config.db import get_db_connection
from routes.auth import get_user_id

tasks_bp = Blueprint('tasks', __name__, url_prefix='/tasks')

# 1. Get all tasks for user
@tasks_bp.route('', methods=['GET'])
@tasks_bp.route('/', methods=['GET'])
def get_tasks():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        completed = request.args.get('completed')

        connection = get_db_connection()
        with connection.cursor() as cursor:
            if completed is not None:
                is_completed = completed.lower() in ('true', '1')
                cursor.execute(
                    "SELECT * FROM tasks WHERE user_id = %s AND completed = %s ORDER BY created_at DESC, id DESC",
                    (user_id, is_completed)
                )
            else:
                cursor.execute(
                    "SELECT * FROM tasks WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                    (user_id,)
                )
            tasks = cursor.fetchall()

        return jsonify(tasks), 200

    except Exception as e:
        print(f"Error in get_tasks: {e}")
        return jsonify({'error': 'Error al obtener las tareas', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 2. Get task by ID
@tasks_bp.route('/<int:task_id>', methods=['GET'])
def get_task_by_id(task_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM tasks WHERE id = %s AND user_id = %s", (task_id, user_id))
            task = cursor.fetchone()

        if not task:
            return jsonify({'error': 'Tarea no encontrada o no pertenece al usuario'}), 404

        return jsonify(task), 200

    except Exception as e:
        print(f"Error in get_task_by_id: {e}")
        return jsonify({'error': 'Error al obtener la tarea', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 3. Create task
@tasks_bp.route('', methods=['POST'])
@tasks_bp.route('/', methods=['POST'])
def create_task():
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        data = request.json if request.is_json else request.form
        title = data.get('title')
        description = data.get('description', '')
        completed = data.get('completed', False)
        created_at = data.get('created_at')

        if not title or not str(title).strip():
            return jsonify({'error': 'El título de la tarea es obligatorio'}), 400

        is_completed = completed is True or str(completed).lower() in ('true', '1')

        connection = get_db_connection()
        with connection.cursor() as cursor:
            if created_at:
                cursor.execute(
                    "INSERT INTO tasks (user_id, title, description, completed, created_at) VALUES (%s, %s, %s, %s, %s) RETURNING *",
                    (user_id, str(title).strip(), description, is_completed, created_at)
                )
            else:
                cursor.execute(
                    "INSERT INTO tasks (user_id, title, description, completed) VALUES (%s, %s, %s, %s) RETURNING *",
                    (user_id, str(title).strip(), description, is_completed)
                )
            connection.commit()
            new_task = cursor.fetchone()

        return jsonify({
            'message': 'Tarea creada exitosamente',
            'task': new_task
        }), 201

    except Exception as e:
        print(f"Error in create_task: {e}")
        return jsonify({'error': 'Error al crear la tarea', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 4. Update task
@tasks_bp.route('/<int:task_id>', methods=['PUT'])
def update_task(task_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        data = request.json if request.is_json else request.form
        title = data.get('title')
        description = data.get('description')
        completed = data.get('completed')

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM tasks WHERE id = %s AND user_id = %s", (task_id, user_id))
            current = cursor.fetchone()

            if not current:
                return jsonify({'error': 'Tarea no encontrada'}), 404

            new_title = str(title).strip() if title is not None else current['title']
            new_description = description if description is not None else current['description']
            new_completed = (completed is True or str(completed).lower() in ('true', '1')) if completed is not None else current['completed']

            cursor.execute(
                "UPDATE tasks SET title = %s, description = %s, completed = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND user_id = %s RETURNING *",
                (new_title, new_description, new_completed, task_id, user_id)
            )
            connection.commit()
            updated_task = cursor.fetchone()

        return jsonify({
            'message': 'Tarea actualizada exitosamente',
            'task': updated_task
        }), 200

    except Exception as e:
        print(f"Error in update_task: {e}")
        return jsonify({'error': 'Error al actualizar la tarea', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 5. Toggle / Mark Task Complete
@tasks_bp.route('/<int:task_id>/complete', methods=['PATCH'])
@tasks_bp.route('/<int:task_id>/toggle', methods=['PATCH'])
def toggle_task(task_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        data = (request.json if request.is_json and request.json else {}) or request.form
        completed = data.get('completed')

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM tasks WHERE id = %s AND user_id = %s", (task_id, user_id))
            current = cursor.fetchone()

            if not current:
                return jsonify({'error': 'Tarea no encontrada'}), 404

            if completed is not None:
                target_status = completed is True or str(completed).lower() in ('true', '1')
            else:
                target_status = not current['completed']

            cursor.execute(
                "UPDATE tasks SET completed = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND user_id = %s RETURNING *",
                (target_status, task_id, user_id)
            )
            connection.commit()
            updated_task = cursor.fetchone()

        return jsonify({
            'message': 'Estado de la tarea actualizado exitosamente',
            'task': updated_task
        }), 200

    except Exception as e:
        print(f"Error in toggle_task: {e}")
        return jsonify({'error': 'Error al modificar estado de la tarea', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()

# 6. Delete task
@tasks_bp.route('/<int:task_id>', methods=['DELETE'])
def delete_task(task_id):
    connection = None
    try:
        user_id = get_user_id()
        if not user_id:
            return jsonify({'error': 'Se requiere el ID de usuario (userId)'}), 400

        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM tasks WHERE id = %s AND user_id = %s RETURNING id", (task_id, user_id))
            deleted = cursor.fetchone()
            connection.commit()

        if not deleted:
            return jsonify({'error': 'Tarea no encontrada'}), 404

        return jsonify({
            'message': 'Tarea eliminada exitosamente',
            'id': deleted['id']
        }), 200

    except Exception as e:
        print(f"Error in delete_task: {e}")
        return jsonify({'error': 'Error al eliminar la tarea', 'details': str(e)}), 500
    finally:
        if connection:
            connection.close()
