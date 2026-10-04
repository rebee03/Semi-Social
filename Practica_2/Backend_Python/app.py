import os
from datetime import datetime, timezone
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import Blueprints
from routes.auth import auth_bp
from routes.tasks import tasks_bp
from routes.files import files_bp
from config.db import test_db_connection

app = Flask(__name__)
CORS(app)

# Register Blueprints
# Auth routes are accessible directly at / and at /auth
app.register_blueprint(auth_bp)
app.register_blueprint(auth_bp, url_prefix='/auth', name='auth_prefixed')

# Tasks and Files Blueprints
app.register_blueprint(tasks_bp)
app.register_blueprint(files_bp)

# Health & Info routes
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'backend': 'python',
        'runtime': 'Python (Flask)',
        'timestamp': datetime.now(timezone.utc).isoformat()
    }), 200

@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'ok',
        'backend': 'python',
        'app': 'TaskFlow + CloudDrive REST API',
        'version': '1.0.0',
        'endpoints': {
            'health': 'GET /health',
            'auth': ['POST /register', 'POST /login', 'GET /profile', 'PUT /profile'],
            'tasks': ['GET /tasks', 'POST /tasks', 'GET /tasks/<id>', 'PUT /tasks/<id>', 'PATCH /tasks/<id>/complete', 'DELETE /tasks/<id>'],
            'files': ['GET /files', 'POST /files', 'GET /files/<id>', 'GET /files/<id>/content', 'DELETE /files/<id>']
        }
    }), 200

@app.errorhandler(404)
def not_found(e):
    return jsonify({
        'error': 'Ruta no encontrada',
        'method': request.method,
        'path': request.path
    }), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({
        'error': 'Error interno del servidor',
        'details': str(e)
    }), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    print(f"====================================================")
    print(f" TaskFlow + CloudDrive Python Backend (Flask)       ")
    print(f" Listening on port: {port}                         ")
    print(f" Status endpoint: http://0.0.0.0:${port}/health       ")
    print(f"====================================================")
    test_db_connection()
    app.run(host='0.0.0.0', port=port, debug=False)

