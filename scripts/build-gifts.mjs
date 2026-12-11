// Generates the gift seed (SQL migration + JSON) and an illustrated SVG for every gift.
// Run: node scripts/build-gifts.mjs   (output is committed; the app never runs this)
import { mkdirSync, writeFileSync } from 'node:fs'

export const CATEGORIES = {
  stationery: { label: 'Stationery & Books', c: ['#2D3FA8', '#7B5CFF'], pat: '#FFFFFF' },
  technology: { label: 'Technology & Gadgets', c: ['#0A1F4D', '#1F7AE0'], pat: '#7FD3FF' },
  personalized: { label: 'Personalized Gifts', c: ['#B3125C', '#FF5FA2'], pat: '#FFD6E8' },
  food: { label: 'Food & Chocolates', c: ['#6E2410', '#F08A24'], pat: '#FFE3B0' },
  fashion: { label: 'Fashion & Accessories', c: ['#41117F', '#B24DFF'], pat: '#E6C9FF' },
  home: { label: 'Home & Decor', c: ['#A5171F', '#FF6B4A'], pat: '#FFD0C2' },
  plants: { label: 'Plants & Nature', c: ['#06573A', '#2FBF71'], pat: '#C6F5DA' },
  beauty: { label: 'Beauty & Self-care', c: ['#C2185B', '#FF8FC7'], pat: '#FFE0F0' },
  handmade: { label: 'Handmade Gifts', c: ['#C2570F', '#FFB938'], pat: '#FFF0C2' },
  hobby: { label: 'Experiences & Hobbies', c: ['#2A1783', '#00A9C2'], pat: '#B8F1FA' },
}

