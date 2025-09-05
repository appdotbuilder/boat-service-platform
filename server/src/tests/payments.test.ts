import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, boatsTable, servicesTable, bookingsTable, paymentsTable } from '../db/schema';
import { type CreatePaymentInput } from '../schema';
import { createPayment } from '../handlers/payments';
import { eq } from 'drizzle-orm';

describe('createPayment', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create prerequisite data
  const createPrerequisiteData = async () => {
    // Create customer user
    const customerResult = await db.insert(usersTable)
      .values({
        email: 'customer@example.com',
        password_hash: 'hashed_password',
        first_name: 'John',
        last_name: 'Doe',
        phone: '555-1234',
        role: 'customer'
      })
      .returning()
      .execute();

    // Create provider user
    const providerResult = await db.insert(usersTable)
      .values({
        email: 'provider@example.com',
        password_hash: 'hashed_password',
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '555-5678',
        role: 'service_provider'
      })
      .returning()
      .execute();

    // Create boat
    const boatResult = await db.insert(boatsTable)
      .values({
        customer_id: customerResult[0].id,
        make: 'Test Boat',
        model: 'Test Model',
        boat_type: 'yacht',
        engine_capacity: '500',
        length_feet: '30',
        year: 2020
      })
      .returning()
      .execute();

    // Create service
    const serviceResult = await db.insert(servicesTable)
      .values({
        provider_id: providerResult[0].id,
        name: 'Test Service',
        description: 'Test service description',
        price: '250.00',
        service_type: 'custom'
      })
      .returning()
      .execute();

    // Create booking
    const bookingResult = await db.insert(bookingsTable)
      .values({
        customer_id: customerResult[0].id,
        provider_id: providerResult[0].id,
        boat_id: boatResult[0].id,
        service_id: serviceResult[0].id,
        scheduled_date: new Date('2024-12-31'),
        notes: 'Test booking',
        status: 'accepted'
      })
      .returning()
      .execute();

    return {
      customer: customerResult[0],
      provider: providerResult[0],
      boat: boatResult[0],
      service: serviceResult[0],
      booking: bookingResult[0]
    };
  };

  it('should create a payment', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 250.50,
      payment_method: 'credit_card'
    };

    const result = await createPayment(testInput);

    // Basic field validation
    expect(result.booking_id).toEqual(booking.id);
    expect(result.amount).toEqual(250.50);
    expect(typeof result.amount).toBe('number');
    expect(result.payment_method).toEqual('credit_card');
    expect(result.payment_status).toEqual('pending');
    expect(result.id).toBeDefined();
    expect(result.transaction_id).toBeDefined();
    expect(result.transaction_id?.startsWith('txn_')).toBe(true);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save payment to database', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 150.75,
      payment_method: 'paypal'
    };

    const result = await createPayment(testInput);

    // Query payment from database
    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, result.id))
      .execute();

    expect(payments).toHaveLength(1);
    expect(payments[0].booking_id).toEqual(booking.id);
    expect(parseFloat(payments[0].amount)).toEqual(150.75);
    expect(payments[0].payment_method).toEqual('paypal');
    expect(payments[0].payment_status).toEqual('pending');
    expect(payments[0].transaction_id).toBeDefined();
    expect(payments[0].created_at).toBeInstanceOf(Date);
  });

  it('should handle null payment_method', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 100.00,
      payment_method: null
    };

    const result = await createPayment(testInput);

    expect(result.payment_method).toBeNull();
    expect(result.amount).toEqual(100.00);
    expect(result.payment_status).toEqual('pending');
  });

  it('should generate unique transaction IDs', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 200.00,
      payment_method: 'credit_card'
    };

    const result1 = await createPayment(testInput);
    const result2 = await createPayment(testInput);

    expect(result1.transaction_id).toBeDefined();
    expect(result2.transaction_id).toBeDefined();
    expect(result1.transaction_id).not.toEqual(result2.transaction_id);
    expect(result1.transaction_id?.startsWith('txn_')).toBe(true);
    expect(result2.transaction_id?.startsWith('txn_')).toBe(true);
  });

  it('should handle decimal amounts correctly', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 99.99,
      payment_method: 'credit_card'
    };

    const result = await createPayment(testInput);

    expect(result.amount).toEqual(99.99);
    expect(typeof result.amount).toBe('number');

    // Verify in database
    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, result.id))
      .execute();

    expect(parseFloat(payments[0].amount)).toEqual(99.99);
  });

  it('should throw error when booking does not exist', async () => {
    const testInput: CreatePaymentInput = {
      booking_id: 99999, // Non-existent booking ID
      amount: 100.00,
      payment_method: 'credit_card'
    };

    await expect(createPayment(testInput)).rejects.toThrow(/booking not found/i);
  });

  it('should handle large amounts', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 9999.99,
      payment_method: 'bank_transfer'
    };

    const result = await createPayment(testInput);

    expect(result.amount).toEqual(9999.99);
    expect(result.payment_method).toEqual('bank_transfer');
  });

  it('should create multiple payments for same booking', async () => {
    const { booking } = await createPrerequisiteData();

    const testInput1: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 100.00,
      payment_method: 'credit_card'
    };

    const testInput2: CreatePaymentInput = {
      booking_id: booking.id,
      amount: 150.00,
      payment_method: 'paypal'
    };

    const result1 = await createPayment(testInput1);
    const result2 = await createPayment(testInput2);

    expect(result1.id).not.toEqual(result2.id);
    expect(result1.booking_id).toEqual(booking.id);
    expect(result2.booking_id).toEqual(booking.id);
    expect(result1.amount).toEqual(100.00);
    expect(result2.amount).toEqual(150.00);

    // Verify both payments exist in database
    const payments = await db.select()
      .from(paymentsTable)
      .where(eq(paymentsTable.booking_id, booking.id))
      .execute();

    expect(payments).toHaveLength(2);
  });
});