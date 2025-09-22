// drtv-sequential-play.js
class DRTVSequentialPlay {
  static id = "DRTV Sequential Play";
  static isMatch() { return location.hostname.endsWith("dr.dk"); }
  static runInIframes = false;

  static init() {
    return { state: { clicked: 0, finished: 0 } };
  }

  async *run(ctx) {
    const { Lib } = ctx;

    const MAX_WAIT_MS_PER_VIDEO = 15 * 60 * 1000;
    const FIND_PLAYING_POLL_MS = 500;
    const GAP_MS_NO_PLAYING = 1500;

    const findPlayingVideo = () => {
      const vids = Array.from(document.querySelectorAll("video"));
      return vids.find(v => !v.paused && !v.ended && v.readyState >= 2);
    };

    const waitForStart = async (timeoutMs) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const v = findPlayingVideo();
        if (v) return v;
        await Lib.sleep(FIND_PLAYING_POLL_MS);
      }
      return null;
    };

    // Følg aktiv video. Skift reference hvis DOM udskifter <video>.
    const waitForEnd = async (initialVideo, timeoutMs) => {
      const t0 = Date.now();
      let current = initialVideo;
      let lastSeenPlayingAt = Date.now();

      // hurtig lytter, men fald tilbage til polling hvis elementet forsvinder
      let resolved = false;
      const endedByEvent = new Promise(res => {
        if (!current) return res("no_video");
        const onEnded = () => { resolved = true; res("ended"); };
        current.addEventListener("ended", onEnded, { once: true });
        // auto-cleanup via polling når vi returnerer
      });

      while (!resolved && Date.now() - t0 < timeoutMs) {
        // aktiv video?
        let active = findPlayingVideo();
        if (active) {
          lastSeenPlayingAt = Date.now();
          // hvis player er udskiftet, skift lytter-target
          if (active !== current) {
            try { current?.removeEventListener("ended", () => {}, { once: true }); } catch {}
            current = active;
            // tilmeld ny ended-listener
            await new Promise(r => setTimeout(r, 0)); // yield microtask
            const p = new Promise(res => {
              const onEnded = () => { resolved = true; res("ended"); };
              current.addEventListener("ended", onEnded, { once: true });
            });
            // race: hvis ender straks, fang det i næste iteration
          }
          // direkte check
          if (current.ended) return "ended";
          // nær slut og pauset -> accepter som ended
          const d = current.duration;
          if (isFinite(d) && d > 0 && current.paused && current.currentTime / d > 0.98) {
            return "ended";
          }
        } else {
          // ingen aktiv afspilning i lidt tid -> betragt som endt
          if (Date.now() - lastSeenPlayingAt > GAP_MS_NO_PLAYING) {
            return "ended";
          }
        }
        await Lib.sleep(FIND_PLAYING_POLL_MS);
      }

      if (resolved) return "ended";
      return "timeout_waiting_for_end";
    };

    const buttons = Array.from(document.querySelectorAll(".drtv-big-play-button"));

    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];

      const cs = getComputedStyle(btn);
      if (cs.display === "none" || cs.visibility === "hidden" || btn.disabled) {
        yield { msg: `Play button ${i + 1} skipped (hidden/disabled)` };
        continue;
      }

      await Lib.scrollIntoView(btn);
      await Lib.sleep(50);
      await Lib.scrollAndClick(btn);
      yield { msg: `Clicked DRTV play button ${i + 1}/${buttons.length}` };

      const playing = await waitForStart(MAX_WAIT_MS_PER_VIDEO);
      if (!playing) {
        yield { msg: `Video ${i + 1} did not start (timeout)` };
        continue;
      }

      await Lib.scrollIntoView(playing);
      yield { msg: `Video ${i + 1} started` };

      const status = await waitForEnd(playing, MAX_WAIT_MS_PER_VIDEO);
      yield { msg: `Video ${i + 1} finished with status: ${status}` };

      await Lib.sleep(300);
    }
  }
}
