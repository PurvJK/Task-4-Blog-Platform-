export function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function createUniqueSlug(title) {
  const base = slugify(title || 'post');
  const suffix = Math.random().toString(36).slice(2, 7);

  return base ? `${base}-${suffix}` : suffix;
}
