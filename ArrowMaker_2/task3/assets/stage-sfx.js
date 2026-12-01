"use strict";

(() => {
  const folder = new URL("../SFX/", document.currentScript.src);

  window.createStageSfx = function (volumes) {
    const clips = new Map(Object.entries(volumes).map(([name, volume]) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.volume = volume;
      audio.src = new URL(`${name}.wav`, folder).href;
      return [name, { audio, lastPlayed: -Infinity }];
    }));

    window.addEventListener("pagehide", () => {
      for (const { audio } of clips.values()) audio.pause();
    });

    return (name, minimumInterval = 0) => {
      const clip = clips.get(name);
      const now = performance.now();
      if (now - clip.lastPlayed < minimumInterval) return;
      clip.lastPlayed = now;
      clip.audio.currentTime = 0;
      clip.audio.play().catch(() => {});
    };
  };
})();
