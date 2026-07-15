import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        Ambiance UdeM
      </Link>
      <div className="navbar-actions">
        {user ? (
          <>
            <span className="navbar-email">{user.email}</span>
            <Link to="/compte" className="btn btn-secondary btn-sm">Mon compte</Link>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Déconnexion
            </button>
          </>
        ) : (
          <Link to="/connexion" className="btn btn-primary btn-sm">Connexion</Link>
        )}
      </div>
    </nav>
  );
}
