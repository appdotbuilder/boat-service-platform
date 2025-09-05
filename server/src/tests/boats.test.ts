import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, boatsTable, bookingsTable, servicesTable } from '../db/schema';
import { type CreateBoatInput, type UpdateBoatInput } from '../schema';
import { 
  createBoat, 
  getBoat, 
  getBoatsByCustomer, 
  getAllBoats, 
  updateBoat, 
  deleteBoat 
} from '../handlers/boats';
import { eq } from 'drizzle-orm';

// Test data
const testCustomer = {
  email: 'customer@test.com',
  password_hash: 'hashed_password',
  first_name: 'John',
  last_name: 'Doe',
  phone: '123-456-7890',
  role: 'customer' as const
};

const testServiceProvider = {
  email: 'provider@test.com',
  password_hash: 'hashed_password',
  first_name: 'Jane',
  last_name: 'Smith',
  phone: '098-765-4321',
  role: 'service_provider' as const
};

const testBoatInput: CreateBoatInput = {
  customer_id: 1, // Will be set after customer creation
  make: 'Sea Ray',
  model: 'Sundancer 350',
  boat_type: 'yacht',
  engine_capacity: 350.5,
  length_feet: 35.2,
  year: 2020
};

const testBoatInputMinimal: CreateBoatInput = {
  customer_id: 1, // Will be set after customer creation
  make: 'Boston Whaler',
  model: 'Outrage 240',
  boat_type: 'motorboat',
  engine_capacity: null,
  length_feet: null,
  year: 2019
};

