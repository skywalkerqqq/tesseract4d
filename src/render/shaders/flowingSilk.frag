uniform float uTime;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uPulse;

varying float vNearness;
varying float vVisible;
varying float vAcross;
varying float vT;
varying float vPhase;
varying float vViewDepth;

float filament(float across, float center, float width) {
  float distance = (across - center) / width;
  return exp(-distance * distance);
}

void main() {
  if (vVisible < 0.5) discard;
  float across = abs(vAcross);
  float edgeFade = 1.0 - smoothstep(0.58, 1.0, across);
  float veil = exp(-across * across * 3.4) * edgeFade;

  float flowA = 6.2831853 * (vT * 0.72 + vPhase) - uTime * 0.11;
  float flowB = 6.2831853 * (vT * 0.43 - vPhase * 0.6) + uTime * 0.07;
  float flowC = 6.2831853 * (vT * 0.31 + vPhase * 0.4) - uTime * 0.05;
  float centerA = 0.2 * sin(flowA) - 0.24;
  float centerB = 0.16 * sin(flowB) + 0.12;
  float centerC = 0.1 * sin(flowC) + 0.42;
  float threadA = filament(vAcross, centerA, 0.095);
  float threadB = filament(vAcross, centerB, 0.075);
  float threadC = filament(vAcross, centerC, 0.06);

  float nebula = 0.5 + 0.5 * sin(
    6.2831853 * (vT * 1.15 + vPhase * 0.37) - uTime * 0.045
    + sin(flowB) * 0.35
  );
  nebula *= 0.72 + 0.28 * sin(flowC + 1.2);
  float nearWeight = pow(clamp(vNearness, 0.0, 1.0), 1.35);
  float depthVisibility = smoothstep(0.12, 0.88, clamp(vNearness, 0.0, 1.0));
  float farAttenuation = 0.01 + 0.99 * pow(depthVisibility, 1.5);
  float viewFade = 1.0 - 0.55 * smoothstep(9.0, 17.0, vViewDepth);
  float body = veil * (0.06 + 0.12 * nebula);
  float threads = (threadA * 0.16 + threadB * 0.11 + threadC * 0.07) * edgeFade;
  float alpha = (body + threads) * farAttenuation * viewFade * 0.9;

  vec3 color = mix(uFar, uNear, nearWeight);
  float pearl = (threadA * 0.12 + threadB * 0.08) * nearWeight;
  color = mix(color, uPulse, pearl);
  gl_FragColor = vec4(color, alpha);
}