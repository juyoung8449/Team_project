"use strict";

const introPanel = document.getElementById("intro-panel");
const stagePanel = document.getElementById("stage-panel");
const startButton = document.getElementById("start-button");
const backButton = document.getElementById("back-button");
const retryButton = document.getElementById("retry-button");
const stageTitle = document.getElementById("stage-title");
const stageDescription = document.getElementById("stage-description");
const speech = document.getElementById("speech");
const errorMessage = document.getElementById("loading-error");
const resultDialog = document.getElementById("result-dialog");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function updateLandscapeScale() {
  document.documentElement.style.setProperty("--landscape-scale", Math.min(1, innerWidth / 1440, innerHeight / 900));
}
updateLandscapeScale();
window.addEventListener("resize", updateLandscapeScale);
const stageUI = new StageUI(reducedMotion);
const helpButton = document.getElementById("help-button");
const continuationHelpButton = document.getElementById("continuation-help-button");
const helpPanel = document.getElementById("help-panel");
const bendingControls = document.getElementById("bending-controls");
const bendingActions = document.getElementById("bending-actions");
const bendingRetry = document.getElementById("bending-retry");
const heatFinish = document.getElementById("heat-finish");
const woodActions = document.getElementById("wood-actions");
const woodRetry = document.getElementById("wood-retry");
const resultButton = document.getElementById("result-button");
const assemblyInfo = document.getElementById("assembly-info");
const assemblyActions = document.getElementById("assembly-actions");
const assemblyRetry = document.getElementById("assembly-retry");
const glueChoices = document.getElementById("glue-choices");
const glueActions = document.getElementById("glue-actions");
const glueRetry = document.getElementById("glue-retry");
const windingInfo = document.getElementById("winding-info");
const windingPad = document.getElementById("winding-pad");
const windingActions = document.getElementById("winding-actions");
const windingRetry = document.getElementById("winding-retry");

let workshop;
let bending;
let woodwork;
let assembly;
let glue;
let winding;
let earlyProgressStage = 0;
const game = new GameSession(updateStatus);
let pendingBendingRetry = false;
let pendingStageRetry = null;
let pendingFailureView = null;
let glueSelectionError = false;
let tutorialKey = null;
let tutorialDismissed = false;
let tutorialDismissedAt = 0;
let tutorialStart = 0;
let lastAssemblyCount = 0;
let rapidHitAnimation = null;
let heatOverlayLayout = null;

const earlyInstructions = [
  "대나무 양쪽 가이드선을 처음부터 끝까지 따라 그어 완성해 봐.",
  "표시된 상단 부분을 상단 불꽃 위로 올려 좌우로 흔들어 구워봐!",
  "점선을 따라 물소뿔 양끝을 드래그해 다듬어 봐.",
  "10초 안에 화면을 50번 빠르게 터치해 부품을 결합해.",
  "각궁에 맞는 풀을 고르고 두 부품 위를 붓으로 칠해 봐.",
  `가이드 원이나 빈 작업 화면에서 ${WIND_SECONDS}초 안에 한 방향으로 크게 원을 그려 밧줄을 감아 줘.`
];

function bendingInstruction(zone) {
  return zone === 0
    ? "대나무의 표시된 상단 부분을 상단 불꽃 위로 올려 좌우로 흔들어 구워봐!"
    : "대나무의 표시된 하단 부분을 하단 불꽃 위로 올려 좌우로 흔들어 구워봐!";
}

function showEarlyIntro(number, onConfirm) {
  const rule = document.getElementById("stage-rule-text").textContent;
  const progress = document.getElementById("early-craft-progress");
  const target = progress.hidden ? stageUI.track : progress;
  stageUI.showIntro(number, stageTitle.textContent, earlyInstructions[number - 1], rule,
    target, onConfirm);
}

