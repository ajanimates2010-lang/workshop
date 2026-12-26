// Local, seeded question templates. Each template calculates its own answer and
// explanation from the same parameters used to write the question.
const round = (n) => Number(n.toFixed(3));
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const entry = (topic, difficulty, make) => ({ topic, difficulty, make });

const physics = [
  entry('Kinematics', 'easy', ([a,b]) => [`An object travels ${a*b} m in ${a} s at constant speed. What is its speed?`, b, 'm/s', `Speed = distance / time = ${a*b} / ${a} = ${b} m/s.`]),
  entry('Kinematics', 'medium', ([a,b,c]) => [`A vehicle starts at ${a} m/s and accelerates at ${b} m/s² for ${c} s. What is its final speed?`, a+b*c, 'm/s', `v = u + at = ${a} + ${b} × ${c} = ${a+b*c} m/s.`]),
  entry('Kinematics', 'hard', ([a,b,c]) => [`A body starts at ${a} m/s and accelerates uniformly at ${b} m/s² for ${c} s. How far does it travel?`, a*c+b*c*c/2, 'm', `s = ut + ½at² = ${a} × ${c} + ½ × ${b} × ${c}² = ${a*c+b*c*c/2} m.`]),
  entry("Forces and Newton's Laws", 'easy', ([a,b]) => [`A net force accelerates a ${a} kg object at ${b} m/s². What is the force?`, a*b, 'N', `F = ma = ${a} × ${b} = ${a*b} N.`]),
  entry("Forces and Newton's Laws", 'medium', ([a,b]) => [`A net force of ${a*b} N acts on a mass of ${a} kg. What is its acceleration?`, b, 'm/s²', `a = F / m = ${a*b} / ${a} = ${b} m/s².`]),
  entry("Forces and Newton's Laws", 'hard', ([a,b,c]) => [`A ${a} kg object on a frictionless horizontal surface experiences opposing horizontal forces of ${a*b+c} N and ${c} N. What is the magnitude of its acceleration?`, b, 'm/s²', `Net force = ${a*b+c} − ${c} = ${a*b} N. Acceleration = ${a*b} / ${a} = ${b} m/s².`]),
  entry('Work, Energy and Power', 'easy', ([a,b]) => [`A ${a} kg object moves at ${b} m/s. What is its kinetic energy?`, a*b*b/2, 'J', `KE = ½mv² = ½ × ${a} × ${b}² = ${a*b*b/2} J.`]),
  entry('Work, Energy and Power', 'medium', ([a,b,c]) => [`A force of ${a} N moves an object ${b} m in the direction of the force in ${c} s. What is the average power?`, a*b/c, 'W', `Work = Fd = ${a*b} J. Power = work / time = ${a*b} / ${c} ≈ ${round(a*b/c)} W.`]),
  entry('Work, Energy and Power', 'hard', ([a,b,c]) => [`A ${a} kg object is lifted ${b} m vertically at constant speed in ${c} s. Using g = 10 m/s², what useful power is required?`, a*10*b/c, 'W', `Power = mgh / t = ${a} × 10 × ${b} / ${c} ≈ ${round(a*10*b/c)} W.`]),
  entry('Electricity', 'easy', ([a,b]) => [`A ${a} Ω resistor carries ${b} A. What is the potential difference across it?`, a*b, 'V', `V = IR = ${b} × ${a} = ${a*b} V.`]),
  entry('Electricity', 'medium', ([a,b]) => [`Resistors of ${a} Ω and ${b} Ω are connected in parallel. What is their equivalent resistance?`, a*b/(a+b), 'Ω', `R = R₁R₂ / (R₁ + R₂) = ${a*b} / ${a+b} ≈ ${round(a*b/(a+b))} Ω.`]),
  entry('Electricity', 'hard', ([a,b,c]) => [`A ${a} Ω and a ${b} Ω resistor are in series across ${c*(a+b)} V. What power is dissipated by the ${a} Ω resistor?`, c*c*a, 'W', `Total resistance = ${a+b} Ω, so I = ${c} A. Power in the first resistor = I²R = ${c}² × ${a} = ${c*c*a} W.`]),
  entry('Waves and Optics', 'easy', ([a,b]) => [`A wave has frequency ${a} Hz and wavelength ${b/10} m. What is its speed?`, a*b/10, 'm/s', `v = fλ = ${a} × ${b/10} = ${round(a*b/10)} m/s.`]),
  entry('Waves and Optics', 'medium', ([a,b]) => [`A wave travels at ${a*b} m/s with frequency ${a} Hz. What is its wavelength?`, b, 'm', `λ = v / f = ${a*b} / ${a} = ${b} m.`]),
  entry('Waves and Optics', 'hard', ([a,b]) => [`Light travels at ${a*10000000} m/s in a medium. Taking c = 300000000 m/s, what is the refractive index of the medium?`, 30/a, '', `n = c / v = 300000000 / ${a*10000000} ≈ ${round(30/a)}.`]),
  entry('Thermal Physics', 'easy', ([a,b]) => [`How much heat raises ${a} kg of water by ${b} °C? Use c = 4200 J/(kg·°C).`, a*4200*b, 'J', `Q = mcΔT = ${a} × 4200 × ${b} = ${a*4200*b} J.`]),
  entry('Thermal Physics', 'medium', ([a,b,c]) => [`A ${a} kg sample absorbs ${a*c*100*b} J and warms by ${b} °C. What is its specific heat capacity?`, c*100, 'J/(kg·°C)', `c = Q / (mΔT) = ${a*c*100*b} / (${a} × ${b}) = ${c*100} J/(kg·°C).`]),
  entry('Thermal Physics', 'hard', ([a,b,c]) => [`A heater supplies ${a*b*1000} W to ${c} kg of water for ${a} s with no heat loss. Using c = 4200 J/(kg·°C), what is the temperature rise?`, a*a*b*1000/(c*4200), '°C', `Q = Pt = ${a*b*1000} × ${a} = ${a*a*b*1000} J. ΔT = Q / (mc) ≈ ${round(a*a*b*1000/(c*4200))} °C.`]),
];

