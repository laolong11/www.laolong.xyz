(function () {
    const storageKey = "aplayer-state";
    const maxWaitMs = 8000;
    const pollIntervalMs = 200;

    function safeParse(json) {
        try {
            return JSON.parse(json);
        } catch (error) {
            return null;
        }
    }

    function saveState(player) {
        const payload = {
            index: player.list ? player.list.index : 0,
            time: player.audio ? player.audio.currentTime || 0 : 0,
            paused: !!player.paused,
            volume: typeof player.volume === "function" ? player.volume() : null
        };
        localStorage.setItem(storageKey, JSON.stringify(payload));
    }

    function restoreState(player) {
        const saved = safeParse(localStorage.getItem(storageKey));
        const shouldAutoplay = Boolean(player?.options?.autoplay);
        if (!saved) {
            if (shouldAutoplay) {
                player.play();
            }
            return;
        }
        if (typeof saved.volume === "number") {
            player.volume(saved.volume, true);
        }
        if (typeof saved.index === "number" && player.list) {
            player.switchAudio(saved.index);
        }
        const seekTo = typeof saved.time === "number" ? saved.time : 0;
        if (seekTo > 0) {
            const onReady = () => {
                player.seek(seekTo);
                if (shouldAutoplay || !saved.paused) {
                    player.play();
                }
                player.off("loadedmetadata", onReady);
            };
            player.on("loadedmetadata", onReady);
        } else if (shouldAutoplay || !saved.paused) {
            player.play();
        }
    }

    function attach(player) {
        restoreState(player);
        const persist = () => saveState(player);
        player.on("timeupdate", persist);
        player.on("play", persist);
        player.on("pause", persist);
        player.on("volumechange", persist);
        player.on("listswitch", persist);
        window.addEventListener("beforeunload", persist);
    }

    function waitForPlayer(start) {
        const elapsed = Date.now() - start;
        if (elapsed > maxWaitMs) {
            return;
        }
        if (window.aplayers && window.aplayers.length) {
            attach(window.aplayers[0]);
            return;
        }
        setTimeout(() => waitForPlayer(start), pollIntervalMs);
    }

    const start = () => {
        waitForPlayer(Date.now());
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
