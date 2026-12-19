import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, saveLogin } from '../api.js';
import { Message } from '../components.jsx';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('amit@example.com');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const data = await api('/login', { method: 'POST', body: { email, password } });
      saveLogin(data.token, data.user);
      navigate('/groups');
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="logo big">₹</div>
        <h2>Welcome back</h2>
        <p className="hint center">Log in to split expenses with your friends.</p>
        <form onSubmit={handleSubmit}>
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="full" disabled={loading}>{loading ? 'Logging in...' : 'Login'}</button>
        </form>
        <Message message={message} />
        <p className="hint center">Demo users: amit@, riya@, karan@example.com<br />Password: password123</p>
      </div>
    </div>
  );
}