import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js").then((THREE) => {
  const host = document.getElementById("intro-arrow");
  const scene = new THREE.Scene();
  const {
    arrow, shaftRadius, arrowScale, featherScale, targetY, arrowFeatherOrientation, createFeather
  } = createFletchingArrow(THREE);
  for (const side of [-1, 1]) {
    const feather = createFeather(side);
    feather.position.set(0, targetY, -side * shaftRadius);
    feather.quaternion.copy(arrowFeatherOrientation);
    feather.scale.setScalar(featherScale / arrowScale);
    arrow.add(feather);
  }
  arrow.scale.setScalar(arrowScale);
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const featherFrontAngle = -Math.PI / 2;
  spin.rotation.y = featherFrontAngle;
  arrow.position.sub(new THREE.Box3().setFromObject(arrow, true).getCenter(new THREE.Vector3()));
  spin.add(arrow);
  group.add(spin);
  group.rotation.z = -0.85;
  scene.add(group);
  const displaySize = new THREE.Box3().setFromObject(group, true).getSize(new THREE.Vector3());

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfff2e0, 0xaab6d0, 2.1));
  const key = new THREE.DirectionalLight(0xffe0b5, 2.5);
  key.position.set(-4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xa9c8ff, 0.95);
  fill.position.set(4, 3, 2);
  scene.add(fill);

  function render() {
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    camera.aspect = width / height;
    const halfView = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(displaySize.y / 0.67, displaySize.x / (camera.aspect * 0.78)) / (2 * halfView);
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function updateMotion() {
    spin.rotation.y = featherFrontAngle;
    if (reducedMotion.matches) {
      renderer.setAnimationLoop(null);
      render();
      return;
    }
    let firstFrame;
    renderer.setAnimationLoop((timestamp) => {
      firstFrame ??= timestamp;
      const elapsed = Math.max(0, timestamp - firstFrame - 850);
      const accelerationTime = 900;
      const ramp = Math.min(elapsed, accelerationTime);
      const rotationTime = elapsed - ramp + ramp * ramp / (2 * accelerationTime);
      spin.rotation.y = featherFrontAngle + (rotationTime % 8000) / 8000 * Math.PI * 2;
      render();
    });
  }

  new ResizeObserver(resize).observe(host);
  resize();
  updateMotion();
  reducedMotion.addEventListener("change", updateMotion);
}).catch((error) => {
  console.error("Unable to load the finished arrow.", error);
  document.querySelector(".arrow-fallback").hidden = false;
});
