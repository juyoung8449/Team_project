function createPointerHitTest(THREE, camera, renderer, raycaster, pointer) {
  const tolerance = 30;
  const probe = new THREE.Raycaster();
  const probePointer = new THREE.Vector2();
  const projection = new THREE.Matrix4();
  const point = new THREE.Vector3();

  function closestOnSegment(x, y, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : THREE.MathUtils.clamp(
      ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared, 0, 1
    );
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  function closestOnTriangle(x, y, a, b, c) {
    const ab = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
    const bc = (c.x - b.x) * (y - b.y) - (c.y - b.y) * (x - b.x);
    const ca = (a.x - c.x) * (y - c.y) - (a.y - c.y) * (x - c.x);
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(area) > 1e-10 &&
        ((ab >= 0 && bc >= 0 && ca >= 0) || (ab <= 0 && bc <= 0 && ca <= 0))) {
      return { x, y };
    }
    return [closestOnSegment(x, y, a, b), closestOnSegment(x, y, b, c), closestOnSegment(x, y, c, a)]
      .reduce((best, candidate) =>
        Math.hypot(candidate.x - x, candidate.y - y) < Math.hypot(best.x - x, best.y - y)
          ? candidate : best
      );
  }

  return function intersectPointerTargets(targets, recursive = true) {
    const directHits = raycaster.intersectObjects(targets, recursive);
    if (directHits.length) return directHits;

    const rect = renderer.domElement.getBoundingClientRect();
    const x = (pointer.x + 1) * rect.width / 2;
    const y = (1 - pointer.y) * rect.height / 2;
    const candidates = [];

    function inspect(object) {
      if (object.isMesh && object.layers.test(raycaster.layers)) {
        const geometry = object.geometry;
        const positions = geometry.attributes.position;
        if (positions) {
          if (!geometry.boundingBox) geometry.computeBoundingBox();
          projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            .multiply(object.matrixWorld);
          const box = geometry.boundingBox;
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          let fullyInView = true;
          for (const bx of [box.min.x, box.max.x]) {
            for (const by of [box.min.y, box.max.y]) {
              for (const bz of [box.min.z, box.max.z]) {
                point.set(bx, by, bz).applyMatrix4(projection);
                if (point.z < -1 || point.z > 1) fullyInView = false;
                const sx = (point.x + 1) * rect.width / 2;
                const sy = (1 - point.y) * rect.height / 2;
                minX = Math.min(minX, sx);
                maxX = Math.max(maxX, sx);
                minY = Math.min(minY, sy);
                maxY = Math.max(maxY, sy);
              }
            }
          }
          if (!fullyInView || (x >= minX - tolerance && x <= maxX + tolerance &&
              y >= minY - tolerance && y <= maxY + tolerance)) {
            const vertices = [];
            for (let i = 0; i < positions.count; i += 1) {
              point.fromBufferAttribute(positions, i).applyMatrix4(projection);
              vertices.push({
                x: (point.x + 1) * rect.width / 2,
                y: (1 - point.y) * rect.height / 2,
                z: point.z
              });
            }
            const indices = geometry.index;
            const count = indices ? indices.count : positions.count;
            let best = null;
            for (let i = 0; i + 2 < count; i += 3) {
              const a = vertices[indices ? indices.getX(i) : i];
              const b = vertices[indices ? indices.getX(i + 1) : i + 1];
              const c = vertices[indices ? indices.getX(i + 2) : i + 2];
              if ((a.z < -1 && b.z < -1 && c.z < -1) ||
                  (a.z > 1 && b.z > 1 && c.z > 1)) continue;
              const closest = closestOnTriangle(x, y, a, b, c);
              const distance = Math.hypot(closest.x - x, closest.y - y);
              if (distance <= tolerance && (!best || distance < best.distance)) {
                best = {
                  object, distance,
                  x: THREE.MathUtils.lerp(closest.x, (a.x + b.x + c.x) / 3, 0.00001),
                  y: THREE.MathUtils.lerp(closest.y, (a.y + b.y + c.y) / 3, 0.00001)
                };
              }
            }
            if (best) candidates.push(best);
          }
        }
      }
      if (recursive) for (const child of object.children) inspect(child);
    }
    for (const target of targets) inspect(target);
    candidates.sort((a, b) => a.distance - b.distance);
    for (const candidate of candidates) {
      probePointer.set(candidate.x / rect.width * 2 - 1, 1 - candidate.y / rect.height * 2);
      probe.setFromCamera(probePointer, camera);
      const hits = probe.intersectObject(candidate.object, false);
      if (hits.length) return hits;
    }
    return [];
  };
}
