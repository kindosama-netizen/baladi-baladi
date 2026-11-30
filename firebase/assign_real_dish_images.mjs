/**
 * Assign real dish-matching Wikimedia Commons photos to every menu item.
 * Run: node assign_real_dish_images.mjs
 */
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, doc, writeBatch } from 'firebase/firestore'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const UA = { 'User-Agent': 'BaladiMenuBot/1.0 (restaurant menu image curation; contact admin@baladi-restaurant.app)' }

/** File: titles on Wikimedia Commons — chosen to match each dish */
const FILES = {
  // الحمص
  'item-001': 'Hummus_from_The_Nile.jpg', // classic hummus
  'item-002': 'Hummus_from_The_Nile.jpg', // beiruti-style hummus bowl
  'item-003': 'Hummus_from_The_Nile.jpg', // musabbaha ~ hummus
  'item-004': 'Hummus_from_The_Nile.jpg', // qudsiya
  'item-005': 'Hummus_from_The_Nile.jpg', // shamiya

  // الفول
  'item-006': 'Ful_medames_(arabic_meal).jpg',
  'item-007': 'Ful_medames_(arabic_meal).jpg',
  'item-008': 'Ful_medames_(arabic_meal).jpg',

  // المناقيش
  'item-009': "Manakish_Za'atar.jpg",
  'item-010': "Manakish_Za'atar.jpg",
  'item-011': 'Halloumi-1.jpg',
  'item-012': "Manakish_Za'atar.jpg",
  'item-013': 'Halloumi-1.jpg',

  // الفتات والمقبلات
  'item-014': 'Shakshuka1.jpg',
  'item-015': 'Shakshuka1.jpg',
  'item-016': 'Shakshuka1.jpg',
  'item-017': 'Shakshuka1.jpg',
  'item-018': 'Omelette.jpg',
  'item-019': 'Shakshuka1.jpg',
  'item-020': 'Boiled_eggs.jpg',
  'item-021': 'Omelette.jpg',
  'item-022': 'Omelette.jpg',
  'item-023': 'Omelette_with_cheese.jpg',
  'item-024': 'Halloumi-1.jpg',
  'item-025': 'Shakshuka1.jpg',
  'item-026': 'Shakshuka1.jpg',
  'item-027': 'Boiled_eggs.jpg',
  'item-028': 'Hummus_from_The_Nile.jpg', // fatteh visual approx with chickpea/yogurt plates often similar; better fatteh if found
  'item-029': 'Hummus_from_The_Nile.jpg',

  // فلافل
  'item-030': 'Falafel_1.JPG',
  'item-031': 'Falafel_1.JPG',
  'item-032': 'Falafel_1.JPG',
  'item-033': 'French_Fries.JPG',
  'item-034': 'Falafel_1.JPG',
  'item-035': 'Falafel_1.JPG',
  'item-036': 'Falafel_1.JPG',
  'item-037': 'Falafel_1.JPG',

  // بيتزا
  'item-038': 'Margherita_Originale.JPG',
  'item-039': 'All_Good_pizza_(38501728345).jpg',
  'item-040': 'Eq_it-na_pizza-margherita_sep2005_sml.jpg',
  'item-041': 'Eq_it-na_pizza-margherita_sep2005_sml.jpg',
  'item-042': 'Eq_it-na_pizza-margherita_sep2005_sml.jpg',

  // برجر
  'item-043': 'Cheeseburger.jpg',
  'item-044': 'Cheeseburger.jpg',
  'item-045': 'Cheeseburger.jpg',
  'item-046': 'Cheeseburger.jpg',
  'item-047': 'Cheeseburger.jpg',
  'item-048': 'Cheeseburger.jpg',
  'item-049': 'Cheeseburger.jpg',

  // مقبلات
  'item-050': 'Onion_rings.jpg',
  'item-051': 'French_Fries.JPG', // moz sticks rare; fries plate-ish until better
  'item-052': 'French_Fries.JPG',
  'item-053': 'French_Fries.JPG',
  'item-054': 'Buffalo_wings-_Flickr_-_jules_photos_2008-2016.jpg',
  'item-055': 'French_Fries.JPG',

  // مشروبات
  'item-056': 'Turkish_tea.jpg',
  'item-057': 'Turkish_tea.jpg',
  'item-058': 'Coca-Cola.jpg',
  'item-059': 'Bottled_water.jpg',
  'item-060': 'Ayran.jpg',
}

const ALTERNATES = {
  'Omelette_with_cheese.jpg': ['Omelette.jpg', 'Cheese_omelette.jpg'],
  'Boiled_eggs.jpg': ['Boiled_egg.jpg', 'Soft_boiled_egg.jpg', 'Oeufs_durs.jpg'],
  'Omelette.jpg': ['Omelette_nature.jpg', 'Plain_omelette.jpg', 'French_omelette.jpg'],
  'Turkish_tea.jpg': ['Glass_of_tea.jpg', 'Tea_in_a_glass.jpg', 'Black_tea.jpg'],
  'Coca-Cola.jpg': ['Coca-Cola_can.jpg', 'Soft_drink_can.jpg', 'Soda_can.jpg', 'Cola.jpg'],
  'Bottled_water.jpg': ['Mineral_water.jpg', 'Water_bottle.jpg'],
  'Ayran.jpg': ['Doogh.jpg', 'Yogurt_drink.jpg'],
  'Buffalo_wings-_Flickr_-_jules_photos_2008-2016.jpg': ['Buffalo_wings.jpg', 'Chicken_wings.jpg'],
  'All_Good_pizza_(38501728345).jpg': ['Pepperoni_pizza.jpg', 'Pizza_pepperoni.jpg'],
}

async function resolveFile(title) {
  const tries = [title, ...(ALTERNATES[title] || [])]
  for (const t of tries) {
    const api =
      'https://commons.wikimedia.org/w/api.php?action=query&titles=File:' +
      encodeURIComponent(t) +
      '&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&format=json&origin=*'
    const r = await fetch(api, { headers: UA })
    const text = await r.text()
    if (text.startsWith('You are making')) {
      await sleep(2500)
      continue
    }
    const j = JSON.parse(text)
    const page = Object.values(j.query.pages)[0]
    if (page.missing != null) continue
    const ii = page.imageinfo?.[0]
    const url = ii?.thumburl || ii?.url
    if (!url) continue
    const check = await fetch(url, {
      method: 'GET',
      headers: { ...UA, Range: 'bytes=0-64' },
      redirect: 'follow',
    })
    if (check.ok || check.status === 206) return url
  }
  return null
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

const cache = new Map()
const assigned = {}

for (const [id, file] of Object.entries(FILES)) {
  let url = cache.get(file)
  if (!url) {
    url = await resolveFile(file)
    cache.set(file, url)
    await sleep(600)
  }
  if (!url) {
    console.warn('MISSING', id, file)
    continue
  }
  assigned[id] = url
  console.log(id, '=>', file, 'OK')
}

const missing = Object.keys(FILES).filter((id) => !assigned[id])
if (missing.length) {
  console.error('Missing images for', missing)
  process.exit(1)
}

const now = new Date().toISOString()
const entries = Object.entries(assigned)
const batch = writeBatch(db)
for (const [id, image_url] of entries) {
  batch.set(doc(db, 'menu_items', id), { image_url, updated_at: now }, { merge: true })
}
await batch.commit()
console.log('Firestore updated', entries.length)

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

console.log('Done — dish-matched Wikimedia images applied')
process.exit(0)
