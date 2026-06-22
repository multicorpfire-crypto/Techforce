/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activityFeed from "../activityFeed.js";
import type * as admin from "../admin.js";
import type * as ai from "../ai.js";
import type * as apiKeys from "../apiKeys.js";
import type * as apiKeysNode from "../apiKeysNode.js";
import type * as appointments from "../appointments.js";
import type * as auditLog from "../auditLog.js";
import type * as catalog from "../catalog.js";
import type * as customers from "../customers.js";
import type * as dashboard from "../dashboard.js";
import type * as directMessages from "../directMessages.js";
import type * as employees from "../employees.js";
import type * as equipment from "../equipment.js";
import type * as estimates from "../estimates.js";
import type * as http from "../http.js";
import type * as inventory from "../inventory.js";
import type * as invoices from "../invoices.js";
import type * as jobDocuments from "../jobDocuments.js";
import type * as jobStatuses from "../jobStatuses.js";
import type * as jobs from "../jobs.js";
import type * as openJobs from "../openJobs.js";
import type * as organizations from "../organizations.js";
import type * as organizationsNode from "../organizationsNode.js";
import type * as parentAccounts from "../parentAccounts.js";
import type * as profitPulse from "../profitPulse.js";
import type * as recurringSchedules from "../recurringSchedules.js";
import type * as reportSchedules from "../reportSchedules.js";
import type * as serviceRequests from "../serviceRequests.js";
import type * as serviceTypes from "../serviceTypes.js";
import type * as siteSettings from "../siteSettings.js";
import type * as tasks from "../tasks.js";
import type * as timeEntries from "../timeEntries.js";
import type * as timeoff from "../timeoff.js";
import type * as users from "../users.js";
import type * as usersNode from "../usersNode.js";
import type * as vans from "../vans.js";
import type * as webhooks from "../webhooks.js";
import type * as webhooksNode from "../webhooksNode.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activityFeed: typeof activityFeed;
  admin: typeof admin;
  ai: typeof ai;
  apiKeys: typeof apiKeys;
  apiKeysNode: typeof apiKeysNode;
  appointments: typeof appointments;
  auditLog: typeof auditLog;
  catalog: typeof catalog;
  customers: typeof customers;
  dashboard: typeof dashboard;
  directMessages: typeof directMessages;
  employees: typeof employees;
  equipment: typeof equipment;
  estimates: typeof estimates;
  http: typeof http;
  inventory: typeof inventory;
  invoices: typeof invoices;
  jobDocuments: typeof jobDocuments;
  jobStatuses: typeof jobStatuses;
  jobs: typeof jobs;
  openJobs: typeof openJobs;
  organizations: typeof organizations;
  organizationsNode: typeof organizationsNode;
  parentAccounts: typeof parentAccounts;
  profitPulse: typeof profitPulse;
  recurringSchedules: typeof recurringSchedules;
  reportSchedules: typeof reportSchedules;
  serviceRequests: typeof serviceRequests;
  serviceTypes: typeof serviceTypes;
  siteSettings: typeof siteSettings;
  tasks: typeof tasks;
  timeEntries: typeof timeEntries;
  timeoff: typeof timeoff;
  users: typeof users;
  usersNode: typeof usersNode;
  vans: typeof vans;
  webhooks: typeof webhooks;
  webhooksNode: typeof webhooksNode;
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