const maths = [
  entry('Algebra', 'easy', ([a,b,c]) => [`Solve for x: ${a}x + ${b} = ${a*c+b}.`, c, '', `Subtract ${b}, then divide by ${a}: x = (${a*c+b} − ${b}) / ${a} = ${c}.`]),
  entry('Algebra', 'medium', ([a,b]) => [`What is the larger root of x² − ${a+b}x + ${a*b} = 0, given that a root is ${Math.min(a,b)}?`, Math.max(a,b), '', `The factors are (x − ${a})(x − ${b}), so the larger root is ${Math.max(a,b)}.`]),
  entry('Algebra', 'hard', ([a,b]) => [`If x + 1/x = ${a+b}, what is x² + 1/x²?`, (a+b)**2-2, '', `Square both sides and subtract 2: ${a+b}² − 2 = ${(a+b)**2-2}.`]),
  entry('Geometry', 'easy', ([a]) => [`A square has side length ${a} cm. What is its area?`, a*a, 'cm²', `Area = side² = ${a}² = ${a*a} cm².`]),
  entry('Geometry', 'medium', ([a]) => [`A right triangle has perpendicular sides ${3*a} cm and ${4*a} cm. What is its hypotenuse?`, 5*a, 'cm', `By Pythagoras, c = √(${3*a}² + ${4*a}²) = ${5*a} cm.`]),
  entry('Geometry', 'hard', ([a,b]) => [`A cylinder has radius ${a} cm and height ${b} cm. Using π = 3.14, what is its volume?`, 3.14*a*a*b, 'cm³', `V = πr²h = 3.14 × ${a}² × ${b} = ${round(3.14*a*a*b)} cm³.`]),
  entry('Trigonometry', 'easy', ([a]) => [`A right triangle has hypotenuse ${2*a} cm and an angle of 30°. How long is the side opposite 30°?`, a, 'cm', `Opposite = hypotenuse × sin 30° = ${2*a} × ½ = ${a} cm.`]),
  entry('Trigonometry', 'medium', ([a,b]) => [`A right triangle has sides ${a} cm opposite and ${b} cm adjacent to angle θ. What is tan θ?`, a/b, '', `tan θ = opposite / adjacent = ${a} / ${b} ≈ ${round(a/b)}.`]),
  entry('Trigonometry', 'hard', ([a]) => [`For an acute angle θ, sin θ = 3/${5*a}. What is cos² θ? Give a decimal to three places if needed.`, 1-(3/(5*a))**2, '', `cos² θ = 1 − sin² θ = 1 − (3 / ${5*a})² ≈ ${round(1-(3/(5*a))**2)}.`]),
  entry('Calculus', 'easy', ([a,b]) => [`For y = ${a}x², what is dy/dx at x = ${b}?`, 2*a*b, '', `dy/dx = 2 × ${a}x. At x = ${b}, this is ${2*a*b}.`]),
  entry('Calculus', 'medium', ([a,b]) => [`Evaluate the integral of ${a}x² from x = 0 to x = ${b}.`, a*b**3/3, '', `The antiderivative is ${a}x³ / 3. Substituting the limits gives ${a} × ${b}³ / 3 ≈ ${round(a*b**3/3)}.`]),
  entry('Calculus', 'hard', ([a,b]) => [`What is the maximum value of f(x) = −x² + ${2*a}x + ${b}?`, a*a+b, '', `Complete the square: f(x) = −(x − ${a})² + ${a*a+b}. Its maximum is ${a*a+b}.`]),
  entry('Probability and Statistics', 'easy', ([a,b]) => [`A bag contains ${a} red and ${b} blue counters. One is chosen at random. What is the probability of red, as a decimal or fraction?`, a/(a+b), '', `P(red) = ${a} / (${a} + ${b}) ≈ ${round(a/(a+b))}.`]),
  entry('Probability and Statistics', 'medium', ([a,b,c]) => [`What is the mean of ${a}, ${b} and ${c}?`, (a+b+c)/3, '', `Mean = (${a} + ${b} + ${c}) / 3 ≈ ${round((a+b+c)/3)}.`]),
  entry('Probability and Statistics', 'hard', ([a,b]) => [`A bag has ${a} red and ${b} blue counters. Two are drawn without replacement. What is the probability both are red?`, a/(a+b)*(a-1)/(a+b-1), '', `P = (${a} / ${a+b}) × (${a-1} / ${a+b-1}) ≈ ${round(a/(a+b)*(a-1)/(a+b-1))}.`]),
  entry('Number and Reasoning', 'easy', ([a,b]) => [`What is the greatest common divisor of ${a*b} and ${a}?`, a, '', `Since ${a} divides ${a*b} exactly, the greatest common divisor is ${a}.`]),
  entry('Number and Reasoning', 'medium', ([a,b]) => [`What is the least common multiple of ${a} and ${b}?`, a*b/gcd(a,b), '', `LCM = ab / GCD = ${a*b} / ${gcd(a,b)} = ${a*b/gcd(a,b)}.`]),
  entry('Number and Reasoning', 'hard', ([a,b]) => [`An arithmetic sequence starts at ${a} and has common difference ${b}. What is its ${a+5}th term?`, a+(a+4)*b, '', `The nth term is first + (n − 1)d = ${a} + ${a+4} × ${b} = ${a+(a+4)*b}.`]),
];

