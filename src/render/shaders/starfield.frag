uniform vec3 uBlue;
uniform vec3 uViolet;
uniform vec3 uGold;

varying float vAlpha;
varying float vTint;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float radius = length(uv);
  if (radius > 0.5) discard;
  float core = smoothstep(0.14, 0.0, radius);
  float halo = exp(-radius * 9.0) * 0.65;
  float horizontal = exp(-abs(uv.y) * 42.0) * exp(-abs(uv.x) * 5.0);
  float vertical = exp(-abs(uv.x) * 42.0) * exp(-abs(uv.y) * 5.0);
  float diffraction = (horizontal + vertical) * 0.18;
  vec3 color = mix(uBlue, uViolet, smoothstep(0.25, 0.8, vTint));
  color = mix(color, uGold, step(0.94, vTint) * 0.6);
  float alpha = (core + halo + diffraction) * vAlpha;
  gl_FragColor = vec4(color, alpha);
}