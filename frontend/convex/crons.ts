import { cronJobs, makeFunctionReference } from "convex/server";
const crons = cronJobs();
crons.interval("event reminders", { minutes: 15 }, makeFunctionReference("notifications:sweep") as any, { cursor: null });
export default crons;