function updateStatus(state) {
  updateStageProgress(state);
  updateEarlyCraftProgress(state);
  document.getElementById("stage-step").textContent = `STEP ${String(state.stage).padStart(2, "0")} / 14`;
  const canPlay = state.phase === "stage" && state.stage === 1;
  const canBend = state.phase === "stage" && state.stage === 2;
  const canSaw = state.phase === "stage" && state.stage === 3;
  const canAssemble = state.phase === "stage" && state.stage === 4;
  const canGlue = state.phase === "stage" && state.stage === 5;
  const canWind = state.phase === "stage" && state.stage === 6;
  stagePanel.classList.toggle("bending", canBend);
  stagePanel.classList.toggle("winding", canWind);
  stagePanel.classList.toggle("trimming", canSaw);
  stageUI.track.classList.toggle("bending-progress", canBend);
  retryButton.disabled = !canPlay;
  document.getElementById("carving-actions").hidden = !canPlay;
  bendingControls.hidden = !canBend || !bending;
  bendingActions.hidden = !canBend || !bending || ["animating", "cooling", "done"].includes(bending.state);
  woodActions.hidden = !canSaw || !woodwork;
  woodRetry.disabled = !canSaw || !woodwork || !woodwork.active;
  assemblyInfo.hidden = !canAssemble || !assembly;
  assemblyActions.hidden = !canAssemble || !assembly;
  glueChoices.hidden = !canGlue || !glue || glue.state !== "choosing";
  glueActions.hidden = !canGlue || !glue || ["finishing", "done"].includes(glue.state);
  windingInfo.hidden = !canWind || !winding;
  windingActions.hidden = !canWind || !winding || ["stacking", "tying", "done"].includes(winding.state);
  windingPad.hidden = !canWind || !winding || !["ready", "running"].includes(winding.state);
  document.getElementById("heat-rules").hidden = !canBend;
  document.getElementById("winding-status").hidden = !canWind;
  document.getElementById("stage-rule-text").textContent = state.stage === 1
    ? "양쪽 가이드선을 처음부터 끝까지 따라가서 진행도 100%를 채워."
    : state.stage === 2 ? `표시된 상단과 하단을 각각 ${HEAT_MIN_SECONDS}~${HEAT_MAX_SUCCESS_SECONDS}초씩 불꽃 위에서 좌우로 흔들어 구워. 손을 떼면 시간이 멈춰.`
      : state.stage === 3 ? "점선을 따라 물소뿔 양끝을 드래그해 다듬어 봐."
        : state.stage === 4 ? `${ASSEMBLY_SECONDS}초 안에 ${ASSEMBLY_TARGET}번 터치해.`
          : state.stage === 5 ? "각궁에 맞는 풀을 고르고 두 부품을 충분히 칠해."
            : `가이드 원이나 작업 화면에서 한 방향으로 약 ${WIND_INPUT_TURNS}바퀴를 ${WIND_SECONDS}초 안에 감아.`;
  if (canPlay && workshop) updateCarvingStatus();
  if (canBend && bending) updateBendingStatus(bending.snapshot());
  if (canSaw && woodwork) updateWoodStatus(woodwork.result());
  if (state.phase === "gameover") {
    stageTitle.textContent = "게임 오버";
    stageDescription.textContent = "게임 오버! 처음부터 다시 도전해 봐.";
  } else if (state.phase === "continuation") {
    stageTitle.textContent = "밧줄 감기 완료!";
    stageDescription.textContent = "다음 공방에서 각궁을 완성해 보자.";
  } else if (state.phase === "complete") {
    stageTitle.textContent = "모든 단계 완료!";
    stageDescription.textContent = "열네 단계를 모두 통과했어!";
  } else if (state.stage === 2) {
    stageTitle.textContent = "대나무 열 성형";
    stageDescription.textContent = bendingInstruction(bending ? bending.zone : 0);
  } else if (state.stage === 3) {
    stageTitle.textContent = "물소뿔 다듬기";
    stageDescription.textContent = "점선을 따라 물소뿔 양끝을 드래그해 다듬어 봐.";
  } else if (state.stage === 4) {
    stageTitle.textContent = "상목과 대나무 결합";
    stageDescription.textContent = `${ASSEMBLY_SECONDS}초 안에 화면을 ${ASSEMBLY_TARGET}번 이상 터치해서 두 부품을 단단히 끼워 맞춰!`;
  } else if (state.stage === 5) {
    stageTitle.textContent = "사포질과 천연 풀칠";
    stageDescription.textContent = !glue || glue.state === "untying"
      ? "묶인 끈을 풀고 있어."
      : glue.state === "sanding" ? "사포로 뿔·목재 부품을 매끄럽게 다듬고 있어."
        : glue.state === "choosing" || glue.state === "failed"
          ? glueSelectionError ? "그 풀은 아니야. 다른 풀을 골라 봐." : "세 가지 접착제 중 각궁에 맞는 풀을 골라 봐."
          : glue.state === "done" ? "풀칠을 마쳤어. 완료를 눌러 다음 단계로 가자."
            : glue.state === "finishing" ? "풀칠한 부품에 광택을 더하고 있어."
              : "정답! 튼튼한 황토색 부레풀을 골랐어! 붓을 드래그해 두 부품에 풀을 칠해 봐.";
  } else if (state.stage === 6) {
    stageTitle.textContent = "적층 결합 · 밧줄 감기";
    stageDescription.textContent = "가이드 원이나 빈 작업 화면에서 빙글빙글 원을 그려 대나무와 뿔을 촘촘하게 감아 줘!";
  } else {
    stageTitle.textContent = "대나무 자르기 · 다듬기";
    stageDescription.textContent = "대나무 양쪽 가이드선을 따라 끝까지 드래그해 외곽선을 따 봐.";
  }
  document.getElementById("early-dialogue-text").textContent = stageDescription.textContent;
}

function updateStageProgress(state, currentProgress = 0, currentComplete = false) {
  if (state.phase === "intro" || state.phase === "transition" || state.phase === "complete") {
    stageUI.track.hidden = true;
    return;
  }
  stageUI.updateProgress(state.phase === "stage" ? state.stage : 0, state.completedStages,
    Math.min(currentComplete ? 100 : 99, currentProgress));
}

function updateEarlyCraftProgress(state, progress) {
  const meter = document.getElementById("early-craft-progress");
  const visible = state.phase === "stage" && state.stage >= 1 && state.stage <= 6 && state.stage !== 2;
  meter.hidden = !visible;
  if (!visible) {
    earlyProgressStage = 0;
    return;
  }
  if (state.stage !== earlyProgressStage) {
    earlyProgressStage = state.stage;
    progress = 0;
  }
  if (progress === undefined) return;
  const percent = Math.max(0, Math.min(100, Math.round(progress)));
  document.getElementById("early-craft-value").textContent = `${percent}%`;
  document.getElementById("early-craft-meter").value = percent;
}

function formatHeatSeconds(seconds) {
  const tenths = seconds > HEAT_MAX_SUCCESS_SECONDS ? Math.ceil(seconds * 10) : Math.floor(seconds * 10);
  return (tenths / 10).toFixed(1);
}

