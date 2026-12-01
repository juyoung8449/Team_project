"use strict";

window.getStageCameraPose = function (camera) {
  return camera && {
    position: camera.position.toArray(),
    rotation: camera.quaternion.toArray(),
    fov: camera.fov
  };
};

window.createStageCameraTransition = function (camera, renderer, scene) {
  let move = null;

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.data?.type !== "stage-camera-move" || move) return;
    const { position, rotation, fov } = event.data.pose ?? {};
    if (!Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite)
      || !Array.isArray(rotation) || rotation.length !== 4 || !rotation.every(Number.isFinite)
      || !Number.isFinite(fov) || fov <= 0 || fov >= 180) return;

    move = {
      stage: event.data.stage,
      camera: camera.clone(),
      fromPosition: camera.position.clone(),
      fromRotation: camera.quaternion.clone(),
      fromFov: camera.fov,
      toPosition: camera.position.clone().fromArray(position),
      toRotation: camera.quaternion.clone().fromArray(rotation).normalize(),
      toFov: fov,
      startedAt: performance.now(),
      finished: false
    };
    document.body.classList.add("is-moving-to-next-stage");
  });

  return function render() {
    if (!move) {
      renderer.render(scene, camera);
      return;
    }

    const progress = Math.min(1, (performance.now() - move.startedAt) / 900);
    const eased = progress * progress * (3 - 2 * progress);
    move.camera.position.lerpVectors(move.fromPosition, move.toPosition, eased);
    move.camera.quaternion.slerpQuaternions(move.fromRotation, move.toRotation, eased);
    move.camera.aspect = camera.aspect;
    move.camera.fov = move.fromFov + (move.toFov - move.fromFov) * eased;
    move.camera.updateProjectionMatrix();
    renderer.render(scene, move.camera);

    if (progress === 1 && !move.finished) {
      move.finished = true;
      window.parent.postMessage({ type: "stage-camera-finished", stage: move.stage }, "*");
    }
  };
};
