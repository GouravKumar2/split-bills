import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getUser } from '../api.js';
import { formatRupees, rupeesToPaise } from '../money.js';
import { Message } from '../components.jsx';

export default function Group() {
  const { id } = useParams();
  const me = getUser();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState(null);

  // "Add expense" form
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidBy, setPaidBy] = useState(me.id);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState(null);

  // "Settle up" buttons: remember which suggestion is being sent
  const [settlingKey, setSettlingKey] = useState(null);

  const loadGroup = useCallback(async () => {
    setGroup(await api('/groups/' + id));
  }, [id]);

  useEffect(() => {
    loadGroup()
      .catch((err) => setPageError(err.message))
      .finally(() => setLoading(false));
  }, [loadGroup]);

  if (loading) return <p>Loading...</p>;
  if (pageError) {
    return (
      <div className="card">
        <Message message={{ type: 'error', text: pageError }} />
        <Link to="/groups">Back to groups</Link>
      </div>
    );
  }

  // id -> name, so we can show names instead of ids
  const nameOf = (userId) => group.members.find((m) => m.id === userId)?.name || 'Unknown';

  async function handleAddExpense(e) {
    e.preventDefault();
    setMessage(null);

    // Quick check for a friendly message. The backend checks again.
    const amount = rupeesToPaise(amountText);
    if (amount === null) {
      setMessage({ type: 'error', text: 'Enter the amount in rupees, like 900 or 450.50' });
      return;
    }

    setAdding(true);
    try {
      await api('/groups/' + id + '/expenses', { method: 'POST', body: { description, amount, paidBy } });
      setDescription('');
      setAmountText('');
      setMessage({ type: 'success', text: 'Expense added!' });
      await loadGroup();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setAdding(false);
    }
  }

  async function handleSettle(payment) {
    const key = payment.from + payment.to;
    setSettlingKey(key);
    setMessage(null);
    try {
      await api('/groups/' + id + '/settlements', { method: 'POST', body: payment });
      setMessage({ type: 'success', text: 'Payment recorded!' });
      await loadGroup();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSettlingKey(null);
    }
  }

  return (
    <>
      <Link to="/groups">&larr; All groups</Link>
      <h2>{group.name}</h2>
      <Message message={message} />

      <div className="card">
        <h3>Balances</h3>
        <ul className="list">
          {group.members.map((m) => (
            <li key={m.id}>
              <span>{m.name}{m.id === me.id ? ' (you)' : ''}</span>
              <span className={m.balance > 0 ? 'positive' : m.balance < 0 ? 'negative' : ''}>
                {m.balance > 0 && 'gets back '}
                {m.balance < 0 && 'owes '}
                {formatRupees(Math.abs(m.balance))}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>Who pays whom</h3>
        {group.suggestions.length === 0 && <p className="hint">All settled up!</p>}
        <ul className="list">
          {group.suggestions.map((s) => (
            <li key={s.from + s.to}>
              <span>{nameOf(s.from)} pays {nameOf(s.to)} {formatRupees(s.amount)}</span>
              <button className="small" disabled={settlingKey !== null} onClick={() => handleSettle(s)}>
                {settlingKey === s.from + s.to ? 'Saving...' : 'Mark as paid'}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>Add expense</h3>
        <form onSubmit={handleAddExpense}>
          <label>Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Dinner" required />
          <label>Amount (₹)</label>
          <input value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="900" inputMode="decimal" required />
          <label>Paid by</label>
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <button type="submit" disabled={adding}>{adding ? 'Adding...' : 'Add expense'}</button>
        </form>
        <p className="hint">Split equally between all {group.members.length} members.</p>
      </div>

      <div className="card">
        <h3>Expenses</h3>
        {group.expenses.length === 0 && <p className="hint">No expenses yet.</p>}
        <ul className="list">
          {group.expenses.map((e) => (
            <li key={e.id}>
              <span>
                {e.description}
                <br />
                <span className="hint">paid by {nameOf(e.paidBy)} · {new Date(e.createdAt).toLocaleDateString()}</span>
              </span>
              <strong>{formatRupees(e.amount)}</strong>
            </li>
          ))}
        </ul>

        {group.settlements.length > 0 && (
          <>
            <h3>Payments made</h3>
            <ul className="list">
              {group.settlements.map((s) => (
                <li key={s.id}>
                  <span>{nameOf(s.from)} paid {nameOf(s.to)}</span>
                  <strong>{formatRupees(s.amount)}</strong>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
