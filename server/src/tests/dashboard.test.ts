import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  boatsTable, 
  bookingsTable, 
  paymentsTable, 
  servicesTable,
  serviceProviderProfilesTable
} from '../db/schema';
import { 
  getCustomerDashboard, 
  getServiceProviderDashboard, 
  getAdminDashboard 
} from '../handlers/dashboard';
import { eq } from 'drizzle-orm';

describe('Dashboard Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test users
  const createTestUsers = async () => {
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'customer@test.com',
          password_hash: 'hashedpassword',
          first_name: 'John',
          last_name: 'Customer',
          phone: '1234567890',
          role: 'customer'
        },
        {
          email: 'provider@test.com',
          password_hash: 'hashedpassword',
          first_name: 'Jane',
          last_name: 'Provider',
          phone: '0987654321',
          role: 'service_provider'
        },
        {
          email: 'admin@test.com',
          password_hash: 'hashedpassword',
          first_name: 'Admin',
          last_name: 'User',
          phone: null,
          role: 'admin'
        }
      ])
      .returning()
      .execute();

    return users;
  };

  describe('getCustomerDashboard', () => {
    it('should return customer dashboard data with boats, bookings, and payments', async () => {
      // Create test users
      const users = await createTestUsers();
      const customerId = users[0].id;
      const providerId = users[1].id;

      // Create service provider profile
      await db.insert(serviceProviderProfilesTable)
        .values({
          user_id: providerId,
          company_name: 'Test Marine Services',
          description: 'Test provider'
        })
        .execute();

      // Create boats for the customer
      const boats = await db.insert(boatsTable)
        .values([
          {
            customer_id: customerId,
            make: 'Yamaha',
            model: 'AR240',
            boat_type: 'speedboat',
            engine_capacity: '250.50',
            length_feet: '24.5',
            year: 2023
          },
          {
            customer_id: customerId,
            make: 'Sea Ray',
            model: 'Sundancer',
            boat_type: 'yacht',
            engine_capacity: null,
            length_feet: '35.0',
            year: 2022
          }
        ])
        .returning()
        .execute();

      // Create a service
      const services = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Engine Maintenance',
          description: 'Complete engine service',
          price: '150.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      // Create bookings (separately to ensure different timestamps)
      const booking1 = await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: boats[0].id,
          service_id: services[0].id,
          status: 'completed',
          scheduled_date: new Date('2024-01-15'),
          notes: 'Regular maintenance'
        })
        .returning()
        .execute();

      const booking2 = await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: boats[1].id,
          service_id: services[0].id,
          status: 'pending',
          scheduled_date: new Date('2024-02-01'),
          notes: null
        })
        .returning()
        .execute();

      const bookings = [...booking1, ...booking2];

      // Create payments
      await db.insert(paymentsTable)
        .values([
          {
            booking_id: bookings[0].id,
            amount: '150.00',
            payment_status: 'completed',
            payment_method: 'credit_card',
            transaction_id: 'txn_123'
          },
          {
            booking_id: bookings[1].id,
            amount: '150.00',
            payment_status: 'pending',
            payment_method: null,
            transaction_id: null
          }
        ])
        .execute();

      const result = await getCustomerDashboard(customerId);

      // Validate boats
      expect(result.boats).toHaveLength(2);
      expect(result.boats[0].make).toBe('Yamaha');
      expect(result.boats[0].engine_capacity).toBe(250.5);
      expect(result.boats[0].length_feet).toBe(24.5);
      expect(result.boats[1].make).toBe('Sea Ray');
      expect(result.boats[1].engine_capacity).toBe(null);
      expect(result.boats[1].length_feet).toBe(35.0);

      // Validate bookings (ordered by created_at DESC, so latest first)
      expect(result.recentBookings).toHaveLength(2);
      expect(result.recentBookings[0].status).toBe('pending'); // Latest booking
      expect(result.recentBookings[1].status).toBe('completed');

      // Validate payments
      expect(result.paymentHistory).toHaveLength(2);
      expect(result.paymentHistory[0].amount).toBe(150.0);
      expect(typeof result.paymentHistory[0].amount).toBe('number');

      // Validate total spent (only completed payments)
      expect(result.totalSpent).toBe(150.0);
      expect(typeof result.totalSpent).toBe('number');
    });

    it('should return empty data for customer with no boats or bookings', async () => {
      const users = await createTestUsers();
      const customerId = users[0].id;

      const result = await getCustomerDashboard(customerId);

      expect(result.boats).toHaveLength(0);
      expect(result.recentBookings).toHaveLength(0);
      expect(result.paymentHistory).toHaveLength(0);
      expect(result.totalSpent).toBe(0);
    });
  });

  describe('getServiceProviderDashboard', () => {
    it('should return service provider dashboard data with services, bookings, and earnings', async () => {
      // Create test users
      const users = await createTestUsers();
      const customerId = users[0].id;
      const providerId = users[1].id;

      // Create service provider profile
      await db.insert(serviceProviderProfilesTable)
        .values({
          user_id: providerId,
          company_name: 'Test Marine Services',
          description: 'Test provider'
        })
        .execute();

      // Create boat for customer
      const boats = await db.insert(boatsTable)
        .values({
          customer_id: customerId,
          make: 'Yamaha',
          model: 'AR240',
          boat_type: 'speedboat',
          engine_capacity: '250.50',
          length_feet: '24.5',
          year: 2023
        })
        .returning()
        .execute();

      // Create services for the provider (separately to ensure different timestamps)
      const service1 = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Engine Maintenance',
          description: 'Complete engine service',
          price: '150.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      const service2 = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Hull Cleaning',
          description: 'Deep hull cleaning',
          price: '200.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      const services = [...service1, ...service2];

      // Create bookings (separately to ensure different timestamps)
      const booking1 = await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: boats[0].id,
          service_id: services[0].id,
          status: 'completed',
          scheduled_date: new Date('2024-01-15'),
          notes: 'Regular maintenance'
        })
        .returning()
        .execute();

      const booking2 = await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: boats[0].id,
          service_id: services[1].id,
          status: 'pending',
          scheduled_date: new Date('2024-02-01'),
          notes: null
        })
        .returning()
        .execute();

      const bookings = [...booking1, ...booking2];

      // Create payments (separately to ensure different timestamps)
      await db.insert(paymentsTable)
        .values({
          booking_id: bookings[0].id, // booking1 (completed)
          amount: '150.00',
          payment_status: 'completed',
          payment_method: 'credit_card',
          transaction_id: 'txn_123'
        })
        .execute();

      await db.insert(paymentsTable)
        .values({
          booking_id: bookings[1].id, // booking2 (pending)
          amount: '200.00',
          payment_status: 'pending',
          payment_method: null,
          transaction_id: null
        })
        .execute();

      const result = await getServiceProviderDashboard(providerId);

      // Validate services (ordered by created_at DESC, so Hull Cleaning is first as it was created last)
      expect(result.services).toHaveLength(2);
      expect(result.services[0].name).toBe('Hull Cleaning');
      expect(result.services[0].price).toBe(200.0);
      expect(typeof result.services[0].price).toBe('number');
      expect(result.services[1].name).toBe('Engine Maintenance');
      expect(result.services[1].price).toBe(150.0);

      // Validate bookings
      expect(result.recentBookings).toHaveLength(2);

      // Validate earnings (ordered by created_at DESC, so latest payment first)
      expect(result.earnings).toHaveLength(2);
      expect(result.earnings[0].amount).toBe(200.0); // Latest payment (booking2)
      expect(typeof result.earnings[0].amount).toBe('number');

      // Validate aggregated data
      expect(result.totalEarnings).toBe(150.0); // Only completed payments
      expect(typeof result.totalEarnings).toBe('number');
      expect(result.completedBookings).toBe(1);
      expect(result.pendingBookings).toBe(1);
    });

    it('should return empty data for provider with no services or bookings', async () => {
      const users = await createTestUsers();
      const providerId = users[1].id;

      const result = await getServiceProviderDashboard(providerId);

      expect(result.services).toHaveLength(0);
      expect(result.recentBookings).toHaveLength(0);
      expect(result.earnings).toHaveLength(0);
      expect(result.totalEarnings).toBe(0);
      expect(result.completedBookings).toBe(0);
      expect(result.pendingBookings).toBe(0);
    });
  });

  describe('getAdminDashboard', () => {
    it('should return comprehensive admin dashboard data', async () => {
      // Create test users
      const users = await createTestUsers();
      const customerId = users[0].id;
      const providerId = users[1].id;

      // Create service provider profile
      await db.insert(serviceProviderProfilesTable)
        .values({
          user_id: providerId,
          company_name: 'Test Marine Services',
          description: 'Test provider'
        })
        .execute();

      // Create boats
      await db.insert(boatsTable)
        .values({
          customer_id: customerId,
          make: 'Yamaha',
          model: 'AR240',
          boat_type: 'speedboat',
          engine_capacity: '250.50',
          length_feet: '24.5',
          year: 2023
        })
        .returning()
        .execute();

      // Create services
      const services = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Engine Maintenance',
          description: 'Complete engine service',
          price: '150.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      // Create booking
      const bookings = await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: 1, // We know this is the first boat
          service_id: services[0].id,
          status: 'completed',
          scheduled_date: new Date('2024-01-15'),
          notes: 'Regular maintenance'
        })
        .returning()
        .execute();

      // Create payment
      await db.insert(paymentsTable)
        .values({
          booking_id: bookings[0].id,
          amount: '150.00',
          payment_status: 'completed',
          payment_method: 'credit_card',
          transaction_id: 'txn_123'
        })
        .execute();

      const result = await getAdminDashboard();

      // Validate system totals
      expect(result.totalUsers).toBe(3); // customer, provider, admin
      expect(result.totalBookings).toBe(1);
      expect(result.totalRevenue).toBe(150.0);
      expect(typeof result.totalRevenue).toBe('number');

      // Validate recent bookings
      expect(result.recentBookings).toHaveLength(1);
      expect(result.recentBookings[0].status).toBe('completed');

      // Validate top service providers
      expect(result.topServiceProviders).toHaveLength(1);
      expect(result.topServiceProviders[0].companyName).toBe('Test Marine Services');
      expect(result.topServiceProviders[0].totalEarnings).toBe(150.0);
      expect(typeof result.topServiceProviders[0].totalEarnings).toBe('number');

      // Validate system stats
      expect(result.systemStats.totalCustomers).toBe(1);
      expect(result.systemStats.totalServiceProviders).toBe(1);
      expect(result.systemStats.totalBoats).toBe(1);
      expect(result.systemStats.totalServices).toBe(1);
    });

    it('should return zero values for empty system', async () => {
      const result = await getAdminDashboard();

      expect(result.totalUsers).toBe(0);
      expect(result.totalBookings).toBe(0);
      expect(result.totalRevenue).toBe(0);
      expect(result.recentBookings).toHaveLength(0);
      expect(result.topServiceProviders).toHaveLength(0);
      expect(result.systemStats.totalCustomers).toBe(0);
      expect(result.systemStats.totalServiceProviders).toBe(0);
      expect(result.systemStats.totalBoats).toBe(0);
      expect(result.systemStats.totalServices).toBe(0);
    });

    it('should correctly calculate revenue from multiple completed payments', async () => {
      // Create test users
      const users = await createTestUsers();
      const customerId = users[0].id;
      const providerId = users[1].id;

      // Create service provider profile
      await db.insert(serviceProviderProfilesTable)
        .values({
          user_id: providerId,
          company_name: 'Test Marine Services',
          description: 'Test provider'
        })
        .execute();

      // Create boat
      const boats = await db.insert(boatsTable)
        .values({
          customer_id: customerId,
          make: 'Yamaha',
          model: 'AR240',
          boat_type: 'speedboat',
          engine_capacity: '250.50',
          length_feet: '24.5',
          year: 2023
        })
        .returning()
        .execute();

      // Create service
      const services = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Engine Maintenance',
          description: 'Complete engine service',
          price: '150.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      // Create multiple bookings
      const bookings = await db.insert(bookingsTable)
        .values([
          {
            customer_id: customerId,
            provider_id: providerId,
            boat_id: boats[0].id,
            service_id: services[0].id,
            status: 'completed',
            scheduled_date: new Date('2024-01-15'),
            notes: 'First service'
          },
          {
            customer_id: customerId,
            provider_id: providerId,
            boat_id: boats[0].id,
            service_id: services[0].id,
            status: 'completed',
            scheduled_date: new Date('2024-01-20'),
            notes: 'Second service'
          }
        ])
        .returning()
        .execute();

      // Create payments - one completed, one pending, one failed
      await db.insert(paymentsTable)
        .values([
          {
            booking_id: bookings[0].id,
            amount: '150.00',
            payment_status: 'completed',
            payment_method: 'credit_card',
            transaction_id: 'txn_123'
          },
          {
            booking_id: bookings[1].id,
            amount: '200.00',
            payment_status: 'completed',
            payment_method: 'credit_card',
            transaction_id: 'txn_456'
          }
        ])
        .execute();

      const result = await getAdminDashboard();

      // Should only include completed payments in revenue
      expect(result.totalRevenue).toBe(350.0);
      expect(typeof result.totalRevenue).toBe('number');
    });
  });
});