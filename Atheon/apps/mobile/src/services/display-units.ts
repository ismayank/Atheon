type Kind = 'weight' | 'length' | 'distance' | 'water';
type System = 'METRIC' | 'IMPERIAL';

// Number of canonical API units in one display unit.
const definitions: Record<System, Record<Kind, [number, string]>> = {
  METRIC: { weight: [1, 'kg'], length: [1, 'cm'], distance: [1000, 'km'], water: [1000, 'L'] },
  IMPERIAL: { weight: [0.45359237, 'lb'], length: [2.54, 'in'], distance: [1609.344, 'mi'], water: [29.5735295625, 'fl oz'] },
};

export function displayValue(metric: number, kind: Kind, system: System) {
  return metric / definitions[system][kind][0];
}

export function metricValue(display: number, kind: Kind, system: System) {
  return display * definitions[system][kind][0];
}

export function displayUnit(kind: Kind, system: System) {
  return definitions[system][kind][1];
}

/** Keep the exact saved measurement when an editor merely displays a rounded conversion. */
export function measurementField(saved: string, draft: string | undefined, kind: 'length' | 'weight', system: System) {
  const shown = saved.trim() ? String(Number(displayValue(Number(saved), kind, system).toFixed(2))) : '';
  const text = draft ?? shown;
  const canonical = !text.trim() ? NaN : text === shown ? Number(saved) : Number(metricValue(Number(text), kind, system).toFixed(2));
  return { text, canonical, unit: displayUnit(kind, system) };
}

/** Inputs always use API units: kilograms, centimetres, metres and millilitres. */
export function formatMeasure(value: number, kind: Kind, system: System) {
  const amount = displayValue(value, kind, system);
  return `${Number(amount.toFixed(kind === 'water' && system === 'METRIC' ? 3 : 2))} ${displayUnit(kind, system)}`;
}

export function weightInput(kg: number, system: System) {
  return { weight: String(Number(displayValue(kg, 'weight', system).toFixed(2))), originalKg: kg, system };
}

export function weightInKg(field: ReturnType<typeof weightInput>): number | null {
  const raw = field.weight.trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw)) return null;
  const unchanged = Number(raw) === Number(weightInput(field.originalKg, field.system).weight);
  const kg = Number((unchanged ? field.originalKg : metricValue(Number(raw), 'weight', field.system)).toFixed(2));
  return kg >= 0 && kg <= 99999.99 ? kg : null;
}

export function adjustWeight(kg: number, step: number, system: System) {
  return Math.min(99999.99, Math.max(0, Number((kg + metricValue(step, 'weight', system)).toFixed(2))));
}
