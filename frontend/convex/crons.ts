import { cronJobs, makeFunctionReference } from "convex/server";
const crons = cronJobs();
crons.interval("event reminders", { minutes: 15 }, makeFunctionReference("notifications:sweep") as any, { cursor: null });
crons.interval("clean mobile sign-in codes", { minutes: 10 }, makeFunctionReference("mobileAuth:cleanup") as any, {});
export default crons;
