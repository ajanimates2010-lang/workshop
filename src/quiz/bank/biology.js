import { mcq, conceptual, numerical } from './helpers.js';

export const topics = [
  { name: 'Cell Biology', description: 'Organelles, osmosis and enzymes.' },
  { name: 'Genetics and Heredity', description: 'DNA, chromosomes, cell division and inheritance crosses.' },
  { name: 'Human Physiology', description: 'The circulatory and respiratory systems.' },
  { name: 'Plant Biology', description: 'Transport and gas exchange in plants.' },
  { name: 'Ecology and Energy Flow', description: 'Energy transfer between trophic levels.' },
  { name: 'Evolution', description: 'Natural selection.' },
];

export default [
  mcq('bio-cel-01', 'Cell Biology', 'easy', 'Which organelle is the main site of aerobic respiration (ATP production) in a cell?', ['Mitochondrion', 'Ribosome', 'Golgi apparatus', 'Nucleus'], 0,
    'Mitochondria release most of a cell\'s ATP through aerobic respiration, so they are called the "powerhouse" of the cell.'),
  mcq('bio-cel-02', 'Cell Biology', 'easy', 'In which organelle does photosynthesis take place?', ['Chloroplast', 'Mitochondrion', 'Vacuole', 'Lysosome'], 0,
    'Photosynthesis happens in chloroplasts, which contain the green pigment chlorophyll.'),
  mcq('bio-cel-03', 'Cell Biology', 'medium', 'Which organelle contains digestive enzymes that break down worn-out cell parts and engulfed material?', ['Lysosome', 'Ribosome', 'Chloroplast', 'Endoplasmic reticulum'], 0,
    'Lysosomes are membrane-bound sacs of digestive enzymes.'),
  conceptual('bio-cel-04', 'Cell Biology', 'medium', 'Which statement correctly describes osmosis?',
    ['Water moves through a partially permeable membrane from a region of lower solute concentration to a region of higher solute concentration', 'Water moves through a partially permeable membrane from a region of higher solute concentration to a region of lower solute concentration', 'Water is pumped across a membrane using ATP against its concentration gradient', 'Solute particles move from low to high concentration through the membrane'], 0,
    'Osmosis is the net movement of water across a partially permeable membrane from the more dilute solution (higher water potential) to the more concentrated solution (lower water potential). It is passive and needs no ATP.'),
  conceptual('bio-cel-05', 'Cell Biology', 'medium', 'Why does an enzyme usually stop working at a very high temperature?',
    ["Heat breaks the bonds that hold the protein's 3D shape, so the active site changes shape and no longer fits the substrate", 'Heat uses up all of the substrate', 'Heat turns the enzyme into a carbohydrate', 'Enzymes can only function at 0 °C'], 0,
    'This is denaturation. The enzyme\'s activity depends on the shape of its active site, which is held by weak bonds that heat disrupts; the change is usually irreversible.'),

  mcq('bio-gen-01', 'Genetics and Heredity', 'easy', 'Which of these bases is NOT found in DNA?', ['Uracil', 'Adenine', 'Guanine', 'Thymine'], 0,
    'DNA contains A, T, G and C. Uracil replaces thymine in RNA.'),
  numerical('bio-gen-02', 'Genetics and Heredity', 'easy', 'How many chromosomes are there in a normal human body (somatic) cell?', 'chromosomes', 46, () => 23 * 2,
    'Humans have 23 pairs of chromosomes, 46 in total. Gametes have 23.', 0),
  numerical('bio-gen-03', 'Genetics and Heredity', 'medium', 'Two heterozygous parents (Aa × Aa) have a child. A is dominant and a is recessive. What is the probability, as a percentage, that the child is aa?', '%', 25, () => 100 * 0.5 * 0.5,
    'Each parent passes on a with probability 1/2. Both must pass on a: 1/2 × 1/2 = 1/4 = 25 %.', 0),
  numerical('bio-gen-04', 'Genetics and Heredity', 'hard', 'Two parents are both heterozygous for two unlinked genes (AaBb × AaBb). What percentage of offspring are expected to be aabb?', '%', 6.25, () => 100 * (1 / 4) * (1 / 4),
    'The genes assort independently, so P(aa) × P(bb) = 1/4 × 1/4 = 1/16 = 6.25 %.', 0.001),
  mcq('bio-gen-05', 'Genetics and Heredity', 'hard', 'What does meiosis produce from one diploid parent cell?', ['Four genetically different haploid cells', 'Two genetically identical diploid cells', 'Four genetically identical diploid cells', 'Two genetically different haploid cells'], 0,
    'Meiosis has two divisions, giving four haploid cells. Crossing over and independent assortment make them genetically different. Mitosis is the one that gives two identical diploid cells.'),

  mcq('bio-phy-01', 'Human Physiology', 'easy', 'Which type of blood vessel carries blood away from the heart?', ['Arteries', 'Veins', 'Capillaries', 'Venules'], 0,
    'Arteries carry blood away from the heart; veins return it. (Capillaries link the two.)'),
  mcq('bio-phy-02', 'Human Physiology', 'medium', 'Where does gas exchange between the air and the blood occur in the human lungs?', ['Alveoli', 'Bronchi', 'Trachea', 'Diaphragm'], 0,
    'Alveoli are tiny air sacs with thin walls and a rich blood supply, giving a large surface for diffusion of oxygen and carbon dioxide.'),
  mcq('bio-phy-03', 'Human Physiology', 'medium', 'Which chamber of the human heart pumps oxygenated blood to the whole body?', ['Left ventricle', 'Right ventricle', 'Left atrium', 'Right atrium'], 0,
    'The left ventricle has a thick muscular wall and pumps oxygenated blood through the aorta to the body. The right ventricle pumps blood to the lungs.'),

  mcq('bio-plt-01', 'Plant Biology', 'easy', 'Through which structures is most water vapour lost from a leaf during transpiration?', ['Stomata', 'Root hairs', 'Xylem vessels', 'Palisade cells'], 0,
    'Stomata are pores, mostly on the underside of leaves, that open to let gases in and out; water vapour escapes through them.'),

  mcq('bio-plt-02', 'Plant Biology', 'medium', 'What is the main function of xylem vessels in a plant?', ['Transporting water and mineral ions from the roots to the leaves', 'Transporting sugars from the leaves to the rest of the plant', 'Absorbing light for photosynthesis', 'Storing starch in the roots'], 0,
    'Xylem carries water and dissolved minerals upwards. Phloem carries sugars (sucrose) from the leaves to where they are needed or stored.'),
  conceptual('bio-plt-03', 'Plant Biology', 'medium', 'Why does a plant wilt when it loses water by transpiration faster than its roots can take it up?',
    ['Its cells lose water and turgor pressure, so they become flaccid and can no longer support the leaves and stem', 'Its chlorophyll breaks down, so the leaves can no longer stand up', 'Its roots stop making xylem, so the stem becomes soft', 'The stomata close permanently and trap carbon dioxide'], 0,
    'Plant cells are kept rigid by turgor pressure from water pushing against the cell wall. When water is lost faster than it is replaced, turgor falls and the plant droops (wilts).'),

  numerical('bio-eco-01', 'Ecology and Energy Flow', 'medium', 'A food chain starts with producers that capture 10 000 kJ of energy. Assuming 10 % of energy is transferred at each step up the chain, how much energy reaches the secondary consumers (producer → primary consumer → secondary consumer)?', 'kJ', 100, () => 10000 * 0.1 * 0.1,
    'Two transfers are involved. Primary consumers receive 10 % of 10 000 = 1000 kJ; secondary consumers receive 10 % of 1000 = 100 kJ. (10 % is a rough rule of thumb; real efficiencies vary.)', 0),

  mcq('bio-eco-02', 'Ecology and Energy Flow', 'easy', 'What is the role of decomposers such as bacteria and fungi in an ecosystem?', ['They break down dead organic matter and return nutrients to the soil', 'They make food by photosynthesis', 'They are always the top predators in a food chain', 'They fix energy from sunlight into glucose'], 0,
    'Decomposers digest dead plants and animals and waste, releasing mineral nutrients that producers can take up again.'),

  conceptual('bio-evo-01', 'Evolution', 'hard', 'Which statement best describes natural selection?',
    ['Individuals with heritable traits that improve survival and reproduction leave more offspring, so those traits become more common in the population', 'Individuals change their traits during life to meet their needs and pass those changes on to their offspring', 'Nature deliberately chooses the best individual of each species to survive', 'Only the largest and strongest individuals can ever reproduce'], 0,
    'Natural selection needs variation, heritability and differences in survival or reproduction. The second option describes Lamarck\'s idea of inheriting acquired characteristics, which is not how evolution works.'),
  mcq('bio-evo-02', 'Evolution', 'medium', 'Which of these is the original source of new alleles in a population?', ['Mutation', 'Natural selection', 'Exercise', 'Eating a varied diet'], 0,
    'New alleles arise by mutation of DNA. Natural selection changes how common existing alleles are but does not create them; traits gained by exercise or diet are not inherited.'),
];
