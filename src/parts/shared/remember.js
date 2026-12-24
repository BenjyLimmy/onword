// A cache that is filled when it is asked.

export const remember = (cache, key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
