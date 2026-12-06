attribute float aW;
attribute float aCellA;
attribute float aCellB;

varying float vW;
varying float vCellTint;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vW = aW;
  vCellTint = mix(aCellA, aCellB, 0.5);
  vNormal = normalize(normalMatrix * normal);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = viewPosition.xyz;
  gl_Position = projectionMatrix * viewPosition;
}