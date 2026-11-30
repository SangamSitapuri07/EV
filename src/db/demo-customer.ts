import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import type { AppDb } from "./index";
import { userProfiles, users, vehicles } from "./schema";

export const DEMO_CUSTOMER_EMAIL = "demo.customer@parksmart.demo";
export const DEMO_CUSTOMER_PASSWORD = "DemoCustomer@123";

export async function ensureDemoCustomerAccount(db: AppDb): Promise<{
  userId: string;
}> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_CUSTOMER_EMAIL))
    .limit(1);

  if (existing.length > 0) {
    return { userId: existing[0]!.id };
  }

  const passwordHash = await bcrypt.hash(DEMO_CUSTOMER_PASSWORD, 10);
  const [inserted] = await db
    .insert(users)
    .values({
      email: DEMO_CUSTOMER_EMAIL,
      phone: "+919800011224",
      passwordHash,
      fullName: "Demo EV Driver",
      role: "CUSTOMER",
      emailVerified: true,
      isActive: true,
    })
    .onConflictDoNothing()
    .returning();

  let userId = inserted?.id;
  if (!userId) {
    const [row] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, DEMO_CUSTOMER_EMAIL))
      .limit(1);
    if (!row) {
      throw new Error("Could not provision Demo Customer account");
    }
    userId = row.id;
  }

  await db
    .insert(userProfiles)
    .values({
      userId,
      preferredConnector: "CCS2",
      locationConsentGranted: true,
    })
    .onConflictDoNothing();

  const existingVehicles = await db
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(eq(vehicles.userId, userId))
    .limit(1);

  if (existingVehicles.length === 0) {
    await db
      .insert(vehicles)
      .values({
        userId,
        nickname: "Demo EV",
        registrationNumber: "PB10EV2026",
        make: "Tata",
        model: "Nexon EV Max",
        isElectric: true,
        batteryCapacityKwh: 40.5,
        supportedConnector: "CCS2",
        maxAcKw: 7.2,
        maxDcKw: 50,
        isDefault: true,
      })
      .onConflictDoNothing();
  }

  return { userId };
}
