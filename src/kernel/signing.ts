const keys = new Map<string, Promise<CryptoKey>>();
const encoder = new TextEncoder();

function keyOf(secret: string): Promise<CryptoKey> {
  if (!secret || secret.length < 32) throw new Error("A signing key needs at least 32 characters");
  let key = keys.get(secret);
  if (!key) keys.set(secret, (key = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"])));
  return key;
}
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const decode = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

export async function mac(secret: string, text: string): Promise<string> {
  return encode(new Uint8Array(await crypto.subtle.sign("HMAC", await keyOf(secret), encoder.encode(text))));
}

/** A readable value with a signature. It proves origin; it hides nothing. */
export async function seal(secret: string, value: unknown): Promise<string> {
  const body = encode(encoder.encode(JSON.stringify(value)));
  return `${body}.${await mac(secret, body)}`;
}
/** The sealed value, or undefined when anything about it is wrong. */
export async function unseal(secret: string, sealed: string): Promise<unknown> {
  const key = await keyOf(secret);
  try {
    const [body, signature, ...rest] = sealed.split(".");
    if (!body || !signature || rest.length) return undefined;
    if (!(await crypto.subtle.verify("HMAC", key, decode(signature), encoder.encode(body)))) return undefined;
    return JSON.parse(new TextDecoder().decode(decode(body)));
  } catch {
    return undefined;
  }
}
