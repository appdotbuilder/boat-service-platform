import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserInput } from '../schema';
import { getUser, getAllUsers, updateUser, deleteUser } from '../handlers/users';
import { eq } from 'drizzle-orm';

describe('User handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('getUser', () => {
    it('should return a user when found', async () => {
      // Create a test user
      const testUser = await db.insert(usersTable)
        .values({
          email: 'test@example.com',
          password_hash: 'hashed_password',
          first_name: 'John',
          last_name: 'Doe',
          phone: '+1234567890',
          role: 'customer',
        })
        .returning()
        .execute();

      const result = await getUser(testUser[0].id);

      expect(result).not.toBeNull();
      expect(result!.id).toEqual(testUser[0].id);
      expect(result!.email).toEqual('test@example.com');
      expect(result!.first_name).toEqual('John');
      expect(result!.last_name).toEqual('Doe');
      expect(result!.phone).toEqual('+1234567890');
      expect(result!.role).toEqual('customer');
      expect(result!.created_at).toBeInstanceOf(Date);
      expect(result!.updated_at).toBeInstanceOf(Date);
    });

    it('should return null when user not found', async () => {
      const result = await getUser(999);
      expect(result).toBeNull();
    });
  });

  describe('getAllUsers', () => {
    it('should return empty array when no users exist', async () => {
      const result = await getAllUsers();
      expect(result).toEqual([]);
    });

    it('should return all users', async () => {
      // Create multiple test users
      await db.insert(usersTable)
        .values([
          {
            email: 'user1@example.com',
            password_hash: 'hashed_password1',
            first_name: 'John',
            last_name: 'Doe',
            role: 'customer',
          },
          {
            email: 'user2@example.com',
            password_hash: 'hashed_password2',
            first_name: 'Jane',
            last_name: 'Smith',
            role: 'service_provider',
          },
          {
            email: 'admin@example.com',
            password_hash: 'hashed_password3',
            first_name: 'Admin',
            last_name: 'User',
            role: 'admin',
          },
        ])
        .execute();

      const result = await getAllUsers();

      expect(result).toHaveLength(3);
      expect(result.map(u => u.email)).toEqual(
        expect.arrayContaining(['user1@example.com', 'user2@example.com', 'admin@example.com'])
      );
      expect(result.map(u => u.role)).toEqual(
        expect.arrayContaining(['customer', 'service_provider', 'admin'])
      );
    });
  });

  describe('updateUser', () => {
    it('should update user with all fields', async () => {
      // Create a test user
      const testUser = await db.insert(usersTable)
        .values({
          email: 'original@example.com',
          password_hash: 'hashed_password',
          first_name: 'Original',
          last_name: 'Name',
          phone: null,
          role: 'customer',
        })
        .returning()
        .execute();

      const updateInput: UpdateUserInput = {
        id: testUser[0].id,
        email: 'updated@example.com',
        first_name: 'Updated',
        last_name: 'User',
        phone: '+9876543210',
      };

      const result = await updateUser(updateInput);

      expect(result.id).toEqual(testUser[0].id);
      expect(result.email).toEqual('updated@example.com');
      expect(result.first_name).toEqual('Updated');
      expect(result.last_name).toEqual('User');
      expect(result.phone).toEqual('+9876543210');
      expect(result.role).toEqual('customer'); // Should remain unchanged
      expect(result.updated_at).not.toEqual(testUser[0].updated_at);
    });

    it('should update user with partial fields', async () => {
      // Create a test user
      const testUser = await db.insert(usersTable)
        .values({
          email: 'original@example.com',
          password_hash: 'hashed_password',
          first_name: 'Original',
          last_name: 'Name',
          phone: '+1111111111',
          role: 'customer',
        })
        .returning()
        .execute();

      const updateInput: UpdateUserInput = {
        id: testUser[0].id,
        first_name: 'Updated',
        phone: null,
      };

      const result = await updateUser(updateInput);

      expect(result.id).toEqual(testUser[0].id);
      expect(result.email).toEqual('original@example.com'); // Should remain unchanged
      expect(result.first_name).toEqual('Updated');
      expect(result.last_name).toEqual('Name'); // Should remain unchanged
      expect(result.phone).toBeNull();
      expect(result.role).toEqual('customer');
    });

    it('should throw error when user does not exist', async () => {
      const updateInput: UpdateUserInput = {
        id: 999,
        first_name: 'Non-existent',
      };

      await expect(updateUser(updateInput)).rejects.toThrow(/User with id 999 not found/);
    });

    it('should save updated user to database', async () => {
      // Create a test user
      const testUser = await db.insert(usersTable)
        .values({
          email: 'original@example.com',
          password_hash: 'hashed_password',
          first_name: 'Original',
          last_name: 'Name',
          role: 'customer',
        })
        .returning()
        .execute();

      const updateInput: UpdateUserInput = {
        id: testUser[0].id,
        email: 'verified@example.com',
      };

      await updateUser(updateInput);

      // Verify the update was persisted
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, testUser[0].id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].email).toEqual('verified@example.com');
      expect(users[0].first_name).toEqual('Original'); // Should remain unchanged
    });
  });

  describe('deleteUser', () => {
    it('should delete existing user', async () => {
      // Create a test user
      const testUser = await db.insert(usersTable)
        .values({
          email: 'delete@example.com',
          password_hash: 'hashed_password',
          first_name: 'Delete',
          last_name: 'Me',
          role: 'customer',
        })
        .returning()
        .execute();

      const result = await deleteUser(testUser[0].id);

      expect(result.success).toBe(true);

      // Verify user was deleted
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, testUser[0].id))
        .execute();

      expect(users).toHaveLength(0);
    });

    it('should throw error when user does not exist', async () => {
      await expect(deleteUser(999)).rejects.toThrow(/User with id 999 not found/);
    });

    it('should remove user from database permanently', async () => {
      // Create multiple users
      const users = await db.insert(usersTable)
        .values([
          {
            email: 'keep@example.com',
            password_hash: 'hashed_password1',
            first_name: 'Keep',
            last_name: 'Me',
            role: 'customer',
          },
          {
            email: 'delete@example.com',
            password_hash: 'hashed_password2',
            first_name: 'Delete',
            last_name: 'Me',
            role: 'service_provider',
          },
        ])
        .returning()
        .execute();

      await deleteUser(users[1].id);

      // Verify only one user remains
      const remainingUsers = await db.select().from(usersTable).execute();
      expect(remainingUsers).toHaveLength(1);
      expect(remainingUsers[0].email).toEqual('keep@example.com');
    });
  });
});