// slug, name, description, category, interests, price (INR estimate), emoji
const G = [
  ['hardbound-notebook', 'Hardbound dotted notebook', 'A sturdy A5 notebook with thick, ink-friendly dotted pages.', 'stationery', ['reading', 'art'], 349, '📓'],
  ['weekly-planner', 'Weekly desk planner', 'Tear-off weekly planner pad to keep the week on track.', 'stationery', ['reading'], 299, '📅'],
  ['leather-journal', 'Faux-leather journal with strap', 'A refillable journal with a magnetic strap and ribbon marker.', 'stationery', ['reading', 'art', 'travel'], 599, '📔'],
  ['gel-pen-set', 'Smooth gel pen set (12 colours)', 'Fine-tip gel pens for notes, sketches and bullet journals.', 'stationery', ['art'], 149, '🖊️'],
  ['bamboo-desk-organizer', 'Bamboo desk organiser', 'Compartments for pens, phone and sticky notes.', 'stationery', ['technology'], 799, '🗃️'],
  ['magnetic-bookmarks', 'Magnetic bookmark set', 'Six colourful magnetic bookmarks that never fall out.', 'stationery', ['reading'], 99, '🔖'],
  ['bestselling-novel', 'Bestselling paperback novel', 'A gripping, widely loved read for cosy evenings.', 'stationery', ['reading'], 399, '📚'],
  ['colour-pencil-tin', 'Colouring pencil tin (36)', 'Richly pigmented pencils in a reusable tin.', 'stationery', ['art'], 449, '✏️'],

  ['bluetooth-headphones', 'Over-ear Bluetooth headphones', 'Comfortable wireless headphones with deep bass and a long battery.', 'technology', ['music', 'technology', 'gaming'], 2999, '🎧'],
  ['wireless-earbuds', 'True wireless earbuds', 'Pocket-sized earbuds with a charging case.', 'technology', ['music', 'fitness', 'technology'], 1499, '🎶'],
  ['pocket-speaker', 'Pocket Bluetooth speaker', 'Small, loud and splash resistant for desk or picnic.', 'technology', ['music', 'travel'], 1799, '🔊'],
  ['foldable-phone-stand', 'Foldable phone stand', 'Adjustable aluminium stand for video calls and recipes.', 'technology', ['technology'], 249, '📱'],
  ['led-desk-lamp', 'LED desk lamp with USB port', 'Dimmable lamp with three colour temperatures and a charging port.', 'technology', ['technology', 'reading'], 899, '💡'],
  ['wireless-charging-pad', 'Fast wireless charging pad', 'Drop your phone on it and it charges. No cable fuss.', 'technology', ['technology'], 799, '🔋'],
  ['power-bank', '10,000 mAh power bank', 'Slim power bank for a couple of full phone charges.', 'technology', ['technology', 'travel'], 1199, '🔌'],
  ['braided-cable', 'Braided 3-in-1 charging cable', 'One tough cable for USB-C, Lightning and micro-USB.', 'technology', ['technology'], 199, '🔗'],
  ['compact-keyboard', 'Compact mechanical keyboard', 'Tactile, satisfying keys in a space-saving layout.', 'technology', ['gaming', 'technology'], 3499, '⌨️'],
  ['smart-fitness-band', 'Smart fitness band', 'Tracks steps, sleep and heart rate with a week-long battery.', 'technology', ['fitness', 'sports', 'technology'], 2499, '⏱️'],

  ['custom-name-mug', 'Custom name mug', 'Ceramic mug printed with their name or a short message.', 'personalized', ['cooking'], 349, '☕'],
  ['custom-photo-frame', 'Custom photo frame', 'A wooden frame printed with a favourite memory.', 'personalized', ['photography'], 499, '🖼️'],
  ['name-keychain', 'Engraved name keychain', 'A metal keychain engraved with a name or initials.', 'personalized', ['travel'], 149, '🔑'],
  ['personalized-notebook', 'Personalized notebook', 'A notebook with their name embossed on the cover.', 'personalized', ['reading', 'art'], 399, '📒'],
  ['photo-cushion', 'Photo cushion', 'A soft cushion printed with a favourite photo.', 'personalized', ['photography'], 699, '🛋️'],
  ['engraved-pen', 'Engraved metal pen', 'A smooth pen with a laser-engraved name, in a gift box.', 'personalized', ['reading'], 899, '🖋️'],
  ['name-necklace', 'Name necklace', 'A delicate pendant necklace in the name of your choice.', 'personalized', ['fashion'], 1499, '📿'],

  ['chocolate-hamper', 'Chocolate hamper', 'An assortment of milk, dark and filled chocolates.', 'food', ['cooking'], 999, '🍫'],
  ['cookie-box', 'Butter cookie box', 'Freshly baked butter and chocolate-chip cookies.', 'food', ['cooking'], 349, '🍪'],
  ['candy-box', 'Candy box', 'Colourful sweets and candy canes for a sugar rush.', 'food', ['cooking'], 249, '🍬'],
  ['festive-basket', 'Festive gift basket', 'A wicker basket with treats, tea and preserves.', 'food', ['cooking', 'travel'], 2499, '🧺'],
  ['dry-fruit-box', 'Premium dry fruit box', 'Almonds, cashews, pistachios and dried figs.', 'food', ['cooking', 'fitness'], 1299, '🥜'],
  ['tea-sampler', 'Tea sampler', 'Six loose-leaf teas in small tins.', 'food', ['cooking', 'reading'], 599, '🍵'],
  ['plum-cake', 'Christmas plum cake', 'A rich fruit and nut cake for the festive table.', 'food', ['cooking'], 399, '🍰'],
  ['popcorn-tin', 'Gourmet popcorn tin', 'Caramel, cheese and chocolate popcorn for movie nights.', 'food', ['cooking'], 299, '🍿'],

  ['slim-wallet', 'Slim leather-look wallet', 'A compact wallet with card slots and a coin pocket.', 'fashion', ['fashion'], 799, '👛'],
  ['canvas-tote', 'Canvas tote bag', 'A roomy, washable tote with a zip pocket.', 'fashion', ['fashion', 'travel'], 599, '👜'],
  ['city-backpack', 'City backpack', 'Water-resistant backpack with a padded laptop sleeve.', 'fashion', ['travel', 'technology'], 1799, '🎒'],
  ['classic-watch', 'Classic analogue watch', 'A clean-dial watch with a comfortable strap.', 'fashion', ['fashion'], 2999, '⌚'],
  ['soft-scarf', 'Soft winter scarf', 'A cosy woven scarf in a festive pattern.', 'fashion', ['fashion'], 699, '🧣'],
  ['sunglasses', 'Polarised sunglasses', 'UV-protective lenses in a timeless frame.', 'fashion', ['fashion', 'travel', 'sports'], 1299, '🕶️'],
  ['beanie-gloves', 'Wool beanie and gloves set', 'Warm matching set for chilly mornings.', 'fashion', ['fashion', 'sports'], 549, '🧤'],
  ['hair-accessory-set', 'Hair accessory set', 'Clips, scrunchies and bands in festive colours.', 'fashion', ['fashion'], 199, '🎀'],

  ['ambient-lamp', 'Ambient lantern lamp', 'A warm, glowing lantern for shelves and bedside tables.', 'home', ['art'], 1299, '🏮'],
  ['scented-candle-trio', 'Scented candle trio', 'Three soy candles: vanilla, cinnamon and pine.', 'home', ['cooking'], 699, '🕯️'],
  ['desk-globe', 'Wooden desk globe', 'A decorative world globe for the study or office desk.', 'home', ['travel', 'reading'], 899, '🌍'],
  ['fairy-lights', 'Warm fairy lights', 'Ten metres of twinkling lights for any corner.', 'home', ['art'], 349, '✨'],
  ['boho-mirror', 'Boho wall mirror', 'A round mirror with a woven cane frame.', 'home', ['fashion', 'art'], 1899, '🪞'],
  ['mini-christmas-tree', 'Mini Christmas tree decor', 'A tabletop tree with ornaments, ready to light up.', 'home', ['art'], 499, '🎄'],
  ['ceramic-vase', 'Ceramic bud vase', 'A hand-glazed vase for a single stem.', 'home', ['art'], 649, '🏺'],

  ['succulent-trio', 'Succulent trio', 'Three easy-care succulents in small pots.', 'plants', ['art'], 399, '🌵'],
  ['money-plant', 'Money plant in a pot', 'A hardy, air-purifying indoor plant.', 'plants', [], 249, '🌱'],
  ['mini-bonsai', 'Mini bonsai (ficus)', 'A small bonsai with a care card.', 'plants', ['art'], 1499, '🌳'],
  ['herb-garden-kit', 'Herb garden kit', 'Grow basil, mint and coriander on a windowsill.', 'plants', ['cooking'], 699, '🌿'],
  ['decorative-pot-set', 'Decorative plant pot set', 'Three matte pots with drainage and saucers.', 'plants', ['art'], 549, '🪴'],
  ['snake-plant', 'Snake plant', 'Nearly unkillable and great for low light.', 'plants', [], 799, '🍀'],
  ['terrarium-kit', 'Glass terrarium kit', 'Build a tiny landscape in a glass jar.', 'plants', ['art'], 1199, '🫙'],
  ['orchid-plant', 'Blooming orchid', 'An elegant orchid in a decorative pot.', 'plants', [], 2499, '🌸'],

  ['skincare-gift-set', 'Skincare gift set', 'Cleanser, serum and moisturiser in a gift box.', 'beauty', ['fashion'], 1499, '🧴'],
  ['bath-kit', 'Bath & bubble kit', 'Bath salts, bubble bath and a loofah.', 'beauty', [], 999, '🛁'],
  ['self-care-hamper', 'Self-care hamper', 'Face mask, candle, tea and bath bombs in one box.', 'beauty', ['fitness'], 2199, '💆'],
  ['lip-balm-trio', 'Lip balm trio', 'Three nourishing, lightly tinted lip balms.', 'beauty', ['fashion'], 199, '💄'],
  ['handmade-soap-trio', 'Handmade soap trio', 'Cold-process soaps with natural scents.', 'beauty', [], 349, '🧼'],
  ['aroma-diffuser', 'Essential oil diffuser', 'Ultrasonic diffuser with colour-changing light.', 'beauty', ['fitness'], 1799, '💧'],
  ['hair-care-set', 'Hair brush and care set', 'Detangling brush, silk scrunchies and a travel mirror.', 'beauty', ['fashion'], 449, '💇'],

  ['handmade-greeting-cards', 'Handmade greeting cards (set of 3)', 'Hand-painted cards with envelopes.', 'handmade', ['art'], 149, '💌'],
  ['crochet-amigurumi', 'Crochet amigurumi toy', 'A soft hand-crocheted animal friend.', 'handmade', ['art'], 499, '🧶'],
  ['crochet-coasters', 'Crochet coaster set', 'Four cotton coasters, crocheted by hand.', 'handmade', ['art'], 299, '🧵'],
  ['wind-chime', 'Handmade shell wind chime', 'A calming chime for a balcony or window.', 'handmade', ['art', 'travel'], 899, '🎐'],
  ['diy-craft-kit', 'DIY craft kit', 'Everything needed to make a festive decoration.', 'handmade', ['art'], 799, '✂️'],
  ['painted-ornaments', 'Hand-painted wooden ornaments', 'Six wooden baubles painted by hand.', 'handmade', ['art'], 399, '🎨'],
  ['handmade-candles', 'Handmade candle set', 'Small-batch candles poured by hand.', 'handmade', ['art', 'cooking'], 549, '🪔'],

  ['acrylic-paint-kit', 'Acrylic painting kit', 'Paints, brushes and two canvases for a first masterpiece.', 'hobby', ['art'], 1499, '🖌️'],
  ['gaming-mouse-pad', 'Gaming mouse and pad', 'Precise optical mouse with a large cloth pad.', 'hobby', ['gaming', 'technology'], 1299, '🎮'],
  ['phone-photo-kit', 'Mini tripod and phone lens kit', 'Tripod plus clip-on wide and macro lenses.', 'hobby', ['photography', 'travel'], 999, '📷'],
  ['ukulele-starter', 'Ukulele starter kit', 'Ukulele with tuner, picks and a gig bag.', 'hobby', ['music'], 3499, '🎸'],
  ['harmonica', 'Harmonica in carry case', 'A bright-sounding harmonica for beginners and buskers.', 'hobby', ['music', 'travel'], 499, '🎵'],
  ['jigsaw-puzzle', 'Jigsaw puzzle (1000 pieces)', 'A beautiful landscape puzzle for slow weekends.', 'hobby', ['art'], 699, '🧩'],
  ['strategy-board-game', 'Strategy board game', 'A modern board game for 2-5 players.', 'hobby', ['gaming'], 1999, '🎲'],
  ['cooking-class-voucher', 'Cooking class voucher', 'A hands-on group class with a local chef.', 'hobby', ['cooking'], 3000, '🍳'],
  ['yoga-mat', 'Non-slip yoga mat', 'A cushioned mat with a carry strap.', 'hobby', ['fitness', 'sports'], 999, '🧘'],
]

