// A page of text: [title, paragraph or list of points, ...]
const Words = ({ title, updated, parts, children }) => (
  <article className="band narrow words-page">
    <h1>{title}</h1>
    {updated && <p className="help">Last updated: {updated}</p>}
    {children}
    {parts.map(([name, ...texts]) => (
      <section key={name}>
        <h2>{name}</h2>
        {texts.map((text, index) => (Array.isArray(text) ? <ul key={index}>{text.map((point) => <li key={point}>{point}</li>)}</ul> : <p key={index}>{text}</p>))}
      </section>
    ))}
  </article>
);
export default Words;
