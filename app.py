import os
import re
import unicodedata
import subprocess
import json
from flask import Flask, render_template, request, jsonify, Response, stream_with_context
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_cors import CORS
import yt_dlp

app = Flask(__name__)
CORS(app)

# Secure server-side cooldown: 15 actions per 10 minutes
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["200 per day"],
    storage_uri="memory://",
)

def sanitize_filename(value):
    """Sanitize and truncate filename."""
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode('ascii')
    value = re.sub(r'[^\w\s-]', '', value).strip().lower()
    words = re.split(r'[-\s_]+', value)
    words = [w for w in words if w]
    short_value = "_".join(words[:10])
    return short_value[:100]

def clean_error_msg(error_msg):
    """Remove ANSI codes and extract primary error."""
    clean = re.sub(r'\x1b\[[0-9;]*m', '', error_msg)
    return clean.split('ERROR:')[-1].strip().split(';')[0]

@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({
        "status": "Failed", 
        "message": "Batch limit reached. Please wait 10 minutes before your next batch."
    }), 429

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/grab-info', methods=['POST'])
@limiter.limit("15 per 10 minutes")
def grab_info():
    """Extract video metadata with batch limit."""
    data = request.json
    url = data.get('url')

    if not url:
        return jsonify({'status': 'Failed', 'message': 'No URL provided'}), 400

    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'user_agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            title = info.get('title', 'facebook_video')
            thumbnail = info.get('thumbnail', '')
            safe_title = sanitize_filename(title)
            
            return jsonify({
                'status': 'Success',
                'title': title,
                'thumbnail': thumbnail,
                'safe_title': safe_title,
                'url': url
            })
    except Exception as e:
        return jsonify({'status': 'Failed', 'message': clean_error_msg(str(e))}), 500

@app.route('/stream-vid')
@limiter.limit("15 per 10 minutes")
def stream_vid():
    """Stream video data directly (Zero-Disk) with batch limit."""
    url = request.args.get('url')
    filename = request.args.get('filename', 'video')

    if not url:
        return "No URL provided", 400

    safe_filename = f"{filename}.mp4"

    def generate():
        # Pipe best mp4 directly to stdout
        # We use a subprocess approach for cleaner streaming control in Flask
        proc = subprocess.Popen(
            ['yt-dlp', '-o', '-', '-f', 'best[ext=mp4]/best', '--quiet', '--no-warnings', url],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE
        )
        
        while True:
            chunk = proc.stdout.read(1024 * 64) # 64kb chunks
            if not chunk:
                break
            yield chunk
        
        proc.kill()

    return Response(
        stream_with_context(generate()),
        mimetype='video/mp4',
        headers={
            "Content-Disposition": f"attachment; filename={safe_filename}",
            "Cache-Control": "no-cache"
        }
    )

if __name__ == '__main__':
    app.run(debug=True)
