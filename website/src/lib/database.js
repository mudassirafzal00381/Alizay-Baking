// Which database the website uses. The same rule as the admin panel (vite.config.js):
// only a real build uses the real bakery, and Vercel's preview pages use staging.
export const pickDatabase = (command, env = process.env) => {
  if (env.DATABASE) return env.DATABASE;
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') return 'staging';
  return command === 'build' ? 'production' : 'local';
};