const chemistry = [
  entry('Atomic Structure and Periodic Table', 'easy', ([a,b]) => [`An atom has mass number ${a+b+5} and atomic number ${a}. How many neutrons does it have?`, b+5, '', `Neutrons = mass number − atomic number = ${a+b+5} − ${a} = ${b+5}.`]),
  entry('Atomic Structure and Periodic Table', 'medium', ([a,b]) => [`An ion has ${a+b} protons and ${a} electrons. What is its positive charge number?`, b, '', `Charge number = protons − electrons = ${a+b} − ${a} = +${b}.`]),
  entry('Atomic Structure and Periodic Table', 'hard', ([a,b]) => [`An element has isotopes of mass numbers ${a+10} and ${a+12}, with abundances ${b*5}% and ${100-b*5}% respectively. What is the weighted mean mass number?`, (a+10)*b*.05+(a+12)*(1-b*.05), '', `Weight each mass number by its fraction: ${a+10} × ${b/20} + ${a+12} × ${1-b/20} = ${round((a+10)*b*.05+(a+12)*(1-b*.05))}.`]),
  entry('Chemical Bonding', 'easy', ([a]) => [`A collection contains ${a} NaCl formula units. How many chloride ions does it contain?`, a, '', `Each NaCl formula unit contains one chloride ion, so there are ${a} chloride ions.`]),
  entry('Chemical Bonding', 'medium', ([a]) => [`A collection contains ${a} CaCl₂ formula units. How many chloride ions does it contain?`, 2*a, '', `Each CaCl₂ unit has two chloride ions, so ${a} × 2 = ${2*a}.`]),
  entry('Chemical Bonding', 'hard', ([a]) => [`A collection contains ${a} formula units of Al₂O₃. How many ions are represented in total?`, 5*a, '', `Each formula unit represents 2 Al³⁺ and 3 O²⁻ ions. Total = ${a} × (2 + 3) = ${5*a}.`]),
  entry('Mole Concept and Stoichiometry', 'easy', ([a,b]) => [`A substance has molar mass ${b} g/mol. How many moles are in ${a*b} g?`, a, 'mol', `n = m / M = ${a*b} / ${b} = ${a} mol.`]),
  entry('Mole Concept and Stoichiometry', 'medium', ([a,b]) => [`What mass of CO₂ is present in ${a+b/10} mol? Use a molar mass of 44 g/mol.`, (a+b/10)*44, 'g', `m = nM = ${a+b/10} × 44 = ${round((a+b/10)*44)} g.`]),
  entry('Mole Concept and Stoichiometry', 'hard', ([a,b]) => [`A solution contains ${a*40} g NaOH in ${b} L. What is its concentration? Molar mass of NaOH = 40 g/mol.`, a/b, 'mol/L', `n = ${a*40} / 40 = ${a} mol. Concentration = n / V = ${a} / ${b} ≈ ${round(a/b)} mol/L.`]),
  entry('Acids, Bases and pH', 'easy', ([a]) => [`A solution has hydrogen ion concentration 10^(-${a}) mol/L. What is its pH?`, a, '', `pH = −log₁₀[H⁺] = −log₁₀(10^(-${a})) = ${a}.`]),
  entry('Acids, Bases and pH', 'medium', ([a]) => [`At 25 °C, a solution has pOH = ${a/2}. What is its pH?`, 14-a/2, '', `At 25 °C, pH + pOH = 14. Thus pH = 14 − ${a/2} = ${14-a/2}.`]),
  entry('Acids, Bases and pH', 'hard', ([a,b]) => [`A ${a} mL sample of ${b/10} mol/L HCl is neutralised completely by NaOH. How many moles of NaOH are required?`, a/1000*b/10, 'mol', `HCl + NaOH → NaCl + H₂O has a 1:1 ratio. n = CV = ${b/10} × (${a}/1000) = ${round(a/1000*b/10)} mol.`]),
  entry('Gases and Chemical Equilibrium', 'easy', ([a,b]) => [`An ideal gas has volume ${a} L at ${b} atm. At constant temperature and amount, what is the volume at ${b*2} atm?`, a/2, 'L', `Boyle's law: P₁V₁ = P₂V₂, so V₂ = ${b} × ${a} / ${b*2} = ${a/2} L.`]),
  entry('Gases and Chemical Equilibrium', 'medium', ([a,b]) => [`What volume does ${a} mol of ideal gas occupy at ${b*30} K and 1 atm? Use R = 0.0821 L·atm/(mol·K).`, a*.0821*b*30, 'L', `V = nRT/P = ${a} × 0.0821 × ${b*30} / 1 ≈ ${round(a*.0821*b*30)} L.`]),
  entry('Gases and Chemical Equilibrium', 'hard', ([a,b,c]) => [`An ideal gas occupies ${a} L at ${b*30} K and ${c} atm. At ${c*2} atm and ${b*60} K, with amount fixed, what is its volume?`, a, 'L', `P₁V₁/T₁ = P₂V₂/T₂. Doubling both pressure and absolute temperature leaves volume unchanged at ${a} L.`]),
  entry('Organic Chemistry Basics', 'easy', ([a]) => [`An alkane has ${a} carbon atoms per molecule. How many hydrogen atoms does it have?`, 2*a+2, '', `Acyclic alkanes follow CₙH₂ₙ₊₂. For n = ${a}, H = 2 × ${a} + 2 = ${2*a+2}.`]),
  entry('Organic Chemistry Basics', 'medium', ([a]) => [`An acyclic alkene with one double bond has ${a+2} carbon atoms. How many hydrogen atoms does it have?`, 2*(a+2), '', `The general formula is CₙH₂ₙ. For n = ${a+2}, H = ${2*(a+2)}.`]),
  entry('Organic Chemistry Basics', 'hard', ([a,b]) => [`Complete combustion of ${a} mol of an acyclic alkane CₙH₂ₙ₊₂ with ${b} carbon atoms per molecule produces how many moles of CO₂?`, a*b, 'mol', `Each mole of alkane contains ${b} mol of carbon atoms. Complete combustion gives ${a} × ${b} = ${a*b} mol CO₂.`]),
];

