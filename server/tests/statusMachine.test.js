const { canTransition, assertTransition } = require('../src/utils/statusMachine');

describe('status machine', () => {
  it.each([
    ['donation', 'draft', 'available'],
    ['donation', 'available', 'reserved'],
    ['donation', 'reserved', 'collected'],
    ['donation', 'collected', 'completed'],
    ['request', 'pending', 'accepted'],
    ['request', 'pending', 'cancelled'],
    ['request', 'accepted', 'in_progress'],
    ['request', 'in_progress', 'completed'],
    ['delivery', 'assigned', 'picked_up'],
    ['delivery', 'assigned', 'cancelled'],
    ['delivery', 'picked_up', 'delivered'],
  ])('%s: %s -> %s is allowed', (entity, from, to) => {
    expect(canTransition(entity, from, to)).toBe(true);
  });

  it.each([
    ['donation', 'expired', 'available'],
    ['donation', 'completed', 'cancelled'],
    ['donation', 'available', 'completed'],
    ['request', 'rejected', 'accepted'],
    ['request', 'completed', 'cancelled'],
    ['delivery', 'picked_up', 'cancelled'],
    ['delivery', 'delivered', 'assigned'],
  ])('%s: %s -> %s is rejected with 409', (entity, from, to) => {
    expect(canTransition(entity, from, to)).toBe(false);
    expect(() => assertTransition(entity, from, to)).toThrow(
      expect.objectContaining({ statusCode: 409 }),
    );
  });
});
