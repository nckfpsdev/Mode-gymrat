"""Convert TACO 4th edition (NEPA/UNICAMP 2011) into the app's food dataset.

Source: normalized spreadsheets from github.com/raulfdm/taco-api (MIT), which
transcribe the official TACO 4ª edição. Usage:
  python3 -I scripts/build-taco.py <taco-api/references> src/data/foods/taco.json

Cell semantics preserved:
  number -> value (rounded as in the published table / CSV)
  'Tr'   -> 0 and listed in `traces` (present below the reporting decimal)
  'NA'   -> 'não aplicável' per TACO legend (e.g. fiber in meat, cholesterol in
            plants): structurally absent, stored as 0 and listed in `notApplicable`
  blank  -> not analysed: unknown (listed in `unknown`), never coerced to zero
"""
import csv, json, sys, openpyxl, os

ref, out = sys.argv[1], sys.argv[2]
raw = openpyxl.load_workbook(os.path.join(ref, 'normalization/taco_phase_1_no_format.xlsx'), read_only=True).worksheets[0]
rows = list(raw.iter_rows(values_only=True))
header = rows[0]
raw_rows = rows[1:]
with open(os.path.join(ref, 'csv/food.csv'), encoding='utf-8') as f: foods = list(csv.DictReader(f))
with open(os.path.join(ref, 'csv/nutrients.csv'), encoding='utf-8') as f: nutr = {r['foodId']: r for r in csv.DictReader(f)}
with open(os.path.join(ref, 'csv/categories.csv'), encoding='utf-8') as f: cats = {r['id']: r['name'] for r in csv.DictReader(f)}

# raw column index -> (csv column, app nutrient key, multiplier)
MAP = [
  (4, 'kcal', 'energy_kcal', 1), (6, 'protein', 'protein_g', 1), (7, 'lipids', 'fat_g', 1),
  (8, 'cholesterol', 'cholesterol_mg', 1), (9, 'carbohydrates', 'carbs_g', 1), (10, 'dietaryFiber', 'fiber_g', 1),
  (12, 'calcium', 'calcium_mg', 1), (13, 'magnesium', 'magnesium_mg', 1), (14, 'manganese', 'manganese_mg', 1),
  (15, 'phosphorus', 'phosphorus_mg', 1), (16, 'iron', 'iron_mg', 1), (17, 'sodium', 'sodium_mg', 1),
  (18, 'potassium', 'potassium_mg', 1), (19, 'copper', 'copper_mcg', 1000), (20, 'zinc', 'zinc_mg', 1),
  (23, 'rae', 'vitamin_a_mcg', 1), (24, 'thiamin', 'thiamin_mg', 1), (25, 'riboflavin', 'riboflavin_mg', 1),
  (26, 'pyridoxine', 'vitamin_b6_mg', 1), (27, 'niacin', 'niacin_mg', 1), (28, 'vitaminC', 'vitamin_c_mg', 1),
]
assert header[23].startswith('RAE') and header[28].startswith('Vitamina C'), header

def state(name):
  n = name.lower()
  if ', cru' in n or n.endswith(' cru') or ', crua' in n or 'cru,' in n: return 'raw'
  for k in ('cozid', 'grelhad', 'assad', 'frit', 'refogad', 'ensopad', 'torrad', 'braseado', 'cozido'):
    if k in n: return 'cooked'
  return 'as_sold'

out_foods = []
assert len(raw_rows) == len(foods)
for i, food in enumerate(foods):
  r = raw_rows[i]
  assert r[2] == food['name'], (r[2], food['name'])
  n = nutr[food['id']]
  values, traces, unknown, na = {}, [], [], []
  for col, csvcol, key, mult in MAP:
    cell = r[col]
    if isinstance(cell, str) and cell.strip().lower() == 'tr':
      values[key] = 0; traces.append(key)
    elif isinstance(cell, str) and cell.strip() == 'NA':
      values[key] = 0; na.append(key)
    elif cell is None or (isinstance(cell, str) and cell.strip() in ('*', '-', '')):
      unknown.append(key)
    else:
      v = n[csvcol]
      if v in ('', None):
        v = float(cell)
      values[key] = round(float(v) * mult, 3)
  out_foods.append({
    'id': f"taco-{food['id']}", 'name': food['name'], 'category': cats[food['categoryId']],
    'state': state(food['name']), 'per': 100, 'unit': 'g',
    'nutrients': values, 'traces': traces, 'notApplicable': na, 'unknown': unknown,
  })

with open(out, 'w', encoding='utf-8') as f:
  json.dump({'source': {
    'name': 'TACO — Tabela Brasileira de Composição de Alimentos, 4ª edição revisada e ampliada',
    'publisher': 'NEPA/UNICAMP', 'year': 2011, 'url': 'https://www.nepa.unicamp.br/taco/',
    'transcription': 'https://github.com/raulfdm/taco-api (MIT)',
    'notes': 'Valores por 100 g de parte comestível. Niacina = niacina pré-formada (não inclui equivalentes de triptofano). Vitamina A em RAE. "Tr" = traço (contado como 0). NA = não aplicável (0 estrutural). Células em branco = não analisado (desconhecido, nunca zero).'
  }, 'foods': out_foods}, f, ensure_ascii=False, separators=(',', ':'))
print(len(out_foods), 'foods written')
