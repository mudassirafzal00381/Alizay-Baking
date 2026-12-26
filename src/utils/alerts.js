// Sound and browser notification for new orders. Browsers only allow both after a click,
// so the button in the header turns them on; the choice is remembered on this computer.
const STORAGE_KEY = 'orderAlerts';
let audio = null;

export const alertsAreOn = () => {
  try { return localStorage.getItem(STORAGE_KEY) === 'on'; } catch { return false; }
};

const unlockSound = () => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio ||= new Audio();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
};

export const setAlerts = async (on) => {
  try { localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off'); } catch { /* only for this visit */ }
  if (!on) return;
  unlockSound();
  playSound(); // so that the bakery hears what it sounds like
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
};

// After a reload the sound has to wait for the first click on the page
export const prepareAlerts = () => {
  const unlock = () => { if (alertsAreOn()) unlockSound(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  return () => window.removeEventListener('pointerdown', unlock);
};

export const playSound = () => {
  if (!audio) return;
  [0, 0.25, 0.5].forEach((delay, index) => {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime + delay;
    tone.frequency.value = [660, 880, 1100][index];
    volume.gain.setValueAtTime(0.3, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.25);
  });
};

export const notifyBrowser = (title, body, tag, onClick) => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, { body, tag });
    notification.onclick = () => { window.focus(); onClick(); notification.close(); };
  } catch (error) {
    console.warn('This browser cannot show notifications:', error); // Chrome on Android
  }
};
