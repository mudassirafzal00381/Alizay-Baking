// "<" is escaped, so that a product name can never end the script and start another one
const Facts = ({ data }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
export default Facts;