function updateBendingStatus(state) {
  if (game.snapshot().phase !== "stage" || game.snapshot().stage !== 2) return;
  if (state.dragging && !tutorialDismissed) {
    tutorialDismissed = true;
    tutorialDismissedAt = performance.now();
  }
  const inSuccessWindow = state.heat >= HEAT_MIN_SECONDS && state.heat <= HEAT_MAX_SUCCESS_SECONDS;
  const instruction = inSuccessWindow && state.state === "ready"
    ? "적정 시간이야! 불에서 빼기 버튼을 눌러."
    : state.state === "animating" ? "불에서 뺀 대나무를 말고 있어."
      : bendingInstruction(state.zone);
  for (const id of ["stage-description", "early-dialogue-text", "heat-floating"]) {
    const element = document.getElementById(id);
    if (element.textContent !== instruction) element.textContent = instruction;
  }
  document.getElementById("heat-zone").textContent = state.zone === 0 ? "상단 가열" : "하단 가열";
  const displayHeat = formatHeatSeconds(state.heat);
  document.getElementById("heat-time").textContent = `${displayHeat}초`;
  const progress = document.getElementById("heat-progress");
  progress.style.setProperty("--success-start", `${HEAT_MIN_SECONDS / HEAT_LIMIT_SECONDS * 100}%`);
  progress.style.setProperty("--success-width", `${(HEAT_MAX_SUCCESS_SECONDS - HEAT_MIN_SECONDS) / HEAT_LIMIT_SECONDS * 100}%`);
  progress.style.setProperty("--heat-position", `${state.heat / HEAT_LIMIT_SECONDS * 100}%`);
  progress.setAttribute("aria-valuenow", state.heat.toFixed(3));
  progress.setAttribute("aria-valuetext", `${displayHeat}초 / ${HEAT_LIMIT_SECONDS}초, 성공 구간 ${HEAT_MIN_SECONDS}~${HEAT_MAX_SUCCESS_SECONDS}초`);
  const completedZones = state.results.filter((result) => result && result.kind === "success").length;
  const currentZone = state.results[state.zone] ? 0 : state.heat / HEAT_LIMIT_SECONDS;
  const completed = state.state === "done" && completedZones === 2;
  updateStageProgress(game.snapshot(), (completedZones + currentZone) * 50, completed);
  const status = state.heat < HEAT_MIN_SECONDS ? "가열 진행" : state.heat <= HEAT_MAX_SUCCESS_SECONDS ? "적정 가열" : "과열";
  const message = state.state === "waiting" ? "작업대를 준비하고 있어."
    : state.state === "animating" ? "불에서 뺀 대나무를 말고 있어."
      : state.state === "cooling" ? "대나무를 식히고 있어."
        : state.state === "done" ? completed ? "열 성형 완료 · 완료를 눌러 다음 단계로 가자." : "다시하기를 눌러 재도전해."
          : inSuccessWindow ? "적정 시간이야! 불에서 빼기 버튼을 눌러."
            : `${status} · ${state.heating ? "🔥 가열 중!" : state.dragging && state.inHeat ? "좌우로 움직여 가열" : "누적 시간 유지 · 불 위로 이동"}`;
  document.getElementById("heat-status").textContent = message;
  const labels = { success: "적정", under: "미달", over: "과열" };
  document.getElementById("heat-results").textContent = state.results.map((result, index) =>
    `${index === 0 ? "상단" : "하단"}: ${result ? labels[result.kind] : "대기"}`).join(" · ");
  heatFinish.disabled = state.state !== "ready";
  bendingRetry.disabled = state.state === "waiting";
  bendingActions.hidden = state.state === "animating" || state.state === "cooling" || completed;
}

function startBending() {
  showEarlyIntro(2, () => {
    workshop.strip.visible = false;
    bending = new BambooBendingGame(workshop, updateBendingStatus, finishBending);
    workshop.bending = bending;
    document.getElementById("heat-rules").textContent = `${HEAT_MIN_SECONDS}초 미만 미달 · ${HEAT_MIN_SECONDS}~${HEAT_MAX_SUCCESS_SECONDS}초 성공 · ${HEAT_MAX_SUCCESS_SECONDS}초 초과 실패 (최대 ${HEAT_LIMIT_SECONDS}초)`;
    updateStatus(game.snapshot());
    focusBending();
  });
}

function focusBending() {
  workshop.moveCameraTo(new THREE.Vector3(1.15, 3.1, 2.3), new THREE.Vector3(1.15, 1.3, 0.25), () => {
    bending.activate();
    stageTitle.focus({ preventScroll: true });
  });
}

function finishBending(result) {
  const passed = result.results.every((item) => item && item.kind === "success");
  if (passed) {
    celebrateStage(() => {
      game.finishStage(true);
      startWoodwork();
    });
    return;
  }
  const labels = { success: "적정", under: "가열 미달", over: "과열" };
  const details = result.results.map((item, index) => `${index === 0 ? "상단" : "하단"} ${item ? `${labels[item.kind]} (${formatHeatSeconds(item.seconds)}초)` : "대기"}`).join(", ");
  document.getElementById("result-title").textContent = "열 성형 실패";
  document.getElementById("result-message").textContent = `${details}. 양쪽 모두 적정 시간만큼 가열해야 해. 2단계부터 다시 도전해 봐.`;
  pendingBendingRetry = true;
  resultButton.textContent = "2단계 다시하기";
  showResult();
}

function startWoodwork() {
  showEarlyIntro(3, () => {
    bending.fire.visible = false;
    bending.wood.visible = false;
    woodwork = new WoodworkGame(workshop, bending, updateWoodStatus);
    workshop.woodwork = woodwork;
    updateStatus(game.snapshot());
    workshop.moveCamera(true, () => {
      woodwork.activate();
      updateStatus(game.snapshot());
      stageTitle.focus({ preventScroll: true });
    });
  });
}

