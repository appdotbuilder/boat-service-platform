import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  registerUserInputSchema,
  loginInputSchema,
  createServiceProviderProfileInputSchema,
  updateServiceProviderProfileInputSchema,
  createBoatInputSchema,
  updateBoatInputSchema,
  createServiceInputSchema,
  updateServiceInputSchema,
  createBookingInputSchema,
  updateBookingStatusInputSchema,
  createPaymentInputSchema,
  updateUserInputSchema,
} from './schema';

// Import handlers
import { registerUser, loginUser } from './handlers/auth';
import { getUser, getAllUsers, updateUser, deleteUser } from './handlers/users';
import {
  createServiceProviderProfile,
  getServiceProviderProfile,
  getAllServiceProviders,
  updateServiceProviderProfile,
  deleteServiceProviderProfile,
} from './handlers/service_providers';
import {
  createBoat,
  getBoat,
  getBoatsByCustomer,
  getAllBoats,
  updateBoat,
  deleteBoat,
} from './handlers/boats';
import {
  createService,
  getService,
  getServicesByProvider,
  getAllServices,
  getDefaultServices,
  updateService,
  deleteService,
  createCustomServiceForCustomer,
} from './handlers/services';
import {
  createBooking,
  getBooking,
  getBookingsByCustomer,
  getBookingsByProvider,
  getAllBookings,
  updateBookingStatus,
  cancelBooking,
  getBookingHistory,
} from './handlers/bookings';
import {
  createPayment,
  getPayment,
  getPaymentsByBooking,
  getPaymentsByCustomer,
  getPaymentsByProvider,
  updatePaymentStatus,
  processRefund,
  getAllPayments,
} from './handlers/payments';
import {
  getCustomerDashboard,
  getServiceProviderDashboard,
  getAdminDashboard,
} from './handlers/dashboard';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // Authentication routes
  auth: router({
    register: publicProcedure
      .input(registerUserInputSchema)
      .mutation(({ input }) => registerUser(input)),
    login: publicProcedure
      .input(loginInputSchema)
      .mutation(({ input }) => loginUser(input)),
  }),

  // User management routes
  users: router({
    getUser: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(({ input }) => getUser(input.userId)),
    getAllUsers: publicProcedure
      .query(() => getAllUsers()),
    updateUser: publicProcedure
      .input(updateUserInputSchema)
      .mutation(({ input }) => updateUser(input)),
    deleteUser: publicProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(({ input }) => deleteUser(input.userId)),
  }),

  // Service provider routes
  serviceProviders: router({
    createProfile: publicProcedure
      .input(createServiceProviderProfileInputSchema)
      .mutation(({ input }) => createServiceProviderProfile(input)),
    getProfile: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(({ input }) => getServiceProviderProfile(input.userId)),
    getAllProfiles: publicProcedure
      .query(() => getAllServiceProviders()),
    updateProfile: publicProcedure
      .input(updateServiceProviderProfileInputSchema)
      .mutation(({ input }) => updateServiceProviderProfile(input)),
    deleteProfile: publicProcedure
      .input(z.object({ profileId: z.number() }))
      .mutation(({ input }) => deleteServiceProviderProfile(input.profileId)),
  }),

  // Boat management routes
  boats: router({
    createBoat: publicProcedure
      .input(createBoatInputSchema)
      .mutation(({ input }) => createBoat(input)),
    getBoat: publicProcedure
      .input(z.object({ boatId: z.number() }))
      .query(({ input }) => getBoat(input.boatId)),
    getBoatsByCustomer: publicProcedure
      .input(z.object({ customerId: z.number() }))
      .query(({ input }) => getBoatsByCustomer(input.customerId)),
    getAllBoats: publicProcedure
      .query(() => getAllBoats()),
    updateBoat: publicProcedure
      .input(updateBoatInputSchema)
      .mutation(({ input }) => updateBoat(input)),
    deleteBoat: publicProcedure
      .input(z.object({ boatId: z.number() }))
      .mutation(({ input }) => deleteBoat(input.boatId)),
  }),

  // Service management routes
  services: router({
    createService: publicProcedure
      .input(createServiceInputSchema)
      .mutation(({ input }) => createService(input)),
    getService: publicProcedure
      .input(z.object({ serviceId: z.number() }))
      .query(({ input }) => getService(input.serviceId)),
    getServicesByProvider: publicProcedure
      .input(z.object({ providerId: z.number() }))
      .query(({ input }) => getServicesByProvider(input.providerId)),
    getAllServices: publicProcedure
      .query(() => getAllServices()),
    getDefaultServices: publicProcedure
      .query(() => getDefaultServices()),
    updateService: publicProcedure
      .input(updateServiceInputSchema)
      .mutation(({ input }) => updateService(input)),
    deleteService: publicProcedure
      .input(z.object({ serviceId: z.number() }))
      .mutation(({ input }) => deleteService(input.serviceId)),
    createCustomService: publicProcedure
      .input(createServiceInputSchema.extend({ customer_id: z.number() }))
      .mutation(({ input }) => createCustomServiceForCustomer(input)),
  }),

  // Booking management routes
  bookings: router({
    createBooking: publicProcedure
      .input(createBookingInputSchema)
      .mutation(({ input }) => createBooking(input)),
    getBooking: publicProcedure
      .input(z.object({ bookingId: z.number() }))
      .query(({ input }) => getBooking(input.bookingId)),
    getBookingsByCustomer: publicProcedure
      .input(z.object({ customerId: z.number() }))
      .query(({ input }) => getBookingsByCustomer(input.customerId)),
    getBookingsByProvider: publicProcedure
      .input(z.object({ providerId: z.number() }))
      .query(({ input }) => getBookingsByProvider(input.providerId)),
    getAllBookings: publicProcedure
      .query(() => getAllBookings()),
    updateStatus: publicProcedure
      .input(updateBookingStatusInputSchema)
      .mutation(({ input }) => updateBookingStatus(input)),
    cancelBooking: publicProcedure
      .input(z.object({ bookingId: z.number() }))
      .mutation(({ input }) => cancelBooking(input.bookingId)),
    getHistory: publicProcedure
      .input(z.object({ 
        userId: z.number(),
        role: z.enum(['customer', 'service_provider'])
      }))
      .query(({ input }) => getBookingHistory(input.userId, input.role)),
  }),

  // Payment routes
  payments: router({
    createPayment: publicProcedure
      .input(createPaymentInputSchema)
      .mutation(({ input }) => createPayment(input)),
    getPayment: publicProcedure
      .input(z.object({ paymentId: z.number() }))
      .query(({ input }) => getPayment(input.paymentId)),
    getPaymentsByBooking: publicProcedure
      .input(z.object({ bookingId: z.number() }))
      .query(({ input }) => getPaymentsByBooking(input.bookingId)),
    getPaymentsByCustomer: publicProcedure
      .input(z.object({ customerId: z.number() }))
      .query(({ input }) => getPaymentsByCustomer(input.customerId)),
    getPaymentsByProvider: publicProcedure
      .input(z.object({ providerId: z.number() }))
      .query(({ input }) => getPaymentsByProvider(input.providerId)),
    getAllPayments: publicProcedure
      .query(() => getAllPayments()),
    updateStatus: publicProcedure
      .input(z.object({ 
        paymentId: z.number(),
        status: z.enum(['completed', 'failed', 'refunded'])
      }))
      .mutation(({ input }) => updatePaymentStatus(input.paymentId, input.status)),
    processRefund: publicProcedure
      .input(z.object({ paymentId: z.number() }))
      .mutation(({ input }) => processRefund(input.paymentId)),
  }),

  // Dashboard routes
  dashboard: router({
    customer: publicProcedure
      .input(z.object({ customerId: z.number() }))
      .query(({ input }) => getCustomerDashboard(input.customerId)),
    serviceProvider: publicProcedure
      .input(z.object({ providerId: z.number() }))
      .query(({ input }) => getServiceProviderDashboard(input.providerId)),
    admin: publicProcedure
      .query(() => getAdminDashboard()),
  }),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();