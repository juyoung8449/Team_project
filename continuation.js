"use strict";

class ContinuationGame {
  constructor(workshop, onComplete) {
    this.workshop = workshop;
    this.onComplete = onComplete;
    this.panel = document.getElementById("continuation-panel");
    this.camera = workshop.camera;
    this.canvas = workshop.renderer.domElement;
    this.scene = workshop.scene;
    this.retryButton = document.getElementById("continuation-retry");
    this.drawReleaseMessageTimer = null;
    this.steps = [
      ["활 몸체 다듬기", "자귀로 활 몸체를 좌우로 문질러 매끄럽게 다듬어 봐!", "wipe_lr"],
      ["소힘줄에 풀 먹이기", "소힘줄을 위에서 아래로 5번 빗어 내려줘!", "comb_down"],
      ["소힘줄 붙이기", "풀 먹인 소힘줄을 활 안쪽 면을 따라 길게 붙여보자!", "curve_drag"],
      ["활 양끝 다듬기", "점선을 따라 활 양끝에 시위를 걸 홈을 파줘!", "cut_tip"],
      ["활 뒤집어 펴기", "지지대 끝을 10초 안에 30번 연속 톡톡 터치해 끈을 감아줘!", "spiral_wrap"],
      ["활시위 걸기", "한쪽에 걸린 시위를 반대편 끝까지 천천히 당겨 걸어봐!", "pull_string"],
      ["활 전체 다듬기", "거친 표면을 좌우로 문질러 윤기가 나게 마감하자!", "wipe_lr"],
      ["활시위 당겨보기", "시위를 원 안에 맞춰 당긴 채 4초 동안 유지해 탄성을 확인해 봐!", "draw_bow"]
    ];
    this.room = workshop.room;
    this.hwarang = workshop.hwarang;
    this.bow = new BowManager();
    this.bow.group.position.add(workshop.roomOffset);
    this.scene.add(this.bow.group);
    this.bow.group.visible = false;
    this.guide = new GestureGuide();
    this.guide.group.position.copy(workshop.roomOffset);
    this.scene.add(this.guide.group);
    this.guide.group.visible = false;
    this.outro = new Outro({
      scene: this.scene, camera: this.camera, canvas: this.canvas, hwarang: this.hwarang,
      bow: this.bow, workshop: this.room, guide: this.guide,
      ui: {
        setMode: (mode) => this.setMode(mode),
        setShots: (count) => { document.getElementById("arrows-left").textContent = count; },
        setPower: (value) => {
          const percent = Math.round(value * 100);
          document.getElementById("power-value").textContent = `${percent}%`;
          document.getElementById("power-meter").value = percent;
          const panel = document.getElementById("archery-ui");
          panel.style.setProperty("--power-position", `${Math.max(0, Math.min(100, value * 100))}%`);
          panel.classList.toggle("power-in-range", value >= .55 && value <= .85);
        },
        setDialogue: (text) => { document.getElementById("continuation-text").textContent = text; }
      }
    });
    document.getElementById("continuation-home").addEventListener("click", () => location.reload());
    document.getElementById("replay-game").addEventListener("click", () => location.reload());
    document.getElementById("retry-archery").addEventListener("click", () => this.outro.restart());
    document.getElementById("next-ceremony").addEventListener("click", () => this.outro.startCeremony());
    this.retryButton.addEventListener("click", () => this.retryStep());
    this.drawReleaseMessageTimer = null;
    this.canvas.addEventListener("pointerdown", (event) => this.pointerStart(event));
    this.canvas.addEventListener("pointermove", (event) => this.pointerMove(event));
    this.canvas.addEventListener("pointerup", (event) => this.pointerEnd(event));
    this.canvas.addEventListener("pointercancel", () => this.cancelPointer());
    this.canvas.addEventListener("lostpointercapture", () => this.cancelPointer());
    window.addEventListener("blur", () => this.cancelPointer());
  }

  start() {
    this.active = true;
    this.workshop.continuationActive = true;
    this.workshop.transition = null;
    this.workshop.world.visible = false;
    this.bow.group.visible = false;
    this.bow.setStep("STEP_1");
    this.bow.group.visible = true;
    this.scene.background = new THREE.Color("#e9d8bd");
    this.panel.hidden = false;
    this.workshop.onContinuationFrame = (time, delta) => this.update(time, delta);
    this.setStep(0);
  }

