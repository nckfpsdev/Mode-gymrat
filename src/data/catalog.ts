import type { SupplementProduct } from '@/domain/schemas';

/**
 * Verified commercial catalog seed. Each entry was read from the manufacturer's
 * own product page on 2026-12-01 (label, package, serving, PIX price).
 * Inclusion does not imply endorsement or superiority. Prices change — the
 * verification date is shown next to every price. Product photographs are NOT
 * bundled (copyright); users may add a photo of their own package.
 * Missing information is left missing, never filled in.
 */
const V = '2026-12-01';

export const CATALOG: SupplementProduct[] = [
  {
    id: 'cat_growth_creatina_250', name: 'Creatina Monohidratada 250g', manufacturer: 'Growth Supplements', ingredientId: 'creatine', category: 'Creatina',
    packageSize: 250, packageUnit: 'g', servings: 50, flavor: 'Sem sabor',
    label: {
      servingSize: 5, servingUnit: 'g', servingDescription: '5 g (4 dosadores)',
      lines: [{ key: 'creatine_g', label: 'Creatina', amount: 5000, unit: 'mg' }],
      ingredients: 'Creatina monohidratada.', allergens: 'Não contém glúten.',
      warnings: 'Não deve ser consumido por gestantes, lactantes e crianças. Indicado para ≥ 19 anos. Não é um medicamento. Não exceder a recomendação diária da embalagem.',
    },
    officialUrl: 'https://www.gsuplementos.com.br/creatina-monohidratada-250gr-growth-supplements-p985931',
    purchaseUrl: 'https://www.gsuplementos.com.br/creatina-monohidratada-250gr-growth-supplements-p985931',
    priceBRL: 49.9, priceVerifiedAt: V, priceSource: 'Página do fabricante — preço no PIX/boleto (preço cheio exibido: R$ 63,30)',
    labelSource: 'Página do fabricante', verifiedAt: V, verification: 'manufacturer_page', completeness: 0.9, createdBy: 'catalog', labelHistory: [],
    anvisa: 'Não informado na página. Suplementos alimentares podem ser dispensados de registro — consulte consultas.anvisa.gov.br.',
  },
  {
    id: 'cat_growth_creapure_250', name: 'Creatina Creapure® 250g', manufacturer: 'Growth Supplements', ingredientId: 'creatine', category: 'Creatina',
    packageSize: 250, packageUnit: 'g', servings: 50, flavor: 'Sem sabor',
    label: {
      servingSize: 5, servingUnit: 'g', servingDescription: '5 g (4 dosadores)',
      lines: [{ key: 'energy_kcal', label: 'Valor energético', amount: 0, unit: 'kcal', dvPct: 0 }, { key: 'creatine_g', label: 'Creatina', amount: 5000, unit: 'mg' }],
      ingredients: 'Creatina monohidratada em pó.', allergens: 'Não contém glúten.',
      warnings: 'Não deve ser consumido por gestantes, lactantes e crianças. Indicado para ≥ 19 anos. Não é um medicamento.',
    },
    officialUrl: 'https://www.gsuplementos.com.br/creatina-250g-creapure-growth-supplements-p985824',
    purchaseUrl: 'https://www.gsuplementos.com.br/creatina-250g-creapure-growth-supplements-p985824',
    priceBRL: 109.9, priceVerifiedAt: V, priceSource: 'Página do fabricante — preço no PIX/boleto (preço cheio exibido: R$ 137,03)',
    labelSource: 'Página do fabricante. Atenção: a página informa “cerca de 20 porções”, inconsistente com 250 g ÷ 5 g = 50 porções; confira na embalagem.',
    certifications: 'Matéria-prima Creapure® declarada pelo fabricante (não verificada independentemente pelo app).',
    verifiedAt: V, verification: 'manufacturer_page', completeness: 0.85, createdBy: 'catalog', labelHistory: [],
  },
  {
    id: 'cat_max_creatina_300', name: 'Creatina 300 g', manufacturer: 'Max Titanium', ingredientId: 'creatine', category: 'Creatina',
    packageSize: 300, packageUnit: 'g', flavor: 'Sem sabor',
    officialUrl: 'https://www.maxtitanium.com.br/creatina-pote-300g/p',
    purchaseUrl: 'https://www.maxtitanium.com.br/creatina-pote-300g/p',
    priceBRL: 56.02, priceVerifiedAt: V, priceSource: 'Página do fabricante — preço no PIX (preço cheio exibido: R$ 59,90)',
    labelSource: 'Tabela nutricional e tamanho da porção NÃO encontrados na página do fabricante em 01/12/2026. A descrição informa 5.000 mg de creatina por dose. Ingredientes: creatina monohidratada e antiumectante dióxido de silício. Alergênicos: pode conter derivados de leite, ovo e soja. Complete o rótulo a partir da embalagem.',
    verifiedAt: V, verification: 'manufacturer_page', completeness: 0.4, createdBy: 'catalog', labelHistory: [],
  },
  {
    id: 'cat_growth_whey_conc_1kg_natural', name: 'Whey Protein Concentrado 1kg', manufacturer: 'Growth Supplements', ingredientId: 'whey_concentrate', category: 'Proteína',
    packageSize: 1000, packageUnit: 'g', servings: 33, flavor: 'Natural (tabela deste sabor; outros sabores têm tabelas próprias)',
    label: {
      servingSize: 30, servingUnit: 'g', servingDescription: '30 g (2 dosadores)',
      lines: [
        { key: 'energy_kcal', label: 'Valor energético', amount: 124, unit: 'kcal', dvPct: 6 },
        { key: 'carbs_g', label: 'Carboidratos', amount: 2.3, unit: 'g', dvPct: 1 },
        { key: 'sugars_g', label: 'Açúcares totais', amount: 1.7, unit: 'g' },
        { key: 'added_sugars_g', label: 'Açúcares adicionados', amount: 0, unit: 'g', dvPct: 0 },
        { key: 'protein_g', label: 'Proteínas', amount: 24, unit: 'g', dvPct: 48 },
        { key: 'fat_g', label: 'Gorduras totais', amount: 2.1, unit: 'g', dvPct: 3 },
        { key: 'saturated_fat_g', label: 'Gorduras saturadas', amount: 0.8, unit: 'g', dvPct: 4 },
        { key: 'trans_fat_g', label: 'Gorduras trans', amount: 0, unit: 'g', dvPct: 0 },
        { key: 'fiber_g', label: 'Fibras alimentares', amount: 0, unit: 'g', dvPct: 0 },
        { key: 'sodium_mg', label: 'Sódio', amount: 47, unit: 'mg', dvPct: 2 },
        { key: 'leucine_mg', label: 'L-Leucina', amount: 2592, unit: 'mg' },
      ],
      ingredients: 'Proteína de soro do leite concentrada e emulsificante lecitina.',
      allergens: 'Alérgicos: contém derivados de soja e leite. Contém lactose. Não contém glúten.',
      warnings: 'Indicado para ≥ 19 anos. Não é um medicamento. Pessoas com intolerância à lactose ou alergia às proteínas do leite não devem consumir.',
    },
    officialUrl: 'https://www.gsuplementos.com.br/whey-protein-concentrado-1kg-growth-supplements-p985936',
    purchaseUrl: 'https://www.gsuplementos.com.br/whey-protein-concentrado-1kg-growth-supplements-p985936',
    priceBRL: 179.9, priceVerifiedAt: V, priceSource: 'Página do fabricante — preço no PIX (preço cheio exibido: R$ 199,88)',
    labelSource: 'Página do fabricante, sabor Natural', verifiedAt: V, verification: 'manufacturer_page', completeness: 0.95, createdBy: 'catalog', labelHistory: [],
  },
];