describe('Boat Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('createBoat', () => {
    it('should create a boat with all fields', async () => {
      // Create a customer first
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };

      const result = await createBoat(boatInput);

      expect(result.id).toBeDefined();
      expect(result.customer_id).toEqual(customerId);
      expect(result.make).toEqual('Sea Ray');
      expect(result.model).toEqual('Sundancer 350');
      expect(result.boat_type).toEqual('yacht');
      expect(result.engine_capacity).toEqual(350.5);
      expect(result.length_feet).toEqual(35.2);
      expect(result.year).toEqual(2020);
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
      expect(typeof result.engine_capacity).toBe('number');
      expect(typeof result.length_feet).toBe('number');
    });

    it('should create a boat with minimal fields (null engine_capacity and length_feet)', async () => {
      // Create a customer first
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInputMinimal, customer_id: customerId };

      const result = await createBoat(boatInput);

      expect(result.id).toBeDefined();
      expect(result.customer_id).toEqual(customerId);
      expect(result.make).toEqual('Boston Whaler');
      expect(result.model).toEqual('Outrage 240');
      expect(result.boat_type).toEqual('motorboat');
      expect(result.engine_capacity).toBeNull();
      expect(result.length_feet).toBeNull();
      expect(result.year).toEqual(2019);
    });

    it('should save boat to database correctly', async () => {
      // Create a customer first
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };

      const result = await createBoat(boatInput);

      // Verify in database
      const boats = await db.select()
        .from(boatsTable)
        .where(eq(boatsTable.id, result.id))
        .execute();

      expect(boats).toHaveLength(1);
      expect(boats[0].make).toEqual('Sea Ray');
      expect(boats[0].model).toEqual('Sundancer 350');
      expect(parseFloat(boats[0].engine_capacity!)).toEqual(350.5);
      expect(parseFloat(boats[0].length_feet!)).toEqual(35.2);
    });

    it('should throw error when customer does not exist', async () => {
      const boatInput = { ...testBoatInput, customer_id: 999 };

      await expect(createBoat(boatInput)).rejects.toThrow(/customer not found/i);
    });

    it('should throw error when user is not a customer', async () => {
      // Create a service provider instead of customer
      const providerResult = await db.insert(usersTable)
        .values(testServiceProvider)
        .returning()
        .execute();
      
      const providerId = providerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: providerId };

      await expect(createBoat(boatInput)).rejects.toThrow(/customer role/i);
    });
  });

  describe('getBoat', () => {
    it('should retrieve existing boat', async () => {
      // Create customer and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      const result = await getBoat(createdBoat.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdBoat.id);
      expect(result!.make).toEqual('Sea Ray');
      expect(result!.model).toEqual('Sundancer 350');
      expect(result!.engine_capacity).toEqual(350.5);
      expect(result!.length_feet).toEqual(35.2);
      expect(typeof result!.engine_capacity).toBe('number');
      expect(typeof result!.length_feet).toBe('number');
    });

    it('should return null for non-existent boat', async () => {
      const result = await getBoat(999);
      expect(result).toBeNull();
    });
  });

  describe('getBoatsByCustomer', () => {
    it('should retrieve all boats for a customer', async () => {
      // Create customer
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;

      // Create two boats
      const boat1Input = { ...testBoatInput, customer_id: customerId };
      const boat2Input = { ...testBoatInputMinimal, customer_id: customerId };
      
      await createBoat(boat1Input);
      await createBoat(boat2Input);

      const result = await getBoatsByCustomer(customerId);

      expect(result).toHaveLength(2);
      expect(result[0].customer_id).toEqual(customerId);
      expect(result[1].customer_id).toEqual(customerId);
      
      // Verify numeric conversions
      const boatWithNumericFields = result.find(b => b.engine_capacity !== null);
      expect(typeof boatWithNumericFields!.engine_capacity).toBe('number');
      expect(typeof boatWithNumericFields!.length_feet).toBe('number');
    });

    it('should return empty array for customer with no boats', async () => {
      // Create customer but no boats
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const result = await getBoatsByCustomer(customerId);

      expect(result).toHaveLength(0);
    });

    it('should throw error when customer does not exist', async () => {
      await expect(getBoatsByCustomer(999)).rejects.toThrow(/customer not found/i);
    });
  });

  describe('getAllBoats', () => {
    it('should retrieve all boats in the system', async () => {
      // Create two customers
      const customer1Result = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customer2Result = await db.insert(usersTable)
        .values({ ...testCustomer, email: 'customer2@test.com' })
        .returning()
        .execute();
      
      const customer1Id = customer1Result[0].id;
      const customer2Id = customer2Result[0].id;

      // Create boats for both customers
      await createBoat({ ...testBoatInput, customer_id: customer1Id });
      await createBoat({ ...testBoatInputMinimal, customer_id: customer2Id });

      const result = await getAllBoats();

      expect(result).toHaveLength(2);
      expect(result.map(b => b.customer_id).sort()).toEqual([customer1Id, customer2Id].sort());
      
      // Verify numeric conversions
      const boatWithNumericFields = result.find(b => b.engine_capacity !== null);
      expect(typeof boatWithNumericFields!.engine_capacity).toBe('number');
      expect(typeof boatWithNumericFields!.length_feet).toBe('number');
    });

    it('should return empty array when no boats exist', async () => {
      const result = await getAllBoats();
      expect(result).toHaveLength(0);
    });
  });

  describe('updateBoat', () => {
    it('should update boat with all fields', async () => {
      // Create customer and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      const updateInput: UpdateBoatInput = {
        id: createdBoat.id,
        make: 'Yamaha',
        model: 'AR240',
        boat_type: 'speedboat',
        engine_capacity: 400.0,
        length_feet: 24.0,
        year: 2021
      };

      const result = await updateBoat(updateInput);

      expect(result.id).toEqual(createdBoat.id);
      expect(result.make).toEqual('Yamaha');
      expect(result.model).toEqual('AR240');
      expect(result.boat_type).toEqual('speedboat');
      expect(result.engine_capacity).toEqual(400.0);
      expect(result.length_feet).toEqual(24.0);
      expect(result.year).toEqual(2021);
      expect(typeof result.engine_capacity).toBe('number');
      expect(typeof result.length_feet).toBe('number');
    });

    it('should update boat with partial fields', async () => {
      // Create customer and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      const updateInput: UpdateBoatInput = {
        id: createdBoat.id,
        make: 'Yamaha',
        engine_capacity: null // Set to null
      };

      const result = await updateBoat(updateInput);

      expect(result.make).toEqual('Yamaha');
      expect(result.model).toEqual('Sundancer 350'); // Unchanged
      expect(result.engine_capacity).toBeNull();
      expect(result.length_feet).toEqual(35.2); // Unchanged
    });

    it('should save updated boat to database', async () => {
      // Create customer and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      const updateInput: UpdateBoatInput = {
        id: createdBoat.id,
        make: 'Updated Make'
      };

      await updateBoat(updateInput);

      // Verify in database
      const boats = await db.select()
        .from(boatsTable)
        .where(eq(boatsTable.id, createdBoat.id))
        .execute();

      expect(boats).toHaveLength(1);
      expect(boats[0].make).toEqual('Updated Make');
    });

    it('should throw error when boat does not exist', async () => {
      const updateInput: UpdateBoatInput = {
        id: 999,
        make: 'Updated Make'
      };

      await expect(updateBoat(updateInput)).rejects.toThrow(/boat not found/i);
    });
  });

  describe('deleteBoat', () => {
    it('should delete boat successfully', async () => {
      // Create customer and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      const result = await deleteBoat(createdBoat.id);

      expect(result.success).toBe(true);

      // Verify boat is deleted from database
      const boats = await db.select()
        .from(boatsTable)
        .where(eq(boatsTable.id, createdBoat.id))
        .execute();

      expect(boats).toHaveLength(0);
    });

    it('should throw error when boat does not exist', async () => {
      await expect(deleteBoat(999)).rejects.toThrow(/boat not found/i);
    });

    it('should throw error when boat has existing bookings', async () => {
      // Create customer, service provider, service, and boat
      const customerResult = await db.insert(usersTable)
        .values(testCustomer)
        .returning()
        .execute();
      
      const providerResult = await db.insert(usersTable)
        .values(testServiceProvider)
        .returning()
        .execute();
      
      const customerId = customerResult[0].id;
      const providerId = providerResult[0].id;
      
      const boatInput = { ...testBoatInput, customer_id: customerId };
      const createdBoat = await createBoat(boatInput);

      // Create a service
      const serviceResult = await db.insert(servicesTable)
        .values({
          provider_id: providerId,
          name: 'Test Service',
          description: 'A test service',
          price: '100.00',
          service_type: 'custom'
        })
        .returning()
        .execute();

      const serviceId = serviceResult[0].id;

      // Create a booking
      await db.insert(bookingsTable)
        .values({
          customer_id: customerId,
          provider_id: providerId,
          boat_id: createdBoat.id,
          service_id: serviceId,
          status: 'pending',
          scheduled_date: new Date(),
          notes: null
        })
        .execute();

      await expect(deleteBoat(createdBoat.id)).rejects.toThrow(/existing bookings/i);
    });
  });
});