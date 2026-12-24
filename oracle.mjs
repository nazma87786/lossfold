export const schedules = [
  [2, 2, 2, 9, 3],
  [1, 4, 4, 11, 3],
];

export function expected(loss, [retention, aStart, aLimit, bStart, bLimit]) {
  const buckets = [0, 0, 0, 0];
  for (let point = 0; point < loss; point++) {
    if (point < retention) buckets[0]++;
    else if (point >= aStart && point < aStart + aLimit) buckets[1]++;
    else if (point >= bStart && point < bStart + bLimit) buckets[2]++;
    else buckets[3]++;
  }
  return buckets;
}

export function expectedDetail(loss, policyPair) {
  const [a, b] = policyPair.map(policy => expected(loss, policy));
  return [...a, ...b];
}

export function expectedSummary(losses, policyPair) {
  const sum = [0, 0, 0, 0];
  for (const loss of losses) {
    const [a, b] = policyPair.map(schedule => expected(loss, schedule));
    const baseline = a[0] + a[3];
    const proposal = b[0] + b[3];
    sum[0] += baseline;
    sum[1] += proposal;
    sum[2] += Number(baseline < proposal);
    sum[3] += Number(proposal < baseline);
  }
  return sum;
}

export function assertEqual(a, b, message) {
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    throw new Error(message + ' actual ' + JSON.stringify(a) + ' expected ' + JSON.stringify(b));
  }
}

export function expectedGaps(loss, policyPair) {
  const counts = policyPair.map(([deductible, first, firstLimit, second, secondLimit]) => {
    const gaps = [0, 0, 0];
    for (let point = deductible; point < loss; point++) {
      if (point < first) gaps[0]++;
      else if (point >= second + secondLimit) gaps[2]++;
      else if (point >= first + firstLimit && point < second) gaps[1]++;
    }
    return gaps;
  });
  return counts[0].flatMap((value, index) => [value, counts[1][index]]);
}
