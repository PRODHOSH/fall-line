// Bind pose, metres. Character faces +z, left hand is +x.
export const BONES = [
  ['hips', null, 0, 0.96, 0], ['spine', 'hips', 0, 1.1, -0.01], ['chest', 'spine', 0, 1.29, -0.015], ['neck', 'chest', 0, 1.5, -0.005], ['head', 'neck', 0, 1.59, 0.01],
  ['uarmL', 'chest', 0.185, 1.44, -0.01], ['larmL', 'uarmL', 0.455, 1.42, -0.01], ['handL', 'larmL', 0.7, 1.4, 0],
  ['uarmR', 'chest', -0.185, 1.44, -0.01], ['larmR', 'uarmR', -0.455, 1.42, -0.01], ['handR', 'larmR', -0.7, 1.4, 0],
  ['thighL', 'hips', 0.1, 0.92, 0], ['shinL', 'thighL', 0.125, 0.5, 0.015], ['footL', 'shinL', 0.14, 0.1, 0],
  ['thighR', 'hips', -0.1, 0.92, 0], ['shinR', 'thighR', -0.125, 0.5, 0.015], ['footR', 'shinR', -0.14, 0.1, 0],
];