function updateWoodStatus(result) {
  const state = game.snapshot();
  if (state.phase !== "stage" || state.stage !== 3) return;
  updateEarlyCraftProgress(state, result.progress);
  updateStageProgress(state, result.progress, result.passed);
  if (result.passed && woodwork && woodwork.active) finishWoodwork();
}

function finishWoodwork() {
  if (!woodwork || !woodwork.active || !woodwork.result().passed) return;
  SoundFX.play("snap");
  woodwork.stop();
  updateStatus(game.snapshot());
  woodActions.hidden = true;
  workshop.moveCameraTo(new THREE.Vector3(1.45, 3.8, 2.5), new THREE.Vector3(1.45, 1.15, -0.3), () => {
    woodwork.unfold(() => {
      celebrateStage(() => {
        game.finishStage(true);
        startAssembly();
      });
    });
  });
}

function updateAssemblyStatus(state) {
  if (game.snapshot().phase !== "stage" || game.snapshot().stage !== 4) return;
  updateEarlyCraftProgress(game.snapshot(), state.count / ASSEMBLY_TARGET * 100);
  updateStageProgress(game.snapshot(), state.count / ASSEMBLY_TARGET * 100, state.count >= ASSEMBLY_TARGET);
  const remaining = Math.ceil(state.remaining * 10) / 10;
  const isSanding = state.state === "sanding";
  const timeText = isSanding ? "사포질 중" : `${remaining.toFixed(1)}초`;
  const countText = isSanding ? "사포가 두 부품을 다듬는 중" : `${state.count} / ${ASSEMBLY_TARGET}회`;
  const time = document.getElementById("assembly-time");
  const count = document.getElementById("assembly-count");
  if (time.textContent !== timeText) time.textContent = timeText;
  if (count.textContent !== countText) count.textContent = countText;
  if (game.snapshot().stage === 4) {
    stageDescription.textContent = isSanding
      ? "사포가 활 부품과 대나무를 다듬고 있어. 마무리되면 화면을 빠르게 터치해 두 부품을 끼워 맞춰!"
      : `${ASSEMBLY_SECONDS}초 안에 화면을 ${ASSEMBLY_TARGET}번 터치해 두 부품을 끼워 맞춰!`;
  }
  const progress = document.getElementById("assembly-progress");
  if (progress.max !== ASSEMBLY_TARGET) progress.max = ASSEMBLY_TARGET;
  if (progress.value !== state.count) progress.value = state.count;
  const waiting = state.state === "waiting";
  const animating = state.state === "sanding" || state.state === "tying" || state.state === "failing";
  if (assemblyRetry.disabled !== animating) assemblyRetry.disabled = animating;
  if (state.count > lastAssemblyCount && !reducedMotion.matches) {
    if (rapidHitAnimation) rapidHitAnimation.cancel();
    rapidHitAnimation = document.getElementById("rapid-badge").animate([{ transform: "scale(1)" }, { transform: "scale(1.35) rotate(-8deg)" }, { transform: "scale(1)" }],
      { duration: 180, easing: "ease-out" });
  }
  lastAssemblyCount = state.count;
}

function startAssembly() {
  showEarlyIntro(4, () => {
    lastAssemblyCount = 0;
    document.getElementById("assembly-time").textContent = "사포질 중";
    document.getElementById("assembly-count").textContent = "사포가 활 부품과 대나무를 다듬고 있어";
    game.resetAttempt();
    assembly = new AssemblyGame(workshop, woodwork, bending, updateAssemblyStatus, finishAssembly);
    workshop.assembly = assembly;
    updateStatus(game.snapshot());
    stageTitle.focus({ preventScroll: true });
  });
}

function finishAssembly(passed) {
  if (passed) {
    assemblyActions.hidden = true;
    celebrateStage(() => {
      game.finishStage(true);
      startGlue();
    });
    return;
  } else {
    game.finishStage(false);
    document.getElementById("result-title").textContent = "게임 오버";
    document.getElementById("result-message").textContent = "목표 횟수를 채우지 못했어. 4단계부터 다시 도전해 봐.";
    resultButton.textContent = "4단계 다시하기";
    pendingStageRetry = retryAssemblyStage;
  }
  showResult();
}

function updateGlueStatus(state) {
  if (game.snapshot().phase !== "stage" || game.snapshot().stage !== 5) return;
  const progress = (state.progress[0] + state.progress[1]) / 2;
  updateEarlyCraftProgress(game.snapshot(), progress);
  updateStatus(game.snapshot());
  updateStageProgress(game.snapshot(), progress, state.state === "done");
}

function startGlue() {
  showEarlyIntro(5, () => {
    glueSelectionError = false;
    game.resetAttempt();
    glue = new GlueGame(workshop, assembly, woodwork, updateGlueStatus, wrongGlue, finishGlue);
    workshop.glue = glue;
    updateStatus(game.snapshot());
    workshop.moveCameraTo(new THREE.Vector3(1.45, 3.5, 2.2), new THREE.Vector3(1.45, 1.15, 0.25), () => {
      glue.startIntro();
      stageTitle.focus({ preventScroll: true });
    });
  });
}

function wrongGlue() {
  glueSelectionError = true;
  glue.retrySelection();
}

function finishGlue() {
  updateGlueStatus(glue.snapshot());
  celebrateStage(() => {
    game.finishStage(true);
    startWinding();
  });
}

