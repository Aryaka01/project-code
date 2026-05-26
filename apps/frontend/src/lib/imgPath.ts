/**
 * Prefix a public-folder image path with the configured basePath.
 * Only needed for raw <img> tags — Next.js <Image> and <Link> auto-handle basePath.
 *
 * When NEXT_PUBLIC_BASE_PATH is empty (current server): returns path unchanged.
 * When NEXT_PUBLIC_BASE_PATH is '/nmc' (Docker/client): prefixes with '/nmc'.
 */
export function imgPath(path: string): string {
  if (!path.startsWith('/')) return path;
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  if (base && path.startsWith(base)) return path;
  return `${base}${path}`;
}
