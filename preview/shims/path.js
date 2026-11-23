export const join = (...p) => p.join('/'); export const dirname = (p) => p.split('/').slice(0, -1).join('/'); export const resolve = join;
export default { join, dirname, resolve };