const biology = [
  entry('Cell Biology', 'easy', ([a,b]) => [`A microscope image is ${a*b} mm long at ${a*100}× magnification. What is the actual length in mm?`, b/100, 'mm', `Actual length = image length / magnification = ${a*b} / ${a*100} = ${b/100} mm.`]),
  entry('Cell Biology', 'medium', ([a,b]) => [`A cube-shaped cell has side length ${a} µm. What is its surface-area-to-volume ratio, expressed as a number?`, 6/a, '', `Surface area = 6 × ${a}²; volume = ${a}³. Their ratio is 6 / ${a} ≈ ${round(6/a)}.`]),
  entry('Cell Biology', 'hard', ([a,b]) => [`A culture starts with ${a*100} cells and doubles every ${b} minutes. Assuming constant doubling time, how many cells are present after ${b*3} minutes?`, a*800, 'cells', `There are ${b*3} / ${b} = 3 doublings. N = ${a*100} × 2³ = ${a*800} cells.`]),
  entry('Genetics and Heredity', 'easy', ([a]) => [`A species has ${2*a+4} chromosomes in a diploid body cell. How many are in a normal haploid gamete?`, a+2, '', `A haploid gamete has half the diploid number: ${2*a+4} / 2 = ${a+2}.`]),
  entry('Genetics and Heredity', 'medium', ([a,b]) => [`In a group of ${4*a} offspring from Aa × Aa, what number is expected to have genotype aa? Assume simple Mendelian inheritance.`, a, 'offspring', `P(aa) = 1/4. Expected number = ${4*a} × 1/4 = ${a}.`]),
  entry('Genetics and Heredity', 'hard', ([a,b]) => [`In ${16*a} offspring from AaBb × AaBb, with independent assortment, how many aabb offspring are expected?`, a, 'offspring', `P(aabb) = 1/4 × 1/4 = 1/16. Expected number = ${16*a} / 16 = ${a}.`]),
  entry('Human Physiology', 'easy', ([a,b]) => [`A heart beats ${a*10} times in ${b} minutes. What is the average heart rate in beats per minute?`, a*10/b, 'beats/min', `Heart rate = beats / minutes = ${a*10} / ${b} ≈ ${round(a*10/b)} beats/min.`]),
  entry('Human Physiology', 'medium', ([a,b]) => [`A heart pumps ${a*10} mL per beat at ${b*10} beats per minute. What is cardiac output in L/min?`, a*b/10, 'L/min', `Output = stroke volume × heart rate = ${a*10} × ${b*10} = ${a*b*100} mL/min = ${a*b/10} L/min.`]),
  entry('Human Physiology', 'hard', ([a,b,c]) => [`A person breathes ${a} times per minute with tidal volume ${b*100} mL and dead-space volume ${c*10} mL. What is alveolar ventilation in L/min?`, a*(b*100-c*10)/1000, 'L/min', `Alveolar ventilation = rate × (tidal volume − dead space) = ${a} × (${b*100} − ${c*10}) / 1000 = ${round(a*(b*100-c*10)/1000)} L/min.`]),
  entry('Plant Biology', 'easy', ([a,b]) => [`A plant loses ${a*b} mL of water in ${a} hours. What is the average rate in mL/h?`, b, 'mL/h', `Rate = volume / time = ${a*b} / ${a} = ${b} mL/h.`]),
  entry('Plant Biology', 'medium', ([a,b]) => [`A shoot absorbs ${a} mL and loses ${a*b} mL of water in a period. What is the net water loss in mL?`, a*b-a, 'mL', `Net loss = water lost − water absorbed = ${a*b} − ${a} = ${a*b-a} mL.`]),
  entry('Plant Biology', 'hard', ([a,b,c]) => [`A leaf area of ${a} m² takes up ${b*c} µmol CO₂ per second in total. What is uptake per square metre per second?`, b*c/a, 'µmol/(m²·s)', `Divide total uptake by area: ${b*c} / ${a} ≈ ${round(b*c/a)} µmol/(m²·s).`]),
  entry('Ecology and Energy Flow', 'easy', ([a,b]) => [`Producers contain ${a*1000} kJ. If ${b}% transfers to primary consumers, how much energy do those consumers receive?`, a*1000*b/100, 'kJ', `Transferred energy = ${a*1000} × ${b}/100 = ${a*1000*b/100} kJ.`]),
  entry('Ecology and Energy Flow', 'medium', ([a,b]) => [`Producers contain ${a*10000} kJ. If ${b*5}% transfers at each step, how much reaches secondary consumers after two transfers?`, a*10000*(b*.05)**2, 'kJ', `Apply the fraction twice: ${a*10000} × (${b/20})² = ${round(a*10000*(b*.05)**2)} kJ.`]),
  entry('Ecology and Energy Flow', 'hard', ([a,b,c]) => [`A population has ${a*100} organisms and produces ${b*100} offspring. If ${c*10} organisms die and there is no migration, what is the new population size?`, a*100+b*100-c*10, 'organisms', `New population = initial + births − deaths = ${a*100} + ${b*100} − ${c*10} = ${a*100+b*100-c*10}.`]),
  entry('Evolution', 'easy', ([a,b]) => [`In a population of ${a*100} individuals, ${b*10} have a particular heritable trait. What percentage have the trait?`, b*10/(a*100)*100, '%', `Percentage = ${b*10} / ${a*100} × 100 ≈ ${round(b*10/(a*100)*100)}%.`]),
  entry('Evolution', 'medium', ([a,b]) => [`An allele frequency changes from ${a*3}% to ${a*3+b*2}% over a period. By how many percentage points did it increase?`, b*2, 'percentage points', `Subtract the initial frequency from the final frequency: ${a*3+b*2} − ${a*3} = ${b*2} percentage points.`]),
  entry('Evolution', 'hard', ([a]) => [`Under Hardy–Weinberg equilibrium, the frequency of a recessive allele is ${a/20}. What percentage of the population is expected to be homozygous recessive?`, (a/20)**2*100, '%', `The expected recessive homozygote frequency is q² = ${a/20}² = ${round((a/20)**2)}. Multiply by 100 to get ${round((a/20)**2*100)}%.`]),
];