  setStep(index) {
    SoundFX.stopAll();
    this.drawSoundSecond = 0;
    this.clearDrawReleaseMessage();
    setHelpOpen(false);
    document.getElementById("continuation-dialogue").hidden = true;
    this.preparingStage = false;
    this.index = index;
    this.state = `STEP_${index + 1}`;
    this.retryButton.hidden = false;
    this.retryButton.disabled = true;
    this.pointerDown = false;
    this.awaitingIntro = true;
    this.guide.setInteracting(false);
    this.guide.playGesture(null);
    const [title, text, gesture] = this.steps[index];
    document.getElementById("continuation-step").textContent = `STEP ${String(index + 7).padStart(2, "0")} / 14`;
    document.getElementById("continuation-title").textContent = title;
    document.getElementById("continuation-text").textContent = text;
    document.getElementById("stage-description").textContent = text;
    document.getElementById("stage-rule-text").hidden = true;
    document.getElementById("heat-rules").hidden = true;
    document.getElementById("winding-status").hidden = true;
    document.getElementById("continuation-meter-label").textContent = index === 7 ? "시위 유지 (4초)" : index === 4 ? "끈 감기" : "제작 진행도";
    const timer = document.getElementById("continuation-time");
    timer.hidden = index !== 4 && index !== 7;
    timer.textContent = index === 7 ? "0.0초 / 4.0초" : "10.0초";
    const count = document.getElementById("continuation-count");
    count.hidden = index !== 4;
    count.textContent = "0 / 30회";
    document.getElementById("continuation-rapid-cue").hidden = true;
    this.setProgress(0);
    stageUI.showIntro(index + 7, title, text, "", document.getElementById("continuation-progress"), () => {
      this.awaitingIntro = false;
      this.hwarang.setExpression(index === 2 || index === 4 || index >= 6 ? "happy" : "default");
      const baseFov = THREE.MathUtils.degToRad(38);
      const aspectScale = Math.min(this.camera.aspect, 1);
      const workFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(baseFov / 2) / aspectScale));
      this.moveCamera(this.workshop.workPosition.clone(), this.workshop.workTarget.clone(), workFov);
      this.retryButton.disabled = false;
      this.bow.setStep(this.state);
      this.guide.hand.scale.setScalar(index === 3 || index === 4 ? .5 : 1);
      this.guide.playGesture(gesture, this.state);
    });
  }

  moveCamera(position, target, fov, complete) {
    this.cameraHold = null;
    this.cameraMove = {
      start: this.workshop.clock.elapsedTime,
      from: this.camera.position.clone(), to: position,
      fromTarget: this.cameraTarget ? this.cameraTarget.clone() : this.workshop.cameraTarget.clone(),
      target, fromFov: this.camera.fov, fov, complete
    };
  }

  setProgress(value) {
    const percent = Math.round(value * 100);
    document.getElementById("continuation-value").textContent = `${percent}%`;
    document.getElementById("continuation-meter").value = percent;
    stageUI.updateProgress(this.index + 7, this.index + 6, percent);
  }

  clearDrawReleaseMessage() {
    window.clearTimeout(this.drawReleaseMessageTimer);
    this.drawReleaseMessageTimer = null;
    document.getElementById("continuation-dialogue").hidden = true;
    document.getElementById("continuation-progress").hidden = false;
  }

  updateWindingHud() {
    const cue = document.getElementById("continuation-rapid-cue");
    const count = document.getElementById("continuation-count");
    const active = this.index === 4;
    count.hidden = !active;
    count.textContent = `${this.bow.windingTaps} / 30회`;
    cue.hidden = !active || this.bow.windingTaps === 0 || this.bow.windingTaps >= 30;
    if (cue.hidden) return;
    const target = this.bow.windingTarget.getWorldPosition(new THREE.Vector3());
    target.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    cue.style.left = `${rect.left + (target.x + 1) * rect.width / 2}px`;
    cue.style.top = `${rect.top + (1 - target.y) * rect.height / 2}px`;
  }

  retryStep() {
    if (!this.active || this.awaitingIntro || this.outro.phase !== "idle" || this.celebration) return;
    this.pointerDown = false;
    this.cameraMove = null;
    this.cameraHold = null;
    this.bow.endInteraction();
    this.bow.setStep(this.state);
    this.hwarang.setExpression("default");
    this.guide.setInteracting(false);
    this.guide.playGesture(this.steps[this.index][2], this.state);
    this.setProgress(0);
  }

  finishInteraction() {
    this.pointerDown = false;
    SoundFX.loop("tension", false);
    if (this.state === "STEP_5" || this.state === "STEP_6") SoundFX.play("bend", 1);
    this.clearDrawReleaseMessage();
    this.retryButton.disabled = true;
    this.guide.playGesture(null);
    this.hwarang.setExpression("happy");
    this.bow.startCutscene();
  }

  pointerStart(event) {
    if (!this.active || this.awaitingIntro || this.preparingStage || event.button !== 0 || !event.isPrimary) return;
    if (this.outro.phase !== "idle") {
      this.outro.pointerDown(event);
      return;
    }
    if (this.bow.cutscene || this.cameraMove) return;
    if (this.state === "STEP_8") this.clearDrawReleaseMessage();
    this.guide.setInteracting(true);
    const point = this.bow.pick(event, this.camera, this.canvas);
    if (this.state === "STEP_5") {
      const completed = this.bow.startInteraction(point);
      if (this.bow.validPoint(point)) SoundFX.play("knock", this.bow.progress);
      this.setProgress(this.bow.progress);
      this.updateWindingHud();
      if (completed) this.finishInteraction();
      return;
    }
    this.pointerDown = true;
    this.canvas.setPointerCapture(event.pointerId);
    this.bow.startInteraction(point);
    this.setProgress(this.bow.progress);
  }

  pointerMove(event) {
    if (!this.active || this.awaitingIntro) return;
    if (this.outro.phase !== "idle") { this.outro.pointerMove(event); return; }
    if (!this.pointerDown || this.bow.cutscene) return;
    const previousPoint = this.bow.lastPoint && this.bow.lastPoint.clone();
    const completed = this.bow.moveInteraction(this.bow.pick(event, this.camera, this.canvas));
    if (previousPoint && this.bow.lastPoint && previousPoint.distanceTo(this.bow.lastPoint) > .003) {
      if (["STEP_1", "STEP_4", "STEP_7", "STEP_8"].includes(this.state)) SoundFX.play("sand");
      else if (["STEP_2", "STEP_3"].includes(this.state)) SoundFX.play("swish");
      else if (this.state === "STEP_6") SoundFX.play("bend", this.bow.progress);
    }
    this.setProgress(this.bow.progress);
    if (completed) this.finishInteraction();
  }

  pointerEnd(event) {
    if (!this.active || this.awaitingIntro) return;
    if (this.outro.phase !== "idle") {
      this.outro.pointerMove(event);
      this.outro.pointerUp();
    } else this.cancelPointer();
  }

  cancelPointer() {
    if (!this.active || this.awaitingIntro) return;
    SoundFX.loop("tension", false);
    if (this.outro.phase === "charging") this.outro.cancelCharge();
    else if (this.outro.phase === "idle") {
      this.pointerDown = false;
      const releasedDrawEarly = this.state === "STEP_8" && this.bow.drawHoldActive && this.bow.drawPointerHeld;
      this.bow.endInteraction();
      this.setProgress(this.bow.progress);
      if (releasedDrawEarly) this.showDrawReleaseMessage();
      if (!this.bow.cutscene) this.guide.setInteracting(false);
    }
  }

  showDrawReleaseMessage() {
    const dialogue = document.getElementById("continuation-dialogue");
    const progress = document.getElementById("continuation-progress");
    window.clearTimeout(this.drawReleaseMessageTimer);
    this.setProgress(0);
    document.getElementById("continuation-time").textContent = "0.0초 / 4.0초";
    document.getElementById("continuation-text").textContent = "4초 동안 끝까지 당기고 있어야 해!";
    progress.hidden = true;
    dialogue.hidden = false;
    this.drawReleaseMessageTimer = window.setTimeout(() => {
      if (this.state !== "STEP_8" || this.outro.phase !== "idle") return;
      dialogue.hidden = true;
      progress.hidden = false;
    }, 2200);
  }

  setMode(mode) {
    document.getElementById("archery-ui").hidden = mode !== "archery";
    document.getElementById("outro-actions").hidden = mode !== "result";
    document.getElementById("final-actions").hidden = mode !== "finished";
    document.getElementById("continuation-progress").hidden = mode !== "craft";
    document.getElementById("continuation-dialogue").hidden = mode === "archery" || mode === "craft";
    document.getElementById("continuation-help-button").hidden = mode !== "craft";
    if (mode !== "craft") {
      setHelpOpen(false);
      document.getElementById("continuation-rapid-cue").hidden = true;
    }
    this.retryButton.hidden = mode !== "craft";
    stageUI.track.hidden = mode !== "craft";
    if (mode === "result" && this.outro.hitCount > 0) {
      stageUI.showPraise(this.outro.hitCount === 3 ? 100 : this.outro.hitCount === 2 ? 90 : 80);
    }
    if (mode !== "craft") {
      document.getElementById("continuation-step").textContent = mode === "archery" ? "활쏘기 체험" : "각궁 완성";
      document.getElementById("continuation-title").textContent = mode === "archery" ? "과녁을 맞혀 보자!" : mode === "result" ? "활쏘기 결과" : "화랑 입단식";
    }
    if (mode === "finished") this.onComplete();
  }

  update(time, delta) {
    if (this.outro.phase !== "idle") { this.outro.update(time, delta); return; }
    if (this.awaitingIntro) return;
    if (this.celebration) {
      const progress = Math.min((time - this.celebration.start) / 1, 1);
      const rise = THREE.MathUtils.clamp(progress / 0.2, 0, 1);
      const settle = THREE.MathUtils.clamp((progress - 0.8) / 0.2, 0, 1);
      const lift = rise < 1 ? rise * rise * (3 - 2 * rise) * 0.32
        : 0.32 * (1 - settle * settle * (3 - 2 * settle));
      this.bow.group.position.y = this.celebration.baseY + lift;
      if (progress === 1) {
        this.bow.group.position.y = this.celebration.baseY;
        this.celebration = null;
        if (this.index === 7) this.outro.start();
        else this.setStep(this.index + 1);
      }
      return;
    }
    if (this.cameraMove) {
      const move = this.cameraMove;
      const progress = Math.min((time - move.start) / (this.workshop.reducedMotion.matches ? .01 : .65), 1);
      const eased = 1 - (1 - progress) ** 3;
      this.camera.position.lerpVectors(move.from, move.to, eased);
      this.cameraTarget = move.fromTarget.clone().lerp(move.target, eased);
      this.camera.fov = THREE.MathUtils.lerp(move.fromFov, move.fov, eased);
      this.camera.lookAt(this.cameraTarget);
      this.camera.updateProjectionMatrix();
      if (progress === 1) { this.cameraMove = null; if (move.complete) move.complete(); }
    }
    if (this.preparingStage) {
      if (this.bow.updateStageSevenPrep(delta)) {
        this.preparingStage = false;
        this.awaitingIntro = false;
        this.retryButton.disabled = false;
        this.bow.setStep(this.state);
        this.guide.hand.scale.setScalar(1);
        this.guide.playGesture(this.steps[this.index][2], this.state);
      }
      return;
    }
    this.guide.update(time);
    const completed = this.bow.update(time, delta);
    SoundFX.loop("fire", this.state === "STEP_3" && !!this.bow.cutscene);
    if (this.index === 4) {
      document.getElementById("continuation-time").textContent = `${Math.max(0, this.bow.windingRemaining).toFixed(1)}초`;
    }
    this.updateWindingHud();
    if (this.state === "STEP_8") {
      const elapsed = this.bow.drawHoldActive ? this.bow.drawHoldElapsed : 0;
      document.getElementById("continuation-time").textContent = `${elapsed.toFixed(1)}초 / 4.0초`;
      if (this.bow.drawHoldActive) this.setProgress(this.bow.progress);
    }
    if (this.bow.windingFailed) {
      this.bow.windingFailed = false;
      this.pointerDown = false;
      this.awaitingIntro = true;
      this.retryButton.disabled = true;
      this.guide.playGesture(null);
      stageUI.showIntro(
        this.index + 7,
        "미션 실패",
        "10초 안에 30번 연속 터치하지 못했어. 11단계 처음부터 다시 시작하자.",
        "",
        document.getElementById("continuation-progress"),
        () => {
          this.awaitingIntro = false;
          this.bow.setStep(this.state);
          this.guide.playGesture(this.steps[this.index][2], this.state);
          this.setProgress(0);
          this.retryButton.disabled = false;
        }
      );
      return;
    }
    if (completed) {
      SoundFX.loop("fire", false);
      SoundFX.loop("tension", false);
      stageUI.showPraise(100);
      this.celebration = { start: time, baseY: this.bow.group.position.y };
    }
  }
}
