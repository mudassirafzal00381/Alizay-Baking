// Which database the website uses. The same rule as the admin panel (vite.config.js):
// only a real build uses the real bakery, and Vercel's preview pages use staging.
// Netlify shows the sample (netlify.toml): the real bakery only when DATABASE says so.
export const pickDatabase = (command, env = process.env) => {
  if (env.DATABASE) return env.DATABASE;
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') return 'staging';
  if (env.NETLIFY) return 'staging';
  return command === 'build' ? 'production' : 'local';
};