function updateWindingStatus(state) {
  if (game.snapshot().phase !== "stage" || game.snapshot().stage !== 6) return;
  updateEarlyCraftProgress(game.snapshot(), state.progress * 100);
  updateStageProgress(game.snapshot(), state.progress * 100, state.state === "done");
  const percent = Math.floor(state.progress * 100);
  const time = `${(Math.ceil(state.remaining * 10) / 10).toFixed(1)}초`;
  const percentElement = document.getElementById("winding-percent");
  const timeElement = document.getElementById("winding-time");
  if (percentElement.textContent !== `${percent}%`) percentElement.textContent = `${percent}%`;
  if (timeElement.textContent !== time) timeElement.textContent = time;
  document.getElementById("winding-progress").value = state.progress * 100;
  document.getElementById("winding-status").textContent = state.message || (
    state.state === "stacking" ? "부품을 겹쳐 붙이고 있어."
      : state.state === "tying" ? "마지막 매듭을 조이고 있어."
        : state.state === "failed" ? "다시하기를 눌러 재도전해."
          : `한 방향으로 약 ${WIND_INPUT_TURNS}바퀴 · 첫 드래그부터 ${WIND_SECONDS}초`);
  windingPad.hidden = !["ready", "running"].includes(state.state);
  windingRetry.disabled = !["ready", "running", "failed"].includes(state.state);
  windingActions.hidden = ["stacking", "tying", "done"].includes(state.state);
}

function startWinding() {
  showEarlyIntro(6, () => {
    game.resetAttempt();
    winding = new WindingGame(workshop, assembly, glue, windingPad, updateWindingStatus, finishWinding);
    workshop.winding = winding;
    updateStatus(game.snapshot());
    updateWindingStatus(winding.snapshot());
    workshop.moveCameraTo(new THREE.Vector3(1.45, 3.5, 2.2), new THREE.Vector3(1.45, 1.15, 0.25), () => {
      stageTitle.focus({ preventScroll: true });
    });
  });
}

function finishWinding(passed, reason) {
  if (passed) {
    celebrateStage(() => {
      game.finishStage(true);
      stagePanel.hidden = true;
      workshop.continuation.start();
    });
    return;
  } else {
    game.finishStage(false);
    document.getElementById("result-title").textContent = "게임 오버";
    const cause = reason === "time" ? "제한 시간 안에 끝까지 감지 못했어." : "밧줄을 충분히 감지 못했어.";
    document.getElementById("result-message").textContent = `${cause} 6단계부터 다시 도전해 봐.`;
    resultButton.textContent = "6단계 다시하기";
    pendingStageRetry = retryWindingStage;
  }
  showResult();
}

function celebrateStage(onComplete) {
  stageUI.showPraise(100);
  workshop.floatTableObjects(onComplete);
}

function showResult() {
  setHelpOpen(false);
  workshop.earlyGuide.group.visible = false;
  workshop.character.visible = true;
  pendingFailureView = {
    position: workshop.camera.position.clone(),
    target: workshop.cameraTarget.clone(),
    fov: workshop.camera.fov
  };
  workshop.moveCamera(false);
  resultDialog.showModal();
}

function restoreFailureView() {
  if (!pendingFailureView) return;
  workshop.transition = null;
  workshop.camera.position.copy(pendingFailureView.position);
  workshop.cameraTarget.copy(pendingFailureView.target);
  workshop.camera.fov = pendingFailureView.fov;
  workshop.camera.lookAt(workshop.cameraTarget);
  workshop.camera.updateProjectionMatrix();
  workshop.camera.updateMatrixWorld(true);
  pendingFailureView = null;
}

function updateCarvingStatus() {
  if (!workshop || game.snapshot().phase !== "stage" || game.snapshot().stage !== 1) return;
  const result = workshop.carvingResult();
  updateEarlyCraftProgress(game.snapshot(), result.progress);
  updateStageProgress(game.snapshot(), result.passed ? 100 : result.progress, result.passed);
  if (result.passed && workshop.carving) finishCarving();
}

function resetCarving() {
  workshop.rotateBamboo(0, true);
  workshop.resetCarving();
  resetTutorial();
  game.resetAttempt();
}

function setHelpOpen(open) {
  helpPanel.hidden = !open;
  document.querySelector(".app").classList.toggle("help-open", open);
  helpButton.setAttribute("aria-expanded", String(open));
  continuationHelpButton.setAttribute("aria-expanded", String(open));
}

helpButton.addEventListener("click", () => setHelpOpen(helpPanel.hidden));
continuationHelpButton.addEventListener("click", () => setHelpOpen(helpPanel.hidden));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !helpPanel.hidden && !resultDialog.open) {
    setHelpOpen(false);
    (document.getElementById("continuation-panel").hidden ? helpButton : continuationHelpButton).focus();
  }
  if (event.code === "Space" && game.snapshot().stage === 4 &&
      !(event.target instanceof Element && event.target.closest("button, input, select, textarea, dialog"))) {
    dismissTutorial();
  }
});

function resetTutorial() {
  tutorialKey = null;
  tutorialDismissed = false;
  if (workshop && workshop.earlyGuide) workshop.earlyGuide.group.visible = false;
}

function dismissTutorial(event) {
  if (event && (!event.isPrimary || event.button !== 0)) return;
  if (game.snapshot().phase === "stage" && game.snapshot().stage === 2) return;
  if (!workshop || !workshop.earlyGuide || !workshop.earlyGuide.group.visible || tutorialDismissed) return;
  tutorialDismissed = true;
  tutorialDismissedAt = performance.now();
}

windingPad.addEventListener("pointerdown", dismissTutorial);
stagePanel.addEventListener("pointerdown", dismissTutorial);

