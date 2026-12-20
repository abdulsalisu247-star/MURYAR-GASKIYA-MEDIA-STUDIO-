import type { SeedQuestion } from './englishAndLit.ts';

function pickOptions(correct: string, distractors: [string, string, string], seedIdx: number): {
  option_a: string; option_b: string; option_c: string; option_d: string; correct_option: 'A' | 'B' | 'C' | 'D';
} {
  const letters: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const pos = seedIdx % 4;
  const arr = [...distractors];
  arr.splice(pos, 0, correct);
  return {
    option_a: arr[0],
    option_b: arr[1],
    option_c: arr[2],
    option_d: arr[3],
    correct_option: letters[pos],
  };
}

export function buildMathematicsQuestions(): SeedQuestion[] {
  const list: SeedQuestion[] = [];

  // 15 Linear Equations
  for (let i = 1; i <= 15; i++) {
    const a = 2 + (i % 5);
    const x = 3 + i;
    const b = 5 + (i % 7);
    const c = a * x + b;
    list.push({
      topic: 'Algebra',
      question_text: `Solve for x: ${a}x + ${b} = ${c}`,
      ...pickOptions(`${x}`, [`${x + 1}`, `${x - 2}`, `${x + 3}`], i),
      explanation: `${a}x = ${c} − ${b} = ${c - b}, therefore x = ${c - b} / ${a} = ${x}.`,
      difficulty: 'easy',
    });
  }

  // 15 Quadratics / Factoring roots
  for (let i = 1; i <= 15; i++) {
    const r1 = 1 + (i % 5);
    const r2 = r1 + 1 + (i % 4);
    const b = r1 + r2;
    const c = r1 * r2;
    list.push({
      topic: 'Quadratic Equations',
      question_text: `Find the roots of the equation x² − ${b}x + ${c} = 0`,
      ...pickOptions(`${r1} and ${r2}`, [`${r1} and ${r2 + 1}`, `−${r1} and −${r2}`, `${r1 + 1} and ${r2}`], i + 1),
      explanation: `Factoring gives (x − ${r1})(x − ${r2}) = 0, so x = ${r1} or x = ${r2}.`,
      difficulty: 'medium',
    });
  }

  // 15 Arithmetic Progressions
  for (let i = 1; i <= 15; i++) {
    const first = 2 + i;
    const d = 2 + (i % 4);
    const n = 5 + (i % 6);
    const nth = first + (n - 1) * d;
    list.push({
      topic: 'Sequences and Series',
      question_text: `Find the ${n}th term of the arithmetic progression: ${first}, ${first + d}, ${first + 2 * d}, ...`,
      ...pickOptions(`${nth}`, [`${nth + d}`, `${nth - d}`, `${first + n * d + 1}`], i + 2),
      explanation: `Tₙ = a + (n − 1)d = ${first} + (${n - 1})(${d}) = ${nth}.`,
      difficulty: 'medium',
    });
  }

  // 15 Percentage & Commercial Math
  for (let i = 1; i <= 15; i++) {
    const cost = 1000 * (i + 1);
    const pct = 10 + (i % 4) * 5;
    const selling = cost + (cost * pct) / 100;
    list.push({
      topic: 'Commercial Arithmetic',
      question_text: `An item bought for ₦${cost.toLocaleString()} is sold at a profit of ${pct}%. What is the selling price?`,
      ...pickOptions(
        `₦${selling.toLocaleString()}`,
        [`₦${(cost + (cost * (pct + 5)) / 100).toLocaleString()}`, `₦${(cost - (cost * pct) / 100).toLocaleString()}`, `₦${(selling + 500).toLocaleString()}`],
        i + 3
      ),
      explanation: `Profit = ${pct}% of ₦${cost.toLocaleString()} = ₦${((cost * pct) / 100).toLocaleString()}. Selling price = ₦${selling.toLocaleString()}.`,
      difficulty: 'easy',
    });
  }

  // 10 Number Bases
  for (let i = 1; i <= 10; i++) {
    const dec = 10 + i * 3;
    const bin = dec.toString(2);
    list.push({
      topic: 'Number Bases',
      question_text: `Convert ${dec} (base 10) to base 2.`,
      ...pickOptions(`${bin}₂`, [`${(dec + 1).toString(2)}₂`, `${(dec - 1).toString(2)}₂`, `${(dec + 2).toString(2)}₂`], i),
      explanation: `Repeated division of ${dec} by 2 produces remainders reading upward as ${bin}₂.`,
      difficulty: 'easy',
    });
  }

  // 15 Geometry / Mensuration
  for (let i = 1; i <= 15; i++) {
    const len = 6 + i;
    const wid = 4 + (i % 6);
    const area = len * wid;
    const perim = 2 * (len + wid);
    list.push({
      topic: 'Geometry and Mensuration',
      question_text: `A rectangle has length ${len} cm and width ${wid} cm. Find its ${i % 2 === 0 ? 'area' : 'perimeter'}.`,
      ...(i % 2 === 0
        ? pickOptions(`${area} cm²`, [`${perim} cm²`, `${area + len} cm²`, `${area - wid} cm²`], i)
        : pickOptions(`${perim} cm`, [`${area} cm`, `${len + wid} cm`, `${perim + 4} cm`], i)),
      explanation: i % 2 === 0 ? `Area = length × width = ${len} × ${wid} = ${area} cm².` : `Perimeter = 2(l + w) = 2(${len} + ${wid}) = ${perim} cm.`,
      difficulty: 'easy',
    });
  }

  // 15 Calculus & Trig & Probability
  const calcItems: Array<[string, string, string, string, string, string, string]> = [
    ['Calculus', 'Differentiate y = 3x² + 5x − 2 with respect to x.', '6x + 5', '3x + 5', '6x − 2', '6x² + 5', 'Using power rule: dy/dx = 6x + 5.'],
    ['Calculus', 'Differentiate y = x³ − 4x + 7 with respect to x.', '3x² − 4', '3x² + 7', 'x² − 4', '3x³ − 4', 'dy/dx = 3x² − 4.'],
    ['Calculus', 'Evaluate ∫ 2x dx.', 'x² + C', '2x² + C', 'x + C', '2 + C', 'Power rule for integration gives x² + C.'],
    ['Calculus', 'Evaluate ∫ 3x² dx.', 'x³ + C', '3x³ + C', '6x + C', 'x² + C', 'Integral of 3x² is x³ + C.'],
    ['Calculus', 'Find the gradient of y = x² + 2x at x = 3.', '8', '6', '10', '15', 'dy/dx = 2x + 2; at x = 3, gradient = 8.'],
    ['Trigonometry', 'What is the exact value of sin 30°?', '1/2', '√3/2', '1', '√2/2', 'Standard angle identity: sin 30° = 0.5.'],
    ['Trigonometry', 'What is the exact value of cos 60°?', '1/2', '√3/2', '0', '1', 'cos 60° = sin 30° = 1/2.'],
    ['Trigonometry', 'What is the exact value of tan 45°?', '1', '0', '√3', '1/√3', 'tan 45° = sin 45° / cos 45° = 1.'],
    ['Trigonometry', 'For any angle θ, sin²θ + cos²θ equals:', '1', '0', '2', 'tan θ', 'Fundamental Pythagorean trigonometric identity.'],
    ['Probability', 'A fair six-sided die is rolled once. What is the probability of obtaining an even number?', '1/2', '1/3', '1/6', '2/3', 'Even outcomes are {2, 4, 6}: 3/6 = 1/2.'],
    ['Probability', 'A bag holds 3 red and 5 blue balls. What is the probability of picking a red ball?', '3/8', '5/8', '3/5', '1/3', 'Total = 8 balls; P(red) = 3/8.'],
    ['Statistics', 'Find the mean of the numbers: 4, 6, 8, 10, 12.', '8', '7', '9', '10', 'Sum = 40; mean = 40 / 5 = 8.'],
    ['Statistics', 'Find the median of: 3, 9, 5, 11, 7.', '7', '5', '9', '8', 'Ordered: 3, 5, 7, 9, 11; middle term is 7.'],
    ['Statistics', 'The mode of the data set {2, 5, 3, 5, 7, 5, 2} is:', '5', '2', '3', '7', '5 appears three times, more frequently than any other value.'],
    ['Logarithms', 'Evaluate log₁₀(1000).', '3', '2', '4', '10', '10³ = 1000, so log₁₀(1000) = 3.'],
  ];

  calcItems.forEach(([topic, q, ans, d1, d2, d3, exp], idx) => {
    list.push({ topic, question_text: q, ...pickOptions(ans, [d1, d2, d3], idx), explanation: exp, difficulty: 'hard' });
  });

  return list.slice(0, 100);
}

