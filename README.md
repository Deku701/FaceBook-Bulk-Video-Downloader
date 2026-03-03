# FB Quick Save - Batch-Limited Streaming Version

This is a deployment-ready version of the Facebook Bulk Downloader with built-in protections for your server's IP.

## Key Features

- **15-Video Batch Limit**: Users can process up to 15 links at a time.
- **10-Minute Secure Cooldown**: A legitimate server-side cooldown is enforced to prevent Facebook from blocking the server.
- **Zero-Disk Streaming**: No files are saved on the server; everything is piped directly to the user's browser.
- **Download All**: Sequential one-click downloads for the entire batch.
- **Simplified UI**: Designed for non-technical users with clear guidance.

## Usage Rules

- **Limit**: Max 15 videos per batch.
- **Wait**: 10 minutes between batches.
- **Note**: _"The cool down is necessary because facebook will block your browser to use this"_

## Deployment

1. **Install Dependencies**:

   ```bash
   pip install flask flask-limiter flask-cors yt-dlp
   ```

2. **Start Server**:
   ```bash
   python app.py
   ```

## Security Notes

- Rate limiting is tied to the user's IP address.
- Streaming is performed via a subprocess to ensure the server disk remains empty.
