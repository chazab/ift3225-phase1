import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Navbar from './components/UI/Navbar';
import MapView from './components/Map/MapView';
import LocationDetail from './components/Location/LocationDetail';
import AuthPage from './components/Auth/AuthPage';
import AccountPage from './components/Account/AccountPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<MapView />} />
            <Route path="/lieux/:name" element={<LocationDetail />} />
            <Route path="/connexion" element={<AuthPage />} />
            <Route path="/compte" element={<AccountPage />} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}
