"use strict";

window.createStageHelp = function ({
  canvas, camera, anchor, point, horizontalPosition, verticalPosition, offsetAbove = () => 42,
  resetTimerOnInput = true, task, progress, advance
}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "stage-help";
  button.textContent = "도움받기";
  button.hidden = true;
  document.body.appendChild(button);

  let currentTask = null;
  let failures = 0;
  let lastInput = performance.now();
  let previousFrame = lastInput;
  let attempt = null;
  let running = false;

  function syncTask(now) {
    const next = task();
    if (next !== currentTask) {
      currentTask = next;
      failures = 0;
      lastInput = now;
      button.hidden = true;
    }
  }

  function noteInput() {
    if (resetTimerOnInput) lastInput = performance.now();
  }

  for (const type of ["pointermove", "pointerdown", "keydown", "wheel"]) {
    window.addEventListener(type, noteInput, { passive: true });
  }

  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "dblclick"]) {
    document.addEventListener(type, (event) => {
      if (running && (event.target === canvas || event.target.closest?.("#straightening-guide"))) {
        event.stopPropagation();
      }
    }, true);
  }

  document.addEventListener("pointerdown", (event) => {
    if (running || event.button !== 0 || (event.target !== canvas && !event.target.closest?.("#straightening-guide"))) return;
    syncTask(performance.now());
    if (currentTask) attempt = { id: event.pointerId, task: currentTask, progress: progress() };
  }, true);

  window.addEventListener("pointerup", (event) => {
    if (event.pointerId !== attempt?.id) return;
    if (task() === attempt.task && progress() === attempt.progress) failures += 1;
    attempt = null;
  });

  window.addEventListener("pointercancel", (event) => {
    if (event.pointerId === attempt?.id) attempt = null;
  });
  window.addEventListener("blur", () => {
    attempt = null;
    noteInput();
  });

  button.addEventListener("click", () => {
    if (running || button.hidden || !task()) return;
    attempt = null;
    running = true;
    document.body.classList.add("is-stage-help-running");
    button.hidden = true;
  });

  return {
    get running() { return running; },
    update(completed, pauseAssistance = false) {
      const now = performance.now();
      const delta = Math.min((now - previousFrame) / 1000, 0.05);
      previousFrame = now;
      syncTask(now);
      if (completed || pauseAssistance) {
        running = false;
        document.body.classList.remove("is-stage-help-running");
        button.hidden = true;
        return;
      }
      if (running) {
        advance(delta);
        return;
      }
      if (!currentTask) return;
      if (failures >= 2 || now - lastInput >= 6000) button.hidden = false;
      if (button.hidden) return;

      camera.updateMatrixWorld(true);
      anchor.getWorldPosition(point).project(camera);
      const rect = canvas.getBoundingClientRect();
      const x = horizontalPosition === undefined
        ? rect.left + (point.x + 1) * rect.width / 2
        : rect.left + rect.width * horizontalPosition;
      const y = verticalPosition === undefined
        ? rect.top + (1 - point.y) * rect.height / 2 - offsetAbove()
        : rect.top + rect.height * verticalPosition;
      button.style.left = `${Math.max(54, Math.min(innerWidth - 54, x))}px`;
      button.style.top = `${Math.max(42, Math.min(innerHeight - 16, y))}px`;
    }
  };
};
