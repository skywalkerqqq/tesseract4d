export const FIXED_DT = 1 / 120;
export const MAX_STEPS = 5;
export const TESSERACT_EDGE_LENGTH = 2;
export const TESSERACT_MASS = 1;
export const TESSERACT_RADIUS = TESSERACT_EDGE_LENGTH;
export const DEFAULT_VIEW_DISTANCE = 6;
export const PROJECTION_EPSILON = 1e-3;
export const DEFAULT_SOLVER_ITERATIONS = 16;

export const DEFAULT_ANGULAR_VELOCITY = Object.freeze([
  0, 0, 0.3, 0.18, 0, 0,
] as const);

export const CONFIG = Object.freeze({
  fixedDt: FIXED_DT,
  maxSteps: MAX_STEPS,
  edgeLength: TESSERACT_EDGE_LENGTH,
  mass: TESSERACT_MASS,
  radius: TESSERACT_RADIUS,
  viewDistance: DEFAULT_VIEW_DISTANCE,
  projectionEpsilon: PROJECTION_EPSILON,
});