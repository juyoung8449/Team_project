function createCarvedNock(THREE, shaftRadius, nockLength, glueMaterial) {
  const nockGroup = new THREE.Group();

  const nockMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8c18d,
    roughness: 0.76,
    side: THREE.DoubleSide
  });
  nockGroup.name = "nock";
  const nockBody = new THREE.Mesh(new THREE.BufferGeometry(), nockMaterial);
  nockBody.name = "nock-body";
  nockBody.castShadow = true;
  nockBody.receiveShadow = true;
  nockGroup.add(nockBody);
  const nockGlue = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, nockLength / 2, 24, 1),
    glueMaterial
  );
  nockGlue.position.y = -nockLength / 4;
  nockGlue.castShadow = true;
  nockGroup.add(nockGlue);

  const cutWidth = 0.05;
  const cutDepth = 0.095;
  const nockTop = nockLength / 2;

  const nockTopCap = new THREE.Mesh(new THREE.BufferGeometry(), nockMaterial);
  nockTopCap.receiveShadow = true;
  nockGroup.add(nockTopCap);
  const nockBottomCap = new THREE.Mesh(
    new THREE.CircleGeometry(shaftRadius, 64),
    nockMaterial
  );
  nockBottomCap.rotation.x = Math.PI / 2;
  nockBottomCap.position.y = -nockLength / 2;
  nockGroup.add(nockBottomCap);

  const cutMaterial = new THREE.MeshStandardMaterial({
    color: 0xb69b69,
    roughness: 0.9,
    side: THREE.DoubleSide
  });
  const cutSideWalls = new THREE.Mesh(new THREE.BufferGeometry(), cutMaterial);
  const cutFloor = new THREE.Mesh(new THREE.BufferGeometry(), cutMaterial);
  cutSideWalls.name = "nock-walls";
  cutFloor.name = "nock-floor";
  for (const cutFace of [cutSideWalls, cutFloor]) {
    cutFace.castShadow = true;
    cutFace.receiveShadow = true;
    nockGroup.add(cutFace);
  }

  function setCarveProgress(progress) {
    const depth = cutDepth * progress;
    const width = cutWidth * Math.min(1, progress * 1.6);
    const yBottom = -nockLength / 2;
    const yNotchBottom = nockTop - depth;
    const halfWidth = Math.min(width / 2, shaftRadius * 0.98);
    const halfAngle = progress > 0 ? Math.asin(halfWidth / shaftRadius) : 0;
    const zEdge = Math.sqrt(Math.max(0, shaftRadius * shaftRadius - halfWidth * halfWidth));

    function replaceGeometry(mesh, geometry) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }

    function makeGeometry(vertices, indices) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return geometry;
    }

    function makeTopCap() {
      if (progress === 0) {
        const geometry = new THREE.CircleGeometry(shaftRadius, 64);
        const positions = geometry.attributes.position;
        for (let index = 0; index < positions.count; index += 1) {
          positions.setXYZ(index, positions.getX(index), nockTop, -positions.getY(index));
        }
        geometry.computeVertexNormals();
        return geometry;
      }

      const vertices = [];
      const indices = [];
      function addCap(startAngle, endAngle, centerX) {
        const centerIndex = vertices.length / 3;
        vertices.push(centerX, nockTop, 0);
        const arcSegments = 64;
        for (let index = 0; index <= arcSegments; index += 1) {
          const angle = startAngle + (endAngle - startAngle) * index / arcSegments;
          vertices.push(
            shaftRadius * Math.sin(angle),
            nockTop,
            shaftRadius * Math.cos(angle)
          );
        }
        for (let index = 0; index < arcSegments; index += 1) {
          indices.push(centerIndex, centerIndex + index + 1, centerIndex + index + 2);
        }
        indices.push(centerIndex, centerIndex + arcSegments + 1, centerIndex + 1);
      }
      addCap(
        Math.PI + halfAngle,
        Math.PI * 2 - halfAngle,
        -(shaftRadius + halfWidth) / 2
      );
      addCap(
        halfAngle,
        Math.PI - halfAngle,
        (shaftRadius + halfWidth) / 2
      );
      return makeGeometry(vertices, indices);
    }

    if (progress === 0) {
      replaceGeometry(
        nockBody,
        new THREE.CylinderGeometry(shaftRadius, shaftRadius, nockLength, 96, 1, true)
      );
      replaceGeometry(nockTopCap, makeTopCap());
      for (const cutFace of [cutSideWalls, cutFloor]) cutFace.visible = false;
      return;
    }

    const angles = [];
    for (let index = 0; index <= 96; index += 1) {
      angles.push(-Math.PI + Math.PI * 2 * index / 96);
    }
    angles.push(-Math.PI + halfAngle, -halfAngle, halfAngle, Math.PI - halfAngle);
    angles.sort((first, second) => first - second);
    const uniqueAngles = angles.filter((angle, index) =>
      index === 0 || Math.abs(angle - angles[index - 1]) > 1e-7
    );
    const vertices = [];
    const indices = [];
    for (const angle of uniqueAngles) {
      const x = shaftRadius * Math.sin(angle);
      const z = shaftRadius * Math.cos(angle);
      vertices.push(x, yBottom, z, x, yNotchBottom, z, x, nockTop, z);
    }
    for (let segment = 0; segment < uniqueAngles.length - 1; segment += 1) {
      const middleAngle = (uniqueAngles[segment] + uniqueAngles[segment + 1]) / 2;
      for (let band = 0; band < 2; band += 1) {
        if (band === 1 && Math.abs(shaftRadius * Math.sin(middleAngle)) < halfWidth) continue;
        const lowerStart = segment * 3 + band;
        const lowerEnd = (segment + 1) * 3 + band;
        const upperEnd = lowerEnd + 1;
        const upperStart = lowerStart + 1;
        indices.push(lowerStart, lowerEnd, upperEnd, lowerStart, upperEnd, upperStart);
      }
    }
    replaceGeometry(nockBody, makeGeometry(vertices, indices));
    replaceGeometry(nockTopCap, makeTopCap());

    const wallVertices = [];
    const wallIndices = [];
    function addWall(points) {
      const start = wallVertices.length / 3;
      for (const point of points) wallVertices.push(point[0], point[1], point[2]);
      wallIndices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    addWall([
      [-halfWidth, yNotchBottom, -zEdge],
      [-halfWidth, yNotchBottom, zEdge],
      [-halfWidth, nockTop, zEdge],
      [-halfWidth, nockTop, -zEdge]
    ]);
    addWall([
      [halfWidth, yNotchBottom, -zEdge],
      [halfWidth, yNotchBottom, zEdge],
      [halfWidth, nockTop, zEdge],
      [halfWidth, nockTop, -zEdge]
    ]);
    replaceGeometry(cutSideWalls, makeGeometry(wallVertices, wallIndices));

    const floorColumns = 20;
    const floorRows = 12;
    const floorVertices = [];
    const floorIndices = [];
    for (let row = 0; row <= floorRows; row += 1) {
      const amount = row / floorRows;
      for (let column = 0; column <= floorColumns; column += 1) {
        const x = -halfWidth + 2 * halfWidth * column / floorColumns;
        const zOuter = Math.sqrt(Math.max(0, shaftRadius * shaftRadius - x * x));
        floorVertices.push(x, yNotchBottom, zOuter * (2 * amount - 1));
      }
    }
    for (let row = 0; row < floorRows; row += 1) {
      for (let column = 0; column < floorColumns; column += 1) {
        const a = row * (floorColumns + 1) + column;
        const nextRow = a + floorColumns + 1;
        floorIndices.push(a, nextRow, nextRow + 1, a, nextRow + 1, a + 1);
      }
    }
    replaceGeometry(cutFloor, makeGeometry(floorVertices, floorIndices));
    for (const cutFace of [cutSideWalls, cutFloor]) cutFace.visible = true;
  }

  setCarveProgress(0);
  return { group: nockGroup, cutWidth, cutDepth, setCarveProgress };
}
