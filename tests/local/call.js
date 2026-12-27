// Calls a function in the emulator over the network, like a phone or a browser does
import { FUNCTIONS_REGION, PORTS, PROJECTS } from '../../src/firebase/environments.js';

const { projectId } = PROJECTS.local;
export const signIn = async (email, password) => (await (await fetch(`http://127.0.0.1:${PORTS.auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
})).json()).idToken;

// The emulator reads App Check tokens without checking the signature; the real server checks it
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const appCheckToken = (appId) => `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: appId, aud: [`projects/${projectId}`] })}.${part('x')}`;

export const callFunction = async (name, data, { token, appId } = {}) => (await fetch(`http://127.0.0.1:${PORTS.functions}/${projectId}/${FUNCTIONS_REGION}/${name}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(appId ? { 'X-Firebase-AppCheck': appCheckToken(appId) } : {}) },
  body: JSON.stringify({ data }),
})).json();
