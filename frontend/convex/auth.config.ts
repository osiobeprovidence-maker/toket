import type { AuthConfig } from "convex/server";

export default {
  providers: [{
    type: "customJwt",
    issuer: "https://securetoken.google.com/usetocket",
    applicationID: "usetocket",
    jwks: "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    algorithm: "RS256",
  }],
} satisfies AuthConfig;