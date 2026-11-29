export function parseBloodPressure(value) {
  const match = String(value ?? '').trim().match(/^(\d{2,3})\s*(?:\/|by|over|बटा)\s*(\d{2,3})(?:\s*mmhg)?$/i);
  if (!match) return null;
  const [, systolic, diastolic] = match.map(Number);
  return systolic >= 50 && systolic <= 300 && diastolic >= 30 && diastolic <= 200 && systolic > diastolic
    ? { systolic, diastolic }
    : null;
}

export function parseWeight(value) {
  const match = String(value ?? '').trim().match(/^(\d+(?:\.\d+)?)\s*(?:kg)?$/i);
  const weight = Number(match?.[1]);
  return weight >= 0.5 && weight <= 300 ? weight : null;
}

function validDate(value) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const corrections = {
  beneficiary_name: { paths: ['beneficiary_name'], valid: (value) => Boolean(value?.trim()) },
  blood_pressure: {
    paths: ['blood_pressure', 'observations.blood_pressure', 'observations.systolic_bp', 'observations.diastolic_bp'],
    valid: (value) => parseBloodPressure(value) !== null,
  },
  maternal_weight: {
    paths: ['maternal_weight', 'observations.weight_kg'],
    valid: (value) => parseWeight(value) !== null,
  },
  next_follow_up_date: { paths: ['next_follow_up_date', 'followups'], valid: validDate },
};

export function remainingClarifications(blockers, editedValues) {
  return blockers.filter((path) => !Object.entries(corrections).some(([key, correction]) =>
    correction.paths.includes(path) && correction.valid(editedValues[key])
  ));
}