function updateHeatOverlay(show, showGuide = false) {
  const floating = document.getElementById("heat-floating");
  const arrow = document.getElementById("heat-arrow");
  const active = document.getElementById("heat-active");
  floating.hidden = !show;
  arrow.toggleAttribute("hidden", !show || !showGuide);
  active.hidden = !show || !bending.heating;
  if (!show) { heatOverlayLayout = null; return; }
  const rect = workshop.renderer.domElement.getBoundingClientRect();
  const project = (point) => {
    point.project(workshop.camera);
    return { x: rect.left + (point.x + 1) * rect.width / 2, y: rect.top + (1 - point.y) * rect.height / 2 };
  };
  const marker = bending.marker.getWorldPosition(new THREE.Vector3());
  const fire = bending.fire.getWorldPosition(new THREE.Vector3());
  fire.y = marker.y;
  const from = project(marker);
  const to = project(fire.clone());
  const edge = project(fire.clone().add(new THREE.Vector3(HEAT_RADIUS, 0, 0)));
  const radius = Math.max(35, Math.hypot(edge.x - to.x, edge.y - to.y));
  const layoutStyle = document.documentElement.style;
  const layoutKey = `${innerWidth}:${innerHeight}:${Math.round(from.x)}:${Math.round(from.y)}:${bending.zone}:${Math.floor(bending.heat)}:${bending.heating}:${layoutStyle.getPropertyValue("--guide-top")}:${layoutStyle.getPropertyValue("--guide-max-height")}`;
  if (!heatOverlayLayout || heatOverlayLayout.key !== layoutKey) {
    const width = floating.offsetWidth;
    const height = floating.offsetHeight;
    const desiredX = Math.max(width / 2 + 8, Math.min(innerWidth - width / 2 - 8, from.x));
    const desiredTop = from.y - 36 - height;
    const obstacles = [".hud-header", "#stage-progress-track", ".heat-info", "#early-dialogue", "#bending-actions"]
      .map((selector) => document.querySelector(selector).getBoundingClientRect());
    obstacles.push({ left: to.x - radius, right: to.x + radius, top: to.y - radius, bottom: to.y + radius });
    const xs = [desiredX, width / 2 + 8, innerWidth - width / 2 - 8,
      ...obstacles.flatMap((box) => [box.left - width / 2 - 8, box.right + width / 2 + 8])];
    const tops = [desiredTop, from.y + 24, ...obstacles.flatMap((box) => [box.bottom + 8, box.top - height - 8])];
    let best = null;
    for (const x of xs) for (const top of tops) {
      if (x - width / 2 < 8 || x + width / 2 > innerWidth - 8 || top < 8 || top + height > innerHeight - 8) continue;
      if (obstacles.some((box) => x + width / 2 > box.left && x - width / 2 < box.right && top + height > box.top && top < box.bottom)) continue;
      const distance = Math.abs(top - desiredTop) + Math.abs(x - desiredX);
      if (!best || distance < best.distance) best = { x, top, distance };
    }
    const x = best ? best.x : desiredX;
    const top = best ? best.top : Math.max(8, Math.min(innerHeight - height - 8, desiredTop));
    heatOverlayLayout = { key: layoutKey };
    floating.style.left = `${x}px`;
    floating.style.top = `${top + height}px`;
  }
  active.style.left = `${to.x}px`;
  active.style.top = `${to.y}px`;
  if (showGuide) {
    const line = document.getElementById("heat-arrow-line");
    const nearFire = bending.isNearFire();
    line.setAttribute("x1", nearFire ? to.x - 35 : from.x);
    line.setAttribute("y1", nearFire ? to.y : from.y);
    line.setAttribute("x2", nearFire ? to.x + 35 : to.x);
    line.setAttribute("y2", to.y);
    if (nearFire) line.setAttribute("marker-start", "url(#heat-arrowhead)");
    else line.removeAttribute("marker-start");
  }
}

