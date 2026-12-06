attribute vec3 aTangent;
attribute float aNearness;
attribute float aVisible;
attribute float aWidth;
attribute float aAcross;
attribute float aT;
attribute float aPhase;

varying float vNearness;
varying float vVisible;
varying float vAcross;
varying float vT;
varying float vPhase;
varying float vViewDepth;

void main() {
  vec4 viewCenter = modelViewMatrix * vec4(position, 1.0);
  vec3 viewTangent = normalize(mat3(modelViewMatrix) * aTangent);
  vec2 ribbonNormal = vec2(-viewTangent.y, viewTangent.x);
  float normalLength = length(ribbonNormal);
  ribbonNormal = normalLength > 1e-5
    ? ribbonNormal / normalLength
    : vec2(1.0, 0.0);
  float depthWidth = mix(0.84, 1.12, clamp(aNearness, 0.0, 1.0));
  viewCenter.xy += ribbonNormal * aAcross * aWidth * depthWidth * aVisible;

  vNearness = aNearness;
  vVisible = aVisible;
  vAcross = aAcross;
  vT = aT;
  vPhase = aPhase;
  vViewDepth = -viewCenter.z;
  gl_Position = projectionMatrix * viewCenter;
}