// Each relationship is a power law under the stated conditions. These
// generate prediction, inverse-reasoning and multi-step conceptual questions.
const relationships = {
  physics: [
    ['Kinematics', 'travel time', 'distance travelled', 'speed is constant', 1],
    ["Forces and Newton's Laws", 'mass', 'acceleration', 'the net force is constant', -1],
    ['Work, Energy and Power', 'speed', 'kinetic energy', 'mass is constant', 2],
    ['Electricity', 'resistance', 'current', 'the voltage is constant', -1],
    ['Waves and Optics', 'frequency', 'wavelength', 'wave speed is constant', -1],
    ['Thermal Physics', 'mass', 'heat absorbed', 'specific heat capacity and temperature rise are constant', 1],
  ],
  maths: [
    ['Algebra', 'the coefficient a in ax = b', 'the solution x', 'b stays fixed and positive', -1],
    ['Geometry', 'the radius of a circle', 'its area', 'the shape remains a circle', 2],
    ['Trigonometry', 'the adjacent side of a right triangle', 'the tangent of the angle it adjoins', 'the opposite side stays fixed', -1],
    ['Calculus', 'the coefficient a in y = ax²', 'the gradient at a fixed positive x', 'x stays fixed', 1],
    ['Probability and Statistics', 'the number of identical independent trials', 'the expected number of successes', 'the probability of success per trial stays fixed', 1],
    ['Number and Reasoning', 'both positive integers in a pair', 'their greatest common divisor', 'both integers are multiplied by the same positive integer', 1],
  ],
  chemistry: [
    ['Atomic Structure and Periodic Table', 'the number of atoms of one isotope', 'the total number of protons', 'the isotope stays the same', 1],
    ['Chemical Bonding', 'the number of CaCl₂ formula units', 'the number of chloride ions represented', 'the compound stays CaCl₂', 1],
    ['Mole Concept and Stoichiometry', 'the mass of a substance', 'the number of moles', 'molar mass stays fixed', 1],
    ['Acids, Bases and pH', 'the volume of an HCl solution', 'the number of moles of HCl', 'concentration stays fixed', 1],
    ['Gases and Chemical Equilibrium', 'the pressure of an ideal gas', 'its volume', 'temperature and amount of gas stay fixed', -1],
    ['Organic Chemistry Basics', 'the amount of methane completely burned', 'the amount of CO₂ produced', 'oxygen is in excess', 1],
  ],
  biology: [
    ['Cell Biology', 'the side length of a cube-shaped cell', 'its volume', 'the cell remains cube-shaped', 3],
    ['Genetics and Heredity', 'the number of offspring from an Aa × Aa cross', 'the expected number with genotype aa', 'simple Mendelian inheritance applies', 1],
    ['Human Physiology', 'heart rate', 'cardiac output', 'stroke volume stays fixed', 1],
    ['Plant Biology', 'leaf area', 'total CO₂ uptake per second', 'uptake per unit area stays fixed', 1],
    ['Ecology and Energy Flow', 'the transfer fraction at each of two trophic steps', 'energy reaching the second consumer level', 'producer energy stays fixed and both steps have the same transfer fraction', 2],
    ['Evolution', 'the number of individuals with a trait', 'the frequency of that trait', 'population size stays fixed', 1],
  ],
};

