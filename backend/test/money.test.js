const test = require('node:test');
const assert = require('node:assert');
const { splitEqually, calculateBalances, suggestPayments } = require('../src/money');

const sum = (arr) => arr.reduce((t, x) => t + x, 0);

test('splits evenly when it divides exactly', () => {
  const shares = splitEqually(90000, ['a', 'b', 'c']).map((s) => s.share);
  assert.deepStrictEqual(shares, [30000, 30000, 30000]);
});

test('Rs 100.00 among 3 = 3334 + 3333 + 3333', () => {
  const shares = splitEqually(10000, ['a', 'b', 'c']).map((s) => s.share);
  assert.deepStrictEqual(shares, [3334, 3333, 3333]);
});

test('shares always add up to the exact total', () => {
  for (const amount of [100, 101, 9999, 10000000, 12345]) {
    for (const n of [2, 3, 4, 7]) {
      const ids = Array.from({ length: n }, (_, i) => 'u' + i);
      assert.strictEqual(sum(splitEqually(amount, ids).map((s) => s.share)), amount);
    }
  }
});

test('balances: payer is owed, others owe', () => {
  const expenses = [{ paidBy: 'a', amount: 9000, shares: splitEqually(9000, ['a', 'b', 'c']) }];
  const bal = calculateBalances(['a', 'b', 'c'], expenses);
  assert.deepStrictEqual(bal, { a: 6000, b: -3000, c: -3000 });
});

test('balances always add up to zero', () => {
  const expenses = [
    { paidBy: 'a', amount: 10000, shares: splitEqually(10000, ['a', 'b', 'c']) },
    { paidBy: 'b', amount: 5001, shares: splitEqually(5001, ['a', 'b', 'c']) },
  ];
  assert.strictEqual(sum(Object.values(calculateBalances(['a', 'b', 'c'], expenses))), 0);
});

test('a settlement updates balances', () => {
  const expenses = [{ paidBy: 'a', amount: 9000, shares: splitEqually(9000, ['a', 'b', 'c']) }];
  const bal = calculateBalances(['a', 'b', 'c'], expenses, [{ from: 'b', to: 'a', amount: 3000 }]);
  assert.deepStrictEqual(bal, { a: 3000, b: 0, c: -3000 });
});

test('suggestions settle everyone to zero', () => {
  const balances = { a: 7000, b: -2000, c: -5000 };
  const payments = suggestPayments(balances);
  assert.deepStrictEqual(payments, [
    { from: 'c', to: 'a', amount: 5000 },
    { from: 'b', to: 'a', amount: 2000 },
  ]);
});

test('no suggestions when everything is settled', () => {
  assert.deepStrictEqual(suggestPayments({ a: 0, b: 0 }), []);
});
