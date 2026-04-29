/**
 * WØLFDesk Media Bridge
 * This script runs on music platforms to capture metadata and forward it to the dashboard.
 */

function syncMedia() {
    if ('mediaSession' in navigator && navigator.mediaSession.metadata) {
        const meta = navigator.mediaSession.metadata;
        const data = {
            type: "WOLF_MEDIA_UPDATE",
            metadata: {
                title: meta.title,
                artist: meta.artist,
                album: meta.album,
                artwork: meta.artwork && meta.artwork.length > 0 ? meta.artwork[0].src : null
            },
            state: navigator.mediaSession.playbackState
        };
        
        // Send to extension (Dashboard will catch this)
        try {
            chrome.runtime.sendMessage(data).catch(() => {
                // Extension context invalidated, ignore
            });
        } catch (e) {
            // Ignore errors
        }
    }
}

// Listen for commands or pings from the dashboard
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "WOLF_MEDIA_PING") {
        syncMedia();
        sendResponse({ success: true });
    }
    if (request.type === "WOLF_MEDIA_CMD") {
        const action = request.action;
        const media = document.querySelector("video, audio");
        
        console.log("WØLFDesk | Received Action:", action);
        
        try {
            if (action === "toggle") {
                if (media) {
                    media.paused ? media.play() : media.pause();
                } else {
                    const playBtn = document.querySelector('[data-testid="control-button-playpause"], .ytp-play-button, [aria-label="Play"], [aria-label="Pause"]');
                    if (playBtn) playBtn.click();
                }
            } else if (action === "next") {
                const nextBtn = document.querySelector('[data-testid="control-button-skip-forward"], .ytp-next-button, [aria-label="Next"]');
                if (nextBtn) nextBtn.click();
            } else if (action === "prev") {
                const prevBtn = document.querySelector('[data-testid="control-button-skip-back"], .ytp-prev-button, [aria-label="Previous"]');
                if (prevBtn) prevBtn.click();
            }
            // Immediate sync after action
            setTimeout(syncMedia, 100);
            sendResponse({ success: true });
        } catch (e) {
            sendResponse({ success: false, error: e.message });
        }
    }
});

// Sync frequently while the tab is active
setInterval(syncMedia, 1500);

console.log("WØLFDesk | Media Bridge Active (Two-Way Ready)");
