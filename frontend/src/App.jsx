import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { getToken, getUser, clearLogin } from './api.js';
import Login from './pages/Login.jsx';
import Groups from './pages/Groups.jsx';
import Group from './pages/Group.jsx';

// Only lets logged-in users see the page, otherwise redirects to /login
function Protected({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const navigate = useNavigate();
  const user = getUser();

  function logout() {
    clearLogin();
    navigate('/login');
  }

  return (
    <>
      <header className="topbar">
        <Link to="/groups" className="brand">Split Bills</Link>
        {getToken() && (
          <div>
            <span className="who">{user?.name}</span>
            <button className="small secondary" onClick={logout}>Logout</button>
          </div>
        )}
      </header>

      <main className="container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/groups" element={<Protected><Groups /></Protected>} />
          <Route path="/groups/:id" element={<Protected><Group /></Protected>} />
          <Route path="*" element={<Navigate to="/groups" replace />} />
        </Routes>
      </main>
    </>
  );
}
