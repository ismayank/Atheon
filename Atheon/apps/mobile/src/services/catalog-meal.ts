import type { FoodDbItem } from '../data/mock-data';

// Only handle complete, unambiguous catalog lists. Free-form speech goes to the AI parser.
export function catalogMeal(text: string, foods: FoodDbItem[]) {
  const words = text.trim().toLowerCase().replace(/[.,;!]+$/u, '').split(/[\s,;]+/u);
  const items = [];
  for (let i = 0; i < words.length;) {
    if (i && words[i] === 'and') i++;
    const count = /^\d+$/.test(words[i]) ? Number(words[i++]) : null;
    const food = foods.find(f => {
      const name = f.name.toLowerCase().split(/\s+/);
      const phrase = words.slice(i, i + name.length).join(' ');
      return phrase === name.join(' ') || phrase === `${name.join(' ')}s`;
    });
    if (!food) return null;
    i += food.name.split(/\s+/).length;
    const serving = /^(\d+) (pieces?|eggs?)$/.exec(food.serving);
    if (count !== null && (!serving || count < 1 || count > 99)) return null;
    const factor = count !== null && serving ? count / Number(serving[1]) : 1;
    const scale = (n: number) => Math.round(n * factor);
    items.push({
      name: food.name, serving: count !== null && serving
        ? `${count} ${serving[2].replace(/s$/, '')}${count === 1 ? '' : 's'}` : food.serving,
      kcal: scale(food.kcal), p: scale(food.p), c: scale(food.c), f: scale(food.f),
    });
  }
  return items;
}
