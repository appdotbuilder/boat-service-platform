import { z } from 'zod';

// Enum schemas
export const userRoleSchema = z.enum(['customer', 'service_provider', 'admin']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const boatTypeSchema = z.enum(['yacht', 'sailboat', 'motorboat', 'catamaran', 'fishing_boat', 'speedboat', 'other']);
export type BoatType = z.infer<typeof boatTypeSchema>;

export const bookingStatusSchema = z.enum(['pending', 'accepted', 'declined', 'completed', 'cancelled']);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

export const paymentStatusSchema = z.enum(['pending', 'completed', 'failed', 'refunded']);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const serviceTypeSchema = z.enum(['default', 'custom']);
export type ServiceType = z.infer<typeof serviceTypeSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  role: userRoleSchema,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type User = z.infer<typeof userSchema>;

// Service provider profile schema
export const serviceProviderProfileSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  company_name: z.string(),
  description: z.string().nullable(),
  service_areas: z.string().nullable(), // JSON string of service areas
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type ServiceProviderProfile = z.infer<typeof serviceProviderProfileSchema>;

// Boat schema
export const boatSchema = z.object({
  id: z.number(),
  customer_id: z.number(),
  make: z.string(),
  model: z.string(),
  boat_type: boatTypeSchema,
  engine_capacity: z.number().nullable(),
  length_feet: z.number().nullable(),
  year: z.number().int(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type Boat = z.infer<typeof boatSchema>;

// Service schema
export const serviceSchema = z.object({
  id: z.number(),
  provider_id: z.number().nullable(), // null for default services
  name: z.string(),
  description: z.string(),
  price: z.number(),
  service_type: serviceTypeSchema,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type Service = z.infer<typeof serviceSchema>;

// Booking schema
export const bookingSchema = z.object({
  id: z.number(),
  customer_id: z.number(),
  provider_id: z.number(),
  boat_id: z.number(),
  service_id: z.number(),
  status: bookingStatusSchema,
  scheduled_date: z.coerce.date(),
  notes: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type Booking = z.infer<typeof bookingSchema>;

// Payment schema
export const paymentSchema = z.object({
  id: z.number(),
  booking_id: z.number(),
  amount: z.number(),
  payment_status: paymentStatusSchema,
  payment_method: z.string().nullable(),
  transaction_id: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date(),
});

export type Payment = z.infer<typeof paymentSchema>;

// Input schemas for creating entities

// User registration
export const registerUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  role: userRoleSchema,
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;

// User login
export const loginInputSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export type LoginInput = z.infer<typeof loginInputSchema>;

// Service provider profile creation
export const createServiceProviderProfileInputSchema = z.object({
  user_id: z.number(),
  company_name: z.string(),
  description: z.string().nullable(),
  service_areas: z.string().nullable(),
});

export type CreateServiceProviderProfileInput = z.infer<typeof createServiceProviderProfileInputSchema>;

// Boat creation
export const createBoatInputSchema = z.object({
  customer_id: z.number(),
  make: z.string(),
  model: z.string(),
  boat_type: boatTypeSchema,
  engine_capacity: z.number().nullable(),
  length_feet: z.number().nullable(),
  year: z.number().int(),
});

export type CreateBoatInput = z.infer<typeof createBoatInputSchema>;

// Service creation
export const createServiceInputSchema = z.object({
  provider_id: z.number().nullable(),
  name: z.string(),
  description: z.string(),
  price: z.number().positive(),
  service_type: serviceTypeSchema,
});

export type CreateServiceInput = z.infer<typeof createServiceInputSchema>;

// Booking creation
export const createBookingInputSchema = z.object({
  customer_id: z.number(),
  provider_id: z.number(),
  boat_id: z.number(),
  service_id: z.number(),
  scheduled_date: z.coerce.date(),
  notes: z.string().nullable(),
});

export type CreateBookingInput = z.infer<typeof createBookingInputSchema>;

// Booking status update
export const updateBookingStatusInputSchema = z.object({
  booking_id: z.number(),
  status: bookingStatusSchema,
});

export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusInputSchema>;

// Payment creation
export const createPaymentInputSchema = z.object({
  booking_id: z.number(),
  amount: z.number().positive(),
  payment_method: z.string().nullable(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentInputSchema>;

// Update schemas
export const updateUserInputSchema = z.object({
  id: z.number(),
  email: z.string().email().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  phone: z.string().nullable().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

export const updateBoatInputSchema = z.object({
  id: z.number(),
  make: z.string().optional(),
  model: z.string().optional(),
  boat_type: boatTypeSchema.optional(),
  engine_capacity: z.number().nullable().optional(),
  length_feet: z.number().nullable().optional(),
  year: z.number().int().optional(),
});

export type UpdateBoatInput = z.infer<typeof updateBoatInputSchema>;

export const updateServiceInputSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  description: z.string().optional(),
  price: z.number().positive().optional(),
});

export type UpdateServiceInput = z.infer<typeof updateServiceInputSchema>;

export const updateServiceProviderProfileInputSchema = z.object({
  id: z.number(),
  company_name: z.string().optional(),
  description: z.string().nullable().optional(),
  service_areas: z.string().nullable().optional(),
});

export type UpdateServiceProviderProfileInput = z.infer<typeof updateServiceProviderProfileInputSchema>;