// Proves to the official MCP Registry that usepickly.com publishes the
// com.usepickly/* servers (see server.json). Only the public key is here; the
// private one, needed to publish, stays with the maintainer.
const PROOF = "v=MCPv1; k=ed25519; p=Ep4iLi0blAsm7lbtuSyNZdkqwrmcCbDTEqynPSmDCoM=";

export function GET() {
  return new Response(PROOF, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
