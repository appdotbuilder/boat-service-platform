import { db } from '../db';
import { serviceProviderProfilesTable, usersTable } from '../db/schema';
import { type ServiceProviderProfile, type CreateServiceProviderProfileInput, type UpdateServiceProviderProfileInput } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createServiceProviderProfile = async (input: CreateServiceProviderProfileInput): Promise<ServiceProviderProfile> => {
  try {
    // Validate that the user exists and has the service_provider role
    const users = await db.select()
      .from(usersTable)
      .where(and(
        eq(usersTable.id, input.user_id),
        eq(usersTable.role, 'service_provider')
      ))
      .execute();

    if (users.length === 0) {
      throw new Error('User not found or does not have service_provider role');
    }

    // Check if profile already exists for this user
    const existingProfiles = await db.select()
      .from(serviceProviderProfilesTable)
      .where(eq(serviceProviderProfilesTable.user_id, input.user_id))
      .execute();

    if (existingProfiles.length > 0) {
      throw new Error('Service provider profile already exists for this user');
    }

    // Insert service provider profile
    const result = await db.insert(serviceProviderProfilesTable)
      .values({
        user_id: input.user_id,
        company_name: input.company_name,
        description: input.description,
        service_areas: input.service_areas
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Service provider profile creation failed:', error);
    throw error;
  }
};

export const getServiceProviderProfile = async (userId: number): Promise<ServiceProviderProfile | null> => {
  try {
    const profiles = await db.select()
      .from(serviceProviderProfilesTable)
      .where(eq(serviceProviderProfilesTable.user_id, userId))
      .execute();

    return profiles.length > 0 ? profiles[0] : null;
  } catch (error) {
    console.error('Failed to get service provider profile:', error);
    throw error;
  }
};

export const getAllServiceProviders = async (): Promise<ServiceProviderProfile[]> => {
  try {
    const profiles = await db.select()
      .from(serviceProviderProfilesTable)
      .execute();

    return profiles;
  } catch (error) {
    console.error('Failed to get all service providers:', error);
    throw error;
  }
};

export const updateServiceProviderProfile = async (input: UpdateServiceProviderProfileInput): Promise<ServiceProviderProfile> => {
  try {
    // Check if profile exists
    const existingProfiles = await db.select()
      .from(serviceProviderProfilesTable)
      .where(eq(serviceProviderProfilesTable.id, input.id))
      .execute();

    if (existingProfiles.length === 0) {
      throw new Error('Service provider profile not found');
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.company_name !== undefined) {
      updateData.company_name = input.company_name;
    }
    if (input.description !== undefined) {
      updateData.description = input.description;
    }
    if (input.service_areas !== undefined) {
      updateData.service_areas = input.service_areas;
    }

    // Update profile
    const result = await db.update(serviceProviderProfilesTable)
      .set(updateData)
      .where(eq(serviceProviderProfilesTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Service provider profile update failed:', error);
    throw error;
  }
};

export const deleteServiceProviderProfile = async (profileId: number): Promise<{ success: boolean }> => {
  try {
    // Check if profile exists
    const existingProfiles = await db.select()
      .from(serviceProviderProfilesTable)
      .where(eq(serviceProviderProfilesTable.id, profileId))
      .execute();

    if (existingProfiles.length === 0) {
      throw new Error('Service provider profile not found');
    }

    // Delete the profile
    await db.delete(serviceProviderProfilesTable)
      .where(eq(serviceProviderProfilesTable.id, profileId))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Service provider profile deletion failed:', error);
    throw error;
  }
};