import { searchProduce } from './produce';

const top = (q: string) => searchProduce(q)[0]?.name;

describe('searchProduce', () => {
  it.each([
    ['cantaloupe', 'Melons, cantaloupe, raw'],
    ['Cantaloupes', 'Melons, cantaloupe, raw'],
    ['carrots', 'Carrots, raw'],
    ['carrot', 'Carrots, raw'],
    ['apple', 'Apples, raw, with skin'],
    ['banana', 'Bananas, raw'],
    ['strawberry', 'Strawberries, raw'],
    ['tomatoes', 'Tomatoes, red, ripe, raw, year round average'],
    ['peas', 'Peas, green, raw'],
    ['orange', 'Oranges, raw, all commercial varieties'],
    ['grapes', 'Grapes, red or green (European type, such as Thompson seedless), raw'],
    ['mushrooms', 'Mushrooms, white, raw'],
    ['courgette', 'Squash, summer, zucchini, includes skin, raw'],
    ['bell pepper', 'Peppers, sweet, red, raw'],
  ])('%s finds %s first', (q, name) => expect(top(q)).toBe(name));

  it('finds cooked forms when asked', () => expect(top('cooked carrots')).toMatch(/^Carrots, cooked/));

  it('gives values per 100 g and real servings', () => {
    expect(searchProduce('carrots')[0]).toMatchObject({
      source: 'usda',
      per100g: { kcal: 41, proteinG: 0.93, fatG: 0.24, carbG: 9.58, fiberG: 2.8 },
      servings: [{ name: 'medium (61 g)', grams: 61 }, { name: 'small (50 g)', grams: 50 }],
    });
  });

  it('offers ml for juice but not for fruit canned in juice', () => {
    expect(searchProduce('orange juice')[0].servings[0].name).toBe('ml');
    expect(searchProduce('pineapple canned juice pack')[0].servings.some((s) => s.name === 'ml')).toBe(false);
  });

  it('finds nothing for other foods or an empty query', () => {
    expect(searchProduce('greek yogurt')).toEqual([]);
    expect(searchProduce(' ')).toEqual([]);
  });
});
