import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, boatsTable, servicesTable, bookingsTable } from '../db/schema';
import { type CreateBookingInput, type UpdateBookingStatusInput } from '../schema';
import { eq } from 'drizzle-orm';
import {
  createBooking,
  getBooking,
  getBookingsByCustomer,
  getBookingsByProvider,
  getAllBookings,
  updateBookingStatus,
  cancelBooking,
  getBookingHistory
} from '../handlers/bookings';

// Test data setup
let customerId: number;
let providerId: number;
let boatId: number;
let serviceId: number;
let adminId: number;

const setupTestData = async () => {
  // Create a customer
  const customerResult = await db.insert(usersTable)
    .values({
      email: 'customer@test.com',
      password_hash: 'hashedpassword',
      first_name: 'John',
      last_name: 'Customer',
      phone: '123-456-7890',
      role: 'customer'
    })
    .returning()
    .execute();
  customerId = customerResult[0].id;

  // Create a service provider
  const providerResult = await db.insert(usersTable)
    .values({
      email: 'provider@test.com',
      password_hash: 'hashedpassword',
      first_name: 'Jane',
      last_name: 'Provider',
      phone: '098-765-4321',
      role: 'service_provider'
    })
    .returning()
    .execute();
  providerId = providerResult[0].id;

  // Create an admin
  const adminResult = await db.insert(usersTable)
    .values({
      email: 'admin@test.com',
      password_hash: 'hashedpassword',
      first_name: 'Admin',
      last_name: 'User',
      phone: '555-123-4567',
      role: 'admin'
    })
    .returning()
    .execute();
  adminId = adminResult[0].id;

  // Create a boat for the customer
  const boatResult = await db.insert(boatsTable)
    .values({
      customer_id: customerId,
      make: 'Sea Ray',
      model: 'Sundancer 320',
      boat_type: 'motorboat',
      engine_capacity: '350.00',
      length_feet: '32.00',
      year: 2020
    })
    .returning()
    .execute();
  boatId = boatResult[0].id;

  // Create a service
  const serviceResult = await db.insert(servicesTable)
    .values({
      provider_id: providerId,
      name: 'Boat Cleaning',
      description: 'Complete boat cleaning service',
      price: '150.00',
      service_type: 'custom'
    })
    .returning()
    .execute();
  serviceId = serviceResult[0].id;
};

const validBookingInput: CreateBookingInput = {
  customer_id: 0, // Will be set in tests
  provider_id: 0, // Will be set in tests
  boat_id: 0, // Will be set in tests
  service_id: 0, // Will be set in tests
  scheduled_date: new Date('2024-06-15T10:00:00Z'),
  notes: 'Please call before arrival'
};

