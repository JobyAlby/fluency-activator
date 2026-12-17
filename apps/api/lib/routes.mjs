import { WILL_LEVEL_ONE } from "./curriculum.mjs";
import { db } from "./db.mjs";
import { createHandlers } from "./handlers.mjs";

export const routes = createHandlers(() => db.pattern.findMany({
  where: WILL_LEVEL_ONE,
  orderBy: { position: "asc" },
}));
