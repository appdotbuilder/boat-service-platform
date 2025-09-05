import { db } from '../db';
import { servicesTable } from '../db/schema';
import { type Service, type CreateServiceInput, type UpdateServiceInput } from '../schema';
import { eq, isNull } from 'drizzle-orm';

export const createService = async (input: CreateServiceInput): Promise<Service> => {
  try {
    const result = await db.insert(servicesTable)
      .values({
        provider_id: input.provider_id,
        name: input.name,
        description: input.description,
        price: input.price.toString(), // Convert number to string for numeric column
        service_type: input.service_type
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const service = result[0];
    return {
      ...service,
      price: parseFloat(service.price) // Convert string back to number
    };
  } catch (error) {
    console.error('Service creation failed:', error);
    throw error;
  }
};

export const getService = async (serviceId: number): Promise<Service | null> => {
  try {
    const result = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.id, serviceId))
      .execute();

    if (result.length === 0) {
      return null;
    }

    // Convert numeric fields back to numbers
    const service = result[0];
    return {
      ...service,
      price: parseFloat(service.price)
    };
  } catch (error) {
    console.error('Failed to get service:', error);
    throw error;
  }
};

export const getServicesByProvider = async (providerId: number): Promise<Service[]> => {
  try {
    const result = await db.select()
      .from(servicesTable)
      .where(eq(servicesTable.provider_id, providerId))
      .execute();

    // Convert numeric fields back to numbers for all services
    return result.map(service => ({
      ...service,
      price: parseFloat(service.price)
    }));
  } catch (error) {
    console.error('Failed to get services by provider:', error);
    throw error;
  }
};

export const getAllServices = async (): Promise<Service[]> => {
  try {
    const result = await db.select()
      .from(servicesTable)
      .execute();

    // Convert numeric fields back to numbers for all services
    return result.map(service => ({
      ...service,
      price: parseFloat(service.price)
    }));
  } catch (error) {
    console.error('Failed to get all services:', error);
    throw error;
  }
};

export const getDefaultServices = async (): Promise<Service[]> => {
  try {
    const result = await db.select()
      .from(servicesTable)
      .where(isNull(servicesTable.provider_id))
      .execute();

    // Convert numeric fields back to numbers for all services
    return result.map(service => ({
      ...service,
      price: parseFloat(service.price)
    }));
  } catch (error) {
    console.error('Failed to get default services:', error);
    throw error;
  }
};

export const updateService = async (input: UpdateServiceInput): Promise<Service> => {
  try {
    // Build update object with only provided fields
    const updateData: any = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.price !== undefined) updateData.price = input.price.toString(); // Convert number to string

    // Add updated_at timestamp
    updateData.updated_at = new Date();

    const result = await db.update(servicesTable)
      .set(updateData)
      .where(eq(servicesTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Service with id ${input.id} not found`);
    }

    // Convert numeric fields back to numbers
    const service = result[0];
    return {
      ...service,
      price: parseFloat(service.price)
    };
  } catch (error) {
    console.error('Service update failed:', error);
    throw error;
  }
};

export const deleteService = async (serviceId: number): Promise<{ success: boolean }> => {
  try {
    const result = await db.delete(servicesTable)
      .where(eq(servicesTable.id, serviceId))
      .returning()
      .execute();

    return { success: result.length > 0 };
  } catch (error) {
    console.error('Service deletion failed:', error);
    throw error;
  }
};

export const createCustomServiceForCustomer = async (input: CreateServiceInput & { customer_id: number }): Promise<Service> => {
  try {
    const result = await db.insert(servicesTable)
      .values({
        provider_id: input.provider_id,
        name: input.name,
        description: input.description,
        price: input.price.toString(), // Convert number to string for numeric column
        service_type: 'custom' // Force custom type for this handler
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const service = result[0];
    return {
      ...service,
      price: parseFloat(service.price) // Convert string back to number
    };
  } catch (error) {
    console.error('Custom service creation failed:', error);
    throw error;
  }
};