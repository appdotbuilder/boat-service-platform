import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, serviceProviderProfilesTable } from '../db/schema';
import { type CreateServiceProviderProfileInput, type UpdateServiceProviderProfileInput } from '../schema';
import { 
  createServiceProviderProfile, 
  getServiceProviderProfile, 
  getAllServiceProviders, 
  updateServiceProviderProfile, 
  deleteServiceProviderProfile 
} from '../handlers/service_providers';
import { eq } from 'drizzle-orm';

describe('Service Provider Handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a service provider user
  const createServiceProviderUser = async () => {
    const result = await db.insert(usersTable)
      .values({
        email: 'provider@test.com',
        password_hash: 'hashed_password',
        first_name: 'John',
        last_name: 'Marine',
        phone: '555-0123',
        role: 'service_provider'
      })
      .returning()
      .execute();
    
    return result[0];
  };

  // Helper function to create a customer user
  const createCustomerUser = async () => {
    const result = await db.insert(usersTable)
      .values({
        email: 'customer@test.com',
        password_hash: 'hashed_password',
        first_name: 'Jane',
        last_name: 'Customer',
        phone: '555-0124',
        role: 'customer'
      })
      .returning()
      .execute();
    
    return result[0];
  };

  describe('createServiceProviderProfile', () => {
    it('should create a service provider profile', async () => {
      const user = await createServiceProviderUser();
      
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      const result = await createServiceProviderProfile(input);

      expect(result.user_id).toEqual(user.id);
      expect(result.company_name).toEqual('Marine Services Inc.');
      expect(result.description).toEqual('Professional boat maintenance and repair');
      expect(result.service_areas).toEqual('["Miami", "Fort Lauderdale"]');
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should save profile to database', async () => {
      const user = await createServiceProviderUser();
      
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      const result = await createServiceProviderProfile(input);

      const profiles = await db.select()
        .from(serviceProviderProfilesTable)
        .where(eq(serviceProviderProfilesTable.id, result.id))
        .execute();

      expect(profiles).toHaveLength(1);
      expect(profiles[0].company_name).toEqual('Marine Services Inc.');
      expect(profiles[0].user_id).toEqual(user.id);
    });

    it('should create profile with nullable fields', async () => {
      const user = await createServiceProviderUser();
      
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Basic Marine Services',
        description: null,
        service_areas: null
      };

      const result = await createServiceProviderProfile(input);

      expect(result.company_name).toEqual('Basic Marine Services');
      expect(result.description).toBeNull();
      expect(result.service_areas).toBeNull();
    });

    it('should reject non-service-provider user', async () => {
      const user = await createCustomerUser();
      
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      await expect(createServiceProviderProfile(input)).rejects.toThrow(/service_provider role/i);
    });

    it('should reject non-existent user', async () => {
      const input: CreateServiceProviderProfileInput = {
        user_id: 99999,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      await expect(createServiceProviderProfile(input)).rejects.toThrow(/User not found/i);
    });

    it('should reject duplicate profile for same user', async () => {
      const user = await createServiceProviderUser();
      
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      await createServiceProviderProfile(input);
      
      await expect(createServiceProviderProfile(input)).rejects.toThrow(/already exists/i);
    });
  });

  describe('getServiceProviderProfile', () => {
    it('should get service provider profile by user ID', async () => {
      const user = await createServiceProviderUser();
      
      // Create profile first
      const input: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance and repair',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      const createdProfile = await createServiceProviderProfile(input);

      // Get profile
      const result = await getServiceProviderProfile(user.id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(createdProfile.id);
      expect(result!.company_name).toEqual('Marine Services Inc.');
      expect(result!.user_id).toEqual(user.id);
    });

    it('should return null for non-existent profile', async () => {
      const user = await createServiceProviderUser();
      
      const result = await getServiceProviderProfile(user.id);

      expect(result).toBeNull();
    });

    it('should return null for non-existent user', async () => {
      const result = await getServiceProviderProfile(99999);

      expect(result).toBeNull();
    });
  });

  describe('getAllServiceProviders', () => {
    it('should return all service provider profiles', async () => {
      // Create multiple service provider users and profiles
      const user1 = await createServiceProviderUser();
      const user2 = await db.insert(usersTable)
        .values({
          email: 'provider2@test.com',
          password_hash: 'hashed_password',
          first_name: 'Bob',
          last_name: 'Marine',
          phone: '555-0125',
          role: 'service_provider'
        })
        .returning()
        .execute();

      const profile1Input: CreateServiceProviderProfileInput = {
        user_id: user1.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance',
        service_areas: '["Miami"]'
      };

      const profile2Input: CreateServiceProviderProfileInput = {
        user_id: user2[0].id,
        company_name: 'Ocean Repairs LLC',
        description: 'Yacht repair specialists',
        service_areas: '["Fort Lauderdale"]'
      };

      await createServiceProviderProfile(profile1Input);
      await createServiceProviderProfile(profile2Input);

      const result = await getAllServiceProviders();

      expect(result).toHaveLength(2);
      expect(result.some(p => p.company_name === 'Marine Services Inc.')).toBe(true);
      expect(result.some(p => p.company_name === 'Ocean Repairs LLC')).toBe(true);
    });

    it('should return empty array when no profiles exist', async () => {
      const result = await getAllServiceProviders();

      expect(result).toHaveLength(0);
    });
  });

  describe('updateServiceProviderProfile', () => {
    it('should update service provider profile', async () => {
      const user = await createServiceProviderUser();
      
      // Create profile first
      const createInput: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance',
        service_areas: '["Miami"]'
      };

      const createdProfile = await createServiceProviderProfile(createInput);

      // Update profile
      const updateInput: UpdateServiceProviderProfileInput = {
        id: createdProfile.id,
        company_name: 'Updated Marine Services',
        description: 'Updated description',
        service_areas: '["Miami", "Fort Lauderdale"]'
      };

      const result = await updateServiceProviderProfile(updateInput);

      expect(result.company_name).toEqual('Updated Marine Services');
      expect(result.description).toEqual('Updated description');
      expect(result.service_areas).toEqual('["Miami", "Fort Lauderdale"]');
      expect(result.updated_at.getTime()).toBeGreaterThan(createdProfile.updated_at.getTime());
    });

    it('should update only provided fields', async () => {
      const user = await createServiceProviderUser();
      
      const createInput: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance',
        service_areas: '["Miami"]'
      };

      const createdProfile = await createServiceProviderProfile(createInput);

      // Update only company name
      const updateInput: UpdateServiceProviderProfileInput = {
        id: createdProfile.id,
        company_name: 'Updated Marine Services'
      };

      const result = await updateServiceProviderProfile(updateInput);

      expect(result.company_name).toEqual('Updated Marine Services');
      expect(result.description).toEqual('Professional boat maintenance');
      expect(result.service_areas).toEqual('["Miami"]');
    });

    it('should handle nullable field updates', async () => {
      const user = await createServiceProviderUser();
      
      const createInput: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance',
        service_areas: '["Miami"]'
      };

      const createdProfile = await createServiceProviderProfile(createInput);

      // Set description to null
      const updateInput: UpdateServiceProviderProfileInput = {
        id: createdProfile.id,
        description: null
      };

      const result = await updateServiceProviderProfile(updateInput);

      expect(result.description).toBeNull();
      expect(result.company_name).toEqual('Marine Services Inc.');
    });

    it('should reject update of non-existent profile', async () => {
      const updateInput: UpdateServiceProviderProfileInput = {
        id: 99999,
        company_name: 'Updated Marine Services'
      };

      await expect(updateServiceProviderProfile(updateInput)).rejects.toThrow(/not found/i);
    });
  });

  describe('deleteServiceProviderProfile', () => {
    it('should delete service provider profile', async () => {
      const user = await createServiceProviderUser();
      
      // Create profile first
      const createInput: CreateServiceProviderProfileInput = {
        user_id: user.id,
        company_name: 'Marine Services Inc.',
        description: 'Professional boat maintenance',
        service_areas: '["Miami"]'
      };

      const createdProfile = await createServiceProviderProfile(createInput);

      // Delete profile
      const result = await deleteServiceProviderProfile(createdProfile.id);

      expect(result.success).toBe(true);

      // Verify profile is deleted
      const profiles = await db.select()
        .from(serviceProviderProfilesTable)
        .where(eq(serviceProviderProfilesTable.id, createdProfile.id))
        .execute();

      expect(profiles).toHaveLength(0);
    });

    it('should reject deletion of non-existent profile', async () => {
      await expect(deleteServiceProviderProfile(99999)).rejects.toThrow(/not found/i);
    });
  });
});