const esc = (s) => s.replace(/'/g, "''")
const FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"

function art(emoji, cat, seed) {
  const { c, pat } = CATEGORIES[cat]
  const dots = Array.from({ length: 9 }, (_, i) => {
    const x = ((seed * 37 + i * 83) % 380) + 10, y = ((seed * 53 + i * 47) % 280) + 10, r = 4 + ((seed + i * 3) % 9)
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${pat}" opacity=".22"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><radialGradient id="h" cx=".5" cy=".45" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="400" height="300" fill="url(#g)"/>${dots}<circle cx="200" cy="150" r="125" fill="url(#h)"/><ellipse cx="200" cy="248" rx="86" ry="12" fill="#000" opacity=".25"/><text x="200" y="195" font-size="130" text-anchor="middle" font-family="${FONT}">${emoji}</text></svg>\n`
}

mkdirSync('public/gifts', { recursive: true })
const rows = []
G.forEach(([slug, name, description, category, interests, price, emoji], i) => {
  writeFileSync(`public/gifts/${slug}.svg`, art(emoji, category, i + 1))
  rows.push({ slug, name, description, category, interests, price, imageUrl: `/gifts/${slug}.svg` })
})
const FALLBACK = { stationery: '📚', technology: '🔌', personalized: '🎁', food: '🍫', fashion: '👜', home: '🏠', plants: '🪴', beauty: '🧴', handmade: '🧶', hobby: '🎨' }
Object.keys(CATEGORIES).forEach((k, i) => writeFileSync(`public/gifts/_category-${k}.svg`, art(FALLBACK[k], k, 100 + i)))

writeFileSync('database/seed/gifts.json', JSON.stringify({ categories: CATEGORIES, gifts: rows }, null, 2))
const arr = (a) => `ARRAY[${a.map((x) => `'${esc(x)}'`).join(',')}]::text[]`
const sql = ['-- Seed: gift catalogue (illustrative estimates; generated by scripts/build-gifts.mjs)']
for (const r of rows) {
  sql.push(`INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('${r.slug}','${esc(r.name)}','${esc(r.description)}','${r.category}',${arr(r.interests)},${r.price},${Math.round(r.price * 0.85)},${Math.round(r.price * 1.15)},'${r.imageUrl}',false) ON CONFLICT ("slug") DO NOTHING;`)
}
writeFileSync('database/seed/gifts.sql', sql.join('\n') + '\n')
console.log(`${rows.length} gifts`)
