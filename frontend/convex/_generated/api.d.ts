/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activityCentre from "../activityCentre.js";
import type * as admin from "../admin.js";
import type * as adminPolicy from "../adminPolicy.js";
import type * as avatars from "../avatars.js";
import type * as challengeCatalog from "../challengeCatalog.js";
import type * as chatPolicy from "../chatPolicy.js";
import type * as chats from "../chats.js";
import type * as circles from "../circles.js";
import type * as contacts from "../contacts.js";
import type * as crons from "../crons.js";
import type * as eventClock from "../eventClock.js";
import type * as eventExperience from "../eventExperience.js";
import type * as eventFanout from "../eventFanout.js";
import type * as eventMedia from "../eventMedia.js";
import type * as eventNotice from "../eventNotice.js";
import type * as eventReminders from "../eventReminders.js";
import type * as eventSocial from "../eventSocial.js";
import type * as groupConversation from "../groupConversation.js";
import type * as http from "../http.js";
import type * as mobileAuth from "../mobileAuth.js";
import type * as mobileExchange from "../mobileExchange.js";
import type * as notifications from "../notifications.js";
import type * as playBeta from "../playBeta.js";
import type * as push from "../push.js";
import type * as sharedExperience from "../sharedExperience.js";
import type * as sharedMediaEdits from "../sharedMediaEdits.js";
import type * as tickets from "../tickets.js";
import type * as wallet from "../wallet.js";
import type * as wrapped from "../wrapped.js";
import type * as wrappedRules from "../wrappedRules.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activityCentre: typeof activityCentre;
  admin: typeof admin;
  adminPolicy: typeof adminPolicy;
  avatars: typeof avatars;
  challengeCatalog: typeof challengeCatalog;
  chatPolicy: typeof chatPolicy;
  chats: typeof chats;
  circles: typeof circles;
  contacts: typeof contacts;
  crons: typeof crons;
  eventClock: typeof eventClock;
  eventExperience: typeof eventExperience;
  eventFanout: typeof eventFanout;
  eventMedia: typeof eventMedia;
  eventNotice: typeof eventNotice;
  eventReminders: typeof eventReminders;
  eventSocial: typeof eventSocial;
  groupConversation: typeof groupConversation;
  http: typeof http;
  mobileAuth: typeof mobileAuth;
  mobileExchange: typeof mobileExchange;
  notifications: typeof notifications;
  playBeta: typeof playBeta;
  push: typeof push;
  sharedExperience: typeof sharedExperience;
  sharedMediaEdits: typeof sharedMediaEdits;
  tickets: typeof tickets;
  wallet: typeof wallet;
  wrapped: typeof wrapped;
  wrappedRules: typeof wrappedRules;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
