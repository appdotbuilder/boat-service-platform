import { db } from '../db';
import { boatsTable, usersTable, bookingsTable } from '../db/schema';
import { type Boat, type CreateBoatInput, type UpdateBoatInput } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createBoat = async (input: CreateBoatInput): Promise<Boat> => {
  try {
    // Validate that the customer exists and has the customer role
    const customer = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.customer_id))
      .execute();

    if (customer.length === 0) {
      throw new Error('Customer not found');
    }

    if (customer[0].role !== 'customer') {
      throw new Error('User must have customer role to create a boat');
    }

    // Insert the boat record
    const result = await db.insert(boatsTable)
      .values({
        customer_id: input.customer_id,
        make: input.make,
        model: input.model,
        boat_type: input.boat_type,
        engine_capacity: input.engine_capacity?.toString() || null,
        length_feet: input.length_feet?.toString() || null,
        year: input.year
      })
      .returning()
      .execute();

    const boat = result[0];
    return {
      ...boat,
      engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
      length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
    };
  } catch (error) {
    console.error('Boat creation failed:', error);
    throw error;
  }
};

export const getBoat = async (boatId: number): Promise<Boat | null> => {
  try {
    const boats = await db.select()
      .from(boatsTable)
      .where(eq(boatsTable.id, boatId))
      .execute();

    if (boats.length === 0) {
      return null;
    }

    const boat = boats[0];
    return {
      ...boat,
      engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
      length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
    };
  } catch (error) {
    console.error('Boat retrieval failed:', error);
    throw error;
  }
};

export const getBoatsByCustomer = async (customerId: number): Promise<Boat[]> => {
  try {
    // Validate that the customer exists
    const customer = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, customerId))
      .execute();

    if (customer.length === 0) {
      throw new Error('Customer not found');
    }

    const boats = await db.select()
      .from(boatsTable)
      .where(eq(boatsTable.customer_id, customerId))
      .execute();

    return boats.map(boat => ({
      ...boat,
      engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
      length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
    }));
  } catch (error) {
    console.error('Boats by customer retrieval failed:', error);
    throw error;
  }
};

export const getAllBoats = async (): Promise<Boat[]> => {
  try {
    const boats = await db.select()
      .from(boatsTable)
      .execute();

    return boats.map(boat => ({
      ...boat,
      engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
      length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
    }));
  } catch (error) {
    console.error('All boats retrieval failed:', error);
    throw error;
  }
};

export const updateBoat = async (input: UpdateBoatInput): Promise<Boat> => {
  try {
    // Check if boat exists
    const existingBoats = await db.select()
      .from(boatsTable)
      .where(eq(boatsTable.id, input.id))
      .execute();

    if (existingBoats.length === 0) {
      throw new Error('Boat not found');
    }

    // Prepare update values, only including defined fields
    const updateValues: any = {};
    if (input.make !== undefined) updateValues.make = input.make;
    if (input.model !== undefined) updateValues.model = input.model;
    if (input.boat_type !== undefined) updateValues.boat_type = input.boat_type;
    if (input.engine_capacity !== undefined) {
      updateValues.engine_capacity = input.engine_capacity?.toString() || null;
    }
    if (input.length_feet !== undefined) {
      updateValues.length_feet = input.length_feet?.toString() || null;
    }
    if (input.year !== undefined) updateValues.year = input.year;

    // Add updated_at timestamp
    updateValues.updated_at = new Date();

    const result = await db.update(boatsTable)
      .set(updateValues)
      .where(eq(boatsTable.id, input.id))
      .returning()
      .execute();

    const boat = result[0];
    return {
      ...boat,
      engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
      length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
    };
  } catch (error) {
    console.error('Boat update failed:', error);
    throw error;
  }
};

export const deleteBoat = async (boatId: number): Promise<{ success: boolean }> => {
  try {
    // Check if boat exists
    const existingBoats = await db.select()
      .from(boatsTable)
      .where(eq(boatsTable.id, boatId))
      .execute();

    if (existingBoats.length === 0) {
      throw new Error('Boat not found');
    }

    // Check if there are any bookings associated with this boat
    const bookings = await db.select()
      .from(bookingsTable)
      .where(eq(bookingsTable.boat_id, boatId))
      .execute();

    if (bookings.length > 0) {
      throw new Error('Cannot delete boat with existing bookings');
    }

    // Delete the boat
    await db.delete(boatsTable)
      .where(eq(boatsTable.id, boatId))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Boat deletion failed:', error);
    throw error;
  }
};