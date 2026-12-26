import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { alertsAreOn, setAlerts } from '../utils/alerts';

// Turns the sound and the browser notification for new orders on or off
const AlertButton = () => {
  const [on, setOn] = useState(alertsAreOn);
  const toggle = async () => {
    setOn(!on);
    await setAlerts(!on);
    if (!on && 'Notification' in window && Notification.permission === 'denied') {
      alert('The sound is on. This browser blocks notifications: allow them for this website in the browser settings.');
    }
  };
  const label = on ? 'Turn off sound and notifications for new orders' : 'Turn on sound and notifications for new orders';
  return (
    <button type="button" className="notification-btn" aria-label={label} title={label} aria-pressed={on} onClick={toggle}>
      {on ? <Volume2 size={20} color="#15803d" /> : <VolumeX size={20} />}
    </button>
  );
};

export default AlertButton;
