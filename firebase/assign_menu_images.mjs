/**
 * Assign working Unsplash food/drink images to every menu item.
 * Run: node assign_menu_images.mjs  (from frontend/)
 */
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, doc, writeBatch } from 'firebase/firestore'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const u = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`

// Only IDs verified HTTP 200
const P = {
  burger1: u('photo-1568901346375-23c9450c58cd'),
  burger2: u('photo-1550547660-d9450f859349'),
  burger3: u('photo-1553979459-d2229ba7433b'),
  burger4: u('photo-1572802419224-296b0aeee0d9'),
  burger5: u('photo-1586190848861-99aa4a171e90'),
  chickenBurger: u('photo-1606755962773-d324e0a13086'),
  pizza1: u('photo-1513104890138-7c749659a591'),
  pizza2: u('photo-1574071318508-1cdbab80d002'),
  pizza3: u('photo-1628840042765-356cda07504e'),
  pizza4: u('photo-1565299624946-b28f40a0ae38'),
  pizza5: u('photo-1565299507177-b0ac66763828'),
  platter: u('photo-1504674900247-0877df9cc836'),
  grill: u('photo-1555939594-58d7cb561ad1'),
  bowl1: u('photo-1546069901-ba9599a7e63c'),
  bowl2: u('photo-1512621776951-a57141f2eefd'),
  salad1: u('photo-1540189549336-e6e99c3679fe'),
  salad2: u('photo-1498837167922-ddd27525d352'),
  salad3: u('photo-1490645935967-10de6ba17061'),
  eggs1: u('photo-1525351484163-7529414344d8'),
  eggs2: u('photo-1482049016688-2d3e1b311543'),
  shakshuka: u('photo-1590412200988-a436970781fa'),
  stew: u('photo-1565299585323-38d6b0865b47'),
  yogurt: u('photo-1547592166-23ac45744acd'),
  soup: u('photo-1547592166-23ac45744acd'),
  falafel: u('photo-1529006557810-274b9b2fc783'),
  falafelPlate: u('photo-1601050690597-df0568f70950'),
  fried: u('photo-1562967914-608f82629710'),
  fried2: u('photo-1562967916-eb82221dfb92'),
  fries: u('photo-1573080496219-bb080dd4f877'),
  curly: u('photo-1576107232684-1279f390859f'),
  wedges: u('photo-1518013431117-eb1465fa5752'),
  wings: u('photo-1527477396000-e27163b481c2'),
  moz: u('photo-1531749668029-2db88e4276c7'),
  bread: u('photo-1509440159596-0249088772ff'),
  cheeseBread: u('photo-1528137871618-79d2761e3fd5'),
  cheese: u('photo-1452195100486-9cc805987862'),
  flatbread: u('photo-1604382355076-af4b0eb60143'),
  pancakes: u('photo-1567620905732-2d1ec7ab7445'),
  dinner: u('photo-1414235077428-338989a2e8c0'),
  pasta: u('photo-1476224203421-9ac39bcb3327'),
  salmon: u('photo-1467003909585-2f8a72700288'),
  burgerMeal: u('photo-1499028344343-cd173ffc68a9'),
  brunch: u('photo-1504754524776-8f4f37790ca0'),
  dessert: u('photo-1551024506-0bccd828d307'),
  coffee: u('photo-1495474472287-4d71bcdd2085'),
  coffee2: u('photo-1514432324607-a09d9b4aefdd'),
  icedTea: u('photo-1556679343-c7306c1976bc'),
  latte: u('photo-1572442388796-11668a67e53d'),
  tea: u('photo-1571934811356-5cc061b6821f'),
  teaMilk: u('photo-1576092768241-dec231879fc3'),
  water: u('photo-1548839140-29a749e1cf4d'),
  sodaCan: u('photo-1626082927389-6cd097cdc6ec'),
  steak: u('photo-1594212699903-ec8a3eca50f5'),
}

const map = {
  // Hummus — dips / bowls
  'item-001': P.bowl1,
  'item-002': P.bowl2,
  'item-003': P.salad1,
  'item-004': P.salad3,
  'item-005': P.salad2,
  // Foul — hearty bowls
  'item-006': P.stew,
  'item-007': P.bowl1,
  'item-008': P.yogurt,
  // Manaqeesh — breads
  'item-009': P.bread,
  'item-010': P.cheeseBread,
  'item-011': P.cheese,
  'item-012': P.flatbread,
  'item-013': P.pizza4,
  // Apps / breakfast
  'item-014': P.shakshuka,
  'item-015': P.stew,
  'item-016': P.steak,
  'item-017': P.eggs1,
  'item-018': P.eggs2,
  'item-019': P.brunch,
  'item-020': P.eggs1,
  'item-021': P.eggs2,
  'item-022': P.salad1,
  'item-023': P.cheese,
  'item-024': P.cheese,
  'item-025': P.brunch,
  'item-026': P.eggs2,
  'item-027': P.eggs1,
  'item-028': P.dinner,
  'item-029': P.yogurt,
  // Falafel
  'item-030': P.falafel,
  'item-031': P.falafelPlate,
  'item-032': P.falafel,
  'item-033': P.fries,
  'item-034': P.fried,
  'item-035': P.fried2,
  'item-036': P.falafelPlate,
  'item-037': P.falafel,
  // Pizza
  'item-038': P.pizza2,
  'item-039': P.pizza3,
  'item-040': P.pizza4,
  'item-041': P.pizza1,
  'item-042': P.pizza5,
  // Burgers
  'item-043': P.burger1,
  'item-044': P.burger2,
  'item-045': P.burger3,
  'item-046': P.chickenBurger,
  'item-047': P.burger4,
  'item-048': P.burgerMeal,
  'item-049': P.burger5,
  // Sides
  'item-050': P.fried,
  'item-051': P.moz,
  'item-052': P.curly,
  'item-053': P.wedges,
  'item-054': P.wings,
  'item-055': P.fries,
  // Drinks
  'item-056': P.tea,
  'item-057': P.teaMilk,
  'item-058': P.sodaCan,
  'item-059': P.water,
  'item-060': P.latte,
}

const app = initializeApp({
  apiKey: 'AIzaSyAPMcJZU-hJPX28hADXf25Jr3C-hhnWJWw',
  authDomain: 'baladi-restaurant-4ed4a.firebaseapp.com',
  projectId: 'baladi-restaurant-4ed4a',
  storageBucket: 'baladi-restaurant-4ed4a.firebasestorage.app',
  messagingSenderId: '926023628656',
  appId: '1:926023628656:web:e3b8f5d22666dd0d6841b5',
})

const auth = getAuth(app)
const db = getFirestore(app)
await signInWithEmailAndPassword(auth, 'admin@baladi-restaurant.app', 'Bb!xZO8#BnWh@*id0')

const entries = Object.entries(map)
let broken = 0
for (const [id, url] of entries) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
  if (!res.ok) {
    console.warn('BAD', id, res.status)
    broken++
  }
}
if (broken) {
  console.error('Aborting — broken URLs:', broken)
  process.exit(1)
}
console.log('All', entries.length, 'URLs OK')

const now = new Date().toISOString()
const batch = writeBatch(db)
for (const [id, image_url] of entries) {
  batch.set(doc(db, 'menu_items', id), { image_url, updated_at: now }, { merge: true })
}
await batch.commit()
console.log('Firestore updated')

const here = dirname(fileURLToPath(import.meta.url))
for (const file of ['real_menu_seed.json', 'seed.json']) {
  const path = join(here, '../firebase', file)
  const seed = JSON.parse(readFileSync(path, 'utf8'))
  for (const [id, image_url] of entries) {
    if (seed.menu_items?.[id]) seed.menu_items[id].image_url = image_url
  }
  writeFileSync(path, JSON.stringify(seed, null, 2), 'utf8')
  console.log('Synced', file)
}

console.log('Done')
process.exit(0)
