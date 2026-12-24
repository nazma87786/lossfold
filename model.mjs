export const MAX_LOSS = 15;
export const MAX_SCENARIOS = 6;
export const MIN_COMMITTEE = 4;

const example = {
  unit: 100000,
  schedules: [[2, 2, 2, 9, 3], [1, 4, 4, 11, 3]],
  scenarios: [
    {name:'Bridge reserve gap', loss:3},
    {name:'Collateral shortfall', loss:4},
    {name:'Liquidity exit', loss:8},
    {name:'Oracle delay', loss:9},
    {name:'Vault drawdown', loss:11},
    {name:'Combined stress', loss:15},
  ],
};

export function exampleInputs() {
  return structuredClone(example);
}

export function validateSchedule(schedule) {
  if (schedule.length !== 5 ||
      schedule.some(amount => !Number.isInteger(amount) || amount < 0 || amount > MAX_LOSS)) {
    return 'Use whole units from 0 to 15 for each schedule field.';
  }
  const [deductible, first, firstLimit, second, secondLimit] = schedule;
  if (firstLimit === 0 || secondLimit === 0) return 'Each coverage layer needs a positive limit.';
  if (first < deductible) return 'Layer 1 must attach at or above the deductible.';
  if (first + firstLimit > second) return 'Layer 2 must attach at or above the end of layer 1.';
  if (second + secondLimit > MAX_LOSS) return 'Layer 2 extends beyond the 15-unit scale.';
  return '';
}

export function validateScenarios(scenarios) {
  if (!scenarios.length || scenarios.length > MAX_SCENARIOS) return 'Use one to six scenarios.';
  const names = new Set();
  for (const {name, loss} of scenarios) {
    if (!name || name.length > 40) return 'Use a scenario name of 1 to 40 characters.';
    const normalized = name.toLowerCase();
    if (names.has(normalized)) return 'Give each scenario a different name.';
    names.add(normalized);
    if (!Number.isInteger(loss) || loss < 0 || loss > MAX_LOSS) {
      return 'Enter a whole loss from 0 to 15 for every scenario.';
    }
  }
  return '';
}

export function coverageIntervals([deductible, first, firstLimit, second, secondLimit]) {
  const firstEnd = first + firstLimit;
  const secondEnd = second + secondLimit;
  return [
    ['retained', deductible],
    ['gap', first - deductible],
    ['one', firstLimit],
    ['gap', second - firstEnd],
    ['two', secondLimit],
    ['gap', MAX_LOSS - secondEnd],
  ];
}

export function committeeReport(values, count) {
  const [, , worsened, improved] = values;
  if (count < MIN_COMMITTEE || improved + worsened > count) {
    throw new Error('The run does not qualify for a committee report.');
  }
  return {
    schema: 'lossfold-committee-v1',
    scenarios: count,
    improved,
    worsened,
    unchanged: count - improved - worsened,
  };
}
