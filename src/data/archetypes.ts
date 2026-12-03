// Contract C2: the 12 archetypes from the spec's Catalog, mapped onto the frozen catalog.
// Every pick is Regular and every sauce is one preset; slugs are the /bowls/:slug paths.
import type { Archetype, Pick } from "../contracts/domain.ts";
import { presetComponents } from "./presets.ts";

const regular = (...ids: string[]): Pick[] => ids.map((id) => ({ id, portion: "regular" }));

export const ARCHETYPES: readonly Archetype[] = [
  {
    slug: "chipotle-style",
    name: "Chipotle-style",
    blurb: "The burrito bowl that started it all: smoky chicken, charred veg and a creamy kick.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("chicken-thigh"),
      veg: regular("fajita-veg", "corn", "romaine"),
      sauces: [presetComponents("chipotle-crema")],
    },
  },
  {
    slug: "gochujang-beef",
    name: "Gochujang beef",
    blurb: "Sticky, spicy beef over rice with crunchy veg and a funky kimchi hit.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("beef-ground"),
      veg: regular("carrot", "cucumber", "kimchi"),
      sauces: [presetComponents("gochujang-glaze")],
    },
  },
  {
    slug: "mediterranean",
    name: "Mediterranean",
    blurb: "Couscous, grilled chicken and bright, crunchy veg under a cool tzatziki.",
    bowl: {
      base: regular("couscous"),
      protein: regular("chicken-breast"),
      veg: regular("cucumber", "tomato-cherry", "onion-pickled"),
      sauces: [presetComponents("tzatziki")],
    },
  },
  {
    slug: "hot-honey",
    name: "Hot honey",
    blurb: "Sweet heat on seared chicken thigh, with roasted broccoli and tangy pink onions.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("chicken-thigh"),
      veg: regular("broccoli", "onion-pickled"),
      sauces: [presetComponents("hot-honey")],
    },
  },
  {
    slug: "buffalo",
    name: "Buffalo",
    blurb: "Wing night in a bowl: buffalo ranch, sweet potato and plenty of crunch.",
    bowl: {
      base: regular("sweet-potato"),
      protein: regular("chicken-breast"),
      veg: regular("carrot", "romaine"),
      sauces: [presetComponents("buffalo-ranch")],
    },
  },
  {
    slug: "teriyaki-salmon",
    name: "Teriyaki salmon",
    blurb: "Glossy teriyaki salmon with broccoli and edamame. Weeknight hero.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("salmon"),
      veg: regular("broccoli", "edamame"),
      sauces: [presetComponents("teriyaki")],
    },
  },
  {
    slug: "spicy-tuna",
    name: "Spicy tuna",
    blurb: "Poke-style tuna on sushi rice with avocado and a spicy mayo swirl.",
    bowl: {
      base: regular("rice-sushi"),
      protein: regular("tuna"),
      veg: regular("cucumber", "avocado", "edamame"),
      sauces: [presetComponents("spicy-mayo")],
    },
  },
  {
    slug: "orange-chicken",
    name: "Orange chicken",
    blurb: "Takeout energy, homemade: orange-glazed chicken with broccoli and snap peas.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("chicken-breast"),
      veg: regular("broccoli", "snap-peas"),
      sauces: [presetComponents("orange-glaze")],
    },
  },
  {
    slug: "peanut-tofu",
    name: "Peanut tofu",
    blurb: "Crispy tofu and rice noodles tossed with crunchy veg and a rich peanut sauce.",
    bowl: {
      base: regular("noodle-rice"),
      protein: regular("tofu"),
      veg: regular("cabbage-red", "carrot", "cucumber"),
      sauces: [presetComponents("peanut-sauce")],
    },
  },
  {
    slug: "breakfast-smash",
    name: "Breakfast smash",
    blurb: "Crispy potatoes, jammy eggs and sausage. Brunch, but make it a bowl.",
    bowl: {
      base: regular("potato-crispy"),
      protein: regular("eggs", "sausage-pork"),
      veg: regular("fajita-veg"),
      sauces: [presetComponents("chipotle-mayo")],
    },
  },
  {
    slug: "taco",
    name: "Taco",
    blurb: "Taco night without the shell: beef, black beans, corn and pico.",
    bowl: {
      base: regular("rice-jasmine"),
      protein: regular("beef-ground", "beans-black"),
      veg: regular("corn", "pico", "romaine"),
      sauces: [presetComponents("salsa-verde")],
    },
  },
  {
    slug: "yogurt-ranch",
    name: "Yogurt ranch",
    blurb: "Brown rice, chicken and roasted veg with a tangy, herby yogurt ranch.",
    bowl: {
      base: regular("rice-brown"),
      protein: regular("chicken-breast"),
      veg: regular("broccoli", "tomato-cherry"),
      sauces: [presetComponents("yogurt-ranch")],
    },
  },
];
