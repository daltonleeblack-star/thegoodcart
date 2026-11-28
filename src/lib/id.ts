import { randomBytes } from "node:crypto";
/** Short, URL-safe id used as the affiliate sub-id so commissions can be matched back to clicks. */
export const createId = () => `c${Date.now().toString(36)}${randomBytes(6).toString("hex")}`;
