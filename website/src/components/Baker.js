import Image from 'next/image';
import Link from 'next/link';

// Who stands behind the shop: only what the owner has entered, and nothing at all without it
const Baker = ({ about, settings }) => {
  const picture = about.hasPhoto ? { photo: about.photo, alt: about.name ? `${about.name}, baker at ${settings.storeName}` : 'The baker' } : about.shopPhoto && { ...about.shopPhoto, alt: about.shopPhoto.alt || 'Our bakery' };
  const words = about.experience || about.story;
  if (!about.name && !words && !picture) return null;
  return (
    <section className={picture ? 'band baker' : 'band baker alone'}>
      {picture && <Image src={picture.photo} alt={picture.alt} width={800} height={800} sizes="(max-width: 800px) 100vw, 420px" />}
      <div>
        <h2>{about.name ? `${about.name} bakes your cake` : 'Who bakes your cake'}</h2>
        {words && <p className="few">{words}</p>}
        {settings.foodLicence && <p>Food licence {settings.foodLicence}</p>}
        <Link className="second" href="/about">About us</Link>
      </div>
    </section>
  );
};
export default Baker;
