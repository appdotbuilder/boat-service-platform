import { db } from '../db';
import { bookingsTable, usersTable, boatsTable, servicesTable } from '../db/schema';
import { type Booking, type CreateBookingInput, type UpdateBookingStatusInput } from '../schema';
import { eq, and, or } from 'drizzle-orm';

export const createBooking = async (input: CreateBookingInput): Promise<Booking> => {
  try {
    // Validate that customer exists and has role 'customer'
    const customer = await db.select()
      .from(usersTable)
      .where(and(
        eq(usersTable.id, input.customer_id),
        eq(usersTable.role, 'customer')
      ))
      .execute();

    if (customer.length === 0) {
      throw new Error('Customer not found or invalid role');
    }

    // Validate that provider exists and has role 'service_provider'
    const provider = await db.select()
      .from(usersTable)
      .where(and(
        eq(usersTable.id, input.provider_id),
        eq(usersTable.role, 'service_provider')
      ))
      .execute();

    if (provider.length === 0) {
      throw new Error('Service provider not found or invalid role');
    }

    // Validate that boat exists and belongs to the customer
    const boat = await db.select()
      .from(boatsTable)
      .where(and(
        eq(boatsTable.id, input.boat_id),
        eq(boatsTable.customer_id, input.customer_id)
      ))
      .execute();

    if (boat.length === 0) {
      throw new Error('Boat not found or does not belong to customer');
    }

    // Validate that service exists
    const service = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.id, input.service_id))
      .execute();

    if (service.length === 0) {
      throw new Error('Service not found');
    }

    // Create the booking
    const result = await db.insert(bookingsTable)
      .values({
        customer_id: input.customer_id,
        provider_id: input.provider_id,
        boat_id: input.boat_id,
        service_id: input.service_id,
        scheduled_date: input.scheduled_date,
        notes: input.notes,
        status: 'pending'
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Booking creation failed:', error);
    throw error;
  }
};

export const getBooking = async (bookingId: number): Promise<Booking | null> => {
  try {
    const bookings = await db.select()
      .from(bookingsTable)
      .where(eq(bookingsTable.id, bookingId))
      .execute();

    return bookings.length > 0 ? bookings[0] : null;
  } catch (error) {
    console.error('Get booking failed:', error);
    throw error;
  }
};

export const getBookingsByCustomer = async (customerId: number): Promise<Booking[]> => {
  try {
    const bookings = await db.select()
      .from(bookingsTable)
      .where(eq(bookingsTable.customer_id, customerId))
      .execute();

    return bookings;
  } catch (error) {
    console.error('Get bookings by customer failed:', error);
    throw error;
  }
};

export const getBookingsByProvider = async (providerId: number): Promise<Booking[]> => {
  try {
    const bookings = await db.select()
      .from(bookingsTable)
      .where(eq(bookingsTable.provider_id, providerId))
      .execute();

    return bookings;
  } catch (error) {
    console.error('Get bookings by provider failed:', error);
    throw error;
  }
};

export const getAllBookings = async (): Promise<Booking[]> => {
  try {
    const bookings = await db.select()
      .from(bookingsTable)
      .execute();

    return bookings;
  } catch (error) {
    console.error('Get all bookings failed:', error);
    throw error;
  }
};

export const updateBookingStatus = async (input: UpdateBookingStatusInput): Promise<Booking> => {
  try {
    // First, verify the booking exists
    const existingBooking = await getBooking(input.booking_id);
    if (!existingBooking) {
      throw new Error('Booking not found');
    }

    const result = await db.update(bookingsTable)
      .set({ 
        status: input.status,
        updated_at: new Date()
      })
      .where(eq(bookingsTable.id, input.booking_id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Failed to update booking status');
    }

    return result[0];
  } catch (error) {
    console.error('Update booking status failed:', error);
    throw error;
  }
};

export const cancelBooking = async (bookingId: number): Promise<Booking> => {
  try {
    const result = await db.update(bookingsTable)
      .set({ 
        status: 'cancelled',
        updated_at: new Date()
      })
      .where(eq(bookingsTable.id, bookingId))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Booking not found or failed to cancel');
    }

    return result[0];
  } catch (error) {
    console.error('Cancel booking failed:', error);
    throw error;
  }
};

export const getBookingHistory = async (userId: number, role: 'customer' | 'service_provider'): Promise<Booking[]> => {
  try {
    let bookings: Booking[];

    if (role === 'customer') {
      bookings = await db.select()
        .from(bookingsTable)
        .where(eq(bookingsTable.customer_id, userId))
        .execute();
    } else {
      bookings = await db.select()
        .from(bookingsTable)
        .where(eq(bookingsTable.provider_id, userId))
        .execute();
    }

    return bookings;
  } catch (error) {
    console.error('Get booking history failed:', error);
    throw error;
  }
};