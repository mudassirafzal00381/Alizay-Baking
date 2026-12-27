'use client';
// Landmark and a pin on Google Maps, so that the rider finds the house
import { useState } from 'react';
import Field from './Field';

export const MAP_PROBLEM = 'This is not a Google Maps link. In Google Maps open your place, tap Share and copy the link.';

const PlaceFields = ({ landmark, mapLink, onLandmark, onMapLink, problem }) => {
  const [answer, setAnswer] = useState('');
  // Asked only after a tap on the button; the browser asks the customer again
  const locate = () => {
    if (!navigator.geolocation) { setAnswer('This browser cannot tell your place.'); return; }
    setAnswer('Looking for your place...');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      onMapLink(`https://www.google.com/maps?q=${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`);
      setAnswer(coords.accuracy > 200 ? 'Added, but it is not exact. Please open the link and check it.' : 'Your place is added.');
    }, () => setAnswer('We could not get your place. You can paste a link, or leave it empty.'), { enableHighAccuracy: true, timeout: 15000 });
  };
  return (
    <>
      <Field label="Landmark (optional)" maxLength={150} placeholder="Opposite the school" value={landmark} onChange={(event) => onLandmark(event.target.value)} />
      <Field label="Google Maps link (optional)" inputMode="url" autoComplete="off" maxLength={1000} placeholder="https://maps.app.goo.gl/..." value={mapLink} onChange={(event) => { onMapLink(event.target.value); setAnswer(''); }} problem={problem} />
      <div className="actions"><button className="second" type="button" onClick={locate}>Use the place where I am now</button>{mapLink.startsWith('https://') && !problem && <a href={mapLink} target="_blank" rel="noopener noreferrer">Check it on the map</a>}</div>
      <p className="help" role="status">{answer}</p>
    </>
  );
};
export default PlaceFields;