describe('Booking Handlers', () => {
  beforeEach(async () => {
    await createDB();
    await setupTestData();
    // Set IDs in the test input
    validBookingInput.customer_id = customerId;
    validBookingInput.provider_id = providerId;
    validBookingInput.boat_id = boatId;
    validBookingInput.service_id = serviceId;
  });

  afterEach(resetDB);

  describe('createBooking', () => {
    it('should create a booking successfully', async () => {
      const result = await createBooking(validBookingInput);

      expect(result.id).toBeDefined();
      expect(result.customer_id).toEqual(customerId);
      expect(result.provider_id).toEqual(providerId);
      expect(result.boat_id).toEqual(boatId);
      expect(result.service_id).toEqual(serviceId);
      expect(result.status).toEqual('pending');
      expect(result.scheduled_date).toEqual(validBookingInput.scheduled_date);
      expect(result.notes).toEqual(validBookingInput.notes);
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save booking to database', async () => {
      const result = await createBooking(validBookingInput);

      const bookings = await db.select()
        .from(bookingsTable)
        .where(eq(bookingsTable.id, result.id))
        .execute();

      expect(bookings).toHaveLength(1);
      expect(bookings[0].customer_id).toEqual(customerId);
      expect(bookings[0].provider_id).toEqual(providerId);
      expect(bookings[0].status).toEqual('pending');
    });

    it('should reject booking with non-existent customer', async () => {
      const invalidInput = { ...validBookingInput, customer_id: 99999 };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/customer not found/i);
    });

    it('should reject booking with non-existent provider', async () => {
      const invalidInput = { ...validBookingInput, provider_id: 99999 };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/service provider not found/i);
    });

    it('should reject booking with boat that doesn\'t belong to customer', async () => {
      // Create another customer and their boat
      const otherCustomer = await db.insert(usersTable)
        .values({
          email: 'other@test.com',
          password_hash: 'hashedpassword',
          first_name: 'Other',
          last_name: 'Customer',
          phone: '111-222-3333',
          role: 'customer'
        })
        .returning()
        .execute();

      const otherBoat = await db.insert(boatsTable)
        .values({
          customer_id: otherCustomer[0].id,
          make: 'Boston Whaler',
          model: 'Outrage 230',
          boat_type: 'fishing_boat',
          year: 2019
        })
        .returning()
        .execute();

      const invalidInput = { ...validBookingInput, boat_id: otherBoat[0].id };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/boat not found or does not belong to customer/i);
    });

    it('should reject booking with non-existent service', async () => {
      const invalidInput = { ...validBookingInput, service_id: 99999 };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/service not found/i);
    });

    it('should reject booking when customer has admin role', async () => {
      const invalidInput = { ...validBookingInput, customer_id: adminId };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/customer not found or invalid role/i);
    });

    it('should reject booking when provider has customer role', async () => {
      const invalidInput = { ...validBookingInput, provider_id: customerId };
      
      expect(createBooking(invalidInput)).rejects.toThrow(/service provider not found or invalid role/i);
    });
  });

  describe('getBooking', () => {
    it('should retrieve existing booking', async () => {
      const createdBooking = await createBooking(validBookingInput);
      const result = await getBooking(createdBooking.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdBooking.id);
      expect(result!.customer_id).toEqual(customerId);
      expect(result!.provider_id).toEqual(providerId);
      expect(result!.status).toEqual('pending');
    });

    it('should return null for non-existent booking', async () => {
      const result = await getBooking(99999);
      expect(result).toBeNull();
    });
  });

  describe('getBookingsByCustomer', () => {
    it('should retrieve bookings for a customer', async () => {
      await createBooking(validBookingInput);
      const booking2 = { ...validBookingInput, scheduled_date: new Date('2024-06-16T10:00:00Z') };
      await createBooking(booking2);

      const result = await getBookingsByCustomer(customerId);

      expect(result).toHaveLength(2);
      expect(result[0].customer_id).toEqual(customerId);
      expect(result[1].customer_id).toEqual(customerId);
    });

    it('should return empty array for customer with no bookings', async () => {
      const result = await getBookingsByCustomer(customerId);
      expect(result).toHaveLength(0);
    });
  });

  describe('getBookingsByProvider', () => {
    it('should retrieve bookings for a provider', async () => {
      await createBooking(validBookingInput);
      const booking2 = { ...validBookingInput, scheduled_date: new Date('2024-06-16T10:00:00Z') };
      await createBooking(booking2);

      const result = await getBookingsByProvider(providerId);

      expect(result).toHaveLength(2);
      expect(result[0].provider_id).toEqual(providerId);
      expect(result[1].provider_id).toEqual(providerId);
    });

    it('should return empty array for provider with no bookings', async () => {
      const result = await getBookingsByProvider(providerId);
      expect(result).toHaveLength(0);
    });
  });

  describe('getAllBookings', () => {
    it('should retrieve all bookings', async () => {
      await createBooking(validBookingInput);
      const booking2 = { ...validBookingInput, scheduled_date: new Date('2024-06-16T10:00:00Z') };
      await createBooking(booking2);

      const result = await getAllBookings();

      expect(result).toHaveLength(2);
    });

    it('should return empty array when no bookings exist', async () => {
      const result = await getAllBookings();
      expect(result).toHaveLength(0);
    });
  });

  describe('updateBookingStatus', () => {
    it('should update booking status successfully', async () => {
      const createdBooking = await createBooking(validBookingInput);
      const updateInput: UpdateBookingStatusInput = {
        booking_id: createdBooking.id,
        status: 'accepted'
      };

      const result = await updateBookingStatus(updateInput);

      expect(result.id).toEqual(createdBooking.id);
      expect(result.status).toEqual('accepted');
      expect(result.updated_at.getTime()).toBeGreaterThan(createdBooking.updated_at.getTime());
    });

    it('should update booking status in database', async () => {
      const createdBooking = await createBooking(validBookingInput);
      const updateInput: UpdateBookingStatusInput = {
        booking_id: createdBooking.id,
        status: 'completed'
      };

      await updateBookingStatus(updateInput);

      const updatedBooking = await getBooking(createdBooking.id);
      expect(updatedBooking!.status).toEqual('completed');
    });

    it('should reject update for non-existent booking', async () => {
      const updateInput: UpdateBookingStatusInput = {
        booking_id: 99999,
        status: 'accepted'
      };

      expect(updateBookingStatus(updateInput)).rejects.toThrow(/booking not found/i);
    });

    it('should update to all valid status values', async () => {
      const statuses: Array<'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled'> = 
        ['accepted', 'declined', 'completed', 'cancelled'];

      for (const status of statuses) {
        const createdBooking = await createBooking(validBookingInput);
        const updateInput: UpdateBookingStatusInput = {
          booking_id: createdBooking.id,
          status: status
        };

        const result = await updateBookingStatus(updateInput);
        expect(result.status).toEqual(status);
      }
    });
  });

  describe('cancelBooking', () => {
    it('should cancel booking successfully', async () => {
      const createdBooking = await createBooking(validBookingInput);
      const result = await cancelBooking(createdBooking.id);

      expect(result.id).toEqual(createdBooking.id);
      expect(result.status).toEqual('cancelled');
      expect(result.updated_at.getTime()).toBeGreaterThan(createdBooking.updated_at.getTime());
    });

    it('should update booking status to cancelled in database', async () => {
      const createdBooking = await createBooking(validBookingInput);
      await cancelBooking(createdBooking.id);

      const cancelledBooking = await getBooking(createdBooking.id);
      expect(cancelledBooking!.status).toEqual('cancelled');
    });

    it('should reject cancel for non-existent booking', async () => {
      expect(cancelBooking(99999)).rejects.toThrow(/booking not found/i);
    });
  });

  describe('getBookingHistory', () => {
    it('should retrieve customer booking history', async () => {
      await createBooking(validBookingInput);
      const booking2 = { ...validBookingInput, scheduled_date: new Date('2024-06-16T10:00:00Z') };
      await createBooking(booking2);

      const result = await getBookingHistory(customerId, 'customer');

      expect(result).toHaveLength(2);
      expect(result[0].customer_id).toEqual(customerId);
      expect(result[1].customer_id).toEqual(customerId);
    });

    it('should retrieve service provider booking history', async () => {
      await createBooking(validBookingInput);
      const booking2 = { ...validBookingInput, scheduled_date: new Date('2024-06-16T10:00:00Z') };
      await createBooking(booking2);

      const result = await getBookingHistory(providerId, 'service_provider');

      expect(result).toHaveLength(2);
      expect(result[0].provider_id).toEqual(providerId);
      expect(result[1].provider_id).toEqual(providerId);
    });

    it('should return empty array for user with no booking history', async () => {
      const customerResult = await getBookingHistory(customerId, 'customer');
      const providerResult = await getBookingHistory(providerId, 'service_provider');

      expect(customerResult).toHaveLength(0);
      expect(providerResult).toHaveLength(0);
    });

    it('should only return relevant bookings for each role', async () => {
      // Create another customer and provider
      const otherCustomer = await db.insert(usersTable)
        .values({
          email: 'other-customer@test.com',
          password_hash: 'hashedpassword',
          first_name: 'Other',
          last_name: 'Customer',
          phone: '444-555-6666',
          role: 'customer'
        })
        .returning()
        .execute();

      const otherProvider = await db.insert(usersTable)
        .values({
          email: 'other-provider@test.com',
          password_hash: 'hashedpassword',
          first_name: 'Other',
          last_name: 'Provider',
          phone: '777-888-9999',
          role: 'service_provider'
        })
        .returning()
        .execute();

      // Create bookings for different customers/providers
      await createBooking(validBookingInput); // original customer & provider

      const otherCustomerBoat = await db.insert(boatsTable)
        .values({
          customer_id: otherCustomer[0].id,
          make: 'Bayliner',
          model: 'Element E18',
          boat_type: 'motorboat',
          year: 2021
        })
        .returning()
        .execute();

      const otherService = await db.insert(servicesTable)
        .values({
          provider_id: otherProvider[0].id,
          name: 'Engine Repair',
          description: 'Professional engine repair service',
          price: '300.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      const otherBooking = {
        customer_id: otherCustomer[0].id,
        provider_id: otherProvider[0].id,
        boat_id: otherCustomerBoat[0].id,
        service_id: otherService[0].id,
        scheduled_date: new Date('2024-06-17T10:00:00Z'),
        notes: 'Different booking'
      };
      await createBooking(otherBooking);

      // Check that each user only gets their own bookings
      const originalCustomerHistory = await getBookingHistory(customerId, 'customer');
      const otherCustomerHistory = await getBookingHistory(otherCustomer[0].id, 'customer');
      const originalProviderHistory = await getBookingHistory(providerId, 'service_provider');
      const otherProviderHistory = await getBookingHistory(otherProvider[0].id, 'service_provider');

      expect(originalCustomerHistory).toHaveLength(1);
      expect(originalCustomerHistory[0].customer_id).toEqual(customerId);

      expect(otherCustomerHistory).toHaveLength(1);
      expect(otherCustomerHistory[0].customer_id).toEqual(otherCustomer[0].id);

      expect(originalProviderHistory).toHaveLength(1);
      expect(originalProviderHistory[0].provider_id).toEqual(providerId);

      expect(otherProviderHistory).toHaveLength(1);
      expect(otherProviderHistory[0].provider_id).toEqual(otherProvider[0].id);
    });
  });
});