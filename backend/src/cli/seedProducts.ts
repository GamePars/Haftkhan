import { loadConfig } from '../config.js';
import { createDb, migrate } from '../db.js';
/** Default product catalogue (prices in Toman). Edit before launch; Bazaar SKUs must match the panel. */
export const PRODUCTS = [
  { sku: 'starter_pack', kind: 'bundle', title: 'بستهٔ آغازین (۲۰۰۰ سکه + ۱۰ گوهر)', amount: 1, currency: 'bundle', price_toman: 99_000, sort_order: 0 },
  { sku: 'coins_500', kind: 'coins', title: '۵۰۰ سکه', amount: 500, currency: 'coins', price_toman: 49_000, sort_order: 1 },
  { sku: 'coins_1200', kind: 'coins', title: '۱٬۲۰۰ سکه', amount: 1200, currency: 'coins', price_toman: 99_000, sort_order: 2 },
  { sku: 'coins_3000', kind: 'coins', title: '۳٬۰۰۰ سکه', amount: 3000, currency: 'coins', price_toman: 199_000, sort_order: 3 },
  { sku: 'coins_8000', kind: 'coins', title: '۸٬۰۰۰ سکه', amount: 8000, currency: 'coins', price_toman: 449_000, sort_order: 4 },
  { sku: 'gems_10', kind: 'gems', title: '۱۰ گوهر', amount: 10, currency: 'gems', price_toman: 59_000, sort_order: 5 },
  { sku: 'gems_30', kind: 'gems', title: '۳۰ گوهر', amount: 30, currency: 'gems', price_toman: 149_000, sort_order: 6 },
  { sku: 'gems_80', kind: 'gems', title: '۸۰ گوهر', amount: 80, currency: 'gems', price_toman: 349_000, sort_order: 7 },
  { sku: 'remove_ads', kind: 'remove_ads', title: 'حذف تبلیغات', amount: 1, currency: 'perk', price_toman: 129_000, sort_order: 8 },
];
const cfg = loadConfig();
const db = await createDb(cfg);
await migrate(db);
for (const p of PRODUCTS) {
  await db.query(`INSERT INTO products (sku, kind, title, amount, currency, price_toman, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7)
                  ON CONFLICT (sku) DO UPDATE SET title = EXCLUDED.title, amount = EXCLUDED.amount, price_toman = EXCLUDED.price_toman, sort_order = EXCLUDED.sort_order`, [p.sku, p.kind, p.title, p.amount, p.currency, p.price_toman, p.sort_order]);
}
console.log('products seeded:', PRODUCTS.length);
await db.close();
