function createFletchingArrow(THREE) {
  const { bamboo: bambooAsset, glue: glueAsset } = createArrowBamboo(THREE);
  const bambooStart = bambooAsset.start;
  const bambooEnd = bambooAsset.end;
  const shaftLength = bambooEnd - bambooStart;
  const shaftRadius = bambooAsset.radius;
  const nockLength = shaftLength / 10;
  const arrowScale = 1.5;
  const arrow = new THREE.Group();
  const glueMaterial = glueAsset.material;
  const threadMaterial = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.68, metalness: 0.02 });
  const tipEnd = glueAsset.ends[0];
  arrow.add(bambooAsset.group);
  const coatingBounds = glueAsset.bounds.map(([start, end]) => [start - bambooStart, end - bambooStart]);
  for (const [coatingIndex, [start, end]] of coatingBounds.entries()) {
    const points = [];
    for (let index = 0; index <= 128; index += 1) {
      const amount = index / 128;
      const angle = amount * 4 * Math.PI * 2;
      points.push(new THREE.Vector3(
        -Math.sin(angle) * 0.0515,
        start + (end - start) * (coatingIndex === 0 ? amount : 1 - amount),
        Math.cos(angle) * 0.0515
      ));
    }
    const thread = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 128, 0.006, 8, false),
      threadMaterial
    );
    thread.castShadow = true;
    thread.receiveShadow = true;
    arrow.add(thread);
  }
  const nock = createCarvedNock(THREE, shaftRadius, nockLength, glueMaterial);
  nock.group.position.y = shaftLength + nockLength / 2 - 0.08;
  nock.setCarveProgress(1);
  arrow.add(nock.group);
  const droppedHeadPosition = 0.005;
  const hitStep = 0.01;
  const requiredHits = 5;
  const fittedHeadPosition = droppedHeadPosition + hitStep * requiredHits;
  const headRadius = shaftRadius * 1.16;
  const arrowheadLength = 0.34;
  const headProfile = [
    new THREE.Vector2(0, -arrowheadLength),
    new THREE.Vector2(0.009, -arrowheadLength + 0.012),
    new THREE.Vector2(0.0225, -0.29),
    new THREE.Vector2(0.0355, -0.235),
    new THREE.Vector2(headRadius * 0.82, -0.17),
    new THREE.Vector2(headRadius, -0.025),
    new THREE.Vector2(headRadius * 0.94, 0),
    new THREE.Vector2(0, 0)
  ];
  const arrowHead = new THREE.Group();
  arrowHead.position.set(0, fittedHeadPosition, 0);
  arrow.add(arrowHead);
  const headMesh = new THREE.Mesh(
    new THREE.LatheGeometry(headProfile, 32),
    new THREE.MeshStandardMaterial({ color: 0x718082, roughness: 0.27, metalness: 0.82 })
  );
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  arrowHead.add(headMesh);
  tipEnd.visible = false;
  const featherLength = 1.15;
  const featherHalfLength = featherLength / 2;
  const featherHalfWidth = 0.22;
  const featherScale = 1.1;
  const targetY = shaftLength - featherHalfLength - 0.02;
  const arrowFeatherOrientation = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const vaneMaterial = new THREE.MeshStandardMaterial({
    color: 0xc5b58f,
    roughness: 0.82,
    side: THREE.DoubleSide
  });
  const barbMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xe2d6b8, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0xb5a37b, roughness: 0.84 })
  ];
  function createFeather(side) {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -featherHalfLength);
    shape.lineTo(side * featherHalfWidth * 0.32, -featherHalfLength + 0.1);
    shape.quadraticCurveTo(
      side * featherHalfWidth * 0.94,
      -featherHalfLength * 0.34,
      side * featherHalfWidth,
      0
    );
    shape.quadraticCurveTo(
      side * featherHalfWidth * 0.9,
      featherHalfLength * 0.48,
      side * featherHalfWidth * 0.68,
      featherHalfLength * 0.78
    );
    shape.lineTo(side * featherHalfWidth * 0.52, featherHalfLength);
    shape.lineTo(side * featherHalfWidth * 0.38, featherHalfLength - 0.08);
    shape.lineTo(side * featherHalfWidth * 0.23, featherHalfLength);
    shape.lineTo(0, featherHalfLength - 0.04);
    shape.lineTo(0, -featherHalfLength);
    const vane = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.009,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.003,
        bevelThickness: 0.002
      }),
      vaneMaterial
    );
    vane.position.z = -0.009;
    vane.castShadow = true;
    vane.receiveShadow = true;
    group.add(vane);
    for (let row = 0; row < 20; row += 1) {
      const amount = (row + 0.5) / 20;
      const y = -featherHalfLength + featherLength * amount;
      const width = featherHalfWidth * Math.pow(Math.sin(Math.PI * amount), 0.82);
      const direction = new THREE.Vector3(side * width, 0.075, 0);
      const barb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.00075, 0.0025, direction.length(), 5),
        barbMaterials[(row + (side > 0 ? 1 : 0)) % barbMaterials.length]
      );
      barb.position.set(direction.x / 2, y + direction.y / 2, 0.011);
      barb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      barb.castShadow = true;
      group.add(barb);
    }
    return group;
  }
  return { arrow, shaftLength, shaftRadius, arrowScale, featherLength, featherHalfLength,
    featherHalfWidth, featherScale, targetY, arrowFeatherOrientation, createFeather };
}
