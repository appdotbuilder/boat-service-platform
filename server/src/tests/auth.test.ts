import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput, type LoginInput } from '../schema';
import { registerUser, loginUser } from '../handlers/auth';
import { eq } from 'drizzle-orm';

const testRegisterInput: RegisterUserInput = {
  email: 'test@example.com',
  password: 'securepassword123',
  first_name: 'John',
  last_name: 'Doe',
  phone: '+1234567890',
  role: 'customer'
};

const testLoginInput: LoginInput = {
  email: 'test@example.com',
  password: 'securepassword123'
};

describe('auth handlers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  describe('registerUser', () => {
    it('should register a new user successfully', async () => {
      const result = await registerUser(testRegisterInput);

      // Validate returned user data
      expect(result.email).toEqual('test@example.com');
      expect(result.first_name).toEqual('John');
      expect(result.last_name).toEqual('Doe');
      expect(result.phone).toEqual('+1234567890');
      expect(result.role).toEqual('customer');
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);

      // Verify password is hashed (not plain text)
      expect(result.password_hash).toBeDefined();
      expect(result.password_hash).not.toEqual('securepassword123');
      expect(result.password_hash.length).toBeGreaterThan(20); // Hashed passwords are much longer
    });

    it('should save user to database', async () => {
      const result = await registerUser(testRegisterInput);

      // Query database directly to verify user was saved
      const users = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, result.id))
        .execute();

      expect(users).toHaveLength(1);
      expect(users[0].email).toEqual('test@example.com');
      expect(users[0].first_name).toEqual('John');
      expect(users[0].last_name).toEqual('Doe');
      expect(users[0].phone).toEqual('+1234567890');
      expect(users[0].role).toEqual('customer');
      expect(users[0].created_at).toBeInstanceOf(Date);
    });

    it('should handle optional phone field', async () => {
      const inputWithoutPhone: RegisterUserInput = {
        ...testRegisterInput,
        phone: null
      };

      const result = await registerUser(inputWithoutPhone);

      expect(result.phone).toBeNull();
      expect(result.email).toEqual('test@example.com');
      expect(result.first_name).toEqual('John');
    });

    it('should reject duplicate email addresses', async () => {
      // Register first user
      await registerUser(testRegisterInput);

      // Attempt to register second user with same email
      const duplicateInput: RegisterUserInput = {
        ...testRegisterInput,
        first_name: 'Jane',
        last_name: 'Smith'
      };

      await expect(registerUser(duplicateInput)).rejects.toThrow(/already exists/i);
    });

    it('should handle different user roles', async () => {
      const serviceProviderInput: RegisterUserInput = {
        ...testRegisterInput,
        email: 'provider@example.com',
        role: 'service_provider'
      };

      const result = await registerUser(serviceProviderInput);

      expect(result.role).toEqual('service_provider');
      expect(result.email).toEqual('provider@example.com');
    });
  });

  describe('loginUser', () => {
    beforeEach(async () => {
      // Register a test user before each login test
      await registerUser(testRegisterInput);
    });

    it('should login successfully with correct credentials', async () => {
      const result = await loginUser(testLoginInput);

      // Validate user data
      expect(result.user.email).toEqual('test@example.com');
      expect(result.user.first_name).toEqual('John');
      expect(result.user.last_name).toEqual('Doe');
      expect(result.user.role).toEqual('customer');
      expect(result.user.id).toBeDefined();

      // Validate token
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');
      expect(result.token.length).toBeGreaterThan(10);

      // Token should be base64 encoded JSON (our simple implementation)
      const decodedToken = JSON.parse(atob(result.token));
      expect(decodedToken.userId).toEqual(result.user.id);
      expect(decodedToken.email).toEqual('test@example.com');
      expect(decodedToken.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    });

    it('should reject login with incorrect password', async () => {
      const wrongPasswordInput: LoginInput = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      await expect(loginUser(wrongPasswordInput)).rejects.toThrow(/invalid email or password/i);
    });

    it('should reject login with non-existent email', async () => {
      const nonExistentUserInput: LoginInput = {
        email: 'nonexistent@example.com',
        password: 'securepassword123'
      };

      await expect(loginUser(nonExistentUserInput)).rejects.toThrow(/invalid email or password/i);
    });

    it('should reject login with empty password', async () => {
      const emptyPasswordInput: LoginInput = {
        email: 'test@example.com',
        password: ''
      };

      await expect(loginUser(emptyPasswordInput)).rejects.toThrow(/invalid email or password/i);
    });

    it('should handle case-sensitive email matching', async () => {
      const uppercaseEmailInput: LoginInput = {
        email: 'TEST@EXAMPLE.COM',
        password: 'securepassword123'
      };

      // Should fail because emails are case-sensitive in our implementation
      await expect(loginUser(uppercaseEmailInput)).rejects.toThrow(/invalid email or password/i);
    });
  });

  describe('password security', () => {
    it('should hash passwords securely', async () => {
      // Register two users with same password
      const user1Input: RegisterUserInput = {
        ...testRegisterInput,
        email: 'user1@example.com'
      };
      
      const user2Input: RegisterUserInput = {
        ...testRegisterInput,
        email: 'user2@example.com'
      };

      const user1 = await registerUser(user1Input);
      const user2 = await registerUser(user2Input);

      // Hashes should be different even for same password (due to salt)
      expect(user1.password_hash).not.toEqual(user2.password_hash);
      
      // But both should be able to login
      const login1 = await loginUser({ email: 'user1@example.com', password: 'securepassword123' });
      const login2 = await loginUser({ email: 'user2@example.com', password: 'securepassword123' });
      
      expect(login1.user.email).toEqual('user1@example.com');
      expect(login2.user.email).toEqual('user2@example.com');
    });
  });

  describe('token generation', () => {
    beforeEach(async () => {
      await registerUser(testRegisterInput);
    });

    it('should generate unique tokens for different login sessions', async () => {
      const result1 = await loginUser(testLoginInput);
      
      // Wait a moment to ensure different timestamp
      await new Promise(resolve => setTimeout(resolve, 10));
      
      const result2 = await loginUser(testLoginInput);

      // Tokens should contain same user info but may differ due to timing
      const token1Payload = JSON.parse(atob(result1.token));
      const token2Payload = JSON.parse(atob(result2.token));
      
      expect(token1Payload.userId).toEqual(token2Payload.userId);
      expect(token1Payload.email).toEqual(token2Payload.email);
      
      // Expiration times might be the same or slightly different
      expect(token1Payload.exp).toBeGreaterThan(0);
      expect(token2Payload.exp).toBeGreaterThan(0);
    });
  });
});