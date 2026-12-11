/**
 * Curated, merchant-neutral gift ideas. Prices are rough INR estimates, not live
 * prices, and there are no affiliate or store links. Interests use the same
 * vocabulary as the profile picker (lowercased).
 */
export interface GiftIdea {
  id: string
  name: string
  description: string
  category: string
  interests: string[]
  styles: string[]
  colors: string[]
  min: number
  max: number
}

const g = (id: string, name: string, description: string, category: string, interests: string[], min: number, max: number, styles: string[] = [], colors: string[] = []): GiftIdea =>
  ({ id, name, description, category, interests, styles, colors, min, max })

export const GIFT_CATALOGUE: readonly GiftIdea[] = [
  g('book-bestseller', 'Bestselling novel', 'A critically loved paperback or hardcover to curl up with.', 'books', ['books'], 300, 900, ['cosy', 'classic']),
  g('book-light', 'Book light and bookmark set', 'Clip-on reading light with a pretty bookmark.', 'books', ['books'], 300, 800, ['practical', 'cosy']),
  g('book-box', 'Mystery book subscription box', 'A surprise book picked around a favourite genre.', 'books', ['books'], 1500, 4000, ['surprise']),
  g('game-controller-skin', 'Controller grip and skin set', 'Comfort grips and a themed skin for a game controller.', 'gaming', ['gaming'], 400, 1200, ['practical']),
  g('game-headset', 'Gaming headset', 'Over-ear headset with a clear boom microphone.', 'gaming', ['gaming', 'tech', 'music'], 2000, 6000, ['practical']),
  g('game-card', 'Digital game gift card', 'Lets them pick their own next game.', 'gaming', ['gaming'], 500, 5000, ['flexible']),
  g('cook-knife', 'Chef knife', 'A well balanced everyday kitchen knife.', 'cooking', ['cooking'], 1500, 5000, ['practical']),
  g('cook-spice', 'Global spice sampler', 'Small tins of regional spice blends with recipe cards.', 'cooking', ['cooking', 'travel'], 600, 1800, ['foodie']),
  g('cook-apron', 'Linen apron and mitts', 'Hard-wearing apron with matching oven mitts.', 'cooking', ['cooking'], 700, 2000, ['cosy', 'practical']),
  g('cook-cookbook', 'Illustrated cookbook', 'A beautifully photographed cookbook for adventurous cooks.', 'cooking', ['cooking', 'books'], 800, 2500, ['classic']),
  g('fit-bottle', 'Insulated steel bottle', 'Keeps drinks cold for a day or hot for hours.', 'fitness', ['fitness', 'travel'], 600, 2000, ['practical']),
  g('fit-bands', 'Resistance band set', 'Compact bands for home workouts.', 'fitness', ['fitness'], 500, 1500, ['practical']),
  g('fit-mat', 'Non-slip yoga mat', 'Cushioned mat with a carry strap.', 'fitness', ['fitness'], 900, 3000, ['practical'], ['purple', 'green']),
  g('fit-towel', 'Quick-dry sports towel', 'Light microfibre towel for the gym or trail.', 'fitness', ['fitness', 'travel'], 300, 900, ['practical']),
  g('music-earbuds', 'Wireless earbuds', 'Comfortable earbuds with a charging case.', 'music', ['music', 'tech', 'fitness'], 1500, 7000, ['practical']),
  g('music-vinyl', 'Vinyl record of a favourite album', 'A pressing of an album they love.', 'music', ['music'], 1800, 4500, ['classic']),
  g('music-speaker', 'Pocket Bluetooth speaker', 'Small, loud, and splash resistant.', 'music', ['music', 'tech', 'travel'], 1500, 5000, ['practical']),
  g('art-sketch', 'Sketchbook and pen set', 'Quality paper with fineliners for doodling.', 'art & craft', ['art & craft'], 500, 1800, ['creative']),
  g('art-watercolour', 'Watercolour travel kit', 'Pocket palette, brush and pad.', 'art & craft', ['art & craft', 'travel'], 800, 2500, ['creative']),
  g('art-diy', 'DIY craft kit', 'Everything needed for a weekend craft project.', 'art & craft', ['art & craft'], 600, 2000, ['creative', 'hands-on']),
  g('art-yarn', 'Beginner knitting or crochet kit', 'Yarn, needles and an easy pattern.', 'art & craft', ['art & craft'], 700, 2200, ['cosy', 'hands-on']),
  g('tech-powerbank', 'Slim power bank', 'Pocket-size backup battery for phones.', 'tech', ['tech', 'travel'], 800, 2500, ['practical']),
  g('tech-stand', 'Adjustable laptop stand', 'Foldable aluminium stand for better posture.', 'tech', ['tech'], 900, 3000, ['practical']),
  g('tech-tracker', 'Bluetooth item tracker', 'Never lose keys or a bag again.', 'tech', ['tech', 'travel'], 700, 2500, ['practical']),
  g('tech-desklamp', 'LED desk lamp with wireless charger', 'Dimmable lamp that charges a phone on its base.', 'tech', ['tech', 'books'], 1500, 4000, ['practical']),
  g('travel-organizer', 'Travel cable and pouch organizer', 'Keeps chargers and small items tidy.', 'travel', ['travel', 'tech'], 400, 1500, ['practical']),
  g('travel-map', 'Scratch-off world map', 'Wall map to scratch off visited places.', 'travel', ['travel', 'art & craft'], 500, 1500, ['fun']),
  g('travel-pillow', 'Memory-foam neck pillow', 'Comfort for long journeys.', 'travel', ['travel'], 500, 1800, ['practical', 'cosy']),
  g('fashion-scarf', 'Soft winter scarf', 'Warm, cosy scarf in a classic pattern.', 'fashion', ['fashion'], 500, 2000, ['cosy', 'classic'], ['red', 'grey', 'green']),
  g('fashion-socks', 'Festive socks bundle', 'Fun printed socks in a gift tin.', 'fashion', ['fashion'], 300, 900, ['fun'], ['red', 'green']),
  g('fashion-wallet', 'Slim leather wallet', 'Durable wallet with card slots.', 'fashion', ['fashion'], 800, 3500, ['classic', 'practical'], ['brown', 'black']),
  g('fashion-tote', 'Canvas tote bag', 'Roomy everyday bag with a sturdy zip.', 'fashion', ['fashion', 'books', 'travel'], 400, 1500, ['practical']),
  g('plant-succulent', 'Succulent trio in ceramic pots', 'Easy-care plants for a desk or windowsill.', 'plants', ['plants'], 400, 1500, ['cosy', 'low-maintenance'], ['green']),
  g('plant-herb', 'Indoor herb garden kit', 'Grow basil, mint and coriander on a counter.', 'plants', ['plants', 'cooking'], 600, 2000, ['hands-on']),
  g('plant-mister', 'Brass plant mister and pruning set', 'Pretty tools for plant lovers.', 'plants', ['plants'], 500, 1800, ['classic']),
  g('movie-blanket', 'Fleece movie-night blanket', 'Oversized blanket for the sofa.', 'movies', ['movies'], 700, 2500, ['cosy'], ['red', 'grey']),
  g('movie-popcorn', 'Gourmet popcorn kit', 'Kernels, flavourings and a serving bowl.', 'movies', ['movies', 'cooking'], 400, 1400, ['foodie', 'fun']),
  g('movie-poster', 'Framed poster of a favourite film', 'Wall art from a film they love.', 'movies', ['movies', 'art & craft'], 700, 2500, ['classic']),
  g('board-classic', 'Modern classic board game', 'An easy-to-learn game for friends and family.', 'board games', ['board games'], 1200, 3500, ['fun']),
  g('board-cards', 'Party card game', 'Quick, funny, and great for groups.', 'board games', ['board games'], 500, 1800, ['fun']),
  g('board-puzzle', '1000-piece jigsaw puzzle', 'A scenic puzzle for a quiet evening.', 'board games', ['board games', 'art & craft'], 600, 1800, ['cosy']),
  g('home-candle', 'Scented soy candle', 'Warm, long-burning candle with a gentle fragrance.', 'home', [], 400, 1500, ['cosy', 'classic']),
  g('home-mug', 'Personalised mug', 'Ceramic mug with a name or short message.', 'home', [], 300, 900, ['personal', 'fun']),
  g('home-photo', 'Photo frame or collage', 'A frame for a favourite memory.', 'home', [], 400, 1500, ['personal', 'classic']),
  g('home-throw', 'Textured throw cushion cover set', 'Refresh the sofa with new covers.', 'home', [], 600, 2000, ['cosy']),
  g('food-chocolate', 'Artisan chocolate box', 'Hand-made chocolates in a gift box.', 'food', ['cooking'], 400, 2000, ['foodie', 'classic']),
  g('food-tea', 'Tea or coffee sampler', 'Small-batch tea or coffee to try.', 'food', ['cooking'], 500, 1800, ['foodie', 'cosy']),
  g('food-hamper', 'Festive snack hamper', 'Nuts, dried fruit and sweets in a basket.', 'food', [], 800, 3000, ['foodie']),
  g('exp-class', 'Online class voucher', 'A cooking, art or music class they choose themselves.', 'experiences', ['cooking', 'art & craft', 'music'], 1000, 5000, ['flexible']),
  g('exp-movie', 'Cinema tickets for two', 'An evening out at the movies.', 'experiences', ['movies'], 500, 1500, ['experience']),
  g('exp-spa', 'Spa or massage voucher', 'A relaxing treat.', 'experiences', ['fitness'], 1500, 6000, ['experience', 'cosy']),
  g('stat-notebook', 'Hardcover notebook and pen', 'Smooth paper and a good pen for notes or journaling.', 'stationery', ['books', 'art & craft'], 300, 1200, ['classic', 'practical']),
  g('stat-planner', 'Yearly planner', 'A well-designed planner for the new year.', 'stationery', [], 400, 1500, ['practical']),
  g('pet-treat', 'Pet treat and toy bundle', 'A small gift for a pet they adore.', 'pets', ['pets'], 400, 1500, ['fun']),
  g('kids-lego', 'Building brick set', 'A creative build for kids and adults alike.', 'games', ['gaming', 'art & craft', 'board games'], 1000, 6000, ['creative', 'hands-on']),
  g('kids-sticker', 'Stickers and stationery pack', 'Colourful stickers, pencils and notes.', 'stationery', ['art & craft'], 200, 700, ['fun']),
  g('outdoor-flask', 'Camping mug and mini lantern', 'Handy for picnics and trips.', 'outdoors', ['travel', 'fitness'], 600, 2000, ['practical']),
  g('gift-card', 'Gift card to a favourite shop', 'Always welcome when you know where they shop.', 'flexible', [], 300, 5000, ['flexible']),
]
