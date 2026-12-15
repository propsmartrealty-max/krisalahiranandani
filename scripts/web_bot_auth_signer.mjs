#!/usr/bin/env node
/**
 * Web Bot Auth (IETF WebBotAuth / RFC 9421) Outbound Request Signer
 * Generates Signature-Agent, Signature-Input, and Signature headers
 * matching /.well-known/http-message-signatures-directory (kid: KwEO9XeKxxvofMaY).
 *
 * Usage:
 *   WBA_PRIVATE_KEY_JWK='{"kty":"OKP","crv":"Ed25519","x":"...","d":"..."}' \
 *     node scripts/web_bot_auth_signer.mjs https://example.com/resource
 */

import crypto from "node:crypto";

const SIGNATURE_AGENT = '"https://krisalahiranandanitownships.com"';
const KEY_ID = "KwEO9XeKxxvofMaY";

export function signWebBotAuthRequest(targetUrl, method = "GET", privateJwkJson = process.env.WBA_PRIVATE_KEY_JWK) {
  if (!privateJwkJson) {
    throw new Error("WBA_PRIVATE_KEY_JWK environment variable is required to sign outbound requests.");
  }
  const url = new URL(targetUrl);
  const now = Math.floor(Date.now() / 1000);
  const expires = now + 300;
  const nonce = crypto.randomBytes(16).toString("base64url");

  const sigParams = `("@authority" "@method" "@target-uri");created=${now};expires=${expires};keyid="${KEY_ID}";alg="ed25519";nonce="${nonce}";tag="web-bot-auth"`;
  const signatureBase = [
    `"@authority": ${url.host}`,
    `"@method": ${method.toUpperCase()}`,
    `"@target-uri": ${url.toString()}`,
    `"@signature-params": ${sigParams}`
  ].join("\n");

  const privJwk = typeof privateJwkJson === "string" ? JSON.parse(privateJwkJson) : privateJwkJson;
  const keyObj = crypto.createPrivateKey({ key: privJwk, format: "jwk" });
  const sig = crypto.sign(null, Buffer.from(signatureBase, "utf8"), keyObj).toString("base64");

  return {
    "Signature-Agent": SIGNATURE_AGENT,
    "Signature-Input": `sig1=${sigParams}`,
    "Signature": `sig1=:${sig}:`
  };
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv[2]) {
  const headers = signWebBotAuthRequest(process.argv[2], process.argv[3] || "GET");
  console.log(JSON.stringify(headers, null, 2));
}