const additionalRelationships = {
  physics: [
    ['Kinematics', 'acceleration', 'change in velocity', 'acceleration is constant and time stays fixed', 1],
    ["Forces and Newton's Laws", 'net force', 'acceleration', 'mass stays fixed', 1],
    ['Work, Energy and Power', 'distance moved', 'work done', 'the constant force acts along the motion', 1],
    ['Electricity', 'current', 'power dissipated', 'resistance stays fixed', 2],
    ['Waves and Optics', 'frequency', 'period', 'the wave is periodic', -1],
    ['Thermal Physics', 'temperature rise', 'heat absorbed', 'mass and specific heat capacity stay fixed', 1],
  ],
  maths: [
    ['Algebra', 'the constant b in x = b/a', 'the solution x', 'a stays fixed and nonzero', 1],
    ['Geometry', 'the radius of a sphere', 'its volume', 'the shape remains a sphere', 3],
    ['Trigonometry', 'the hypotenuse of a right triangle', 'the side opposite a fixed acute angle', 'the angle stays fixed', 1],
    ['Calculus', 'the coefficient a in y = ax³', 'the gradient at a fixed nonzero x', 'x stays fixed', 1],
    ['Probability and Statistics', 'the number of equally weighted copies of every observation', 'the total of all observations', 'each original observation is copied the same number of times', 1],
    ['Number and Reasoning', 'both positive integers in a pair', 'their least common multiple', 'both integers are multiplied by the same positive integer', 1],
  ],
  chemistry: [
    ['Atomic Structure and Periodic Table', 'the number of atoms of one isotope', 'the total number of neutrons', 'the isotope stays the same and contains neutrons', 1],
    ['Chemical Bonding', 'the number of Al₂O₃ formula units', 'the number of ions represented', 'the compound stays Al₂O₃', 1],
    ['Mole Concept and Stoichiometry', 'solution volume', 'the number of moles of solute', 'molar concentration stays fixed', 1],
    ['Acids, Bases and pH', 'the amount of HCl', 'the amount of NaOH needed for neutralisation', 'both amounts are measured in moles and neutralisation is complete', 1],
    ['Gases and Chemical Equilibrium', 'absolute temperature', 'volume of an ideal gas', 'pressure and amount of gas stay fixed', 1],
    ['Organic Chemistry Basics', 'the amount of an acyclic alkane completely burned', 'the amount of CO₂ produced', 'the alkane stays the same and oxygen is in excess', 1],
  ],
  biology: [
    ['Cell Biology', 'the side length of a cube-shaped cell', 'its surface area', 'the cell remains cube-shaped', 2],
    ['Genetics and Heredity', 'population size', 'the number of allele copies at an autosomal locus', 'all individuals are diploid', 1],
    ['Human Physiology', 'stroke volume', 'cardiac output', 'heart rate stays fixed', 1],
    ['Plant Biology', 'time', 'the total water lost by a plant', 'the transpiration rate stays constant', 1],
    ['Ecology and Energy Flow', 'producer energy', 'energy reaching primary consumers', 'the transfer fraction stays fixed', 1],
    ['Evolution', 'population size', 'the number of individuals with a trait', 'the trait frequency stays fixed', 1],
  ],
};

