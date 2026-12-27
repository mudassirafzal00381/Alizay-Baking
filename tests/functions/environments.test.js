// Test copies must never reach the real bakery by accident
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import * as panel from '../../src/firebase/environments.js';
import * as app from '../../customer-app/src/firebase/environments.js';
import { pickDatabase } from '../../vite.config.js';

const REAL = 'alizay-baking';
const json = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));

describe('which database is used', () => {
  it('the admin panel and the app know the same projects', () => {
    expect(app.PROJECTS).toEqual(panel.PROJECTS);
    expect(app.PORTS).toEqual(panel.PORTS);
    const { auth, firestore, functions } = json('firebase.json').emulators;
    expect({ auth: auth.port, firestore: firestore.port, functions: functions.port }).toEqual(panel.PORTS);
  });

  it('every function runs where the app, the website and the panel look for it', () => {
    vi.stubEnv('GCLOUD_PROJECT', 'demo-alizay-baking');
    const api = createRequire(import.meta.url)('../../functions/index.js');
    expect(app.FUNCTIONS_REGION).toBe(panel.FUNCTIONS_REGION);
    for (const [name, { __endpoint }] of Object.entries(api)) expect([name, __endpoint?.region]).toEqual([name, [panel.FUNCTIONS_REGION]]);
    vi.unstubAllEnvs();
  });

  it('staging is ready and is its own project in every value', () => {
    const { production } = panel.PROJECTS;
    const staging = panel.chooseProject('staging');
    expect(staging.projectId).toBe(json('.firebaserc').projects.staging);
    for (const key of Object.keys(staging)) expect([key, staging[key]]).not.toEqual([key, production[key]]);
  });

  it('only "production" is the real bakery', () => {
    expect(panel.chooseProject('production').projectId).toBe(REAL);
    expect(panel.chooseProject('local').projectId).toMatch(/^demo-/);
    expect(panel.PROJECTS.staging?.projectId).not.toBe(REAL);
  });

  it.each([undefined, '', 'Production', 'live', 'toString'])('stops for the unknown name %s', (name) => {
    expect(() => panel.chooseProject(name)).toThrow(/Unknown database/);
  });

  it.each([['admin panel', panel], ['app', app]])('%s: stops when staging is missing or is the real project', (_, { PROJECTS, chooseProject }) => {
    const before = PROJECTS.staging;
    try {
      PROJECTS.staging = null;
      expect(() => chooseProject('staging')).toThrow(/not set up/);
      PROJECTS.staging = { ...PROJECTS.production };
      expect(() => chooseProject('staging')).toThrow(/real bakery/);
    } finally {
      PROJECTS.staging = before;
    }
  });

  it('only a real build of the admin panel uses the real bakery', () => {
    expect(pickDatabase('serve', {})).toBe('local');
    expect(pickDatabase('build', {})).toBe('production');
    expect(pickDatabase('build', { VERCEL_ENV: 'production' })).toBe('production');
    expect(pickDatabase('build', { VERCEL_ENV: 'preview' })).toBe('staging');
    expect(pickDatabase('serve', { DATABASE: 'staging' })).toBe('staging');
  });

  it('only the store build of the app uses the real bakery', () => {
    const { build } = json('customer-app/eas.json');
    expect(Object.fromEntries(Object.entries(build).map(([name, b]) => [name, b.env.EXPO_PUBLIC_DATABASE])))
      .toEqual({ development: 'staging', preview: 'staging', production: 'production' });
  });

  // read only, never run: these scripts would change the live menu
  it.each(['categories', 'products', 'reviews'])('the old script seed_%s.js stops on its first line', (name) => {
    const read = (file) => readFileSync(new URL(`../../customer-app/${file}`, import.meta.url), 'utf8');
    expect(read(`seed_${name}.js`)).toMatch(/^require\('\.\/seed_guard'\)/);
    expect(read('seed_guard.js')).toMatch(/^process\.exit\(1\);/m);
  });
});
