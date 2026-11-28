// Collapse Lab — configuration: constants, palette, tools, challenges.
// One job: every tunable number and label lives here, so the rest of the
// game reads config instead of scattering magic numbers.

export const VIEW = {
  width: 1280,
  height: 720,
  groundY: 648,
};

export const PHYSICS = {
  gravity: 0.45,
  substeps: 3,
  iterations: 3,
  airDrag: 0.999,
  groundFriction: 0.82,
  wallFriction: 0.9,
  restitution: 0.32,
  pointRadius: 3,
  snapRadius: 22,
  beamBreakStrain: 0.22,
  plankBreakStrain: 0.3,
  ropeBreakStrain: 0.6,
  bombRadius: 130,
  bombPower: 26,
};

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyMid: '#3a5a7c',
  skyBottom: '#8fb4c7',
  hillFar: '#2c4a3a',
  hillNear: '#22402f',
  groundTop: '#6fae4e',
  groundFill: '#5d4a33',
  groundDeep: '#4a3826',
  wood: '#b07a3f',
  woodDark: '#7d5527',
  woodLight: '#d9a55f',
  plank: '#c08a4a',
  metal: '#9aa7b5',
  metalDark: '#5f6b7a',
  rope: '#3d2f1d',
  ballRed: '#e14b4b',
  ballBlue: '#3f7fe0',
  ballYellow: '#f2c230',
  ballGreen: '#4caf50',
  gem: '#39e6e0',
  goal: '#f2c230',
  dust: '#cbb98f',
  splinter: '#8a5a28',
  text: '#f4efe4',
  textDim: '#b9c4c9',
  panel: 'rgba(16, 22, 34, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.14)',
  accent: '#ffb02e',
  danger: '#ff5a4e',
};

export const TOOLS = [
  { id: 'beam', name: 'Beam', key: '1', hint: 'Drag to lay a wooden beam (snaps to joints)' },
  { id: 'plank', name: 'Plank', key: '2', hint: 'Drag to place a rigid plank' },
  { id: 'ball', name: 'Ball', key: '3', hint: 'Click to drop a ball' },
  { id: 'rope', name: 'Rope', key: '4', hint: 'Drag between two points to tie a rope' },
  { id: 'wreck', name: 'Wrecking Ball', key: '5', hint: 'Drag the crane ball, release to smash' },
  { id: 'bomb', name: 'Bomb', key: '6', hint: 'Click to detonate' },
  { id: 'wind', name: 'Wind', key: '7', hint: 'Toggle a gust from the left' },
  { id: 'eraser', name: 'Eraser', key: '8', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  {
    id: 'sandbox',
    name: 'Sandbox',
    goal: 'Free play — build anything, then break it.',
    target: null,
  },
  {
    id: 'tower',
    name: 'Topple Tower',
    goal: 'Knock the tower down. Reach 60% destruction.',
    target: { kind: 'destruction', value: 60 },
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Span the gap with beams. Roll a ball into the goal.',
    target: { kind: 'goal', value: 1 },
  },
  {
    id: 'gem',
    name: 'Shelter the Gem',
    goal: 'Build a shelter over the gem. Survive 20 s of meteors.',
    target: { kind: 'survive', value: 20 },
  },
];

export const SCORE = {
  perBrokenStick: 10,
  perBallInGoal: 100,
  challengeWin: 500,
};

export const SHOTS = ['start', 'build', 'collapse', 'score'];
