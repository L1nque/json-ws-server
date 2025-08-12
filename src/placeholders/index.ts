import { now } from "./now";
import { uuid } from "./uuid";

export const placeholders: Record<string, () => string> = {
  now,
  uuid,
};