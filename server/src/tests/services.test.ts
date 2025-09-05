import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, servicesTable } from '../db/schema';
import { type CreateServiceInput, type UpdateServiceInput } from '../schema';
import { 
  createService, 
  getService, 
  getServicesByProvider, 
  getAllServices, 
  getDefaultServices, 
  updateService, 
  deleteService, 
  createCustomServiceForCustomer 
} from '../handlers/services';
import { eq } from 'drizzle-orm';

// Test data
const testProvider = {
  email: 'provider@test.com',
  password_hash: 'hashedpassword',
  first_name: 'John',
  last_name: 'Provider',
  phone: '+1234567890',
  role: 'service_provider' as const
};

const testDefaultService: CreateServiceInput = {
  provider_id: null,
  name: 'Engine Maintenance',
  description: 'Complete engine inspection and maintenance',
  price: 299.99,
  service_type: 'default'
};

const testCustomService: CreateServiceInput = {
  provider_id: 1, // Will be set after creating provider
  name: 'Custom Boat Cleaning',
  description: 'Specialized cleaning service for luxury yachts',
  price: 150.50,
  service_type: 'custom'
};

describe('createService', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a default service', async () => {
    const result = await createService(testDefaultService);

    expect(result.name).toEqual('Engine Maintenance');
    expect(result.description).toEqual(testDefaultService.description);
    expect(result.price).toEqual(299.99);
    expect(typeof result.price).toBe('number');
    expect(result.provider_id).toBeNull();
    expect(result.service_type).toEqual('default');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a custom service with provider', async () => {
    // First create a provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    const serviceInput = {
      ...testCustomService,
      provider_id: providerResult[0].id
    };

    const result = await createService(serviceInput);

    expect(result.name).toEqual('Custom Boat Cleaning');
    expect(result.price).toEqual(150.50);
    expect(result.provider_id).toEqual(providerResult[0].id);
    expect(result.service_type).toEqual('custom');
  });

  it('should save service to database', async () => {
    const result = await createService(testDefaultService);

    const services = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.id, result.id))
      .execute();

    expect(services).toHaveLength(1);
    expect(services[0].name).toEqual('Engine Maintenance');
    expect(parseFloat(services[0].price)).toEqual(299.99);
  });
});

describe('getService', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return service by id', async () => {
    const createdService = await createService(testDefaultService);
    const result = await getService(createdService.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdService.id);
    expect(result!.name).toEqual('Engine Maintenance');
    expect(result!.price).toEqual(299.99);
    expect(typeof result!.price).toBe('number');
  });

  it('should return null for non-existent service', async () => {
    const result = await getService(999);
    expect(result).toBeNull();
  });
});

describe('getServicesByProvider', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return services for specific provider', async () => {
    // Create provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    const providerId = providerResult[0].id;

    // Create services for provider
    await createService({
      ...testCustomService,
      provider_id: providerId
    });
    
    await createService({
      provider_id: providerId,
      name: 'Another Service',
      description: 'Another service by same provider',
      price: 100.00,
      service_type: 'custom'
    });

    // Create a default service (should not be included)
    await createService(testDefaultService);

    const result = await getServicesByProvider(providerId);

    expect(result).toHaveLength(2);
    expect(result.every(service => service.provider_id === providerId)).toBe(true);
    expect(result[0].price).toEqual(150.50);
    expect(typeof result[0].price).toBe('number');
  });

  it('should return empty array for provider with no services', async () => {
    const result = await getServicesByProvider(999);
    expect(result).toHaveLength(0);
  });
});

describe('getAllServices', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all services', async () => {
    // Create provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    // Create different types of services
    await createService(testDefaultService);
    await createService({
      ...testCustomService,
      provider_id: providerResult[0].id
    });

    const result = await getAllServices();

    expect(result).toHaveLength(2);
    expect(result.some(service => service.provider_id === null)).toBe(true);
    expect(result.some(service => service.provider_id === providerResult[0].id)).toBe(true);
    expect(result.every(service => typeof service.price === 'number')).toBe(true);
  });

  it('should return empty array when no services exist', async () => {
    const result = await getAllServices();
    expect(result).toHaveLength(0);
  });
});

describe('getDefaultServices', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return only default services', async () => {
    // Create provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    // Create default service
    await createService(testDefaultService);

    // Create custom service (should not be included)
    await createService({
      ...testCustomService,
      provider_id: providerResult[0].id
    });

    const result = await getDefaultServices();

    expect(result).toHaveLength(1);
    expect(result[0].provider_id).toBeNull();
    expect(result[0].service_type).toEqual('default');
    expect(result[0].price).toEqual(299.99);
    expect(typeof result[0].price).toBe('number');
  });

  it('should return empty array when no default services exist', async () => {
    const result = await getDefaultServices();
    expect(result).toHaveLength(0);
  });
});

describe('updateService', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update service fields', async () => {
    const createdService = await createService(testDefaultService);

    const updateInput: UpdateServiceInput = {
      id: createdService.id,
      name: 'Updated Engine Service',
      price: 350.00
    };

    const result = await updateService(updateInput);

    expect(result.id).toEqual(createdService.id);
    expect(result.name).toEqual('Updated Engine Service');
    expect(result.price).toEqual(350.00);
    expect(typeof result.price).toBe('number');
    expect(result.description).toEqual(testDefaultService.description); // Should remain unchanged
    expect(result.updated_at > createdService.updated_at).toBe(true);
  });

  it('should update only provided fields', async () => {
    const createdService = await createService(testDefaultService);

    const updateInput: UpdateServiceInput = {
      id: createdService.id,
      description: 'Updated description only'
    };

    const result = await updateService(updateInput);

    expect(result.name).toEqual(testDefaultService.name); // Should remain unchanged
    expect(result.description).toEqual('Updated description only');
    expect(result.price).toEqual(testDefaultService.price); // Should remain unchanged
  });

  it('should throw error for non-existent service', async () => {
    const updateInput: UpdateServiceInput = {
      id: 999,
      name: 'Non-existent service'
    };

    expect(updateService(updateInput)).rejects.toThrow(/not found/i);
  });
});

describe('deleteService', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete existing service', async () => {
    const createdService = await createService(testDefaultService);
    const result = await deleteService(createdService.id);

    expect(result.success).toBe(true);

    // Verify service is deleted
    const deletedService = await getService(createdService.id);
    expect(deletedService).toBeNull();
  });

  it('should return false for non-existent service', async () => {
    const result = await deleteService(999);
    expect(result.success).toBe(false);
  });
});

describe('createCustomServiceForCustomer', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create custom service for customer', async () => {
    // Create provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    const input = {
      ...testCustomService,
      provider_id: providerResult[0].id,
      customer_id: 123 // Customer ID for tracking
    };

    const result = await createCustomServiceForCustomer(input);

    expect(result.name).toEqual('Custom Boat Cleaning');
    expect(result.price).toEqual(150.50);
    expect(typeof result.price).toBe('number');
    expect(result.provider_id).toEqual(providerResult[0].id);
    expect(result.service_type).toEqual('custom'); // Should be forced to custom
    expect(result.id).toBeDefined();
  });

  it('should force service_type to custom', async () => {
    // Create provider
    const providerResult = await db.insert(usersTable)
      .values(testProvider)
      .returning()
      .execute();

    const input = {
      provider_id: providerResult[0].id,
      name: 'Test Service',
      description: 'Test description',
      price: 100.00,
      service_type: 'default' as const, // Try to set as default
      customer_id: 123
    };

    const result = await createCustomServiceForCustomer(input);

    expect(result.service_type).toEqual('custom'); // Should be forced to custom
  });
});