/**
 * Shape of a side-view foot, shared by the renderer and the kinematics audit:
 * the sole's angle and how far it reaches behind and in front of the ankle.
 */
const lerpAngle = (a, b, t) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function footSole(limb) {
  const { jx, jy, x2, y2, endType, footDir, surfaceY, soleAngle = null } = limb;
  const shinAngle = Math.atan2(y2 - jy, x2 - jx);
  const isPointed = endType === 'foot_pointed';
  let angle;
  if (isPointed) {
    angle = shinAngle - 0.78;
  } else if (soleAngle != null) {
    angle = soleAngle;
  } else {
    // Flat on the surface, hanging at a right angle to the shin in the air
    const dir = footDir >= 0 ? 1 : -1;
    const flatAngle = dir > 0 ? 0 : Math.PI;
    const perpAngle = shinAngle - dir * Math.PI * 0.48;
    const airT = Math.max(0, Math.min(1, (surfaceY - 4 - y2) / 10));
    angle = lerpAngle(flatAngle, perpAngle, airT);
  }
  // A foot turned towards the camera has |footDir| < 1, which foreshortens it.
  const visible = Math.min(1, Math.abs(footDir));
  return {
    angle,
    back: (isPointed ? 1.0 : 2.5) * visible,
    front: (isPointed ? 7.5 : 10.5) * visible
  };
}

export { footSole };
