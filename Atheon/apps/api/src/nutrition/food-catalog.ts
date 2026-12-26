function serving(
  id: string,
  name: string,
  quantityUnit: string,
  calories: number,
  proteinGrams: number,
  carbsGrams: number,
  fatGrams: number,
  fiberGrams: number,
) {
  return {
    id,
    name,
    quantityUnit,
    estimated: true,
    calories,
    proteinGrams,
    carbsGrams,
    fatGrams,
    fiberGrams,
  };
}

// Approximate household servings; recipes and portion sizes vary.
export const foodCatalog = [
  serving('roti', 'Roti (chapati)', '1 piece', 120, 4, 22, 2, 3),
  serving('paratha', 'Plain paratha', '1 piece', 210, 5, 31, 8, 4),
  serving('rice', 'Cooked rice', '1 cup (160 g)', 205, 4, 45, 0.5, 0.6),
  serving('dal', 'Dal', '1 bowl (180 g)', 180, 9, 30, 3, 6),
  serving('rajma', 'Rajma', '1 bowl (180 g)', 220, 13, 36, 4, 8),
  serving('chole', 'Chole', '1 bowl (180 g)', 250, 12, 37, 6, 8),
  serving('paneer', 'Paneer', '150 g', 400, 27, 6, 30, 0),
  serving('idli', 'Idli', '2 pieces', 140, 4, 28, 1, 2),
  serving('dosa', 'Plain dosa', '1 piece', 130, 4, 24, 3, 1),
  serving('poha', 'Poha', '1 bowl (180 g)', 250, 6, 45, 6, 3),
  serving('upma', 'Vegetable upma', '1 bowl (180 g)', 220, 6, 35, 6, 3),
  serving('chicken', 'Chicken breast', '150 g cooked', 248, 46, 0, 5, 0),
  serving('eggs', 'Boiled eggs', '2 eggs', 156, 12, 1, 11, 0),
  serving('curd', 'Greek curd', '200 g', 140, 16, 8, 4, 0),
  serving('dhokla', 'Dhokla', '2 pieces (80 g)', 145, 5, 21, 4, 2),
];