function updateTutorial(now) {
  const state = game.snapshot();
  if (!workshop.continuationActive) SoundFX.loop("fire", state.phase === "stage" && state.stage === 2 && !!bending && bending.state === "ready" && bending.heating && !stageUI.dialog.open && !resultDialog.open);
  if (state.phase === "stage" && state.stage === 5 && glue && glue.state === "sanding" && !stageUI.dialog.open && !resultDialog.open) SoundFX.play("sand");
  const rapidCue = document.getElementById("rapid-cue");
  const showRapid = !stagePanel.hidden && !stageUI.dialog.open && !resultDialog.open && state.phase === "stage" &&
    state.stage === 4 && assembly && ["waiting", "running"].includes(assembly.state);
  rapidCue.hidden = !showRapid;
  if (showRapid) {
    const point = assembly.assemblyRoot.getWorldPosition(new THREE.Vector3());
    point.y = WORKPIECE_BASE_Y + 0.15;
    point.project(workshop.camera);
    const rect = workshop.renderer.domElement.getBoundingClientRect();
    rapidCue.style.left = `${rect.left + (point.x + 1) * rect.width / 2}px`;
    rapidCue.style.top = `${rect.top + (1 - point.y) * rect.height / 2}px`;
  }
  if (stagePanel.hidden || stageUI.dialog.open || resultDialog.open || state.phase !== "stage" || workshop.transition) {
    workshop.earlyGuide.group.visible = false;
    updateHeatOverlay(false);
    return;
  }
  let key = null;
  if (state.stage === 1 && workshop.carving) key = "carving";
  else if (state.stage === 2 && bending && bending.state === "ready") key = `bending-${bending.zone}`;
  else if (state.stage === 4 && assembly && ["waiting", "running"].includes(assembly.state)) key = "assembly";
  else if (state.stage === 5 && glue && glue.state === "choosing") key = "glue-choosing";
  else if (state.stage === 5 && glue && glue.state === "painting") key = "glue-painting";
  else if (state.stage === 6 && winding && ["ready", "running"].includes(winding.state)) key = "winding";
  if (!key) {
    workshop.earlyGuide.group.visible = false;
    updateHeatOverlay(false);
    return;
  }
  if (key !== tutorialKey) {
    tutorialKey = key;
    tutorialDismissed = false;
    tutorialStart = now;
  }
  if (key.startsWith("bending-")) {
    const idle = now - bending.lastInteractionAt >= 2500;
    if (bending.dragging && !idle && !tutorialDismissed) {
      tutorialDismissed = true;
      tutorialDismissedAt = now;
    } else if (tutorialDismissed && idle) {
      tutorialDismissed = false;
      tutorialStart = now;
    }
    updateHeatOverlay(true, !tutorialDismissed && (!bending.dragging || idle));
  } else {
    updateHeatOverlay(false);
  }
  const opacity = tutorialDismissed ? Math.max(0, 1 - (now - tutorialDismissedAt) / 250) : 1;
  if (!opacity) {
    workshop.earlyGuide.group.visible = false;
    return;
  }

  const cycleDuration = key === "glue-choosing" ? 9000 : key === "glue-painting" ? 8000 : 3000;
  const elapsed = reducedMotion.matches ? cycleDuration / 4 : now - tutorialStart;
  const cycle = (elapsed % cycleDuration) / cycleDuration;
  let x;
  let y;
  let point;
  if (key === "glue-choosing") {
    const rect = glueChoices.querySelector('[data-glue="2"]').getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top - 6 - (reducedMotion.matches ? 0 : (1 - Math.cos(elapsed / 250)) * 4);
  } else if (key === "glue-painting") {
    const passDuration = cycleDuration / 4;
    const pass = Math.floor(elapsed / passDuration) % 4;
    const passProgress = (elapsed % passDuration) / passDuration;
    const targetIndex = pass < 2 ? 0 : 1;
    const target = glue.targets[targetIndex];
    let path;
    if (targetIndex === 0) {
      path = target.points.filter((_, index) => index % 3 === 1).sort((a, b) => a.x - b.x);
    } else {
      const centerZ = target.points.reduce((sum, point) => sum + point.z, 0) / target.points.length;
      path = target.points.filter((_, index) => index % 5 === 2)
        .sort((a, b) => Math.atan2(a.z - centerZ, a.x) - Math.atan2(b.z - centerZ, b.x));
    }
    if (path.length < 2) path = [...target.points].sort((a, b) => a.x - b.x);
    const pathProgress = pass % 2 === 0 ? passProgress : 1 - passProgress;
    const pathIndex = Math.min(path.length - 1, Math.floor(pathProgress * (path.length - 1)));
    point = workshop.table.localToWorld(path[pathIndex].clone());
    point.project(workshop.camera);
    const rect = workshop.renderer.domElement.getBoundingClientRect();
    x = rect.left + (point.x + 1) * rect.width / 2;
    y = rect.top + (1 - point.y) * rect.height / 2;
  } else if (key === "winding") {
    const rect = windingPad.getBoundingClientRect();
    const angle = cycle * Math.PI * 2 - Math.PI / 2;
    x = rect.left + rect.width * (0.5 + 0.38 * Math.cos(angle));
    y = rect.top + rect.height * (0.5 + 0.38 * Math.sin(angle));
  } else {
    if (key === "carving") {
      const object = workshop.strip;
      const gameObject = workshop;
      const along = -gameObject.halfLength + gameObject.halfLength * 2 * cycle;
      const side = Math.floor(elapsed / cycleDuration) % 2 ? -1 : 1;
      point = object.localToWorld(new THREE.Vector3(along, BAMBOO_THICKNESS, side * gameObject.guideWidth(along)));
    } else if (key.startsWith("bending-")) {
      const start = bending.marker.getWorldPosition(new THREE.Vector3());
      const end = bending.fire.getWorldPosition(new THREE.Vector3());
      end.y = start.y;
      point = start.lerp(end, Math.min(1, cycle * 3));
      if (cycle >= 1 / 3) point.x += Math.sin((cycle - 1 / 3) * Math.PI * 6) * 0.1;
    } else if (key === "assembly") {
      point = assembly.assemblyRoot.getWorldPosition(new THREE.Vector3());
      point.y = WORKPIECE_BASE_Y + 0.15;
    } else {
      const target = glue.targets[Math.floor(elapsed / cycleDuration) % 2];
      const index = Math.min(target.points.length - 1, Math.floor(cycle * target.points.length));
      point = workshop.table.localToWorld(target.points[index].clone());
    }
    point.project(workshop.camera);
    const rect = workshop.renderer.domElement.getBoundingClientRect();
    x = rect.left + (point.x + 1) * rect.width / 2;
    y = rect.top + (1 - point.y) * rect.height / 2;
  }
  if (key === "assembly" && !reducedMotion.matches) {
    y += 7 * (1 - Math.cos(elapsed * Math.PI / 450)) / 2;
  }
  workshop.earlyGuide.showScreenGuide(x, y, workshop.renderer.domElement, workshop.camera, opacity, key === "glue-choosing");
}