const templates = { physics, maths, chemistry, biology };
const hash = (s) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const randomFor = (seed) => {
  let n = hash(seed);
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
};
export const seededRandom = (seed) => randomFor(String(seed));
const fraction = (base, power) => power < 0 ? `1/${base ** -power}` : String(base ** power);

function numericOptions(answer, unit) {
  const gap = Math.max(1, Math.abs(answer) / 4);
  const candidates = [answer, answer * 2, answer / 2, answer + gap, answer + 2 * gap, answer + 3 * gap];
  const values = [...new Set(candidates.map(round))].slice(0, 4);
  return values.map((n) => `${n}${unit ? ` ${unit}` : ''}`);
}

function conceptualQuestions(subject, seed) {
  return [...(relationships[subject] || []), ...(additionalRelationships[subject] || [])].flatMap(([topic, change, result, condition, power], index) => {
    const questions = [];
    const rng = randomFor(`${seed}-${subject}-concept-${index}`);
    const factors = Array.from({ length: 29 }, (_, i) => i + 2);
    for (let i = factors.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [factors[i], factors[j]] = [factors[j], factors[i]];
    }
    for (const factor of factors.slice(0, 20)) {
      const second = 2 + Math.floor(rng() * 8);
      for (const level of ['easy', 'medium', 'hard']) {
        const question = level === 'easy'
          ? `If ${change} is multiplied by ${factor}, how does ${result} change, assuming ${condition}?`
          : level === 'medium'
            ? `Assume ${condition}. If ${result} is multiplied by ${fraction(factor, power)}, by what factor was ${change} multiplied?`
            : `Assume ${condition}. First ${change} is multiplied by ${factor}, then by ${second}. What factor multiplies ${result} overall?`;
        const actualBase = level === 'hard' ? factor * second : factor;
        const correct = level === 'medium' ? String(factor) : fraction(actualBase, power);
        const wrong = level === 'medium'
          ? [String(factor ** 2), fraction(factor, -1), String(factor + 1)]
          : [fraction(actualBase, -power), fraction(actualBase, power + 1), fraction(actualBase, 0), fraction(actualBase, -2), fraction(actualBase, 3)];
        const options = [...new Set([correct, ...wrong])].slice(0, 4).map((v) => `The factor is ${v}`);
        if (options.length < 4) continue;
        questions.push({
          id: `gen-${seed}-${subject}-concept-${index}-${factor}-${level}`,
          subject, catalogSubjectId: subject, topic, difficulty: level, format: 'conceptual',
          question, options, answer: 0, source: 'generated',
          explanation: `Under these conditions, ${result} is proportional to ${change} raised to the power ${power}. ${level === 'medium' ? `The input factor is ${factor}, because ${factor}^${power} = ${fraction(factor, power)}.` : `The overall factor is ${actualBase}^${power} = ${correct}.`}`,
        });
      }
    }
    return questions;
  });
}

