import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  json,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const emails = pgTable("emails", {
  id: serial("id").primaryKey(),
  outlookId: text("outlook_id").unique(),
  sender: text("sender").notNull(),
  senderEmail: text("sender_email").notNull(),
  subject: text("subject").notNull(),
  body: text("body"),
  category: text("category"),
  summary: text("summary"),
  urgency: text("urgency"),
  sentiment: text("sentiment"),
  actionItems: json("action_items").$type<string[]>(),
  department: text("department"),
  isProcessed: boolean("is_processed").default(false).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const insertEmailSchema = createInsertSchema(emails).omit({
  id: true,
  createdAt: true,
});

export type Email = typeof emails.$inferSelect;
export type InsertEmail = z.infer<typeof insertEmailSchema>;
