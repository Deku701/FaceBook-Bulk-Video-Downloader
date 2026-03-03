const urlInput = document.getElementById('urlInput');
const prepareBtn = document.getElementById('prepareBtn');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const resultsDiv = document.getElementById('results');

let successfulVideos = [];

// Helper to trigger a download from a URL
function triggerDownload(streamUrl, filename) {
    const link = document.createElement('a');
    link.href = streamUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
}

prepareBtn.addEventListener('click', async () => {
    const urls = urlInput.value.split(/\r?\n/).map(u => u.trim()).filter(u => u !== '');

    if (urls.length === 0) {
        alert('Please paste at least one Facebook link.');
        return;
    }

    if (urls.length > 15) {
        alert('Batch limit reached: Please enter a maximum of 15 links at a time.');
        return;
    }

    // Reset state
    resultsDiv.innerHTML = '';
    successfulVideos = [];
    document.getElementById('cooldownNotice').style.display = 'none';
    downloadAllBtn.style.display = 'none';
    prepareBtn.disabled = true;

    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        
        // Create placeholder card
        const card = document.createElement('div');
        card.className = 'video-card';
        card.id = `card-${i}`;
        card.innerHTML = `
            <div class="thumb" style="display:flex; align-items:center; justify-content:center; color:#cdd2db;">⏳</div>
            <div class="info">
                <div class="title">Analyzing Link...</div>
                <div class="status">Step ${i+1}/${urls.length}</div>
            </div>
            <div class="loader" style="display:block;"></div>
        `;
        resultsDiv.appendChild(card);

        try {
            const response = await fetch('/grab-info', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: url }),
            });
            
            if (response.status === 429) {
                document.getElementById('cooldownNotice').style.display = 'block';
                const error = await response.json();
                card.innerHTML = `
                    <div class="thumb" style="display:flex; align-items:center; justify-content:center; color:#feb2b2;">🛑</div>
                    <div class="info">
                        <div class="title">Cooldown Active</div>
                        <div class="status" style="color:#f56565;">${error.message}</div>
                    </div>
                `;
                prepareBtn.disabled = false;
                return; // Stop processing the rest of the batch
            }

            const result = await response.json();

            if (result.status === 'Success') {
                const streamUrl = `/stream-vid?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(result.safe_title)}`;
                
                card.innerHTML = `
                    <img src="${result.thumbnail}" class="thumb" alt="thumb">
                    <div class="info">
                        <div class="title" title="${result.title}">${result.title}</div>
                        <div class="status">Ready to Download</div>
                    </div>
                    <a href="${streamUrl}" class="download-btn individual-dl">Download</a>
                `;
                
                successfulVideos.push({ streamUrl, filename: `${result.safe_title}.mp4` });
            } else {
                card.innerHTML = `
                    <div class="thumb" style="display:flex; align-items:center; justify-content:center; color:#feb2b2;">❌</div>
                    <div class="info">
                        <div class="title">Extraction Failed</div>
                        <div class="status" style="color:#f56565;">${result.message}</div>
                    </div>
                `;
            }
        } catch (error) {
            card.querySelector('.status').textContent = 'Network Error';
        }
        
        // Tiny gap between requests to be safe
        await new Promise(r => setTimeout(r, 600));
    }

    if (successfulVideos.length > 0) {
        downloadAllBtn.style.display = 'block';
    }
    
    prepareBtn.disabled = false;
});

// Download All Logic
downloadAllBtn.addEventListener('click', async () => {
    downloadAllBtn.disabled = true;
    downloadAllBtn.textContent = 'Downloading...';

    for (let i = 0; i < successfulVideos.length; i++) {
        const vid = successfulVideos[i];
        triggerDownload(vid.streamUrl, vid.filename);
        
        // Sequential download with a 3-second gap
        await new Promise(r => setTimeout(r, 3000));
    }

    downloadAllBtn.textContent = 'Batch Started!';
    setTimeout(() => {
        downloadAllBtn.disabled = false;
        downloadAllBtn.textContent = 'Download All';
    }, 5000);
});
