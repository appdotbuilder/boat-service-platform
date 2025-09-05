import { db } from '../db';
import { usersTable } from '../db/schema';
import { type User, type UpdateUserInput } from '../schema';
import { eq } from 'drizzle-orm';

export const getUser = async (userId: number): Promise<User | null> => {
  try {
    const result = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error('Get user failed:', error);
    throw error;
  }
};

export const getAllUsers = async (): Promise<User[]> => {
  try {
    const result = await db.select()
      .from(usersTable)
      .execute();

    return result;
  } catch (error) {
    console.error('Get all users failed:', error);
    throw error;
  }
};

export const updateUser = async (input: UpdateUserInput): Promise<User> => {
  try {
    // First check if user exists
    const existingUser = await getUser(input.id);
    if (!existingUser) {
      throw new Error(`User with id ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: Partial<typeof usersTable.$inferInsert> = {
      updated_at: new Date(),
    };

    if (input.email !== undefined) {
      updateData.email = input.email;
    }
    if (input.first_name !== undefined) {
      updateData.first_name = input.first_name;
    }
    if (input.last_name !== undefined) {
      updateData.last_name = input.last_name;
    }
    if (input.phone !== undefined) {
      updateData.phone = input.phone;
    }

    const result = await db.update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, input.id))
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Update user failed:', error);
    throw error;
  }
};

export const deleteUser = async (userId: number): Promise<{ success: boolean }> => {
  try {
    // Check if user exists
    const existingUser = await getUser(userId);
    if (!existingUser) {
      throw new Error(`User with id ${userId} not found`);
    }

    await db.delete(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    return { success: true };
  } catch (error) {
    console.error('Delete user failed:', error);
    throw error;
  }
};