export function buildEconomicsQuestions(): SeedQuestion[] {
  const list: SeedQuestion[] = [];
  const staticEco: Array<[string, string, string, string, string, string, string]> = [
    ['Basic Concepts', 'Economics is best defined as the study of how society:', 'allocates scarce resources to satisfy unlimited wants', 'prints currency notes', 'regulates stock exchanges only', 'eliminates taxation', 'Scarcity and choice lie at the heart of economics.'],
    ['Basic Concepts', 'The next best alternative forgone when making a choice is:', 'Opportunity cost', 'Marginal cost', 'Fixed cost', 'Sunk cost', 'Opportunity cost represents the value of the best unchosen alternative.'],
    ['Basic Concepts', 'A scale of preference helps a consumer to:', 'rank wants in order of urgency', 'increase prices', 'calculate inflation', 'reduce taxes', 'Ordering wants enables rational allocation of limited income.'],
    ['Basic Concepts', 'Which of the following is NOT a factor of production?', 'Inflation', 'Land', 'Labour', 'Capital', 'The four factors are land, labour, capital, and entrepreneurship.'],
    ['Basic Concepts', 'The reward for land as a factor of production is:', 'Rent', 'Wages', 'Interest', 'Profit', 'Land earns rent; labour earns wages; capital earns interest; enterprise earns profit.'],
    ['Basic Concepts', 'The reward for capital is:', 'Interest', 'Rent', 'Wages', 'Taxes', 'Providers of financial/physical capital earn interest.'],
    ['Basic Concepts', 'The reward for entrepreneurship is:', 'Profit', 'Wages', 'Rent', 'Dividend tax', 'Entrepreneurs earn profit for bearing business risk.'],
    ['Demand & Supply', 'The law of demand states that, ceteris paribus, as price rises:', 'quantity demanded falls', 'quantity demanded rises', 'supply disappears', 'income doubles', 'Demand curves normally slope downward from left to right.'],
    ['Demand & Supply', 'Two goods consumed together, like tea and sugar, are called:', 'Complementary goods', 'Substitute goods', 'Inferior goods', 'Public goods', 'A price drop in one raises demand for its complement.'],
    ['Demand & Supply', 'Goods that can replace each other, such as butter and margarine, are:', 'Substitute goods', 'Complementary goods', 'Giffen goods', 'Capital goods', 'A price hike in butter increases demand for margarine.'],
    ['Demand & Supply', 'When quantity demanded equals quantity supplied, the market is in:', 'Equilibrium', 'Surplus', 'Shortage', 'Monopoly', 'Equilibrium price clears the market without excess supply or demand.'],
    ['Demand & Supply', 'A price floor set above equilibrium typically leads to a:', 'Surplus (excess supply)', 'Shortage', 'Market crash', 'Zero output', 'High minimum prices encourage more supply than buyers demand.'],
    ['Demand & Supply', 'A price ceiling set below equilibrium generally causes a:', 'Shortage (excess demand)', 'Surplus', 'Inflation drop', 'Export boom', 'Low maximum prices attract more buyers than suppliers serve.'],
    ['Elasticity', 'If a 10% rise in price leads to a 20% fall in quantity demanded, demand is:', 'Elastic (PED = 2)', 'Inelastic', 'Unitary', 'Perfectly inelastic', '|PED| = 20% / 10% = 2 > 1.'],
    ['Elasticity', 'Necessities with few substitutes, such as table salt, tend to have:', 'Inelastic demand', 'Elastic demand', 'Negative supply', 'Zero price', 'Consumers still purchase nearly the same quantity after price changes.'],
    ['Production', 'The law of diminishing returns applies primarily in the:', 'Short run', 'Long run', 'Zero run', 'Global market', 'Adding variable inputs to a fixed factor eventually reduces marginal product.'],
    ['Production', 'Which cost does NOT change with the level of output in the short run?', 'Fixed cost', 'Variable cost', 'Marginal cost', 'Total cost', 'Fixed costs like rent remain constant regardless of output.'],
    ['Market Structures', 'A market with a single seller and high barriers to entry is a:', 'Monopoly', 'Oligopoly', 'Perfect competition', 'Duopoly', 'A monopolist controls market supply of a unique product.'],
    ['Market Structures', 'A market dominated by a few interdependent large firms is an:', 'Oligopoly', 'Monopoly', 'Perfect market', 'Monopsony', 'Telecoms and airlines commonly exhibit oligopolistic structure.'],
    ['Money & Banking', 'Which function of money enables goods to be bought now and paid for later?', 'Standard of deferred payment', 'Medium of exchange', 'Store of value', 'Unit of account', 'Credit transactions depend on money’s deferred-payment role.'],
    ['Money & Banking', 'In Nigeria, the institution responsible for issuing legal tender currency is the:', 'Central Bank of Nigeria (CBN)', 'Commercial banks', 'Ministry of Works', 'SEC', 'The CBN holds sole authority to mint and regulate the Naira.'],
    ['Money & Banking', 'Raising the Cash Reserve Ratio (CRR) by a central bank aims to:', 'reduce money supply and curb inflation', 'expand bank lending', 'cut taxes', 'increase exports', 'Higher reserve requirements lock up more deposits inside the CBN.'],
    ['Inflation', 'Inflation caused by rising production costs such as wages or fuel is:', 'Cost-push inflation', 'Demand-pull inflation', 'Deflation', 'Stagflation', 'Higher input prices shift aggregate supply leftward.'],
    ['Inflation', 'Too much money chasing too few goods describes:', 'Demand-pull inflation', 'Cost-push inflation', 'Hyper-deflation', 'Recession', 'Excess aggregate demand drives general price levels upward.'],
    ['Public Finance', 'A tax levied directly on personal income or corporate profit is a:', 'Direct tax', 'Indirect tax', 'Tariff', 'Excise duty', 'Direct tax burden cannot be shifted to another party.'],
    ['Public Finance', 'Value Added Tax (VAT) is an example of an:', 'Indirect tax', 'Direct tax', 'Poll tax', 'Capital levy', 'VAT is charged on consumption and collected via sellers.'],
    ['Public Finance', 'A progressive tax takes a ____ percentage of income as income rises:', 'larger', 'smaller', 'constant', 'zero', 'Higher earners pay a higher marginal tax rate.'],
    ['International Trade', 'The difference between a country’s visible exports and visible imports is the:', 'Balance of trade', 'Balance of payments', 'National debt', 'Exchange rate', 'Balance of trade counts merchandise only.'],
    ['International Trade', 'A tax imposed specifically on imported goods is a:', 'Tariff (import duty)', 'Subsidy', 'Quota', 'Embargo', 'Tariffs raise import prices to protect domestic industry or earn revenue.'],
    ['International Trade', 'A complete government ban on trade with a particular country is an:', 'Embargo', 'Tariff', 'Quota', 'Devaluation', 'An embargo prohibits trade outright.'],
    ['National Income', 'Total market value of all final goods and services produced within a country in a year is:', 'Gross Domestic Product (GDP)', 'Gross National Product (GNP)', 'Per capita income', 'Disposable income', 'GDP counts domestic geographic output regardless of ownership.'],
    ['Development', 'Which indicator divides a country’s GDP by its total population?', 'GDP per capita', 'Gini coefficient', 'CPI', 'Unemployment rate', 'Per capita income approximates average output per resident.'],
    ['Population', 'Malthus argued that population grows faster than:', 'food supply', 'urban housing', 'industrial exports', 'tax revenue', 'Malthus contrasted geometric population growth with arithmetic food growth.'],
    ['Labour', 'Unemployment caused by mismatch between workers’ skills and available jobs is:', 'Structural unemployment', 'Frictional unemployment', 'Seasonal unemployment', 'Disguised unemployment', 'Industrial shifts leave outdated skills unemployable without retraining.'],
    ['Labour', 'Temporary unemployment while moving between jobs is called:', 'Frictional unemployment', 'Structural unemployment', 'Cyclical unemployment', 'Chronic unemployment', 'Frictional unemployment reflects normal search time.'],
    ['Business Org', 'A business owned by 2 to 20 partners (ordinary) is a:', 'Partnership', 'Sole proprietorship', 'Public corporation', 'Cooperative', 'Partners pool capital and share profits/risks.'],
    ['Business Org', 'The main disadvantage of a sole proprietorship is:', 'Unlimited liability', 'Quick decisions', 'Direct profit retention', 'Simple registration', 'Personal assets may be seized to clear business debts.'],
    ['Agriculture', 'Marketing boards were historically established mainly to:', 'stabilise agricultural prices and farmers’ incomes', 'ban farm exports', 'replace commercial banks', 'tax imports only', 'Boards bought crops at steady prices to shield farmers from swings.'],
    ['Energy', 'Nigeria’s largest single source of foreign exchange earnings is:', 'Crude oil (petroleum)', 'Cocoa', 'Coal', 'Tin', 'Hydrocarbon exports historically dominate Nigeria’s external revenue.'],
    ['Financial Markets', 'Long-term securities such as shares and bonds are traded in the:', 'Capital market', 'Money market', 'Open market', 'Black market', 'Short-term instruments trade in the money market; long-term in capital markets.'],
  ];

  staticEco.forEach(([topic, q, ans, d1, d2, d3, exp], idx) => {
    list.push({ topic, question_text: q, ...pickOptions(ans, [d1, d2, d3], idx), explanation: exp, difficulty: 'medium' });
  });

  // 30 quantitative economics problems (PED, revenue, multiplier, average cost)
  for (let i = 1; i <= 15; i++) {
    const qty = 10 + i * 5;
    const price = 200 + i * 50;
    const tr = qty * price;
    list.push({
      topic: 'Revenue and Output',
      question_text: `A firm sells ${qty} units of a product at ₦${price} per unit. What is its total revenue?`,
      ...pickOptions(`₦${tr.toLocaleString()}`, [`₦${(tr + price).toLocaleString()}`, `₦${(tr - qty * 10).toLocaleString()}`, `₦${(price * 10).toLocaleString()}`], i),
      explanation: `Total Revenue (TR) = P × Q = ₦${price} × ${qty} = ₦${tr.toLocaleString()}.`,
      difficulty: 'easy',
    });
  }

  for (let i = 1; i <= 15; i++) {
    const fc = 1000 * i;
    const vc = 500 * i;
    const q = 10;
    const tc = fc + vc;
    const ac = tc / q;
    list.push({
      topic: 'Cost of Production',
      question_text: `If fixed cost is ₦${fc.toLocaleString()} and variable cost is ₦${vc.toLocaleString()} at an output of ${q} units, calculate the average cost (AC).`,
      ...pickOptions(`₦${ac.toLocaleString()}`, [`₦${tc.toLocaleString()}`, `₦${(fc / q).toLocaleString()}`, `₦${(ac + 50).toLocaleString()}`], i + 1),
      explanation: `TC = FC + VC = ₦${tc.toLocaleString()}. AC = TC / Q = ₦${tc.toLocaleString()} / ${q} = ₦${ac.toLocaleString()}.`,
      difficulty: 'medium',
    });
  }

  const mpcItems: Array<[string, string, string, string, string, string]> = [
    ['Calculate the spending multiplier when MPC = 0.8.', '5', '4', '2.5', '1.25', 'Multiplier k = 1 / (1 − MPC) = 1 / 0.2 = 5.'],
    ['Calculate the spending multiplier when MPC = 0.75.', '4', '3', '5', '2', 'k = 1 / (1 − 0.75) = 1 / 0.25 = 4.'],
    ['Calculate the spending multiplier when MPC = 0.5.', '2', '4', '1', '5', 'k = 1 / (1 − 0.5) = 2.'],
    ['If MPS = 0.25, what is MPC?', '0.75', '0.25', '0.50', '1.25', 'MPC + MPS = 1, so MPC = 0.75.'],
    ['If MPS = 0.4, calculate the multiplier.', '2.5', '4', '5', '1.5', 'k = 1 / MPS = 1 / 0.4 = 2.5.'],
    ['If real GDP rises from ₦100bn to ₦110bn, the economic growth rate is:', '10%', '11%', '9%', '5%', '(110 − 100) / 100 × 100 = 10%.'],
    ['If a country’s exports are ₦80bn and imports are ₦65bn, the balance of trade is:', '+₦15bn surplus', '−₦15bn deficit', '₦145bn', '₦0', '80 − 65 = +₦15bn favourable trade surplus.'],
    ['If total population is 20 million and labour force is 12 million, with 1.2 million unemployed, what is the unemployment rate?', '10%', '6%', '12%', '20%', '(1.2 / 12) × 100 = 10%.'],
    ['When average product (AP) is at its maximum, marginal product (MP) is:', 'equal to AP', 'zero', 'negative', 'twice AP', 'The MP curve cuts the AP curve at AP’s peak.'],
    ['When total utility reaches its maximum, marginal utility is:', 'zero', 'positive', 'negative', 'infinite', 'Additional units no longer add extra satisfaction at maximum total utility.'],
    ['A budget where government revenue exceeds expenditure is a:', 'Surplus budget', 'Deficit budget', 'Balanced budget', 'Zero budget', 'Revenue > Expenditure yields a fiscal surplus.'],
    ['A budget where planned expenditure exceeds revenue is a:', 'Deficit budget', 'Surplus budget', 'Balanced budget', 'Trade budget', 'Borrowing or reserves typically finance a deficit.'],
    ['Which curve shows maximum combinations of two goods an economy can produce?', 'Production Possibility Curve (PPC)', 'Demand curve', 'Supply curve', 'Lorenz curve', 'Points on the PPC denote productive efficiency.'],
    ['Which graph visually measures income inequality across a population?', 'Lorenz curve', 'Phillips curve', 'Indifference curve', 'Isoquant', 'The Gini coefficient derives from the Lorenz curve.'],
    ['Which concept shows the inverse short-run relationship between inflation and unemployment?', 'Phillips curve', 'Laffer curve', 'Lorenz curve', 'Engel curve', 'A.W. Phillips noted trade-offs between wage inflation and unemployment.'],
    ['A cartel formed by oil-exporting nations to coordinate output is:', 'OPEC', 'ECOWAS', 'WHO', 'WTO', 'The Organisation of the Petroleum Exporting Countries coordinates oil policy.'],
    ['The regional West African economic bloc established in 1975 is:', 'ECOWAS', 'OPEC', 'AU', 'NATO', 'Economic Community of West African States promotes regional trade.'],
    ['Which institution provides short-term loans to correct balance-of-payments deficits?', 'IMF', 'WHO', 'UNESCO', 'ILO', 'The International Monetary Fund assists members facing external deficits.'],
    ['The World Bank primarily funds:', 'long-term development and infrastructure projects', 'military alliances', 'retail shops', 'central bank printing', 'IBRD/IDA offer development finance for roads, power, and health.'],
    ['Devaluation of a currency makes a country’s exports:', 'cheaper to foreign buyers', 'more expensive abroad', 'illegal to sell', 'unaffected', 'Lower exchange value boosts price competitiveness of exports.'],
    ['Which type of economy relies entirely on price mechanism with minimal state role?', 'Capitalist (market) economy', 'Command economy', 'Feudal economy', 'Barter economy', 'Private ownership and market prices allocate goods.'],
    ['Which economic system vests control of resources mainly in the central government?', 'Command (socialist) economy', 'Capitalist economy', 'Mixed economy', 'Free-trade zone', 'Central planners determine production targets and prices.'],
    ['Nigeria operates predominantly as a:', 'Mixed economy', 'Pure command economy', 'Barter economy', 'Mercantilist state', 'Both private enterprise and public agencies participate.'],
    ['Utility derived from consuming an additional unit of a commodity is:', 'Marginal utility', 'Total utility', 'Average utility', 'Opportunity cost', 'MU = ΔTU / ΔQ.'],
    ['The law of diminishing marginal utility states that extra satisfaction falls as:', 'more units are consumed successively', 'price drops', 'income grows', 'exports rise', 'Each subsequent unit adds less pleasure than the previous one.'],
    ['Which good is non-rival and non-excludable, such as street lighting?', 'Public good', 'Private good', 'Inferior good', 'Luxury good', 'Free-rider problems require public provision.'],
    ['An external cost borne by third parties, such as factory pollution, is a:', 'Negative externality', 'Positive externality', 'Subsidy', 'Tariff', 'Pollution harms people outside the market transaction.'],
    ['Barter trade suffered mainly from the problem of:', 'double coincidence of wants', 'excessive inflation', 'internet failure', 'banking fees', 'Both traders had to want exactly what the other offered.'],
    ['The ease with which an asset can be converted into cash without loss of value is:', 'Liquidity', 'Inflation', 'Depreciation', 'Amortisation', 'Cash itself is the most liquid asset.'],
    ['Loss in value of a fixed asset due to wear and tear over time is:', 'Depreciation', 'Appreciation', 'Valuation', 'Allocation', 'Capital consumption reduces net asset value.'],
  ];

  mpcItems.forEach(([q, ans, d1, d2, d3, exp], idx) => {
    list.push({ topic: 'Macroeconomics & Trade', question_text: q, ...pickOptions(ans, [d1, d2, d3], idx), explanation: exp, difficulty: 'medium' });
  });

  return list.slice(0, 100);
}

