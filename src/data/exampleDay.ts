/**
 * Example day built only from TACO foods (affordable, common in Brazil).
 * Totals are NEVER hard-coded: the UI computes them from the TACO values and
 * shows the real difference to the current targets.
 */
export const EXAMPLE_DAY: { mealId: string; name: string; grams: number; household: string }[] = [
  { mealId: 'breakfast', name: 'Pão, trigo, francês', grams: 50, household: '1 pão francês' },
  { mealId: 'breakfast', name: 'Ovo, de galinha, inteiro, cozido/10minutos', grams: 100, household: '2 ovos médios (pese para confirmar)' },
  { mealId: 'breakfast', name: 'Banana, prata, crua', grams: 100, household: '1–2 bananas-prata' },
  { mealId: 'breakfast', name: 'Leite, de vaca, integral', grams: 200, household: '1 copo' },
  { mealId: 'morning_snack', name: 'Iogurte, natural', grams: 170, household: '1 pote' },
  { mealId: 'morning_snack', name: 'Aveia, flocos, crua', grams: 30, household: '3 colheres de sopa' },
  { mealId: 'morning_snack', name: 'Mamão, Formosa, cru', grams: 150, household: '1 fatia' },
  { mealId: 'lunch', name: 'Arroz, tipo 1, cozido', grams: 200, household: 'pese cozido' },
  { mealId: 'lunch', name: 'Feijão, carioca, cozido', grams: 140, household: '1 concha' },
  { mealId: 'lunch', name: 'Frango, peito, sem pele, grelhado', grams: 100, household: '1 filé (pese grelhado)' },
  { mealId: 'lunch', name: 'Alface, crespa, crua', grams: 40, household: 'salada' },
  { mealId: 'lunch', name: 'Tomate, com semente, cru', grams: 80, household: '1 tomate pequeno' },
  { mealId: 'lunch', name: 'Óleo, de soja', grams: 10, household: '1 colher de sopa (preparo)' },
  { mealId: 'afternoon', name: 'Batata, doce, cozida', grams: 150, household: 'pese cozida' },
  { mealId: 'afternoon', name: 'Queijo, minas, frescal', grams: 60, household: '2 fatias' },
  { mealId: 'afternoon', name: 'Banana, prata, crua', grams: 100, household: '1–2 bananas-prata' },
  { mealId: 'dinner', name: 'Arroz, tipo 1, cozido', grams: 200, household: 'pese cozido' },
  { mealId: 'dinner', name: 'Feijão, carioca, cozido', grams: 100, household: '¾ de concha' },
  { mealId: 'dinner', name: 'Carne, bovina, patinho, sem gordura, grelhado', grams: 80, household: 'pese grelhado' },
  { mealId: 'dinner', name: 'Cenoura, cozida', grams: 80, household: '½ cenoura' },
  { mealId: 'dinner', name: 'Óleo, de soja', grams: 5, household: '½ colher de sopa (preparo)' },
  { mealId: 'evening', name: 'Leite, de vaca, integral', grams: 200, household: '1 copo' },
  { mealId: 'evening', name: 'Aveia, flocos, crua', grams: 30, household: '3 colheres de sopa' },
  { mealId: 'evening', name: 'Amendoim, grão, cru', grams: 20, household: '1 punhado pequeno' },
];