/** Build a reproducible pool. IDs and values remain stable as count changes.
 * Filtering happens after generation so the same pool supports alternatives.
 */
export function generatedQuestions(subject, count = 10, seed = 0) {
  const target = Math.min(212, Math.max(12, count + 12));
  const out = [];
  for (const [index, template] of (templates[subject] || []).entries()) {
    const seen = new Set();
    for (let attempt = 0; attempt < target * 15 && seen.size < target; attempt++) {
      const key = `${seed}-${subject}-${index}-${attempt}`;
      const rng = randomFor(key);
      const maxA = template.topic === 'Acids, Bases and pH' ? 14
        : template.topic === 'Waves and Optics' ? 30
          : ['Evolution', 'Human Physiology'].includes(template.topic) ? 20 : 100;
      const a = 2 + Math.floor(rng() * (maxA - 1));
      let b = 2 + Math.floor(rng() * 15);
      if (subject === 'maths' && template.topic === 'Algebra' && template.difficulty === 'medium' && b === a) b = b === 16 ? 2 : b + 1;
      const c = 2 + Math.floor(rng() * 15);
      const [stem, raw, unit, explanation] = template.make([a, b, c]);
      if (!Number.isFinite(raw) || seen.has(stem)) continue;
      seen.add(stem);
      const answer = round(raw);
      const question = `${stem} Round to 3 decimal places if needed.`;
      const common = {
        subject, catalogSubjectId: subject, topic: template.topic,
        difficulty: template.difficulty, question, explanation, source: 'generated',
        sourceKey: `gen-${key}`,
      };
      const numerical = { ...common, id: `gen-${key}-num`, format: 'numerical', unit, answer,
        tolerance: 0, absoluteTolerance: 0.0005, compute: () => answer };
      const options = numericOptions(answer, unit);
      const choice = { ...common, id: `gen-${key}-mcq`, format: 'mcq', options, answer: 0 };
      // Alternate which format wins when both are selected.
      if (options.length === 4) out.push(...(seen.size % 2 ? [numerical, choice] : [choice, numerical]));
      else out.push(numerical);
    }
  }
  return [...out, ...conceptualQuestions(subject, seed)];
}

export function questionPool(bank, settings, seed = 0) {
  const source = settings.source || 'mixed';
  const authored = source === 'generated' ? [] : bank.filter((q) => (q.catalogSubjectId ?? q.subject) === settings.subject);
  const generated = source === 'bank' ? [] : generatedQuestions(settings.subject, settings.count, seed);
  return [...authored, ...generated];
}
