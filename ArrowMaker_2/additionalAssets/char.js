function createChar(THREE) {
  const group = new THREE.Group();
  group.name = "char";
  const vector = (point) => new THREE.Vector3(...point);
  const up = new THREE.Vector3(0, 1, 0);
  const sphere = new THREE.SphereGeometry(1, 40, 28);

  function fabricBump() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(128, 128);
    for (let y = 0; y < 128; y += 1) {
      for (let x = 0; x < 128; x += 1) {
        const index = (y * 128 + x) * 4;
        const weave = Math.cos(x * Math.PI / 2) * Math.sin(y * Math.PI / 2);
        const value = 133 + weave * 33 + Math.sin((x * 29 + y * 53) * 2.1) * 14;
        pixels.data.set([value, value, value, 255], index);
      }
    }
    context.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }

  const weave = fabricBump();
  const material = (color, roughness = 0.7, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const cloth = (color) => material(color, 0.91, { bumpMap: weave, bumpScale: 0.025 });
  const skin = material(0xf4a27c);
  const ear = material(0xea8867);
  const blush = material(0xef896f);
  const hair = material(0x442418);
  const hairLight = material(0x613520);
  const eyeWhite = material(0xfff5e7, 0.39);
  const iris = material(0x63402b, 0.32);
  const pupil = material(0x26170f, 0.28);
  const glint = material(0xfff2d0, 0.25, { emissive: 0x382f24 });
  const mouth = material(0x54251d);
  const nose = material(0xf47b53);
  const blue = cloth(0x274d99);
  const blueTrim = cloth(0x20386d);
  const blueLight = cloth(0x3e62a6);
  const sleeve = cloth(0x9cc8e2);
  const cuff = cloth(0x7199c2);
  const pants = cloth(0x273652);
  const belt = cloth(0x242732);
  const trim = cloth(0x674e3b);
  const cord = cloth(0x604947);
  const cream = cloth(0xe9e1cd);
  const wood = material(0x634129);
  const woodLight = material(0x8f633e);
  const wrapping = cloth(0xb79562);
  const leather = material(0x582e2e);
  const gold = material(0xbd8e4e, 0.46, { metalness: 0.25 });

  function mesh(geometry, surface, parent = group) {
    const item = new THREE.Mesh(geometry, surface);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  }

  function oval(at, size, surface, parent = group) {
    const item = mesh(sphere, surface, parent);
    item.position.fromArray(at);
    item.scale.fromArray(size);
    return item;
  }

  function curve(points, radius, surface, parent = group) {
    const path = new THREE.CatmullRomCurve3(points.map(vector));
    return mesh(new THREE.TubeGeometry(path, Math.max(12, points.length * 5), radius, 8, false), surface, parent);
  }

  function cylinder(from, to, radius, surface, parent = group) {
    const direction = vector(to).sub(vector(from));
    const item = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 16), surface, parent);
    item.position.copy(vector(from)).addScaledVector(direction, 0.5);
    item.quaternion.setFromUnitVectors(up, direction.normalize());
    return item;
  }

  function profile(rings, depth, surface, at, parent = group) {
    const path = new THREE.SplineCurve(rings.map(([radius, y]) => new THREE.Vector2(radius, y)));
    const points = path.getPoints(56).map((point) => new THREE.Vector2(Math.max(0, point.x), point.y));
    const item = mesh(new THREE.LatheGeometry(points, 64), surface, parent);
    item.position.fromArray(at);
    item.scale.z = depth;
    return item;
  }

  function band(at, radius, thickness, depth, surface) {
    const item = mesh(new THREE.TorusGeometry(radius, thickness, 20, 84), surface);
    item.position.fromArray(at);
    item.rotation.x = Math.PI / 2;
    item.scale.y = depth;
    return item;
  }

  function ribbon(points, width, surface) {
    const path = new THREE.CatmullRomCurve3(points.map(vector));
    const positions = [];
    const indices = [];
    for (let i = 0; i <= 28; i += 1) {
      const t = i / 28;
      const point = path.getPoint(t);
      const tangent = path.getTangent(t);
      const across = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize().multiplyScalar(width / 2);
      for (const side of [-1, 1]) positions.push(...point.clone().addScaledVector(across, side).toArray());
      if (i) {
        const a = i * 2;
        indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(geometry, surface);
  }

  const doubleSidedCloth = (surface) => {
    const result = surface.clone();
    result.side = THREE.DoubleSide;
    return result;
  };
  const strap = doubleSidedCloth(trim);
  const lapel = doubleSidedCloth(blueTrim);
  const collar = doubleSidedCloth(cream);
  const sash = doubleSidedCloth(belt);
  const ties = doubleSidedCloth(cord);

  function feather(from, to, width, golden) {
    const root = new THREE.Group();
    root.position.fromArray(from);
    group.add(root);
    const direction = vector(to).sub(root.position);
    const length = direction.length();
    root.quaternion.setFromUnitVectors(up, direction.normalize());
    const steps = 42;
    const positions = [];
    const colors = [];
    const indices = [];
    const beige = new THREE.Color(golden ? 0xe2bd83 : 0xb39a7c);
    const brown = new THREE.Color(golden ? 0x684329 : 0x50392e);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const shape = Math.pow(Math.sin(Math.PI * t), 0.7) * (0.91 + t * 0.18);
      for (const side of [-1, 0, 1]) {
        const notch = (i + (side < 0 ? 3 : 0)) % 8 === 0 ? 0.74 : 1;
        const edge = side * width * shape * notch * (side < 0 ? 0.78 : 1);
        positions.push(edge, length * t - Math.abs(edge) * 0.34, side === 0 ? 0.024 * shape : -0.02 * shape);
        const color = beige.clone().lerp(brown, Math.min(1, t * 0.82 + 0.11 * Math.cos(t * 29)));
        color.multiplyScalar(side === 0 ? 1.13 : 0.88 + (i % 3) * 0.07);
        colors.push(color.r, color.g, color.b);
      }
      if (i) {
        for (const j of [0, 1]) {
          const a = (i - 1) * 3 + j;
          indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(geometry, material(0xffffff, 0.94, { vertexColors: true, side: THREE.DoubleSide }), root);
    curve([[0, 0, 0.025], [0, length * 0.48, 0.035], [0, length, 0.008]], width * 0.052, wrapping, root);
  }

  for (const side of [-1, 1]) {
    const x = side * 0.385;
    profile([[0, 0], [.20, .04], [.36, .25], [.39, .51], [.33, .83], [.27, 1], [0, 1.05]], .91, pants, [x, .43, 0]);
    profile([[.17, 0], [.24, .025], [.23, .12], [.21, .17]], .88, cuff, [x, .29, 0]);
    oval([x, .41, .008], [.235, .043, .213], cord);
    curve([[x + side * .15, .43, .14], [x + side * .25, .43, .14], [x + side * .23, .36, .16]], .022, cord);
    oval([x, .235, .065], [.174, .153, .177], cream);
    oval([x, .114, .152], [.232, .126, .316], belt).rotation.y = side * .14;
    oval([x, .045, .152], [.238, .043, .32], trim).rotation.y = side * .14;
    curve([[x, .192, .22], [x, .182, .35], [x, .105, .455]], .014, blueTrim);
  }

  profile([[0, 0], [.67, .03], [.73, .11], [.65, .39], [.59, .66], [.67, 1.14], [.55, 1.33], [.29, 1.42], [0, 1.44]], .63, blue, [0, 1.27, 0]);
  band([0, 1.43, 0], .687, .012, .63, blueTrim);
  oval([0, 2.72, .014], [.235, .32, .209], skin);

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    group.add(arm);
    const shoulder = vector([side * .54, 2.5, -.006]);
    const wrist = vector([side * 1.12, 1.67, .086]);
    const direction = shoulder.clone().sub(wrist);
    arm.position.copy(wrist);
    arm.quaternion.setFromUnitVectors(up, direction.normalize());
    profile([[.18, 0], [.252, .06], [.245, .23], [.214, .56], [.232, .83], [.159, 1], [0, 1.03]], .93, sleeve, [0, 0, 0], arm);
    profile([[.177, 0], [.246, .019], [.253, .071], [.25, .149], [.221, .184]], .94, cuff, [0, -.035, 0], arm);
    oval([side * 1.2, 1.49, .115], [.202, .211, .19], skin);
    oval([side * 1.08, 1.52, .19], [.092, .115, .096], skin);
  }

  ribbon([[-.34, 2.68, .299], [-.20, 2.54, .416], [0, 2.38, .49], [.21, 2.55, .415], [.33, 2.68, .3]], .115, collar);
  ribbon([[-.47, 2.58, .312], [-.27, 2.39, .45], [0, 2.24, .488], [.27, 2.42, .453], [.44, 2.58, .319]], .14, lapel);
  curve([[.01, 2.2, .437], [-.02, 1.85, .391], [-.015, 1.54, .443], [.035, 1.43, .452]], .011, blueLight);
  profile([[.59, 0], [.643, .028], [.647, .192], [.603, .213]], .65, belt, [0, 1.72, 0]);
  band([0, 1.829, 0], .642, .028, .66, cord);
  ribbon([[-.46, 2.62, .328], [-.3, 2.47, .478], [0, 2.26, .501], [.28, 2.08, .448], [.60, 1.89, .292]], .104, strap);
  oval([-.08, 2.207, .493], [.14, .102, .063], belt).rotation.z = .15;
  oval([.075, 2.221, .482], [.156, .082, .061], belt).rotation.z = .16;
  ribbon([[-.12, 2.21, .535], [-.22, 2.01, .481], [-.30, 1.64, .46], [-.33, 1.23, .406]], .109, sash);
  ribbon([[-.16, 2.18, .526], [-.29, 1.91, .475], [-.39, 1.48, .417]], .083, sash);
  oval([.39, 1.829, .362], [.063, .068, .047], cord);
  ribbon([[.39, 1.83, .403], [.447, 1.62, .411], [.47, 1.43, .397]], .068, ties);
  ribbon([[.37, 1.82, .401], [.36, 1.66, .437], [.34, 1.54, .422]], .064, ties);

  const quiver = new THREE.Group();
  quiver.position.set(0, 1.93, -.49);
  quiver.rotation.z = .83;
  group.add(quiver);
  profile([[0, -.82], [.19, -.81], [.228, -.69], [.226, .55], [.25, .74], [.21, .76]], .83, leather, [0, 0, 0], quiver);
  for (const y of [-.72, .741]) {
    const rim = mesh(new THREE.TorusGeometry(.235, .047, 16, 48), gold, quiver);
    rim.position.y = y;
    rim.rotation.x = Math.PI / 2;
    rim.scale.y = .83;
  }
  for (let i = 0; i < 5; i += 1) {
    const x = (i - 2) * .083;
    const z = -.086 + i % 2 * .13;
    const y = 1.52 - Math.abs(i - 2) * .069;
    const from = [x * .65, .27, z], to = [x, y, z];
    cylinder(from, to, .022, woodLight, quiver);
    cylinder([x, y - .16, z], [x, y - .07, z], .025, leather, quiver);
    for (const side of [-1, 1]) {
      const vane = oval([x + side * .045, y - .24, z], [.059, .19, .018], i % 2 ? trim : woodLight, quiver);
      vane.rotation.z = side * -.11;
    }
  }
  for (const [x, y] of [[0, -.45], [.09, -.29], [-.09, -.29], [0, -.14]]) {
    oval([x, y, -.181], [.056, .064, .017], gold, quiver);
    oval([x, y, -.197], [.027, .037, .009], leather, quiver);
  }

  const bow = [
    [-1.53, .75, -.56], [-1.38, 1.02, -.58], [-.93, 1.2, -.61], [-.53, 1.23, -.64],
    [.06, 1.42, -.69], [.65, 1.75, -.73], [1.19, 2.17, -.68], [1.47, 2.58, -.64],
    [1.53, 2.97, -.6], [1.52, 3.34, -.54], [1.69, 3.68, -.44], [1.92, 3.82, -.39]
  ];
  curve(bow, .048, wood);
  curve(bow.map(([x, y, z]) => [x + .01, y, z + .039]), .009, woodLight);
  curve(bow.slice(8, 11), .054, wrapping);
  curve(bow.slice(1, 3), .055, wrapping);
  curve(bow.slice(5, 7), .057, wrapping);
  for (const end of [bow[0], bow.at(-1)]) oval(end, [.045, .06, .046], wood);
  cylinder(bow[0], bow.at(-1), .009, wrapping);

  function cheekMark(x) {
    const positions = [];
    const indices = [];
    function vertex(px, py) {
      const depth = .015 + .705 * Math.sqrt(1 - (px / .94) ** 2 - ((py - 3.6) / .745) ** 2);
      positions.push(px, py, depth + .002);
    }
    vertex(x, 3.402);
    for (let ring = 1; ring <= 3; ring += 1) {
      for (let step = 0; step < 32; step += 1) {
        const angle = step / 32 * Math.PI * 2;
        vertex(x + Math.cos(angle) * .116 * ring / 3, 3.402 + Math.sin(angle) * .084 * ring / 3);
        const current = 1 + (ring - 1) * 32 + step;
        const next = 1 + (ring - 1) * 32 + (step + 1) % 32;
        if (ring === 1) indices.push(0, current, next);
        else indices.push(current - 32, current, next, current - 32, next, next - 32);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(geometry, blush);
  }

  oval([0, 3.6, .015], [.94, .745, .705], skin);
  for (const side of [-1, 1]) {
    oval([side * .91, 3.54, .03], [.214, .232, .154], skin).rotation.z = side * -.22;
    oval([side * .994, 3.56, .125], [.076, .127, .043], ear).rotation.z = side * -.28;
    cheekMark(side * .588);
    oval([side * .367, 3.738, .650], [.192, .221, .083], hair).rotation.z = side * -.12;
    oval([side * .367, 3.73, .68], [.170, .200, .073], eyeWhite).rotation.z = side * -.12;
    oval([side * .357 + .026, 3.745, .737], [.124, .163, .039], iris);
    oval([side * .352 + .035, 3.754, .772], [.051, .066, .012], pupil);
    oval([side * .352 + .009, 3.80, .779], [.020, .024, .005], glint);
  }
  const noseMesh = mesh(new THREE.ConeGeometry(.082, .239, 40), nose);
  noseMesh.position.set(0, 3.606, .714);
  noseMesh.rotation.x = -.24;
  noseMesh.scale.z = .63;
  curve([[-.198, 3.392, .648], [-.137, 3.345, .671], [0, 3.324, .68], [.137, 3.345, .671], [.198, 3.397, .648]], .021, mouth);
  for (const side of [-1, 1]) oval([side * .198, 3.394, .648], [.022, .022, .023], mouth);

  oval([0, 4.021, -.087], [.99, .54, .656], hair);
  for (let i = 0; i < 8; i += 1) {
    const x = -.75 + .216 * i;
    const lock = oval([x, 3.997 - Math.abs(x) * .12, .564 - Math.abs(x) * .20],
      [.137, .224 - Math.abs(x) * .05, .092], i % 3 === 0 ? hairLight : hair);
    lock.rotation.z = -.49 + i * .064;
  }
  for (const side of [-1, 1]) {
    oval([side * .842, 3.825, .382], [.105, .281, .123], hair).rotation.z = side * -.16;
    oval([side * .954, 3.882, .13], [.145, .084, .14], hairLight).rotation.z = side * .44;
  }

  profile([[0, 0], [.8, .025], [.975, .095], [.974, .222], [.867, .421], [.656, .61], [.34, .77], [.08, .86], [0, .87]], .8, blue, [0, 4.008, -.042]);
  profile([[0, 0], [.85, .005], [.979, .036], [1.006, .12], [1.001, .22], [.958, .274], [.88, .286], [0, .294]], .81, trim, [0, 3.932, -.042]);
  for (let i = 0; i < 36; i += 1) {
    const t = (i + .18) * Math.PI * 2 / 36;
    const end = t + .091;
    cylinder([.966 * Math.cos(t), 4.252, -.042 + .778 * Math.sin(t)],
      [.966 * Math.cos(end), 4.254, -.042 + .778 * Math.sin(end)], .006, blueTrim);
  }
  curve([[0, 4.249, .737], [0, 4.44, .604], [0, 4.647, .385], [0, 4.805, .13], [0, 4.871, -.022]], .012, blueTrim);
  feather([-.665, 4.159, .404], [-1.186, 4.927, .273], .133, true);
  feather([.666, 4.164, .396], [1.231, 5.06, .159], .147, true);

  return { group };
}