export function buildGovernmentQuestions(): SeedQuestion[] {
  const list: SeedQuestion[] = [];
  const govItems: Array<[string, string, string, string, string, string, string]> = [
    ['Basic Concepts', 'The supreme power of a state to make and enforce laws without external control is:', 'Sovereignty', 'Federalism', 'Legitimacy', 'Delegation', 'Sovereignty signifies ultimate internal and external authority.'],
    ['Basic Concepts', 'The acceptance of a government’s right to rule by its citizens is:', 'Legitimacy', 'Coercion', 'Oligarchy', 'Autocracy', 'Legitimacy stems from consent, tradition, or constitutional mandate.'],
    ['Basic Concepts', 'Who propounded the theory of Separation of Powers?', 'Baron de Montesquieu', 'Karl Marx', 'John Locke', 'Thomas Hobbes', 'Montesquieu championed dividing legislative, executive, and judicial powers.'],
    ['Basic Concepts', 'The Rule of Law was popularised by:', 'A.V. Dicey', 'Aristotle', 'Max Weber', 'Jean-Jacques Rousseau', 'Dicey outlined equality before the law, supremacy of law, and rights protection.'],
    ['Basic Concepts', 'A system where power is constitutionally shared between central and state governments is:', 'Federalism', 'Unitarism', 'Confederation', 'Monarchy', 'Federal constitutions partition authority across tiers.'],
    ['Basic Concepts', 'A system where all sovereign power resides in a single central government is:', 'Unitary system', 'Federal system', 'Confederal system', 'Dyarchy', 'Subnational units only exercise delegated powers.'],
    ['Basic Concepts', 'A loose union of sovereign independent states is a:', 'Confederation', 'Federation', 'Republic', 'Empire', 'Member states retain ultimate sovereignty in a confederation.'],
    ['Organs of Government', 'The primary function of the legislature is to:', 'make laws', 'interpret laws', 'command troops', 'arrest criminals', 'Parliaments debate and enact legislation.'],
    ['Organs of Government', 'A legislature with two chambers (like Nigeria’s Senate and House of Representatives) is:', 'Bicameral', 'Unicameral', 'Federal', 'Collegiate', 'Bicameralism provides an upper and lower chamber for review.'],
    ['Organs of Government', 'The primary duty of the executive organ is to:', 'implement and enforce laws', 'deliver court judgements', 'write constitutions alone', 'run political parties', 'Presidents, governors, and cabinets execute public policy.'],
    ['Organs of Government', 'The judiciary safeguards liberty primarily through:', 'independent interpretation of laws', 'passing budgets', 'leading rallies', 'appointing ministers', 'Judicial independence checks abuse of power.'],
    ['Systems', 'In a presidential system, the head of state and head of government is:', 'the same person (the President)', 'two separate monarchs', 'the Chief Justice', 'the Senate President', 'Presidentialism fuses ceremonial and executive leadership.'],
    ['Systems', 'In a parliamentary (cabinet) system, the head of government is the:', 'Prime Minister', 'Speaker', 'Governor-General', 'Attorney-General', 'The Prime Minister leads the majority party in parliament.'],
    ['Systems', 'The doctrine holding ministers collectively accountable for cabinet decisions is:', 'Collective responsibility', 'Separation of powers', 'Judicial review', 'Recall', 'Dissenting ministers must publicly defend policy or resign.'],
    ['Constitutions', 'A constitution compiled in a single authoritative document is:', 'Written constitution', 'Unwritten constitution', 'Customary decree', 'Edict', 'Nigeria and the USA use codified written constitutions.'],
    ['Constitutions', 'Which country is the classic example of an unwritten constitution?', 'United Kingdom', 'Nigeria', 'United States', 'Ghana', 'Britain relies on statutes, conventions, and judicial precedents.'],
    ['Constitutions', 'A constitution that requires a special difficult procedure to amend is:', 'Rigid constitution', 'Flexible constitution', 'Unitary charter', 'Simple act', 'Federal systems usually adopt rigid constitutions to protect states.'],
    ['Electoral Systems', 'The body responsible for conducting national elections in Nigeria is:', 'INEC', 'EFCC', 'ICPC', 'NPC', 'Independent National Electoral Commission organises federal and state elections.'],
    ['Electoral Systems', 'The right of eligible citizens to vote in public elections is:', 'Franchise (suffrage)', 'Referendum', 'Recall', 'Plebiscite', 'Universal adult suffrage grants voting rights to qualified adults.'],
    ['Electoral Systems', 'A direct vote by citizens on a specific constitutional or policy issue is a:', 'Referendum', 'Primary election', 'By-election', 'Caucus', 'Referendums test public approval on major proposals.'],
    ['Electoral Systems', 'An election held to fill a single vacant legislative seat between general elections is a:', 'By-election', 'General election', 'Run-off', 'Electoral college', 'By-elections replace deceased or resigned representatives.'],
    ['Nigerian History', 'The amalgamation of Northern and Southern Nigeria took place in:', '1914', '1900', '1922', '1960', 'Lord Frederick Lugard amalgamated both protectorates in 1914.'],
    ['Nigerian History', 'Which constitution first introduced the elective principle in Nigeria?', 'Clifford Constitution (1922)', 'Richards Constitution (1946)', 'Macpherson Constitution (1951)', 'Lyttleton Constitution (1954)', 'Clifford granted 4 elected seats (3 Lagos, 1 Calabar).'],
    ['Nigerian History', 'Regionalism in Nigeria was formally introduced by the:', 'Richards Constitution (1946)', 'Clifford Constitution (1922)', '1979 Constitution', '1999 Constitution', 'Richards created North, East, and West regions.'],
    ['Nigerian History', 'True federalism in Nigeria was firmly established by the:', 'Lyttleton Constitution (1954)', 'Clifford Constitution (1922)', '1963 Constitution', '1989 Constitution', 'Lyttleton formally divided legislative powers between centre and regions.'],
    ['Nigerian History', 'Nigeria attained political independence on:', '1 October 1960', '1 October 1963', '15 January 1966', '29 May 1999', 'Independence Act ended British colonial rule in 1960.'],
    ['Nigerian History', 'Nigeria became a Republic on:', '1 October 1963', '1 October 1960', '1 October 1979', '1 January 1914', 'A Nigerian President replaced the British Queen as head of state.'],
    ['Nigerian History', 'Nigeria adopted the executive presidential system under the:', '1979 Constitution', '1960 Constitution', '1963 Constitution', '1954 Constitution', 'The Second Republic ushered in the US-style presidential model.'],
    ['Pre-Colonial', 'In the pre-colonial Hausa-Fulani emirate, the administrative head was the:', 'Emir', 'Oba', 'Obi', 'Olu', 'Emirs exercised executive, legislative, and judicial authority under Sharia.'],
    ['Pre-Colonial', 'In the pre-colonial Oyo Empire, the legislative council checking the Alaafin was the:', 'Oyo Mesi', 'Ogboni', 'Ekpe', 'Age grades', 'Headed by the Bashorun, the Oyo Mesi could order a tyrannical Alaafin to abdicate.'],
    ['Pre-Colonial', 'The pre-colonial Igbo political system is classically described as:', 'Cephalous-free / Acephalous (segmentary)', 'Absolute monarchy', 'Centralised emirate', 'Military junta', 'Decisions were reached by consensus in village assemblies (Ohana).'],
    ['Pre-Colonial', 'British Indirect Rule succeeded most effectively in:', 'Northern Nigeria', 'Eastern Nigeria', 'Lagos Colony', 'Mid-Western creeks', 'Existing emirate tax and court hierarchies eased indirect administration.'],
    ['Pre-Colonial', 'The Aba Women’s Riot of 1929 erupted largely in protest against:', 'rumoured taxation of women and Warrant Chiefs', 'railway tolls', 'independence delay', 'oil spills', 'Women challenged arbitrary colonial taxation in Eastern Nigeria.'],
    ['International Orgs', 'The United Nations (UN) was founded in:', '1945', '1919', '1963', '1975', 'The UN succeeded the League of Nations after World War II.'],
    ['International Orgs', 'How many permanent members hold veto power in the UN Security Council?', '5', '10', '15', '7', 'USA, UK, France, Russia, and China hold permanent veto seats.'],
    ['International Orgs', 'The headquarters of the United Nations is located in:', 'New York City', 'Geneva', 'Paris', 'London', 'The UN Secretariat sits in Manhattan, New York.'],
    ['International Orgs', 'The International Court of Justice (ICJ) sits in:', 'The Hague, Netherlands', 'New York', 'Vienna', 'Addis Ababa', 'The ICJ settles legal disputes between sovereign states.'],
    ['International Orgs', 'The Organisation of African Unity (OAU) was established in 1963 in:', 'Addis Ababa, Ethiopia', 'Abuja', 'Cairo', 'Accra', 'It evolved into the African Union (AU) in 2002.'],
    ['International Orgs', 'The headquarters of ECOWAS is located in:', 'Abuja, Nigeria', 'Lagos', 'Accra', 'Dakar', 'Abuja hosts the ECOWAS Commission.'],
    ['International Orgs', 'The Commonwealth of Nations consists chiefly of:', 'Britain and its former colonies', 'French-speaking nations', 'Arab states', 'European Union members', 'Members cooperate on governance, trade, and education.'],
  ];

  govItems.forEach(([topic, q, ans, d1, d2, d3, exp], idx) => {
    list.push({ topic, question_text: q, ...pickOptions(ans, [d1, d2, d3], idx), explanation: exp, difficulty: 'medium' });
  });

  // 60 more verified Government questions covering ideologies, rights, civil service, local govt, foreign policy, and Nigerian republics
  const govMore: Array<[string, string, string, string, string, string, string]> = [
    ['Ideologies', 'An ideology advocating state ownership of key means of production is:', 'Socialism', 'Feudalism', 'Capitalism', 'Fascism', 'Socialism promotes collective or public ownership to reduce inequality.'],
    ['Ideologies', 'Extreme nationalism coupled with dictatorial single-party rule defines:', 'Fascism', 'Democracy', 'Pluralism', 'Federalism', 'Fascism suppresses opposition and elevates the state above citizens.'],
    ['Ideologies', 'A classless, stateless society envisioned by Karl Marx is:', 'Communism', 'Monarchism', 'Mercantilism', 'Aristocracy', 'Marxists view communism as the final stage beyond socialism.'],
    ['Ideologies', 'Rule by a small privileged elite is called:', 'Oligarchy', 'Democracy', 'Theocracy', 'Republic', 'Power concentrates in a narrow group of wealthy or influential leaders.'],
    ['Ideologies', 'Government ruled by religious authorities under divine law is a:', 'Theocracy', 'Plutocracy', 'Democracy', 'Confederacy', 'Clerical institutions hold ultimate political authority.'],
    ['Ideologies', 'A government where supreme power rests with wealthy citizens is a:', 'Plutocracy', 'Anarchy', 'Autocracy', 'Federation', 'Wealth dictates political control in a plutocracy.'],
    ['Ideologies', 'A condition marked by total absence of government and law is:', 'Anarchy', 'Democracy', 'Monarchy', 'Oligarchy', 'Anarchy implies lack of centralised political authority.'],
    ['Citizenship', 'Acquisition of citizenship by birth inside a country’s territory is called:', 'Jus soli', 'Jus sanguinis', 'Naturalisation', 'Registration', 'Jus soli means "right of the soil".'],
    ['Citizenship', 'Acquisition of citizenship through parents’ nationality is called:', 'Jus sanguinis', 'Jus soli', 'Conquest', 'Deportation', 'Jus sanguinis means "right of blood".'],
    ['Citizenship', 'Formal legal process by which a foreigner applies to become a citizen is:', 'Naturalisation', 'Exile', 'Succession', 'Franchise', 'Applicants satisfy residency, oath, and character rules.'],
    ['Rights', 'Which fundamental human right protects citizens from unlawful detention?', 'Right to personal liberty', 'Right to export', 'Right to tax exemption', 'Right to run ministries', 'Detainees must be charged promptly before a court.'],
    ['Rights', 'The court order commanding authorities to bring a detained person before a judge is:', 'Habeas corpus', 'Mandamus', 'Injunction', 'Certiorari', 'Habeas corpus prevents indefinite arbitrary imprisonment.'],
    ['Rights', 'A court order compelling a public official to perform a mandatory duty is:', 'Mandamus', 'Habeas corpus', 'Bail', 'Pardon', 'Mandamus enforces statutory obligations.'],
    ['Public Admin', 'The key principle requiring civil servants to serve any elected government neutrally is:', 'Political neutrality', 'Partisanship', 'Nepotism', 'Patronage', 'Non-partisan civil service ensures administrative continuity.'],
    ['Public Admin', 'The principle that civil servants are neither publicly praised nor blamed in parliament is:', 'Anonymity', 'Sovereignty', 'Veto', 'Impeachment', 'Ministers accept political praise and accountability on their behalf.'],
    ['Public Admin', 'Permanent appointment protecting civil servants from arbitrary removal ensures:', 'Permanence / Continuity', 'Instability', 'Privatisation', 'Dictatorship', 'Career officers preserve institutional memory.'],
    ['Local Govt', 'The landmark local government reform creating the uniform third tier in Nigeria occurred in:', '1976', '1960', '1999', '1951', 'The 1976 reform standardised LGAs nationwide.'],
    ['Local Govt', 'Nigeria currently has how many Local Government Areas recognised by the 1999 Constitution?', '774', '360', '109', '550', '774 LGAs span Nigeria’s 36 states and FCT.'],
    ['Nigerian Gov', 'How many Senators sit in Nigeria’s Senate?', '109', '360', '72', '120', '3 per state (108) plus 1 representing FCT.'],
    ['Nigerian Gov', 'How many members sit in Nigeria’s House of Representatives?', '360', '109', '469', '250', 'Constituencies are apportioned roughly by population.'],
    ['Nigerian Gov', 'Together, the Senate and House of Representatives form the:', 'National Assembly', 'Council of State', 'Supreme Court', 'Federal Executive Council', 'Both chambers comprise Nigeria’s bicameral federal legislature.'],
    ['Nigerian Gov', 'The highest court of appeal in Nigeria is the:', 'Supreme Court', 'Court of Appeal', 'Federal High Court', 'Customary Court', 'Supreme Court decisions are final and binding.'],
    ['Nigerian Gov', 'To win Nigeria’s presidential election on first ballot, a candidate needs majority votes plus 25% in at least:', 'two-thirds of the states and FCT', 'half of the states', 'one geopolitical zone', 'Lagos and Kano only', 'Geographic spread ensures broad national legitimacy.'],
    ['Nigerian Gov', 'The centrepiece of Nigeria’s foreign policy has traditionally been:', 'Africa', 'Europe', 'East Asia', 'South America', 'Afrocentrism prioritises African peace, liberation, and integration.'],
    ['Party Systems', 'A state that permits only one legal political party operates a:', 'One-party system', 'Two-party system', 'Multi-party system', 'Coalition', 'Opposition parties are barred in one-party regimes.'],
    ['Party Systems', 'Pressure groups differ from political parties because pressure groups:', 'seek to influence policy rather than capture power', 'contest elections directly', 'run armies', 'appoint judges', 'They lobby government on behalf of members’ interests.'],
    ['Party Systems', 'A document stating a political party’s goals and promised programmes is its:', 'Manifesto', 'Constitution', 'Decree', 'White paper', 'Voters assess competing manifestos during campaigns.'],
    ['Delegated Leg', 'Laws made by ministries or local authorities under parliamentary authority are:', 'Delegated legislation (bye-laws/regulations)', 'Referendums', 'Decrees', 'Edicts', 'Delegated legislation saves parliament time for specialist rules.'],
    ['Nigerian History', 'The 1966 first military coup in Nigeria ended the:', 'First Republic', 'Second Republic', 'Third Republic', 'Fourth Republic', 'General Aguiyi-Ironsi subsequently assumed office.'],
    ['Nigerian History', 'Nigeria’s current Fourth Republic began on:', '29 May 1999', '1 October 1979', '1 October 1963', '12 June 1993', 'Democratic rule returned under the 1999 Constitution.'],
    ['International Orgs', 'ECOMOG was the peacekeeping military arm established by:', 'ECOWAS', 'UN', 'OPEC', 'IMF', 'ECOMOG intervened during conflicts in Liberia and Sierra Leone.'],
    ['International Orgs', 'The UN agency focused on global public health is:', 'WHO', 'FAO', 'UNESCO', 'ILO', 'World Health Organisation coordinates international health standards.'],
    ['International Orgs', 'The UN agency dedicated to education, science, and culture is:', 'UNESCO', 'UNICEF', 'WTO', 'WHO', 'UNESCO protects heritage and promotes literacy globally.'],
    ['International Orgs', 'The UN agency specifically championing children’s welfare is:', 'UNICEF', 'ILO', 'IMF', 'UNHCR', 'United Nations Children’s Fund supports child health and schooling.'],
    ['International Orgs', 'The African Union (AU) headquarters is in:', 'Addis Ababa, Ethiopia', 'Abuja', 'Nairobi', 'Pretoria', 'Addis Ababa remains the continental headquarters.'],
    ['Nigerian History', 'Who was Nigeria’s first Prime Minister at independence?', 'Sir Abubakar Tafawa Balewa', 'Dr. Nnamdi Azikiwe', 'Chief Obafemi Awolowo', 'Sir Ahmadu Bello', 'Balewa served as Prime Minister (1960–1966).'],
    ['Nigerian History', 'Who was Nigeria’s first ceremonial President when it became a Republic in 1963?', 'Dr. Nnamdi Azikiwe', 'Sir Abubakar Tafawa Balewa', 'Yakubu Gowon', 'Shehu Shagari', 'Azikiwe served as Governor-General (1960) and President (1963).'],
    ['Nigerian History', 'Who served as Nigeria’s first Executive President in the Second Republic (1979)?', 'Alhaji Shehu Shagari', 'Olusegun Obasanjo', 'Murtala Mohammed', 'Muhammadu Buhari', 'Shagari won the 1979 election under NPN.'],
    ['Nigerian History', 'Who led the creation of 12 states in Nigeria in 1967?', 'General Yakubu Gowon', 'General Murtala Mohammed', 'General Olusegun Obasanjo', 'General Ibrahim Babangida', '12 states replaced the 4 former regions in May 1967.'],
    ['Nigerian History', 'The NYSC scheme was introduced in 1973 to foster:', 'national unity and integration', 'military conscription', 'import tariffs', 'state creation', 'Graduates serve outside their home states to build cohesion.'],
    ['Concepts', 'Formal removal of a sitting president or governor by the legislature is:', 'Impeachment', 'Recall', 'Coup d’état', 'Referendum', 'Constitutional impeachment requires proven gross misconduct.'],
    ['Concepts', 'Constituents voting to remove an elected legislator before term end is:', 'Recall', 'Impeachment', 'Dissolution', 'Veto', 'Recall petitions require verification by the electoral body.'],
    ['Concepts', 'The power of an executive to reject a bill passed by parliament is:', 'Veto power', 'Mandate', 'Immunity', 'Prorogation', 'Supermajority legislative votes may override a veto.'],
    ['Concepts', 'A temporary suspension of legislative sittings ending a session is:', 'Prorogation', 'Dissolution', 'Filibuster', 'Adjournment', 'Dissolution ends the entire term ahead of elections.'],
    ['Concepts', 'Speaking at length solely to delay a vote in parliament is a:', 'Filibuster', 'Quorum', 'Whip', 'Motion', 'Filibusters stall passage of contested bills.'],
    ['Concepts', 'The minimum number of members required to validly hold a meeting is a:', 'Quorum', 'Caucus', 'Coalition', 'Plurality', 'Without a quorum, formal resolutions cannot pass.'],
    ['Concepts', 'An alliance formed by two or more political parties to govern together is a:', 'Coalition', 'Monopoly', 'Junta', 'Guild', 'Common where no single party holds an absolute majority.'],
    ['Concepts', 'Manipulating electoral constituency boundaries to favour one party is:', 'Gerrymandering', 'Filibustering', 'Logrolling', 'Franchising', 'Gerrymandering distorts fair voter representation.'],
    ['Concepts', 'The principle ensuring a balanced share of appointments among Nigeria’s regions is:', 'Federal Character', 'Indirect Rule', 'Judicial Review', 'Diarchy', ' enshrined in Section 14(3) of the Constitution.'],
    ['Concepts', 'The court’s power to declare an unconstitutional law null and void is:', 'Judicial review', 'Executive order', 'Parliamentary privilege', 'Crown prerogative', 'Checks legislative and executive overreach.'],
    ['Public Admin', 'The head of the civil service in a Nigerian federal ministry is the:', 'Permanent Secretary', 'Minister', 'Senator', 'Commissioner', 'Permanent Secretaries serve as administrative accounting officers.'],
    ['Public Admin', 'An agency established by statute to provide commercial public services (e.g. rail/water) is a:', 'Public corporation', 'Secret society', 'Pressure group', 'Cabinet committee', 'Corporations blend public ownership with operational flexibility.'],
    ['Public Admin', 'Transferring ownership of state-run enterprises to private investors is:', 'Privatisation', 'Nationalisation', 'Indigenisation', 'Centralisation', 'Aims to enhance efficiency and cut public subsidies.'],
    ['Public Admin', 'Taking over privately owned industry into state ownership is:', 'Nationalisation', 'Privatisation', 'Liberalisation', 'Deregulation', 'Opposite of privatisation.'],
    ['Public Admin', 'The officer who investigates citizens’ complaints of administrative abuse is the:', 'Ombudsman (Public Complaints Commissioner)', 'Auditor-General', 'Speaker', 'Sheriff', 'Resolves maladministration non-judicially.'],
    ['Foreign Policy', 'Non-alignment during the Cold War meant newly independent nations avoided:', 'formal military blocs of USA or USSR', 'international trade', 'UN membership', 'cultural exchange', 'Promoted independent foreign decision-making.'],
    ['Local Govt', 'Taxes imposed on property owners within a local council area are:', 'Tenement rates', 'Excise duties', 'Import tariffs', 'Petroleum profits tax', 'Tenement rates constitute a key internal council revenue.'],
    ['Rights', 'Which document codified global human rights standards in 1948?', 'Universal Declaration of Human Rights (UDHR)', 'Magna Carta', 'Treaty of Versailles', 'Lagos Plan', 'Adopted by the UN General Assembly in Paris.'],
    ['Nigerian Gov', 'The statutory share of national revenue remitted monthly to tiers of government is the:', 'Federation Account allocation', 'IMF grant', 'Import quota', 'Customs bond', 'Shared among federal, state, and local governments by formula.'],
    ['Nigerian Gov', 'In a federal state, powers reserved exclusively for the central government form the:', 'Exclusive legislative list', 'Concurrent list', 'Residual list', 'Municipal code', 'Defence, currency, and foreign affairs sit on the exclusive list.'],
  ];

  govMore.forEach(([topic, q, ans, d1, d2, d3, exp], idx) => {
    list.push({ topic, question_text: q, ...pickOptions(ans, [d1, d2, d3], idx + 1), explanation: exp, difficulty: 'medium' });
  });

  return list.slice(0, 100);
}
