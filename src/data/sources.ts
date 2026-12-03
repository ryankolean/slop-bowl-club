// Contract C2: the USDA FoodData Central id behind each item's macros, by catalog id.
// Ids in CHECKED were confirmed against the FDC API (description and macros) at the freeze.
// Everything else is a best-known SR Legacy id or, where noted, the closest FDC food used as a
// proxy; those ids and their macros are approximate until re-sourced from the full dataset.

export const SOURCES: Record<string, number> = {
  "rice-jasmine": 168878, // Rice, white, long-grain, regular, enriched, cooked
  "rice-brown": 169704, // Rice, brown, long-grain, cooked
  "rice-sushi": 168932, // Rice, white, short-grain, cooked, unenriched
  "potato-crispy": 170093, // Potatoes, baked, flesh and skin, without salt (no roasting oil)
  "sweet-potato": 168483, // Sweet potato, cooked, baked in skin, flesh, without salt
  quinoa: 168917, // Quinoa, cooked
  "noodle-rice": 168914, // Rice noodles, cooked
  couscous: 169700, // Couscous, cooked
  "chicken-breast": 171477, // Chicken, broilers or fryers, breast, meat only, cooked, roasted
  "chicken-thigh": 172388, // Chicken, broilers or fryers, thigh, meat only, cooked, roasted
  "turkey-ground": 171506, // Turkey, ground, cooked
  "beef-ground": 171794, // Beef, ground, 90% lean / 10% fat, crumbles, cooked, pan-browned
  steak: 169458, // Beef, top sirloin, steak, lean and fat, trimmed to 0", choice, cooked, broiled
  "sausage-pork": 167903, // unchecked proxy: Pork, fresh, ground, cooked
  salmon: 175168, // Fish, salmon, Atlantic, farmed, cooked, dry heat
  shrimp: 175180, // Crustaceans, shrimp, cooked
  tuna: 175159, // Fish, tuna, fresh, yellowfin, raw
  tofu: 172475, // Tofu, raw, firm, prepared with calcium sulfate
  tempeh: 172467, // Tempeh, cooked
  seitan: 168147, // unchecked proxy: Vital wheat gluten
  "beans-black": 173735, // Beans, black, mature seeds, cooked, boiled, without salt
  chickpeas: 173757, // Chickpeas, mature seeds, cooked, boiled, without salt
  lentils: 172421, // Lentils, mature seeds, cooked, boiled, without salt
  eggs: 173424, // Egg, whole, cooked, hard-boiled
  paneer: 173418, // unchecked proxy: Cheese, ricotta, whole milk
  cucumber: 168409, // Cucumber, with peel, raw
  avocado: 171705, // Avocados, raw, all commercial varieties
  "snap-peas": 170010, // Peas, edible-podded, raw
  "fajita-veg": 170108, // unchecked proxy: Peppers, sweet, red, raw
  carrot: 170393, // Carrots, raw
  "cabbage-red": 169977, // Cabbage, red, raw
  romaine: 169247, // Lettuce, cos or romaine, raw
  "onion-pickled": 170000, // unchecked proxy: Onions, raw
  kimchi: 170392, // Cabbage, kimchi
  "tomato-cherry": 170457, // Tomatoes, red, ripe, raw, year round average
  corn: 169999, // Corn, sweet, yellow, cooked, boiled, drained, without salt
  edamame: 168411, // Edamame, frozen, prepared
  broccoli: 169967, // Broccoli, cooked, boiled, drained, without salt
  pico: 170457, // unchecked proxy: Tomatoes, red, ripe, raw

  "s-mayo": 171009, // Salad dressing, mayonnaise, regular
  "s-kewpie": 171009, // unchecked proxy: Salad dressing, mayonnaise, regular
  "s-yogurt": 170903, // unchecked: Yogurt, Greek, plain, whole milk
  "s-sour-cream": 171257, // unchecked: Cream, sour, cultured
  "s-tahini": 168604, // unchecked: Seeds, sesame butter, tahini
  "s-peanut-butter": 172470, // unchecked: Peanut butter, smooth style, without salt
  "s-olive-oil": 171413, // unchecked: Oil, olive, salad or cooking
  "s-soy": 174277, // Soy sauce made from soy and wheat (shoyu)
  "s-honey-base": 169640, // Honey
  "s-salsa-verde": 174522, // unchecked proxy: Sauce, salsa, ready-to-serve
  "s-sriracha": 171186, // unchecked proxy: Sauce, hot chile, sriracha
  "s-gochujang": 172452, // unchecked proxy: Miso
  "s-chipotle": 170106, // unchecked proxy: Peppers, hot chili, red, raw
  "s-chili-crisp": 171016, // unchecked proxy: Oil, sesame, salad or cooking
  "s-buffalo": 171186, // unchecked proxy: Sauce, hot chile, sriracha
  "s-chili-flakes": 171319, // unchecked proxy: Spices, chili powder
  "s-jalapeno": 168576, // unchecked: Peppers, jalapeno, raw
  "s-lime": 168156, // unchecked: Lime juice, raw
  "s-lemon": 167747, // unchecked: Lemon juice, raw
  "s-rice-vinegar": 173471, // unchecked proxy: Vinegar, distilled
  "s-cider-vinegar": 173469, // unchecked: Vinegar, cider
  "s-pickle-brine": 173471, // unchecked proxy: Vinegar, distilled
  "s-honey": 169640, // Honey
  "s-brown-sugar": 168833, // unchecked: Sugars, brown
  "s-maple": 169661, // unchecked: Syrups, maple
  "s-orange-juice": 169098, // unchecked: Orange juice, raw
  "s-ketchup": 168556, // unchecked: Catsup
  "s-garlic": 169230, // unchecked: Garlic, raw
  "s-ginger": 169231, // unchecked: Ginger root, raw
  "s-dill": 172233, // unchecked: Dill weed, fresh
  "s-cilantro": 169997, // unchecked: Coriander (cilantro) leaves, raw
  "s-scallion": 170005, // unchecked: Onions, spring or scallions, raw
  "s-sesame-oil": 171016, // unchecked: Oil, sesame, salad or cooking
  "s-cumin": 170923, // unchecked: Spices, cumin seed
  "s-paprika": 171329, // unchecked: Spices, paprika
  "s-mirin": 173471, // unchecked proxy: Vinegar, distilled (no mirin entry checked)
  "s-onion-powder": 171324, // unchecked: Spices, onion powder
  "s-cucumber": 168409, // unchecked: Cucumber, with peel, raw
  "s-sesame-seeds": 170150, // unchecked: Seeds, sesame seeds, whole, dried
};

// Confirmed against the FDC API at the freeze. Every other entry is approximate.
export const CHECKED: readonly string[] = [
  "rice-jasmine",
  "rice-brown",
  "rice-sushi",
  "potato-crispy",
  "sweet-potato",
  "quinoa",
  "noodle-rice",
  "couscous",
  "chicken-breast",
  "chicken-thigh",
  "turkey-ground",
  "beef-ground",
  "steak",
  "salmon",
  "shrimp",
  "tuna",
  "tofu",
  "tempeh",
  "beans-black",
  "chickpeas",
  "lentils",
  "eggs",
  "cucumber",
  "avocado",
  "snap-peas",
  "carrot",
  "cabbage-red",
  "romaine",
  "kimchi",
  "tomato-cherry",
  "corn",
  "edamame",
  "broccoli",
  "s-mayo",
  "s-soy",
  "s-honey-base",
  "s-honey",
];
