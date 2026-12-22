import { ConvexReactClient } from "convex/react";

const convexUrl =
  import.meta.env.PROD
    ? (import.meta.env.VITE_EVENT_EXPERIENCE === "true" && import.meta.env.VITE_CONVEX_URL) || "https://fantastic-labrador-205.eu-west-1.convex.cloud"
    : import.meta.env.VITE_CONVEX_URL || "https://kindhearted-setter-792.eu-west-1.convex.cloud/";

export const convex = new ConvexReactClient(convexUrl);

