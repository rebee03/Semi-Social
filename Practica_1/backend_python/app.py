import os
from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import Blueprints
from routes.auth import auth_bp
from routes.movies import movies_bp
from routes.playlist import playlist_bp

app = Flask(__name__)
CORS(app)

# Register Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(movies_bp)
app.register_blueprint(playlist_bp)

# Base health checks
@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'backend': 'python'}), 200

@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'ok', 
        'backend': 'python', 
        'message': 'Welcome to CloudCinema Python REST API (PostgreSQL Decoupled Edition)'
    }), 200

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    print(f"Python REST API server is running on port {port}")
    app.run(host='0.0.0.0', port=port, debug=True)
