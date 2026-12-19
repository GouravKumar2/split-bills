// All the money maths lives here. Pure functions (no database), so they are
// easy to unit test. Every amount is an integer number of paise.

// Split `amount` among `memberIds` as equally as possible.
// Example: 10000 among 3 -> 3334, 3333, 3333 (adds up to exactly 10000).
function splitEqually(amount, memberIds) {
  const count = memberIds.length;
  const base = Math.floor(amount / count);   // everyone gets at least this
  const remainder = amount % count;          // leftover paise (0 .. count-1)

  // The first `remainder` people get 1 extra paise each.
  return memberIds.map((userId, index) => ({
    userId,
    share: base + (index < remainder ? 1 : 0),
  }));
}

// balance = what you paid - what you owe + settlements you made - settlements you received
// positive: others owe you. negative: you owe others.
// expenses:    [{ paidBy, amount, shares: [{ userId, share }] }]
// settlements: [{ from, to, amount }]
function calculateBalances(memberIds, expenses, settlements = []) {
  const balances = {};
  memberIds.forEach((id) => (balances[id] = 0));

  for (const exp of expenses) {
    balances[exp.paidBy] += exp.amount;
    for (const s of exp.shares) balances[s.userId] -= s.share;
  }
  for (const s of settlements) {
    balances[s.from] += s.amount; // paying someone reduces what you owe
    balances[s.to] -= s.amount;   // receiving reduces what others owe you
  }
  return balances;
}

// Turn balances into simple "X pays Y" suggestions.
// Greedy: repeatedly match the biggest debtor with the biggest creditor.
function suggestPayments(balances) {
  const debtors = [];
  const creditors = [];
  for (const [userId, bal] of Object.entries(balances)) {
    if (bal < 0) debtors.push({ userId, amount: -bal });
    if (bal > 0) creditors.push({ userId, amount: bal });
  }
  const byBiggest = (a, b) => b.amount - a.amount;
  debtors.sort(byBiggest);
  creditors.sort(byBiggest);

  const payments = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].amount, creditors[c].amount);
    payments.push({ from: debtors[d].userId, to: creditors[c].userId, amount });
    debtors[d].amount -= amount;
    creditors[c].amount -= amount;
    if (debtors[d].amount === 0) d++;
    if (creditors[c].amount === 0) c++;
  }
  return payments;
}

module.exports = { splitEqually, calculateBalances, suggestPayments };
