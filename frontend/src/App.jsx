import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { getToken, getUser, clearLogin } from './api.js';
import { Avatar } from './components.jsx';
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
        <div className="topbar-inner">
          <Link to="/groups" className="brand">
            <span className="logo">₹</span> Split Bills
          </Link>
          {getToken() && (
            <div className="topbar-right">
              <Avatar name={user?.name} size={32} />
              <span className="who">{user?.name}</span>
              <button className="small ghost" onClick={logout}>Logout</button>
            </div>
          )}
        </div>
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