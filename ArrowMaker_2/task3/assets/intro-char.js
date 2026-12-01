import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js").then((THREE) => {
  const host = document.getElementById("intro-char");
  const scene = new THREE.Scene();
  const { group } = createChar(THREE);
  group.rotation.y = -0.14;
  scene.add(group);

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
    const distance = Math.max(1.82, 1.37 / camera.aspect) / halfView;
    camera.position.set(0.18, 3.55, distance);
    camera.lookAt(0, 3.53, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function updateMotion() {
    if (reducedMotion.matches) {
      renderer.setAnimationLoop(null);
      group.rotation.y = -0.14;
      render();
      return;
    }
    renderer.setAnimationLoop((timestamp) => {
      group.rotation.y = -0.14 + Math.sin(timestamp / 1450) * 0.09;
      render();
    });
  }

  new ResizeObserver(resize).observe(host);
  resize();
  updateMotion();
  reducedMotion.addEventListener("change", updateMotion);
}).catch((error) => {
  console.error("Unable to load the workshop character.", error);
  document.querySelector(".char-fallback").hidden = false;
});
