// Procedurally illustrated "film still" questions. The client draws the still
// from { size, angle, light }, so image and answer always agree by construction.
const SIZES = { ECU: 'Extreme close-up', CU: 'Close-up', MS: 'Medium shot', LS: 'Long shot', ELS: 'Extreme long shot' };
const ANGLES = { eye: 'Eye level', high: 'High angle', low: 'Low angle', birds: 'Bird\'s-eye view', dutch: 'Dutch (canted) angle' };
const LIGHTS = { high: 'High-key lighting', low: 'Low-key lighting', silhouette: 'Silhouette (backlit)' };
const ANGLE_EFFECT = {
  low: 'Powerful, dominant or threatening',
  high: 'Small, weak or vulnerable',
  dutch: 'Unstable, uneasy or disoriented',
  birds: 'Trapped, isolated or watched from above',
  eye: 'Neutral — on the same level as us',
};
const LIGHT_EFFECT = {
  low: 'Mystery, danger or moral ambiguity',
  high: 'Openness, safety or light-heartedness',
  silhouette: 'Anonymity — a hidden identity or a figure of threat',
};

export function makeVisualQuestion(rank, rng) {
  const subject = rng.pick(['woman', 'man', 'kid']);
  const setting = rng.pick(['street', 'corridor', 'room']);
  const kinds = rank === 0 ? ['size', 'angle'] : rank === 1 ? ['angle', 'angleEffect', 'size'] : rank <= 3 ? ['light', 'angleEffect', 'lightEffect'] : ['lightEffect', 'angleEffect', 'combo'];
  const kind = rng.pick(kinds);
  let size = rng.pick(['CU', 'MS', 'LS', 'ELS', 'ECU']);
  let angle = 'eye';
  let light = 'high';
  let prompt, answer, pool;

  if (kind === 'size') {
    prompt = 'What SHOT SIZE is this?';
    answer = SIZES[size];
    pool = Object.values(SIZES);
  } else if (kind === 'angle' || kind === 'angleEffect') {
    angle = rng.pick(['high', 'low', 'dutch', 'birds', 'eye']);
    size = angle === 'birds' ? 'LS' : rng.pick(['MS', 'LS']);
    if (kind === 'angle') { prompt = 'What CAMERA ANGLE is this?'; answer = ANGLES[angle]; pool = Object.values(ANGLES); }
    else { prompt = 'In a thriller, this camera angle would most likely make the character seem…'; answer = ANGLE_EFFECT[angle]; pool = Object.values(ANGLE_EFFECT); }
    light = rng.pick(['high', 'low']);
  } else if (kind === 'light' || kind === 'lightEffect') {
    light = rng.pick(['high', 'low', 'silhouette']);
    size = rng.pick(['MS', 'CU']);
    if (kind === 'light') { prompt = 'Which LIGHTING style is used here?'; answer = LIGHTS[light]; pool = Object.values(LIGHTS); }
    else { prompt = 'What is this lighting MOST likely to suggest about the scene?'; answer = LIGHT_EFFECT[light]; pool = Object.values(LIGHT_EFFECT); }
  } else {
    angle = rng.pick(['high', 'low', 'dutch']);
    light = rng.pick(['high', 'low']);
    size = 'MS';
    prompt = 'Which combination of techniques is used in this still?';
    answer = `${ANGLES[angle]} + ${LIGHTS[light]}`;
    const wrongA = Object.keys(ANGLES).filter((a) => a !== angle && a !== 'birds');
    pool = [answer, `${ANGLES[rng.pick(wrongA)]} + ${LIGHTS[light]}`, `${ANGLES[angle]} + ${LIGHTS[light === 'high' ? 'low' : 'high']}`, `${ANGLES[rng.pick(wrongA)]} + ${LIGHTS[light === 'high' ? 'low' : 'high']}`];
    pool = [...new Set(pool)];
  }
  const wrong = rng.shuffle(pool.filter((p) => p !== answer)).slice(0, 3);
  const explain = {
    size: `This is a ${answer.toLowerCase()}: look at how much of the figure and setting fills the frame.`,
    angle: `The camera is at ${answer.toLowerCase()} relative to the subject.`,
    angleEffect: `${ANGLES[angle]} shots commonly suggest: ${ANSWER_LOWER(answer)}. Context can always change the meaning.`,
    light: `${answer}: notice the balance of light and shadow on the subject and background.`,
    lightEffect: `${LIGHTS[light]} commonly suggests: ${ANSWER_LOWER(answer)}.`,
    combo: `The camera angle and the lighting work together: ${answer}.`,
  }[kind];
  return {
    id: `visual-${kind}-${size}-${angle}-${light}-${Math.floor(rng() * 1e6)}`,
    type: 'mcq', level: 'generated', topic: kind.includes('light') ? 'lighting' : 'camera', category: kind.includes('Effect') ? 'analysis' : 'knowledge',
    difficulty: Math.min(5, rank + 1), prompt, choices: [answer, ...wrong], correct: [0], explanation: explain, film: '',
    media: { kind: 'shot', size, angle, light, subject, setting }, status: 'reviewed', source: 'generated',
  };
}
const ANSWER_LOWER = (s) => s.charAt(0).toLowerCase() + s.slice(1);
