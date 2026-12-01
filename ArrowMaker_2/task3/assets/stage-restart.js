(() => {
  "use strict";

  const stageNames = [
    "부잡이 과정", "다듬기", "재단", "먹금칠", "다듬기", "민어부레풀 바르기",
    "쇠심줄 감기", "오늬 작업", "오늬 다듬기", "화살촉 끼우기", "깃 준비하기", "깃 붙이기"
  ];
  const chip = document.querySelector(".stage-chip");
  const currentStage = Number(chip.querySelector("b").textContent);
  const controls = document.createElement("div");
  controls.className = "stage-controls";
  chip.before(controls);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "stage-chip stage-picker-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "stage-picker");
  toggle.append(...chip.childNodes);
  chip.remove();
  controls.appendChild(toggle);

  const button = document.createElement("button");
  button.className = "stage-restart";
  button.type = "button";
  button.textContent = "처음 단계부터";
  controls.appendChild(button);

  button.addEventListener("click", () => {
    if (window.parent !== window) {
      window.parent.postMessage({ type: "stage-restart" }, "*");
    } else {
      window.location.href = new URL("arrowgame.html", window.location.href).href;
    }
  });

  const picker = document.createElement("nav");
  picker.id = "stage-picker";
  picker.className = "stage-picker";
  picker.setAttribute("aria-label", "단계 빠른 이동");
  const supportsPopover = typeof picker.showPopover === "function";
  if (supportsPopover) picker.setAttribute("popover", "manual");
  picker.hidden = true;
  controls.appendChild(picker);

  function positionPicker() {
    const bounds = controls.getBoundingClientRect();
    picker.style.setProperty("--stage-picker-top", `${bounds.bottom + bounds.height + 16}px`);
    picker.style.right = `${Math.max(8, window.innerWidth - bounds.right)}px`;
    picker.style.width = `${Math.max(200, bounds.width)}px`;
  }

  function setPickerOpen(open) {
    if (supportsPopover && !open) picker.hidePopover();
    picker.hidden = !open;
    if (supportsPopover && open) {
      positionPicker();
      picker.showPopover();
    }
    if (!supportsPopover) document.body.classList.toggle("is-stage-picker-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }

  stageNames.forEach((name, index) => {
    const stage = index + 1;
    const link = document.createElement("a");
    link.href = stage === 1 ? "stage1-bamboo-game.html" : `stage${stage}.html`;
    const number = document.createElement("b");
    number.textContent = String(stage).padStart(2, "0");
    const label = document.createElement("span");
    label.textContent = name;
    link.append(number, label);
    if (stage === currentStage) link.setAttribute("aria-current", "step");

    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (stage === currentStage || window.parent !== window) event.preventDefault();
      setPickerOpen(false);
      toggle.focus();
      if (stage !== currentStage && window.parent !== window) {
        window.parent.postMessage({ type: "stage-navigation", stage: `stage${stage}` }, "*");
      }
    });
    picker.appendChild(link);
  });

  toggle.addEventListener("click", () => setPickerOpen(picker.hidden));
  window.addEventListener("resize", () => {
    if (supportsPopover && !picker.hidden) positionPicker();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!picker.hidden && !controls.contains(event.target)) setPickerOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !picker.hidden) {
      setPickerOpen(false);
      toggle.focus();
    }
  });

  const orientationNotice = document.createElement("div");
  orientationNotice.className = "orientation-notice";
  orientationNotice.setAttribute("role", "status");
  const orientationCard = document.createElement("div");
  orientationCard.className = "orientation-card";
  const icon = document.createElement("span");
  icon.className = "orientation-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "↻";
  const message = document.createElement("p");
  message.textContent = "화면을 가로로 돌려주세요";
  orientationCard.append(icon, message);
  orientationNotice.appendChild(orientationCard);
  document.body.appendChild(orientationNotice);
})();
