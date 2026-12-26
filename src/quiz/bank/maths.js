import { mcq, conceptual, numerical } from './helpers.js';

export const topics = [
  { name: 'Algebra', description: 'Linear and quadratic equations and algebraic identities.' },
  { name: 'Geometry', description: 'Triangles, circles and polygons.' },
  { name: 'Trigonometry', description: 'Trigonometric ratios and identities.' },
  { name: 'Calculus', description: 'Differentiation, integration and maxima.' },
  { name: 'Probability and Statistics', description: 'Simple probability and averages.' },
  { name: 'Number and Reasoning', description: 'LCM, proof and properties of numbers.' },
];

export default [
  numerical('mat-alg-01', 'Algebra', 'easy', 'Solve for x: 3x + 7 = 22.', '', 5, () => (22 - 7) / 3, 'Subtract 7 from both sides: 3x = 15, so x = 5.', 0),
  numerical('mat-alg-02', 'Algebra', 'medium', 'What is the larger root of x² − 5x + 6 = 0?', '', 3, () => Math.max(...[1, 2, 3, 4, 5, 6].filter((x) => x * x - 5 * x + 6 === 0)),
    'Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3. The larger root is 3.', 0),
  numerical('mat-alg-03', 'Algebra', 'hard', 'If x + 1/x = 3, what is the value of x² + 1/x²?', '', 7, () => 3 * 3 - 2,
    'Square both sides: x² + 2 + 1/x² = 9, so x² + 1/x² = 9 − 2 = 7.', 0),

  numerical('mat-geo-01', 'Geometry', 'easy', 'A right-angled triangle has perpendicular sides of 6 cm and 8 cm. How long is the hypotenuse?', 'cm', 10, () => Math.hypot(6, 8),
    'Pythagoras: √(6² + 8²) = √100 = 10 cm.', 0),
  numerical('mat-geo-02', 'Geometry', 'medium', 'What is the area of a circle of radius 7 cm? (Give your answer to the nearest 0.01 cm², using the π key on a calculator.)', 'cm²', 153.94, () => Math.PI * 7 ** 2,
    'Area = πr² = π × 49 ≈ 153.94 cm².', 0.005),
  mcq('mat-geo-03', 'Geometry', 'medium', 'What is the sum of the interior angles of a hexagon?', ['720°', '540°', '900°', '360°'], 0,
    'The sum of interior angles of an n-sided polygon is (n − 2) × 180°. For n = 6 that is 4 × 180° = 720°.'),

  mcq('mat-trg-01', 'Trigonometry', 'easy', 'What is the exact value of sin 30°?', ['1/2', '√3/2', '1', '√2/2'], 0,
    'sin 30° = 1/2. (√3/2 is sin 60° and √2/2 is sin 45°.)'),
  numerical('mat-trg-02', 'Trigonometry', 'medium', 'In a right-angled triangle the hypotenuse is 10 cm and one angle is 30°. How long is the side opposite that angle?', 'cm', 5, () => 10 * Math.sin(Math.PI / 6),
    'opposite = hypotenuse × sin θ = 10 × sin 30° = 10 × 1/2 = 5 cm.'),
  mcq('mat-trg-03', 'Trigonometry', 'medium', 'θ is an acute angle with sin θ = 3/5. What is cos θ?', ['4/5', '3/4', '5/3', '5/4'], 0,
    'Use sin²θ + cos²θ = 1: cos²θ = 1 − 9/25 = 16/25. θ is acute, so cos θ = 4/5.'),

  mcq('mat-cal-01', 'Calculus', 'easy', 'What is the derivative of sin x with respect to x?', ['cos x', '−cos x', '−sin x', 'tan x'], 0,
    'd/dx (sin x) = cos x.'),
  numerical('mat-cal-02', 'Calculus', 'medium', 'What is the gradient of y = x³ at x = 2?', '', 12, () => 3 * 2 ** 2, 'dy/dx = 3x². At x = 2 this is 3 × 4 = 12.', 0),
  numerical('mat-cal-03', 'Calculus', 'medium', 'Evaluate the definite integral of 3x² from x = 0 to x = 2.', '', 8, () => 2 ** 3 - 0 ** 3,
    'The integral of 3x² is x³. Evaluated from 0 to 2: 2³ − 0³ = 8.', 0),
  numerical('mat-cal-04', 'Calculus', 'hard', 'What is the maximum value of f(x) = −x² + 4x + 1?', '', 5, () => -(2 ** 2) + 4 * 2 + 1,
    "f′(x) = −2x + 4 = 0 gives x = 2. f″(x) = −2 < 0, so this is a maximum. f(2) = −4 + 8 + 1 = 5.", 0),

  numerical('mat-prb-01', 'Probability and Statistics', 'easy', 'Two fair coins are tossed. What is the probability that both land heads? (Give a decimal or a fraction.)', '', 0.25, () => 0.5 * 0.5,
    'The tosses are independent: 1/2 × 1/2 = 1/4 = 0.25.', 0),
  numerical('mat-prb-02', 'Probability and Statistics', 'medium', 'Two fair six-sided dice are rolled. What is the probability that the total is 7? (Give a decimal to 3 or 4 places, or a fraction.)', '', 0.1667, () => 6 / 36,
    'Of the 36 equally likely outcomes, 6 give a total of 7: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1). So P = 6/36 = 1/6 ≈ 0.1667.'),
  numerical('mat-prb-03', 'Probability and Statistics', 'easy', 'What is the mean of the numbers 4, 8, 6, 10 and 12?', '', 8, () => (4 + 8 + 6 + 10 + 12) / 5,
    'The sum is 40 and there are 5 numbers, so the mean is 40 / 5 = 8.', 0),

  numerical('mat-num-01', 'Number and Reasoning', 'easy', 'What is the lowest common multiple (LCM) of 12 and 18?', '', 36, () => (12 * 18) / 6,
    '12 = 2² × 3 and 18 = 2 × 3². The LCM takes the highest powers: 2² × 3² = 36.', 0),
  conceptual('mat-num-02', 'Number and Reasoning', 'medium', 'Why is the sum of any two odd integers always even?',
    ['Any two odd numbers can be written 2a + 1 and 2b + 1, and their sum 2(a + b + 1) is a multiple of 2', 'Because odd numbers are always smaller than even numbers', 'Because 1 + 1 = 2, and this pattern repeats only for small numbers', 'Because odd numbers are divisible by 2 once'], 0,
    'Writing the odd numbers algebraically as 2a + 1 and 2b + 1 gives a sum of 2a + 2b + 2 = 2(a + b + 1). Any multiple of 2 is even, and the argument works for all integers, not just small ones.'),
  conceptual('mat-num-03', 'Number and Reasoning', 'hard', 'Why is √2 called an irrational number?',
    ['It cannot be written as a fraction of two integers (assuming it can leads to a contradiction)', 'Its decimal expansion is very long', 'It is not a real number', 'It is negative'], 0,
    'If √2 = p/q in lowest terms, then p² = 2q², so p is even; writing p = 2k gives q² = 2k², so q is even too. That contradicts "lowest terms", so no such fraction exists.'),
];
