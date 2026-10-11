import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const auditJobs=sqliteTable('website_audit_jobs',{
 id:text('id').primaryKey(), ownerHash:text('owner_hash').notNull(), target:text('target').notNull(),
 status:text('status').notNull(), stateJson:text('state_json').notNull(), resultJson:text('result_json'),
 createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(), expiresAt:integer('expires_at').notNull(), leaseUntil:integer('lease_until').notNull().default(0),leaseToken:text('lease_token').notNull().default('')
},t=>[index('website_audit_jobs_expiry').on(t.expiresAt),index('website_audit_jobs_owner').on(t.ownerHash,t.createdAt),index('website_audit_jobs_lease').on(t.leaseUntil)]);
export const auditCache=sqliteTable('website_audit_cache',{
 key:text('key').primaryKey(), resultJson:text('result_json').notNull(), expiresAt:integer('expires_at').notNull()
},t=>[index('website_audit_cache_expiry').on(t.expiresAt)]);
export const auditBudgets=sqliteTable('website_audit_budgets',{
 key:text('key').primaryKey(), count:integer('count').notNull().default(0), expiresAt:integer('expires_at').notNull()
},t=>[index('website_audit_budgets_expiry').on(t.expiresAt)]);
