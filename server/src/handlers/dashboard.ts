import { db } from '../db';
import { 
  usersTable, 
  boatsTable, 
  bookingsTable, 
  paymentsTable, 
  servicesTable,
  serviceProviderProfilesTable 
} from '../db/schema';
import { type Boat, type Booking, type Payment, type Service } from '../schema';
import { eq, desc, count, sum, and, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

export interface CustomerDashboardData {
    boats: Boat[];
    recentBookings: Booking[];
    paymentHistory: Payment[];
    totalSpent: number;
}

export interface ServiceProviderDashboardData {
    services: Service[];
    recentBookings: Booking[];
    earnings: Payment[];
    totalEarnings: number;
    completedBookings: number;
    pendingBookings: number;
}

export interface AdminDashboardData {
    totalUsers: number;
    totalBookings: number;
    totalRevenue: number;
    recentBookings: Booking[];
    topServiceProviders: Array<{ providerId: number; companyName: string; totalEarnings: number }>;
    systemStats: {
        totalCustomers: number;
        totalServiceProviders: number;
        totalBoats: number;
        totalServices: number;
    };
}

export const getCustomerDashboard = async (customerId: number): Promise<CustomerDashboardData> => {
    try {
        // Fetch customer's boats
        const boats = await db.select()
            .from(boatsTable)
            .where(eq(boatsTable.customer_id, customerId))
            .orderBy(desc(boatsTable.created_at))
            .execute();

        // Convert numeric fields for boats
        const convertedBoats = boats.map(boat => ({
            ...boat,
            engine_capacity: boat.engine_capacity ? parseFloat(boat.engine_capacity) : null,
            length_feet: boat.length_feet ? parseFloat(boat.length_feet) : null
        }));

        // Fetch recent bookings (last 10)
        const recentBookings = await db.select()
            .from(bookingsTable)
            .where(eq(bookingsTable.customer_id, customerId))
            .orderBy(desc(bookingsTable.created_at))
            .limit(10)
            .execute();

        // Fetch payment history with associated booking data
        const paymentHistoryResults = await db.select()
            .from(paymentsTable)
            .innerJoin(bookingsTable, eq(paymentsTable.booking_id, bookingsTable.id))
            .where(eq(bookingsTable.customer_id, customerId))
            .orderBy(desc(paymentsTable.created_at))
            .execute();

        // Convert payment data and extract from joined results
        const paymentHistory = paymentHistoryResults.map(result => ({
            ...result.payments,
            amount: parseFloat(result.payments.amount)
        }));

        // Calculate total spent
        const totalSpentResult = await db.select({
            total: sum(paymentsTable.amount)
        })
        .from(paymentsTable)
        .innerJoin(bookingsTable, eq(paymentsTable.booking_id, bookingsTable.id))
        .where(
            and(
                eq(bookingsTable.customer_id, customerId),
                eq(paymentsTable.payment_status, 'completed')
            )
        )
        .execute();

        const totalSpent = totalSpentResult[0]?.total ? parseFloat(totalSpentResult[0].total) : 0;

        return {
            boats: convertedBoats,
            recentBookings,
            paymentHistory,
            totalSpent
        };
    } catch (error) {
        console.error('Customer dashboard fetch failed:', error);
        throw error;
    }
};

export const getServiceProviderDashboard = async (providerId: number): Promise<ServiceProviderDashboardData> => {
    try {
        // Fetch provider's services
        const services = await db.select()
            .from(servicesTable)
            .where(eq(servicesTable.provider_id, providerId))
            .orderBy(desc(servicesTable.created_at))
            .execute();

        // Convert numeric fields for services
        const convertedServices = services.map(service => ({
            ...service,
            price: parseFloat(service.price)
        }));

        // Fetch recent bookings for this provider (last 10)
        const recentBookings = await db.select()
            .from(bookingsTable)
            .where(eq(bookingsTable.provider_id, providerId))
            .orderBy(desc(bookingsTable.created_at))
            .limit(10)
            .execute();

        // Fetch earnings (payments for provider's bookings)
        const earningsResults = await db.select()
            .from(paymentsTable)
            .innerJoin(bookingsTable, eq(paymentsTable.booking_id, bookingsTable.id))
            .where(eq(bookingsTable.provider_id, providerId))
            .orderBy(desc(paymentsTable.created_at))
            .execute();

        // Convert earnings data
        const earnings = earningsResults.map(result => ({
            ...result.payments,
            amount: parseFloat(result.payments.amount)
        }));

        // Calculate total earnings
        const totalEarningsResult = await db.select({
            total: sum(paymentsTable.amount)
        })
        .from(paymentsTable)
        .innerJoin(bookingsTable, eq(paymentsTable.booking_id, bookingsTable.id))
        .where(
            and(
                eq(bookingsTable.provider_id, providerId),
                eq(paymentsTable.payment_status, 'completed')
            )
        )
        .execute();

        const totalEarnings = totalEarningsResult[0]?.total ? parseFloat(totalEarningsResult[0].total) : 0;

        // Count completed bookings
        const completedBookingsResult = await db.select({
            count: count()
        })
        .from(bookingsTable)
        .where(
            and(
                eq(bookingsTable.provider_id, providerId),
                eq(bookingsTable.status, 'completed')
            )
        )
        .execute();

        const completedBookings = completedBookingsResult[0]?.count || 0;

        // Count pending bookings
        const pendingBookingsResult = await db.select({
            count: count()
        })
        .from(bookingsTable)
        .where(
            and(
                eq(bookingsTable.provider_id, providerId),
                eq(bookingsTable.status, 'pending')
            )
        )
        .execute();

        const pendingBookings = pendingBookingsResult[0]?.count || 0;

        return {
            services: convertedServices,
            recentBookings,
            earnings,
            totalEarnings,
            completedBookings,
            pendingBookings
        };
    } catch (error) {
        console.error('Service provider dashboard fetch failed:', error);
        throw error;
    }
};

export const getAdminDashboard = async (): Promise<AdminDashboardData> => {
    try {
        // Get total users count
        const totalUsersResult = await db.select({
            count: count()
        })
        .from(usersTable)
        .execute();

        const totalUsers = totalUsersResult[0]?.count || 0;

        // Get total bookings count
        const totalBookingsResult = await db.select({
            count: count()
        })
        .from(bookingsTable)
        .execute();

        const totalBookings = totalBookingsResult[0]?.count || 0;

        // Get total revenue from completed payments
        const totalRevenueResult = await db.select({
            total: sum(paymentsTable.amount)
        })
        .from(paymentsTable)
        .where(eq(paymentsTable.payment_status, 'completed'))
        .execute();

        const totalRevenue = totalRevenueResult[0]?.total ? parseFloat(totalRevenueResult[0].total) : 0;

        // Get recent bookings (last 10)
        const recentBookings = await db.select()
            .from(bookingsTable)
            .orderBy(desc(bookingsTable.created_at))
            .limit(10)
            .execute();

        // Get top service providers by earnings
        const topServiceProvidersResults = await db.select({
            providerId: bookingsTable.provider_id,
            companyName: serviceProviderProfilesTable.company_name,
            totalEarnings: sum(paymentsTable.amount)
        })
        .from(paymentsTable)
        .innerJoin(bookingsTable, eq(paymentsTable.booking_id, bookingsTable.id))
        .innerJoin(serviceProviderProfilesTable, eq(bookingsTable.provider_id, serviceProviderProfilesTable.user_id))
        .where(eq(paymentsTable.payment_status, 'completed'))
        .groupBy(bookingsTable.provider_id, serviceProviderProfilesTable.company_name)
        .orderBy(desc(sum(paymentsTable.amount)))
        .limit(5)
        .execute();

        const topServiceProviders = topServiceProvidersResults.map(result => ({
            providerId: result.providerId,
            companyName: result.companyName,
            totalEarnings: result.totalEarnings ? parseFloat(result.totalEarnings) : 0
        }));

        // Get system statistics
        const totalCustomersResult = await db.select({
            count: count()
        })
        .from(usersTable)
        .where(eq(usersTable.role, 'customer'))
        .execute();

        const totalServiceProvidersResult = await db.select({
            count: count()
        })
        .from(usersTable)
        .where(eq(usersTable.role, 'service_provider'))
        .execute();

        const totalBoatsResult = await db.select({
            count: count()
        })
        .from(boatsTable)
        .execute();

        const totalServicesResult = await db.select({
            count: count()
        })
        .from(servicesTable)
        .execute();

        const systemStats = {
            totalCustomers: totalCustomersResult[0]?.count || 0,
            totalServiceProviders: totalServiceProvidersResult[0]?.count || 0,
            totalBoats: totalBoatsResult[0]?.count || 0,
            totalServices: totalServicesResult[0]?.count || 0
        };

        return {
            totalUsers,
            totalBookings,
            totalRevenue,
            recentBookings,
            topServiceProviders,
            systemStats
        };
    } catch (error) {
        console.error('Admin dashboard fetch failed:', error);
        throw error;
    }
};