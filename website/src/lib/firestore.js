// Reads the public parts of the database on the server, so that the visitor's phone
// does not have to download Firebase just to see the menu. firestore.rules decide what is public.
import { chooseProject, PORTS } from '../../../customer-app/src/firebase/environments.js';

const address = () => {
  const { projectId, apiKey } = chooseProject(process.env.SHOP_DATABASE);
  const host = process.env.SHOP_DATABASE === 'local' ? `http://127.0.0.1:${PORTS.firestore}` : 'https://firestore.googleapis.com';
  return { base: `${host}/v1/projects/${projectId}/databases/(default)/documents`, apiKey };
};

// Firestore sends { stringValue: 'x' } instead of 'x'
const decode = (value) => {
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode);
  if ('integerValue' in value) return Number(value.integerValue);
  if ('nullValue' in value) return null;
  return Object.values(value)[0];
};
const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decode(value)]));

const toDoc = ({ name, fields, updateTime, createTime }) => ({ ...decodeFields(fields), id: name.split('/').pop(), updateTime, createTime });

const get = async (path, params, missing) => {
  const { base, apiKey } = address();
  const query = new URLSearchParams([...params, ['key', apiKey]]);
  const response = await fetch(`${base}/${path}?${query}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (response.status === 404 && missing !== undefined) return missing;
  if (!response.ok) throw Object.assign(new Error(`The database answered ${response.status} for ${path}`), { status: response.status });
  return response.json();
};

const mask = (name, fields) => fields.map((field) => [name, field]);

// `fields` keeps the answer small: photos are long texts inside the documents
export const listDocs = async (collection, fields) => {
  const docs = [];
  let pageToken = '';
  do {
    const page = await get(collection, [['pageSize', '300'], ...mask('mask.fieldPaths', fields), ...(pageToken ? [['pageToken', pageToken]] : [])]);
    docs.push(...(page.documents || []).map(toDoc));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return docs;
};

// Only the documents where `field` is `value`; the rules allow nothing else for some lists
export const listWhere = async (collection, field, value, fields) => {
  const { base, apiKey } = address();
  const structuredQuery = { from: [{ collectionId: collection }], select: { fields: fields.map((fieldPath) => ({ fieldPath })) }, where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { booleanValue: value } } }, limit: 2000 };
  const response = await fetch(`${base}:runQuery?key=${encodeURIComponent(apiKey)}`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10000), body: JSON.stringify({ structuredQuery }) });
  if (!response.ok) throw new Error(`The database answered ${response.status} for ${collection}`);
  return (await response.json()).filter((row) => row.document).map((row) => toDoc(row.document));
};

export const getDocument = async (path, fields) => {
  const found = await get(path, mask('mask.fieldPaths', fields), null);
  return found && toDoc(found);
};
