const box = (object, pose = object.transform) => ({ left: pose.x, right: pose.x + object.transform.width, top: pose.y, bottom: pose.y + object.transform.height });
function overlaps(aObject, aPose, bObject, bPose) {
  const a = box(aObject, aPose), b = box(bObject, bPose);
  const aCircle = aObject.collision.shape === 'circle', bCircle = bObject.collision.shape === 'circle';
  if (!aCircle && !bCircle) return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const aRadius = Math.min(aObject.transform.width, aObject.transform.height) / 2, bRadius = Math.min(bObject.transform.width, bObject.transform.height) / 2;
  const ac = { x: a.left + aObject.transform.width / 2, y: a.top + aObject.transform.height / 2 }, bc = { x: b.left + bObject.transform.width / 2, y: b.top + bObject.transform.height / 2 };
  if (aCircle && bCircle) return Math.hypot(ac.x - bc.x, ac.y - bc.y) < aRadius + bRadius;
  const circle = aCircle ? ac : bc, radius = aCircle ? aRadius : bRadius, rect = aCircle ? b : a;
  const x = Math.max(rect.left, Math.min(circle.x, rect.right)), y = Math.max(rect.top, Math.min(circle.y, rect.bottom));
  return (circle.x - x) ** 2 + (circle.y - y) ** 2 < radius ** 2;
}

export function createRuntimeState(scene) {
  return Object.fromEntries(scene.objects.map((object) => [object.id, { x: object.transform.x, y: object.transform.y, vx: 0, vy: 0, grounded: false, visible: object.visible !== false }]));
}

export function applySceneKeyEvents(sceneDoc, sceneId, state, key) {
  const next = Object.fromEntries(Object.entries(state).map(([id, value]) => [id, { ...value }]));
  const sounds = [];
  for (const event of sceneDoc.events || []) {
    if (event.sceneId !== sceneId || event.key !== key) continue;
    if (event.action === 'toggle-visibility' && next[event.targetId]) next[event.targetId].visible = !next[event.targetId].visible;
    if (event.action === 'move-by' && next[event.targetId]) { next[event.targetId].x += event.dx; next[event.targetId].y += event.dy; }
    if (event.action === 'play-tone') sounds.push({ frequency: event.frequency, duration: event.duration });
  }
  return { state: next, sounds };
}

export function stepScene(scene, state, keys, deltaSeconds) {
  const dt = Math.max(0, Math.min(.05, deltaSeconds));
  const next = Object.fromEntries(Object.entries(state).map(([id, value]) => [id, { ...value }]));
  const player = scene.objects.find((object) => object.role === 'player' && object.collision.mode === 'dynamic');
  const solids = scene.objects.filter((object) => object.collision.enabled && object.collision.mode === 'static');
  for (const object of scene.objects) {
    const body = object.collision;
    const pose = next[object.id];
    if (!pose || !body.enabled || body.mode !== 'dynamic') continue;
    const controlled = player?.id === object.id;
    const left = controlled && (keys.has('ArrowLeft') || keys.has('KeyA'));
    const right = controlled && (keys.has('ArrowRight') || keys.has('KeyD'));
    const up = controlled && (keys.has('ArrowUp') || keys.has('KeyW'));
    const down = controlled && (keys.has('ArrowDown') || keys.has('KeyS'));
    pose.vx = (Number(right) - Number(left)) * scene.physics.moveSpeed;
    if (scene.physics.gravity > 0) {
      if (controlled && (keys.has('Space') || keys.has('ArrowUp')) && pose.grounded) { pose.vy = -scene.physics.jumpStrength; pose.grounded = false; }
      pose.vy = Math.min(1400, pose.vy + scene.physics.gravity * dt);
    } else pose.vy = (Number(down) - Number(up)) * scene.physics.moveSpeed;

    pose.x += pose.vx * dt;
    for (const solid of solids) {
      const solidPose = next[solid.id] || solid.transform;
      if (overlaps(object, pose, solid, solidPose)) {
        if (pose.vx > 0) pose.x = solidPose.x - object.transform.width;
        else if (pose.vx < 0) pose.x = solidPose.x + solid.transform.width;
        pose.vx = 0;
      }
    }
    pose.y += pose.vy * dt;
    pose.grounded = false;
    for (const solid of solids) {
      const solidPose = next[solid.id] || solid.transform;
      if (overlaps(object, pose, solid, solidPose)) {
        if (pose.vy > 0) { pose.y = solidPose.y - object.transform.height; pose.grounded = true; }
        else if (pose.vy < 0) pose.y = solidPose.y + solid.transform.height;
        pose.vy = 0;
      }
    }
    const maxX = scene.viewport.width - object.transform.width;
    if (pose.x < 0) { pose.x = 0; pose.vx = 0; }
    if (pose.x > maxX) { pose.x = maxX; pose.vx = 0; }
    if (scene.physics.gravity > 0 && pose.y + object.transform.height >= scene.viewport.height) {
      pose.y = scene.viewport.height - object.transform.height; pose.vy = 0; pose.grounded = true;
    } else if (pose.y < 0) { pose.y = 0; pose.vy = 0; }
    if (pose.y > scene.viewport.height - object.transform.height) pose.y = scene.viewport.height - object.transform.height;
  }
  return next;
}
