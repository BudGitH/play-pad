/* ============================================================================
 * FILE: speech.js
 * PURPOSE: Optional "read to me" through the browser's speechSynthesis.
 * BUSINESS CONTEXT: Design D: every text card has a read-to-me button for pre-readers. Voices
 *   vary by device, so the button is hidden when there is no voice and captions / labels are
 *   always the floor. The azan is never read out. Privacy: it prefers an English voice that runs
 *   on the device (localService), so game text stays on the device; when the browser offers only
 *   network-backed voices it still speaks with one of them (the text is game dialogue only: no
 *   names, no personal data), so "offline" is NOT guaranteed on every browser.
 * DEPENDENCIES: settings.js. Never throws.
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});
  const VR = KQ.Sim.VoiceRank;
  /** Longest text read aloud (characters); it is spoken one sentence at a time. */
  const MAX_CHARS = 600;
  let voices = 0;
  let chosen = null;

  /** The browser's speech synthesiser, or null when it is not supported. */
  function synth() {
    return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window
      ? window.speechSynthesis
      : null;
  }

  /** Re-read the voice list (it loads late on some browsers) and remember the most natural English one. */
  function countVoices() {
    const s = synth();
    const list = s ? s.getVoices() : [];
    voices = list.length;
    chosen = VR.pick(list, { sex: "f", seed: "read-to-me" });
    return voices;
  }

  /**
   * Start counting voices (they load late in some browsers) so read-to-me knows whether it can
   * speak.
   */
  function init() {
    const s = synth();
    if (!s) return;
    countVoices();
    if (s.addEventListener) s.addEventListener("voiceschanged", countVoices);
  }

  /** True when a voice exists and the player has not turned read-to-me off. */
  function available() {
    return Boolean(synth()) && voices > 0 && G.Settings.prefs.readToMe;
  }

  /**
   * Read text aloud in a natural English voice, one sentence at a time (stopping what was being
   * said); returns false when it cannot.
   */
  function speak(text) {
    const s = synth();
    if (!s || !available()) return false;
    try {
      s.cancel();
      VR.splitSentences(text, MAX_CHARS).forEach((part) => {
        const u = new window.SpeechSynthesisUtterance(part);
        u.lang = chosen ? chosen.lang : "en-GB";
        if (chosen) u.voice = chosen;
        const pr = VR.prosody({ pitch: 1.0, rate: 0.95 }, "read-to-me");
        u.rate = pr.rate;
        u.pitch = pr.pitch;
        s.speak(u);
      });
      return true;
    } catch (err) {
      return false;
    }
  }

  /** Stop any speech at once; failures are ignored since speech is optional. */
  function cancel() {
    if (G.Voice) G.Voice.cancel("sheet"); // a closing sheet / pause / hidden tab also stops the NPC voices
    const s = synth();
    if (!s) return;
    try {
      s.cancel();
    } catch (err) {
      return;
    }
  }

  G.Speech = { init, available, speak, cancel };
})((window.KQ = window.KQ || {}));
