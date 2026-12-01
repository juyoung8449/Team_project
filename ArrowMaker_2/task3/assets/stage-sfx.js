"use strict";

(() => {
  const folder = new URL("../SFX/", document.currentScript.src);

  window.createStageSfx = function (volumes) {
    const clips = new Map(Object.entries(volumes).map(([name, volume]) => {
      const audio = new Audio();
      audio.preload = "auto";
      audio.volume = volume;
      audio.src = new URL(`${name}.wav`, folder).href;
      
      // 사운드 사전로드 시작
      audio.load();
      
      return [name, { audio, lastPlayed: -Infinity }];
    }));

    window.addEventListener("pagehide", () => {
      for (const { audio } of clips.values()) audio.pause();
    });

    return (name, minimumInterval = 0) => {
      const clip = clips.get(name);
      if (!clip) {
        console.warn(`Sound clip "${name}" not found`);
        return;
      }
      
      const now = performance.now();
      if (now - clip.lastPlayed < minimumInterval) return;
      clip.lastPlayed = now;
      
      try {
        clip.audio.currentTime = 0;
        const playPromise = clip.audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(error => {
            // NotAllowedError는 모바일에서 사용자 상호작용 필요 시 발생
            if (error.name !== "NotAllowedError") {
              console.error(`Error playing sound "${name}":`, error);
            }
          });
        }
      } catch (error) {
        console.error(`Error playing sound "${name}":`, error);
      }
    };
  };
})();
