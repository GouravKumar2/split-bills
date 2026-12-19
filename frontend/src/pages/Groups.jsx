import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getUser } from '../api.js';
import { Message } from '../components.jsx';

export default function Groups() {
  const me = getUser();
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingList, setLoadingList] = useState(true);

  const [name, setName] = useState('');
  const [selected, setSelected] = useState([]); // ids of other members ticked in the form
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  async function loadGroups() {
    setGroups(await api('/groups'));
  }

  // Runs once when the page opens: load my groups and the list of users
  useEffect(() => {
    async function load() {
      try {
        const [, allUsers] = await Promise.all([loadGroups(), api('/users')]);
        setUsers(allUsers);
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      } finally {
        setLoadingList(false);
      }
    }
    load();
  }, []);

  function toggleMember(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api('/groups', { method: 'POST', body: { name, memberIds: selected } });
      setName('');
      setSelected([]);
      setMessage({ type: 'success', text: 'Group created!' });
      await loadGroups();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="card">
        <h2>My groups</h2>
        {loadingList && <p>Loading...</p>}
        {!loadingList && groups.length === 0 && <p className="hint">No groups yet. Create one below.</p>}
        <ul className="list">
          {groups.map((g) => (
            <li key={g.id}>
              <Link to={'/groups/' + g.id}>{g.name}</Link>
              <span className="hint">{g.member_count} members</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2>Create group</h2>
        <form onSubmit={handleCreate}>
          <label>Group name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Goa Trip" required />

          <label>Members (you are always included)</label>
          {users.filter((u) => u.id !== me.id).map((u) => (
            <label key={u.id} className="check">
              <input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggleMember(u.id)} />
              {u.name}
            </label>
          ))}

          <button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create group'}</button>
        </form>
        <Message message={message} />
      </div>
    </>
  );
}
