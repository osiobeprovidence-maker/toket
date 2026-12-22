/// <reference types="vite/client" />
import { makeFunctionReference } from "convex/server";
import { convex } from "../convex/client";
import { auth } from "../firebase/config";
import type { Ticket } from "../types/ticket";

const ref = (name: string) => makeFunctionReference<"mutation">(name);
export const walletListRef = makeFunctionReference<"query">("wallet:list");
const existsRef = makeFunctionReference<"query">("wallet:exists");

function requireUser(subject: string) {
  if (auth.currentUser?.uid !== subject) throw new Error("Please sign in again.");
}

export async function saveCloudTicket(subject: string, ticket: Ticket, importing = false) {
  requireUser(subject);
  if (importing && await convex.query(existsRef, { subject, ticketId: ticket.id })) return;
  let storageId = ticket.originalFile?.storageId;
  let source = ticket.originalFile?.dataUrl;
  if (storageId && source?.startsWith("blob:")) source = undefined;
  let originalFile = ticket.originalFile;
  if (!source && !originalFile && ticket.coverImageUrl?.startsWith("data:")) {
    source = ticket.coverImageUrl;
    const blob = await (await fetch(source)).blob();
    originalFile = { id: ticket.id, name: "ticket-image", mimeType: blob.type, size: blob.size };
  }
  if (source) {
    const response = await fetch(source);
    if (!response.ok) throw new Error("Could not read the ticket file.");
    const blob = await response.blob();
    const type = blob.type === "image/jpg" ? "image/jpeg" : blob.type;
    const uploadUrl = await convex.mutation(ref("wallet:uploadUrl"), { subject }) as string;
    const uploaded = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": type }, body: blob });
    if (!uploaded.ok) throw new Error("Could not upload the ticket file.");
    storageId = (await uploaded.json()).storageId as string;
  }
  requireUser(subject);
  const details: Ticket = {
    ...ticket,
    coverImageUrl: ticket.coverImageUrl?.startsWith("/") ? ticket.coverImageUrl : undefined,
    originalFile: originalFile ? {
      id: originalFile.id, name: originalFile.name, mimeType: originalFile.mimeType, size: originalFile.size,
    } : undefined,
  };
  await convex.mutation(ref("wallet:save"), {
    subject, details, importing, ...(storageId ? { storageId } : {}),
  });
}

export async function removeCloudTicket(subject: string, ticketId: string) {
  requireUser(subject);
  await convex.mutation(ref("wallet:remove"), { subject, ticketId });
}

export async function getCloudTicketFile(subject: string, storageId: string, signal: AbortSignal): Promise<Blob> {
  requireUser(subject);
  const token = await auth.currentUser!.getIdToken();
  const site = import.meta.env.PROD
    ? import.meta.env.VITE_CONVEX_SITE_URL || "https://fantastic-labrador-205.eu-west-1.convex.site"
    : import.meta.env.VITE_CONVEX_SITE_URL || "https://kindhearted-setter-792.eu-west-1.convex.site";
  const response = await fetch(site + "/wallet-file?id=" + encodeURIComponent(storageId), {
    headers: { Authorization: "Bearer " + token }, signal,
  });
  if (!response.ok) throw new Error("Could not open the ticket file.");
  return await response.blob();
}

export function migrationKey(subject: string) {
  return "tocket_cloud_wallet_imported_v1_" + subject;
}
