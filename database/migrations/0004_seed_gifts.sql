INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('hardbound-notebook','Hardbound dotted notebook','A sturdy A5 notebook with thick, ink-friendly dotted pages.','stationery',ARRAY['reading','art']::text[],349,297,401,'/gifts/hardbound-notebook.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('weekly-planner','Weekly desk planner','Tear-off weekly planner pad to keep the week on track.','stationery',ARRAY['reading']::text[],299,254,344,'/gifts/weekly-planner.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('leather-journal','Faux-leather journal with strap','A refillable journal with a magnetic strap and ribbon marker.','stationery',ARRAY['reading','art','travel']::text[],599,509,689,'/gifts/leather-journal.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('gel-pen-set','Smooth gel pen set (12 colours)','Fine-tip gel pens for notes, sketches and bullet journals.','stationery',ARRAY['art']::text[],149,127,171,'/gifts/gel-pen-set.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('bamboo-desk-organizer','Bamboo desk organiser','Compartments for pens, phone and sticky notes.','stationery',ARRAY['technology']::text[],799,679,919,'/gifts/bamboo-desk-organizer.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('magnetic-bookmarks','Magnetic bookmark set','Six colourful magnetic bookmarks that never fall out.','stationery',ARRAY['reading']::text[],99,84,114,'/gifts/magnetic-bookmarks.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('bestselling-novel','Bestselling paperback novel','A gripping, widely loved read for cosy evenings.','stationery',ARRAY['reading']::text[],399,339,459,'/gifts/bestselling-novel.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('colour-pencil-tin','Colouring pencil tin (36)','Richly pigmented pencils in a reusable tin.','stationery',ARRAY['art']::text[],449,382,516,'/gifts/colour-pencil-tin.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('bluetooth-headphones','Over-ear Bluetooth headphones','Comfortable wireless headphones with deep bass and a long battery.','technology',ARRAY['music','technology','gaming']::text[],2999,2549,3449,'/gifts/bluetooth-headphones.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('wireless-earbuds','True wireless earbuds','Pocket-sized earbuds with a charging case.','technology',ARRAY['music','fitness','technology']::text[],1499,1274,1724,'/gifts/wireless-earbuds.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('pocket-speaker','Pocket Bluetooth speaker','Small, loud and splash resistant for desk or picnic.','technology',ARRAY['music','travel']::text[],1799,1529,2069,'/gifts/pocket-speaker.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('foldable-phone-stand','Foldable phone stand','Adjustable aluminium stand for video calls and recipes.','technology',ARRAY['technology']::text[],249,212,286,'/gifts/foldable-phone-stand.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('led-desk-lamp','LED desk lamp with USB port','Dimmable lamp with three colour temperatures and a charging port.','technology',ARRAY['technology','reading']::text[],899,764,1034,'/gifts/led-desk-lamp.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('wireless-charging-pad','Fast wireless charging pad','Drop your phone on it and it charges. No cable fuss.','technology',ARRAY['technology']::text[],799,679,919,'/gifts/wireless-charging-pad.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('power-bank','10,000 mAh power bank','Slim power bank for a couple of full phone charges.','technology',ARRAY['technology','travel']::text[],1199,1019,1379,'/gifts/power-bank.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('braided-cable','Braided 3-in-1 charging cable','One tough cable for USB-C, Lightning and micro-USB.','technology',ARRAY['technology']::text[],199,169,229,'/gifts/braided-cable.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('compact-keyboard','Compact mechanical keyboard','Tactile, satisfying keys in a space-saving layout.','technology',ARRAY['gaming','technology']::text[],3499,2974,4024,'/gifts/compact-keyboard.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('smart-fitness-band','Smart fitness band','Tracks steps, sleep and heart rate with a week-long battery.','technology',ARRAY['fitness','sports','technology']::text[],2499,2124,2874,'/gifts/smart-fitness-band.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('custom-name-mug','Custom name mug','Ceramic mug printed with their name or a short message.','personalized',ARRAY['cooking']::text[],349,297,401,'/gifts/custom-name-mug.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('custom-photo-frame','Custom photo frame','A wooden frame printed with a favourite memory.','personalized',ARRAY['photography']::text[],499,424,574,'/gifts/custom-photo-frame.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('name-keychain','Engraved name keychain','A metal keychain engraved with a name or initials.','personalized',ARRAY['travel']::text[],149,127,171,'/gifts/name-keychain.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('personalized-notebook','Personalized notebook','A notebook with their name embossed on the cover.','personalized',ARRAY['reading','art']::text[],399,339,459,'/gifts/personalized-notebook.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('photo-cushion','Photo cushion','A soft cushion printed with a favourite photo.','personalized',ARRAY['photography']::text[],699,594,804,'/gifts/photo-cushion.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('engraved-pen','Engraved metal pen','A smooth pen with a laser-engraved name, in a gift box.','personalized',ARRAY['reading']::text[],899,764,1034,'/gifts/engraved-pen.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('name-necklace','Name necklace','A delicate pendant necklace in the name of your choice.','personalized',ARRAY['fashion']::text[],1499,1274,1724,'/gifts/name-necklace.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('chocolate-hamper','Chocolate hamper','An assortment of milk, dark and filled chocolates.','food',ARRAY['cooking']::text[],999,849,1149,'/gifts/chocolate-hamper.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('cookie-box','Butter cookie box','Freshly baked butter and chocolate-chip cookies.','food',ARRAY['cooking']::text[],349,297,401,'/gifts/cookie-box.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('candy-box','Candy box','Colourful sweets and candy canes for a sugar rush.','food',ARRAY['cooking']::text[],249,212,286,'/gifts/candy-box.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('festive-basket','Festive gift basket','A wicker basket with treats, tea and preserves.','food',ARRAY['cooking','travel']::text[],2499,2124,2874,'/gifts/festive-basket.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('dry-fruit-box','Premium dry fruit box','Almonds, cashews, pistachios and dried figs.','food',ARRAY['cooking','fitness']::text[],1299,1104,1494,'/gifts/dry-fruit-box.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('tea-sampler','Tea sampler','Six loose-leaf teas in small tins.','food',ARRAY['cooking','reading']::text[],599,509,689,'/gifts/tea-sampler.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('plum-cake','Christmas plum cake','A rich fruit and nut cake for the festive table.','food',ARRAY['cooking']::text[],399,339,459,'/gifts/plum-cake.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('popcorn-tin','Gourmet popcorn tin','Caramel, cheese and chocolate popcorn for movie nights.','food',ARRAY['cooking']::text[],299,254,344,'/gifts/popcorn-tin.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('slim-wallet','Slim leather-look wallet','A compact wallet with card slots and a coin pocket.','fashion',ARRAY['fashion']::text[],799,679,919,'/gifts/slim-wallet.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('canvas-tote','Canvas tote bag','A roomy, washable tote with a zip pocket.','fashion',ARRAY['fashion','travel']::text[],599,509,689,'/gifts/canvas-tote.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('city-backpack','City backpack','Water-resistant backpack with a padded laptop sleeve.','fashion',ARRAY['travel','technology']::text[],1799,1529,2069,'/gifts/city-backpack.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('classic-watch','Classic analogue watch','A clean-dial watch with a comfortable strap.','fashion',ARRAY['fashion']::text[],2999,2549,3449,'/gifts/classic-watch.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('soft-scarf','Soft winter scarf','A cosy woven scarf in a festive pattern.','fashion',ARRAY['fashion']::text[],699,594,804,'/gifts/soft-scarf.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('sunglasses','Polarised sunglasses','UV-protective lenses in a timeless frame.','fashion',ARRAY['fashion','travel','sports']::text[],1299,1104,1494,'/gifts/sunglasses.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('beanie-gloves','Wool beanie and gloves set','Warm matching set for chilly mornings.','fashion',ARRAY['fashion','sports']::text[],549,467,631,'/gifts/beanie-gloves.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('hair-accessory-set','Hair accessory set','Clips, scrunchies and bands in festive colours.','fashion',ARRAY['fashion']::text[],199,169,229,'/gifts/hair-accessory-set.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('ambient-lamp','Ambient lantern lamp','A warm, glowing lantern for shelves and bedside tables.','home',ARRAY['art']::text[],1299,1104,1494,'/gifts/ambient-lamp.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('scented-candle-trio','Scented candle trio','Three soy candles: vanilla, cinnamon and pine.','home',ARRAY['cooking']::text[],699,594,804,'/gifts/scented-candle-trio.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('desk-globe','Wooden desk globe','A decorative world globe for the study or office desk.','home',ARRAY['travel','reading']::text[],899,764,1034,'/gifts/desk-globe.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('fairy-lights','Warm fairy lights','Ten metres of twinkling lights for any corner.','home',ARRAY['art']::text[],349,297,401,'/gifts/fairy-lights.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('boho-mirror','Boho wall mirror','A round mirror with a woven cane frame.','home',ARRAY['fashion','art']::text[],1899,1614,2184,'/gifts/boho-mirror.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('mini-christmas-tree','Mini Christmas tree decor','A tabletop tree with ornaments, ready to light up.','home',ARRAY['art']::text[],499,424,574,'/gifts/mini-christmas-tree.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('ceramic-vase','Ceramic bud vase','A hand-glazed vase for a single stem.','home',ARRAY['art']::text[],649,552,746,'/gifts/ceramic-vase.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('succulent-trio','Succulent trio','Three easy-care succulents in small pots.','plants',ARRAY['art']::text[],399,339,459,'/gifts/succulent-trio.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('money-plant','Money plant in a pot','A hardy, air-purifying indoor plant.','plants',ARRAY[]::text[],249,212,286,'/gifts/money-plant.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('mini-bonsai','Mini bonsai (ficus)','A small bonsai with a care card.','plants',ARRAY['art']::text[],1499,1274,1724,'/gifts/mini-bonsai.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('herb-garden-kit','Herb garden kit','Grow basil, mint and coriander on a windowsill.','plants',ARRAY['cooking']::text[],699,594,804,'/gifts/herb-garden-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('decorative-pot-set','Decorative plant pot set','Three matte pots with drainage and saucers.','plants',ARRAY['art']::text[],549,467,631,'/gifts/decorative-pot-set.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('snake-plant','Snake plant','Nearly unkillable and great for low light.','plants',ARRAY[]::text[],799,679,919,'/gifts/snake-plant.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('terrarium-kit','Glass terrarium kit','Build a tiny landscape in a glass jar.','plants',ARRAY['art']::text[],1199,1019,1379,'/gifts/terrarium-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('orchid-plant','Blooming orchid','An elegant orchid in a decorative pot.','plants',ARRAY[]::text[],2499,2124,2874,'/gifts/orchid-plant.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('skincare-gift-set','Skincare gift set','Cleanser, serum and moisturiser in a gift box.','beauty',ARRAY['fashion']::text[],1499,1274,1724,'/gifts/skincare-gift-set.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('bath-kit','Bath & bubble kit','Bath salts, bubble bath and a loofah.','beauty',ARRAY[]::text[],999,849,1149,'/gifts/bath-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('self-care-hamper','Self-care hamper','Face mask, candle, tea and bath bombs in one box.','beauty',ARRAY['fitness']::text[],2199,1869,2529,'/gifts/self-care-hamper.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('lip-balm-trio','Lip balm trio','Three nourishing, lightly tinted lip balms.','beauty',ARRAY['fashion']::text[],199,169,229,'/gifts/lip-balm-trio.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('handmade-soap-trio','Handmade soap trio','Cold-process soaps with natural scents.','beauty',ARRAY[]::text[],349,297,401,'/gifts/handmade-soap-trio.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('aroma-diffuser','Essential oil diffuser','Ultrasonic diffuser with colour-changing light.','beauty',ARRAY['fitness']::text[],1799,1529,2069,'/gifts/aroma-diffuser.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('hair-care-set','Hair brush and care set','Detangling brush, silk scrunchies and a travel mirror.','beauty',ARRAY['fashion']::text[],449,382,516,'/gifts/hair-care-set.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('handmade-greeting-cards','Handmade greeting cards (set of 3)','Hand-painted cards with envelopes.','handmade',ARRAY['art']::text[],149,127,171,'/gifts/handmade-greeting-cards.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('crochet-amigurumi','Crochet amigurumi toy','A soft hand-crocheted animal friend.','handmade',ARRAY['art']::text[],499,424,574,'/gifts/crochet-amigurumi.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('crochet-coasters','Crochet coaster set','Four cotton coasters, crocheted by hand.','handmade',ARRAY['art']::text[],299,254,344,'/gifts/crochet-coasters.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('wind-chime','Handmade shell wind chime','A calming chime for a balcony or window.','handmade',ARRAY['art','travel']::text[],899,764,1034,'/gifts/wind-chime.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('diy-craft-kit','DIY craft kit','Everything needed to make a festive decoration.','handmade',ARRAY['art']::text[],799,679,919,'/gifts/diy-craft-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('painted-ornaments','Hand-painted wooden ornaments','Six wooden baubles painted by hand.','handmade',ARRAY['art']::text[],399,339,459,'/gifts/painted-ornaments.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('handmade-candles','Handmade candle set','Small-batch candles poured by hand.','handmade',ARRAY['art','cooking']::text[],549,467,631,'/gifts/handmade-candles.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('acrylic-paint-kit','Acrylic painting kit','Paints, brushes and two canvases for a first masterpiece.','hobby',ARRAY['art']::text[],1499,1274,1724,'/gifts/acrylic-paint-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('gaming-mouse-pad','Gaming mouse and pad','Precise optical mouse with a large cloth pad.','hobby',ARRAY['gaming','technology']::text[],1299,1104,1494,'/gifts/gaming-mouse-pad.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('phone-photo-kit','Mini tripod and phone lens kit','Tripod plus clip-on wide and macro lenses.','hobby',ARRAY['photography','travel']::text[],999,849,1149,'/gifts/phone-photo-kit.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('ukulele-starter','Ukulele starter kit','Ukulele with tuner, picks and a gig bag.','hobby',ARRAY['music']::text[],3499,2974,4024,'/gifts/ukulele-starter.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('harmonica','Harmonica in carry case','A bright-sounding harmonica for beginners and buskers.','hobby',ARRAY['music','travel']::text[],499,424,574,'/gifts/harmonica.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('jigsaw-puzzle','Jigsaw puzzle (1000 pieces)','A beautiful landscape puzzle for slow weekends.','hobby',ARRAY['art']::text[],699,594,804,'/gifts/jigsaw-puzzle.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('strategy-board-game','Strategy board game','A modern board game for 2-5 players.','hobby',ARRAY['gaming']::text[],1999,1699,2299,'/gifts/strategy-board-game.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('cooking-class-voucher','Cooking class voucher','A hands-on group class with a local chef.','hobby',ARRAY['cooking']::text[],3000,2550,3450,'/gifts/cooking-class-voucher.svg',false) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "gift_catalogue" ("slug","name","description","category","interests","price","estimated_min","estimated_max","image_url","price_verified") VALUES ('yoga-mat','Non-slip yoga mat','A cushioned mat with a carry strap.','hobby',ARRAY['fitness','sports']::text[],999,849,1149,'/gifts/yoga-mat.svg',false) ON CONFLICT ("slug") DO NOTHING;
