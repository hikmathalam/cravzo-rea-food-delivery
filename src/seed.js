// The catalog, delivery times, ratings and serviceability are fictional fixtures.
export const defaultLocation = 'jubilee-hills';

const locations = [
  ['jubilee-hills', 'Jubilee Hills'],
  ['hitech-city', 'HITEC City'],
  ['gachibowli', 'Gachibowli'],
];

const kitchens = [
  {
    id: 'saffron-steam', name: 'Saffron & Steam', cuisine: 'Biryani · Indian', art: 'biryani',
    description: 'Slow-cooked rice, toasted spices and generous sides.',
    eta: 26, rating: 4.7, zones: ['jubilee-hills', 'hitech-city'],
    menu: [
      ['saffron-biryani', 'Mains', 'Saffron Chicken Biryani', 'Aromatic basmati, slow-cooked chicken and fried onions.', 289],
      ['garden-biryani', 'Mains', 'Garden Biryani', 'Seasonal vegetables, fragrant rice and mint.', 219],
      ['pepper-kebab', 'Sides', 'Pepper Kebab Bites', 'Charred chicken bites with crushed pepper.', 169, false],
      ['cucumber-raita', 'Sides', 'Cucumber Raita', 'Chilled yogurt with cucumber and roasted cumin.', 59],
    ],
  },
  {
    id: 'dough-dusk', name: 'Dough at Dusk', cuisine: 'Pizza · Italian', art: 'pizza',
    description: 'Blistered crusts, bright tomato sauce and good mozzarella.',
    eta: 31, rating: 4.8, zones: ['jubilee-hills', 'gachibowli'],
    menu: [
      ['basil-pizza', 'Pizzas', 'Basil Margherita Pizza', 'Slow tomato sauce, mozzarella and fresh basil.', 329],
      ['mushroom-pizza', 'Pizzas', 'Roasted Mushroom Pizza', 'Mixed mushrooms, garlic and aged cheese.', 379],
      ['garlic-knots', 'Sides', 'Garlic Knots', 'Six pull-apart knots with garlic butter.', 129],
      ['cocoa-pot', 'Desserts', 'Dark Cocoa Pot', 'Silky dark chocolate with cocoa crumble.', 149],
    ],
  },
  {
    id: 'golden-stack', name: 'Golden Stack Diner', cuisine: 'Burgers · American', art: 'burger',
    description: 'Crisp-edged burgers, ridged fries and cold drinks.',
    eta: 22, rating: 4.6, zones: ['jubilee-hills', 'hitech-city', 'gachibowli'],
    menu: [
      ['double-stack', 'Burgers', 'Double Smash Burger', 'Two seared patties, lettuce, cheddar and house sauce.', 309],
      ['bean-crunch', 'Burgers', 'Bean Crunch Burger', 'A crisp bean patty with pickled onions and slaw.', 229],
      ['paprika-fries', 'Sides', 'Paprika Fries', 'Crinkle fries tossed with smoky paprika.', 109],
      ['malt-shake', 'Drinks', 'Vanilla Malt Shake', 'Cold vanilla ice cream blended with toasted malt.', 149],
    ],
  },
  {
    id: 'momo-moon', name: 'Momo Moon', cuisine: 'Dumplings · Asian', art: 'dumplings',
    description: 'Hand-folded dumplings with bright, punchy sauces.',
    eta: 28, rating: 4.7, zones: ['jubilee-hills', 'hitech-city'],
    menu: [
      ['chili-dumplings', 'Dumplings', 'Chili Crisp Dumplings', 'Six vegetable dumplings in house chili crisp.', 199],
      ['ginger-momos', 'Dumplings', 'Ginger Chicken Momos', 'Six steamed momos with ginger and spring onion.', 219],
      ['sesame-rice', 'Bowls', 'Sesame Rice Bowl', 'Steamed rice, crunchy greens and soy dressing.', 239],
    ],
  },
  {
    id: 'copper-leaf', name: 'Copper Leaf Kitchen', cuisine: 'Indian · Rice bowls', art: 'biryani',
    description: 'Comforting rice bowls with fresh herbs and bold seasoning.',
    eta: 24, rating: 4.5, zones: ['hitech-city', 'gachibowli'],
    menu: [
      ['copper-paneer', 'Bowls', 'Tandoori Paneer Bowl', 'Roasted paneer, cumin rice and crunchy greens.', 249],
      ['copper-dal', 'Bowls', 'Lemon Dal Rice', 'Yellow lentils, lemon and a fragrant tempering.', 179],
      ['ginger-lime', 'Drinks', 'Ginger Lime Cooler', 'Ginger, lime and sparkling water.', 89],
    ],
  },
];

export function seed(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT 1 FROM locations LIMIT 1').get()) {
      db.exec('COMMIT');
      return;
    }
    const addLocation = db.prepare('INSERT INTO locations VALUES (?, ?)');
    const addKitchen = db.prepare('INSERT INTO restaurants VALUES (?, ?, ?, ?, ?, ?, ?)');
    const addZone = db.prepare('INSERT INTO restaurant_locations VALUES (?, ?)');
    const addItem = db.prepare('INSERT INTO menu_items VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const location of locations) addLocation.run(...location);
    for (const kitchen of kitchens) {
      addKitchen.run(kitchen.id, kitchen.name, kitchen.cuisine, kitchen.description,
        kitchen.art, kitchen.eta, kitchen.rating);
      for (const zone of kitchen.zones) addZone.run(kitchen.id, zone);
      for (const [id, category, name, description, rupees, available = true] of kitchen.menu) {
        addItem.run(id, kitchen.id, category, name, description, rupees * 100, Number(available));
      }
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
