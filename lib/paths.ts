// /lib/paths.ts
export function slugifyFilename(name: string) {
  // keep extension, normalize basename
  const dot = name.lastIndexOf(".");
  const base = dot >= 0 ? name.slice(0, dot) : name;
  const ext = dot >= 0 ? name.slice(dot) : "";
  return base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + ext.toLowerCase();
}
