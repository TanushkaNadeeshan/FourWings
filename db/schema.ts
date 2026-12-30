import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const admins = sqliteTable("admins", {
 email: text("email").primaryKey(), role: text("role").notNull(), userId: text("user_id"), createdAt: integer("created_at").notNull()
});
export const sites = sqliteTable("sites", {
 id: text("id").primaryKey(), name: text("name").notNull(), address: text("address").notNull(), token: text("token").notNull().unique(), active: integer("active").notNull().default(1), createdAt: integer("created_at").notNull()
});
export const locations = sqliteTable("locations", {
 id: text("id").primaryKey(), siteId: text("site_id").notNull().references(()=>sites.id), name: text("name").notNull(), token: text("token").notNull().unique(), active: integer("active").notNull().default(1), createdAt: integer("created_at").notNull()
});
export const submissions = sqliteTable("submissions", {
 id: text("id").primaryKey(), siteId: text("site_id").notNull().references(()=>sites.id), locationId: text("location_id").notNull().references(()=>locations.id), siteName: text("site_name").notNull(), locationName: text("location_name").notNull(), cleaner: text("cleaner").notNull(), notes: text("notes").notNull(), createdAt: integer("created_at").notNull()
});
export const photos = sqliteTable("photos", {
 id: text("id").primaryKey(), submissionId: text("submission_id").notNull().references(()=>submissions.id), key: text("key").notNull(), mime: text("mime").notNull(), size: integer("size").notNull(), filename: text("filename").notNull()
});

// Independent credentials for the local Four Wings application.
export const localAccounts = sqliteTable("local_accounts", {
 id: text("id").primaryKey(), email: text("email").notNull().unique(), name: text("name").notNull(), role: text("role").notNull(), passwordHash: text("password_hash").notNull(), createdAt: integer("created_at").notNull()
});
export const localSessions = sqliteTable("local_sessions", {
 tokenHash: text("token_hash").primaryKey(), accountId: text("account_id").notNull().references(()=>localAccounts.id,{onDelete:"cascade"}), expiresAt: integer("expires_at").notNull()
});
export const localLoginAttempts = sqliteTable("local_login_attempts", {
 email: text("email").primaryKey(), attempts: integer("attempts").notNull(), windowStart: integer("window_start").notNull()
});
