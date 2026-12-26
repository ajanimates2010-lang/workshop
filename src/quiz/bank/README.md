# Question bank

The starter question bank ships as local JavaScript. One file per subject lives in this folder. `index.js` assembles the question set and associates it with the versioned starter content pack in `src/learn/content/`. The quiz and worksheet builders also generate numerical, multiple-choice and conceptual questions locally using the seeded templates in `src/quiz/generator.js`. Generated questions are not teacher-reviewed or mapped to an official syllabus.

## Review status (read this)
All questions are marked `reviewStatus: "author-checked"` and carry the `starter-practice` content-pack and project-authored provenance ids. Numerical answers are recomputed in code by `compute()` and enforced by `tests/quiz.test.mjs`; factual answers were checked against standard textbook content. **No subject teacher has reviewed them, and they are not mapped to an official board or class syllabus.** Review before using for graded work.

## Formats
- **mcq**: one correct option out of four.
- **numerical**: typed number graded within a tolerance (relative; 0 = exact). Fractions such as 1/6 and a trailing unit are accepted.
- **conceptual**: a conceptual explanation question answered by choosing the best statement (same grading as mcq, but the options are explanations).

## Coverage
### Physics (16 questions: 5 easy, 8 medium, 3 hard; 2 mcq, 11 numerical, 3 conceptual)

- **Kinematics** (3): Speed, acceleration, free fall and projectile motion.
- **Forces and Newton's Laws** (5): Force, mass, acceleration and action-reaction pairs.
- **Work, Energy and Power** (2): Kinetic energy, work done and power.
- **Electricity** (3): Ohm's law, resistor combinations and electrical power.
- **Waves and Optics** (2): Wave speed and refraction of light.
- **Thermal Physics** (1): Heat transfer and specific heat capacity.

### Chemistry (17 questions: 6 easy, 7 medium, 4 hard; 8 mcq, 7 numerical, 2 conceptual)

- **Atomic Structure and Periodic Table** (4): Atomic number, electrons, electronic configuration and element groups.
- **Chemical Bonding** (2): Ionic and covalent bonding and properties of substances.
- **Mole Concept and Stoichiometry** (5): Molar mass, moles, reacting masses and concentration.
- **Acids, Bases and pH** (2): Neutralisation and the pH scale.
- **Gases and Chemical Equilibrium** (2): The ideal gas equation and Le Chatelier's principle.
- **Organic Chemistry Basics** (2): Functional groups and general formulae.

### Mathematics (19 questions: 7 easy, 9 medium, 3 hard; 4 mcq, 13 numerical, 2 conceptual)

- **Algebra** (3): Linear and quadratic equations and algebraic identities.
- **Geometry** (3): Triangles, circles and polygons.
- **Trigonometry** (3): Trigonometric ratios and identities.
- **Calculus** (4): Differentiation, integration and maxima.
- **Probability and Statistics** (3): Simple probability and averages.
- **Number and Reasoning** (3): LCM, proof and properties of numbers.

### Biology (20 questions: 7 easy, 10 medium, 3 hard; 12 mcq, 4 numerical, 4 conceptual)

- **Cell Biology** (5): Organelles, osmosis and enzymes.
- **Genetics and Heredity** (5): DNA, chromosomes, cell division and inheritance crosses.
- **Human Physiology** (3): The circulatory and respiratory systems.
- **Plant Biology** (3): Transport and gas exchange in plants.
- **Ecology and Energy Flow** (2): Energy transfer between trophic levels.
- **Evolution** (2): Natural selection.

## Adding questions
1. Add the topic (if new) to the `topics` list of the subject file. Every documented topic must have at least one question.
2. Add the question with `mcq()`, `conceptual()` or `numerical()` from `helpers.js`. Use a unique id such as `phy-kin-04`.
3. For numerical questions pass a `compute` function that recalculates the answer from the numbers in the question text.
4. Run `npm run test:logic`. The validator checks unique ids and question text, four distinct options, answer index range, documented topics, units, tolerances and that `compute()` matches the stored answer.

## Adding content packs

Use the versioned contract in `src/learn/content/schema.js`. Each pack declares its curriculum alignment, subject and topic ids, chapter/topic relationships, topic or chapter resource records, provenance, and review state. Set `curriculum.alignment` to `unmapped` until board and class alignment is verified. Every resource needs a provenance id and explicit review state. Pack validation rejects unknown topic/question-set references and unsupported resource types. Keep the existing starter pack labeled as unreviewed by a subject teacher.
