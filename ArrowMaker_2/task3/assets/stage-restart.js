(() => {
  "use strict";

  const chip = document.querySelector(".stage-chip");
  const controls = document.createElement("div");
  controls.className = "stage-controls";
  chip.before(controls);
  controls.appendChild(chip);

  const button = document.createElement("button");
  button.className = "stage-restart";
  button.type = "button";
  button.textContent = "처음 단계부터";
  controls.appendChild(button);

  button.addEventListener("click", () => {
    window.top.location.href = new URL("arrowgame.html", window.location.href).href;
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
