import { serial, text, pgTable, timestamp, numeric, integer, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['customer', 'service_provider', 'admin']);
export const boatTypeEnum = pgEnum('boat_type', ['yacht', 'sailboat', 'motorboat', 'catamaran', 'fishing_boat', 'speedboat', 'other']);
export const bookingStatusEnum = pgEnum('booking_status', ['pending', 'accepted', 'declined', 'completed', 'cancelled']);
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'completed', 'failed', 'refunded']);
export const serviceTypeEnum = pgEnum('service_type', ['default', 'custom']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  first_name: text('first_name').notNull(),
  last_name: text('last_name').notNull(),
  phone: text('phone'),
  role: userRoleEnum('role').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Service provider profiles table
export const serviceProviderProfilesTable = pgTable('service_provider_profiles', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull().references(() => usersTable.id),
  company_name: text('company_name').notNull(),
  description: text('description'),
  service_areas: text('service_areas'), // JSON string of service areas
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Boats table
export const boatsTable = pgTable('boats', {
  id: serial('id').primaryKey(),
  customer_id: integer('customer_id').notNull().references(() => usersTable.id),
  make: text('make').notNull(),
  model: text('model').notNull(),
  boat_type: boatTypeEnum('boat_type').notNull(),
  engine_capacity: numeric('engine_capacity', { precision: 10, scale: 2 }),
  length_feet: numeric('length_feet', { precision: 10, scale: 2 }),
  year: integer('year').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Services table
export const servicesTable = pgTable('services', {
  id: serial('id').primaryKey(),
  provider_id: integer('provider_id').references(() => usersTable.id), // null for default services
  name: text('name').notNull(),
  description: text('description').notNull(),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  service_type: serviceTypeEnum('service_type').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Bookings table
export const bookingsTable = pgTable('bookings', {
  id: serial('id').primaryKey(),
  customer_id: integer('customer_id').notNull().references(() => usersTable.id),
  provider_id: integer('provider_id').notNull().references(() => usersTable.id),
  boat_id: integer('boat_id').notNull().references(() => boatsTable.id),
  service_id: integer('service_id').notNull().references(() => servicesTable.id),
  status: bookingStatusEnum('status').notNull().default('pending'),
  scheduled_date: timestamp('scheduled_date').notNull(),
  notes: text('notes'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Payments table
export const paymentsTable = pgTable('payments', {
  id: serial('id').primaryKey(),
  booking_id: integer('booking_id').notNull().references(() => bookingsTable.id),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  payment_status: paymentStatusEnum('payment_status').notNull().default('pending'),
  payment_method: text('payment_method'),
  transaction_id: text('transaction_id'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ one, many }) => ({
  serviceProviderProfile: one(serviceProviderProfilesTable, {
    fields: [usersTable.id],
    references: [serviceProviderProfilesTable.user_id],
  }),
  boats: many(boatsTable),
  customerBookings: many(bookingsTable, { relationName: 'customerBookings' }),
  providerBookings: many(bookingsTable, { relationName: 'providerBookings' }),
  services: many(servicesTable),
}));

export const serviceProviderProfilesRelations = relations(serviceProviderProfilesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [serviceProviderProfilesTable.user_id],
    references: [usersTable.id],
  }),
}));

export const boatsRelations = relations(boatsTable, ({ one, many }) => ({
  customer: one(usersTable, {
    fields: [boatsTable.customer_id],
    references: [usersTable.id],
  }),
  bookings: many(bookingsTable),
}));

export const servicesRelations = relations(servicesTable, ({ one, many }) => ({
  provider: one(usersTable, {
    fields: [servicesTable.provider_id],
    references: [usersTable.id],
  }),
  bookings: many(bookingsTable),
}));

export const bookingsRelations = relations(bookingsTable, ({ one, many }) => ({
  customer: one(usersTable, {
    fields: [bookingsTable.customer_id],
    references: [usersTable.id],
    relationName: 'customerBookings',
  }),
  provider: one(usersTable, {
    fields: [bookingsTable.provider_id],
    references: [usersTable.id],
    relationName: 'providerBookings',
  }),
  boat: one(boatsTable, {
    fields: [bookingsTable.boat_id],
    references: [boatsTable.id],
  }),
  service: one(servicesTable, {
    fields: [bookingsTable.service_id],
    references: [servicesTable.id],
  }),
  payments: many(paymentsTable),
}));

export const paymentsRelations = relations(paymentsTable, ({ one }) => ({
  booking: one(bookingsTable, {
    fields: [paymentsTable.booking_id],
    references: [bookingsTable.id],
  }),
}));

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  serviceProviderProfiles: serviceProviderProfilesTable,
  boats: boatsTable,
  services: servicesTable,
  bookings: bookingsTable,
  payments: paymentsTable,
};

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type ServiceProviderProfile = typeof serviceProviderProfilesTable.$inferSelect;
export type NewServiceProviderProfile = typeof serviceProviderProfilesTable.$inferInsert;

export type Boat = typeof boatsTable.$inferSelect;
export type NewBoat = typeof boatsTable.$inferInsert;

export type Service = typeof servicesTable.$inferSelect;
export type NewService = typeof servicesTable.$inferInsert;

export type Booking = typeof bookingsTable.$inferSelect;
export type NewBooking = typeof bookingsTable.$inferInsert;

export type Payment = typeof paymentsTable.$inferSelect;
export type NewPayment = typeof paymentsTable.$inferInsert;