try {
  if (typeof THREE === "undefined") throw new Error("Three.js CDN을 불러오지 못했습니다.");
  if (typeof BambooBendingGame !== "function") throw new Error("열 성형 게임 파일을 불러오지 못했습니다.");
  if (typeof WoodworkGame !== "function") throw new Error("목재 재단 게임 파일을 불러오지 못했습니다.");
  if (typeof AssemblyGame !== "function") throw new Error("부품 결합 게임 파일을 불러오지 못했습니다.");
  if (typeof GlueGame !== "function") throw new Error("풀칠 게임 파일을 불러오지 못했습니다.");
  if (typeof WindingGame !== "function") throw new Error("밧줄 감기 게임 파일을 불러오지 못했습니다.");
  workshop = new WorkshopScene(document.getElementById("scene-container"), reducedMotion);
  workshop.continuation = new ContinuationGame(workshop, () => game.completeContinuation());
  workshop.earlyGuide = new GestureGuide();
  workshop.earlyGuide.prepareScreenGuide(workshop.camera);
  workshop.onCarve = () => {
    updateCarvingStatus();
  };
  workshop.onFrame = updateTutorial;
  workshop.renderer.domElement.addEventListener("pointerdown", dismissTutorial);
  startButton.disabled = false;
} catch (error) {
  console.error("3D 무대 초기화 실패:", error);
  errorMessage.hidden = false;
  startButton.textContent = "3D 화면을 불러올 수 없어요";
}

startButton.addEventListener("click", () => {
  game.start();
  startButton.disabled = true;
  speech.hidden = true;
  introPanel.hidden = true;
  workshop.moveCamera(true, () => {
    workshop.splitBamboo(() => {
      game.enterStage();
      introPanel.hidden = true;
      stagePanel.hidden = false;
      updateStatus(game.snapshot());
      showEarlyIntro(1, () => {
        workshop.setCarving(true);
        updateStatus(game.snapshot());
        stageTitle.focus({ preventScroll: true });
      });
    });
  });
});

retryButton.addEventListener("click", () => {
  resetCarving();
});

function finishCarving() {
  if (!workshop.carving || game.snapshot().phase !== "stage" || game.snapshot().stage !== 1) return;
  const result = workshop.carvingResult();
  if (!result.passed) return;
  SoundFX.play("snap");
  stageUI.showPraise(100);
  workshop.setCarving(false);
  workshop.completeCarving(() => {
    game.finishStage(true);
    startBending();
  });
}

resultButton.addEventListener("click", () => resultDialog.close());
resultDialog.addEventListener("cancel", (event) => {
  if (game.snapshot().phase === "gameover") event.preventDefault();
});
resultDialog.addEventListener("close", () => {
  if (game.snapshot().phase === "gameover") {
    const retryStage = pendingStageRetry;
    pendingStageRetry = null;
    if (retryStage) retryStage();
  } else if (pendingBendingRetry) {
    pendingBendingRetry = false;
    resetBending();
    bending.activate();
    restoreFailureView();
  }
  resultButton.textContent = "확인";
});

function resetBending() {
  resetTutorial();
  bending.reset();
  game.resetAttempt();
}

bendingRetry.addEventListener("click", () => {
  resetBending();
  bending.activate();
});

heatFinish.addEventListener("click", () => bending.finishHeating());

woodRetry.addEventListener("click", () => {
  resetTutorial();
  woodwork.reset();
  game.resetAttempt();
  woodwork.activate();
  updateStatus(game.snapshot());
});

windingRetry.addEventListener("click", () => {
  resetTutorial();
  winding.reset();
  game.resetAttempt();
  updateStatus(game.snapshot());
});
glueRetry.addEventListener("click", () => {
  if (!glue || !["untying", "sanding", "choosing", "failed", "painting"].includes(glue.state)) return;
  resetTutorial();
  glue.dispose();
  glueSelectionError = false;
  game.resetAttempt();
  glue = new GlueGame(workshop, assembly, woodwork, updateGlueStatus, wrongGlue, finishGlue);
  workshop.glue = glue;
  glue.startIntro();
  updateStatus(game.snapshot());
  updateGlueStatus(glue.snapshot());
});
glueChoices.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-glue]");
  if (button && glue) {
    dismissTutorial();
    glueSelectionError = false;
    glue.choose(Number(button.dataset.glue));
  }
});
assemblyRetry.addEventListener("click", () => {
  retryAssemblyStage();
});

function retryAssemblyStage() {
  resetTutorial();
  assembly.reset();
  game.resetAttempt();
  updateStatus(game.snapshot());
  updateAssemblyStatus(assembly.snapshot());
  restoreFailureView();
}

function retryWindingStage() {
  resetTutorial();
  winding.reset();
  game.resetAttempt();
  updateStatus(game.snapshot());
  updateWindingStatus(winding.snapshot());
  restoreFailureView();
}

function resetToIntro() {
  if (winding) {
    winding.dispose();
    workshop.winding = null;
    winding = null;
  }
  if (glue) {
    glue.dispose();
    workshop.glue = null;
    glue = null;
  }
  if (assembly) {
    assembly.dispose();
    workshop.assembly = null;
    assembly = null;
  }
  if (woodwork) {
    woodwork.dispose();
    workshop.woodwork = null;
    woodwork = null;
  }
  if (bending) {
    bending.dispose();
    workshop.bending = null;
    bending = null;
  }
  pendingBendingRetry = false;
  pendingStageRetry = null;
  pendingFailureView = null;
  setHelpOpen(false);
  resetTutorial();
  document.getElementById("rapid-cue").hidden = true;
  game.reset();
  workshop.showIntro();
  stagePanel.hidden = true;
  introPanel.hidden = false;
  speech.hidden = false;
  workshop.moveCamera(false);
  startButton.disabled = false;
  startButton.focus({ preventScroll: true });
}

backButton.addEventListener("click", resetToIntro);
