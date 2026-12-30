import Image from 'next/image';
import { socialLinks } from '../lib/contact';
import { longDay } from '../lib/format';

// What customers have written, only approved and only real ones (getVoices). Without any there is
// no section. `short`: at most three lines each, the whole text is on "About us".
const Voices = ({ voices, settings, most = 3, short = false, title = 'What customers say' }) => {
  if (voices.length === 0) return null;
  const more = socialLinks(settings).filter(([name]) => name !== 'Facebook');
  return (
    <section className="band voices">
      <h2>{title}</h2>
      <ul className={short ? 'short-words' : undefined}>
        {voices.slice(0, most).map((voice) => (
          <li key={voice.id} className={voice.photo ? 'with-photo' : undefined}>
            {voice.photo && <Image src={voice.photo} alt={`Photo from ${voice.name}`} width={400} height={400} sizes="(max-width: 800px) 100vw, 260px" />}
            <blockquote>{voice.comment}</blockquote>
            <p><b>{voice.name}</b>{voice.occasion && `, ${voice.occasion}`}{voice.rating > 0 && `, ${voice.rating} out of 5`}
              <small>{voice.link ? <a href={voice.link} target="_blank" rel="noopener noreferrer">{voice.source}</a> : voice.source === 'In person' ? 'Told us in person' : `Written ${voice.source === 'our app' ? 'in' : 'on'} ${voice.source}`}{longDay(voice.day) && `, ${longDay(voice.day)}`}</small>
            </p>
          </li>
        ))}
      </ul>
      {more.length > 0 && <p className="elsewhere-links">See more on {more.map(([name, link], index) => <span key={name}>{index > 0 && (index === more.length - 1 ? ' and ' : ', ')}<a href={link} target="_blank" rel="noopener">{name}</a></span>)}</p>}
    </section>
  );
};
export default Voices;
