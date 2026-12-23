import { cronJobs, makeFunctionReference } from "convex/server";
const crons = cronJobs();
crons.interval("event reminders", { minutes: 15 }, makeFunctionReference("notifications:sweep") as any, { cursor: null });
crons.interval("clean mobile sign-in codes", { minutes: 10 }, makeFunctionReference("mobileAuth:cleanup") as any, {});
crons.interval("linked event reminders", { minutes: 15 }, makeFunctionReference("eventReminders:sweep") as any, { cursor: null });
crons.interval("completed event wrapped", { minutes: 15 }, makeFunctionReference("wrapped:sweep") as any, { cursor: null });
export default crons;
