import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import SubscriptionModal from './SubscriptionModal';

export default function PlanRequiredModal() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    localStorage.removeItem('ee_token');
    localStorage.removeItem('ee_user');
    localStorage.removeItem('ee_provider_token');
    localStorage.removeItem('ee_provider_refresh_token');
    localStorage.removeItem('assistant_messages');
    await supabase.auth.signOut();
    navigate('/landing', { replace: true });
  };

  return <SubscriptionModal onClose={handleLogout} isFullScreen />;
}
