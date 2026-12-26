// The same for every file with rules tests: people, and short ways to say who may do what.
import { afterAll, beforeAll, beforeEach, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs } from 'firebase/firestore';
import { createEnvironment, databasesFor, PEOPLE, resetData } from './helpers.js';

export const NAMES = { customer: 'Sara', other: 'Ali', blocked: 'Bad', staff: 'Sam', blockedStaff: 'Old staff', owner: 'Olivia', admin: 'Older owner' };
export const TEAM = ['staff', 'owner', 'admin'];
export const OWNERS = ['owner', 'admin'];

// Every file has its own project, so that the files can run at the same time
export const setUp = (project) => {
  const shared = { as: {} };
  beforeAll(async () => {
    shared.env = await createEnvironment({ project });
    Object.assign(shared.as, databasesFor(shared.env));
  });
  beforeEach(() => resetData(shared.env));
  afterAll(() => shared.env.cleanup());

  const { as } = shared;
  return {
    as,
    shared,
    // Tries the same action as every kind of person; only `allowed` may succeed
    onlyFor: (what, allowed, action) => {
      it.each(PEOPLE)(`${what}: %s`, async (person) => {
        const attempt = action(as[person], person);
        await (allowed.includes(person) ? assertSucceeds(attempt) : assertFails(attempt));
      });
    },
    allowed: (name, action) => it(name, () => assertSucceeds(action())),
    refused: (name, action) => it(`refused: ${name}`, () => assertFails(action())),
    at: (person, path) => doc(as[person], path),
    all: (db, name) => getDocs(collection(db, name)),
  };
};
