// All pages use this one fetch helper so errors look the same.
export async function api(path, options) {
  const r = await fetch(`/api${path}`, options);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Request failed");
  return data;
}
