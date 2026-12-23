-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('CAR', 'VAN', 'TRUCK');

-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('PETROL', 'DIESEL', 'HYBRID');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('ACTIVE', 'IN_SERVICE', 'RETIRED');

-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('BOOKED', 'OUT', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('INSURANCE', 'INSPECTION');

-- CreateEnum
CREATE TYPE "ReadingSource" AS ENUM ('INITIAL', 'CHECK_OUT', 'RETURN', 'FUEL', 'SERVICE');

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL,
    "plate" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "type" "VehicleType" NOT NULL,
    "fuel" "FuelType" NOT NULL,
    "tankLitres" INTEGER NOT NULL,
    "status" "VehicleStatus" NOT NULL DEFAULT 'ACTIVE',
    "odometer" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "licenceNumber" TEXT NOT NULL,
    "licenceUntil" DATE NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OdometerReading" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "value" INTEGER NOT NULL,
    "source" "ReadingSource" NOT NULL,
    "tripId" TEXT,
    "fuelingId" TEXT,
    "serviceId" TEXT,

    CONSTRAINT "OdometerReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "status" "TripStatus" NOT NULL DEFAULT 'BOOKED',
    "startsAt" TIMESTAMP(0) NOT NULL,
    "endsAt" TIMESTAMP(0) NOT NULL,
    "checkedOutAt" TIMESTAMP(0),
    "returnedAt" TIMESTAMP(0),
    "startOdometer" INTEGER,
    "endOdometer" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fueling" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "driverId" TEXT,
    "date" DATE NOT NULL,
    "odometer" INTEGER NOT NULL,
    "millilitres" INTEGER NOT NULL,
    "cost" INTEGER NOT NULL,
    "full" BOOLEAN NOT NULL,
    "station" TEXT NOT NULL,

    CONSTRAINT "Fueling_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServicePlan" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "intervalKm" INTEGER,
    "intervalMonths" INTEGER,
    "lastDate" DATE NOT NULL,
    "lastOdometer" INTEGER NOT NULL,

    CONSTRAINT "ServicePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRecord" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "odometer" INTEGER NOT NULL,
    "workshop" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cost" INTEGER NOT NULL,

    CONSTRAINT "ServiceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleDocument" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "kind" "DocumentKind" NOT NULL,
    "issuedOn" DATE NOT NULL,
    "validUntil" DATE NOT NULL,
    "provider" TEXT NOT NULL,
    "cost" INTEGER NOT NULL,

    CONSTRAINT "VehicleDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ServicePlanToServiceRecord" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ServicePlanToServiceRecord_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_plate_key" ON "Vehicle"("plate");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_email_key" ON "Driver"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Driver_licenceNumber_key" ON "Driver"("licenceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "OdometerReading_fuelingId_key" ON "OdometerReading"("fuelingId");

-- CreateIndex
CREATE UNIQUE INDEX "OdometerReading_serviceId_key" ON "OdometerReading"("serviceId");

-- CreateIndex
CREATE INDEX "OdometerReading_vehicleId_date_idx" ON "OdometerReading"("vehicleId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "OdometerReading_tripId_source_key" ON "OdometerReading"("tripId", "source");

-- CreateIndex
CREATE INDEX "Trip_vehicleId_startsAt_idx" ON "Trip"("vehicleId", "startsAt");

-- CreateIndex
CREATE INDEX "Trip_driverId_startsAt_idx" ON "Trip"("driverId", "startsAt");

-- CreateIndex
CREATE INDEX "Trip_status_startsAt_idx" ON "Trip"("status", "startsAt");

-- CreateIndex
CREATE INDEX "Fueling_vehicleId_odometer_idx" ON "Fueling"("vehicleId", "odometer");

-- CreateIndex
CREATE INDEX "Fueling_date_idx" ON "Fueling"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ServicePlan_vehicleId_name_key" ON "ServicePlan"("vehicleId", "name");

-- CreateIndex
CREATE INDEX "ServiceRecord_vehicleId_date_idx" ON "ServiceRecord"("vehicleId", "date");

-- CreateIndex
CREATE INDEX "ServiceRecord_date_idx" ON "ServiceRecord"("date");

-- CreateIndex
CREATE INDEX "VehicleDocument_vehicleId_kind_validUntil_idx" ON "VehicleDocument"("vehicleId", "kind", "validUntil");

-- CreateIndex
CREATE INDEX "VehicleDocument_issuedOn_idx" ON "VehicleDocument"("issuedOn");

-- CreateIndex
CREATE INDEX "_ServicePlanToServiceRecord_B_index" ON "_ServicePlanToServiceRecord"("B");

-- AddForeignKey
ALTER TABLE "OdometerReading" ADD CONSTRAINT "OdometerReading_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdometerReading" ADD CONSTRAINT "OdometerReading_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdometerReading" ADD CONSTRAINT "OdometerReading_fuelingId_fkey" FOREIGN KEY ("fuelingId") REFERENCES "Fueling"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OdometerReading" ADD CONSTRAINT "OdometerReading_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ServiceRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fueling" ADD CONSTRAINT "Fueling_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fueling" ADD CONSTRAINT "Fueling_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServicePlan" ADD CONSTRAINT "ServicePlan_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRecord" ADD CONSTRAINT "ServiceRecord_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleDocument" ADD CONSTRAINT "VehicleDocument_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ServicePlanToServiceRecord" ADD CONSTRAINT "_ServicePlanToServiceRecord_A_fkey" FOREIGN KEY ("A") REFERENCES "ServicePlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ServicePlanToServiceRecord" ADD CONSTRAINT "_ServicePlanToServiceRecord_B_fkey" FOREIGN KEY ("B") REFERENCES "ServiceRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Double booking is impossible at the database level, for the vehicle and for the driver.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Trip" ADD CONSTRAINT "Trip_time_order" CHECK ("endsAt" > "startsAt");
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_odometer_order" CHECK ("endOdometer" >= "startOdometer");

ALTER TABLE "Trip" ADD CONSTRAINT "Trip_vehicle_no_overlap"
  EXCLUDE USING gist (
    "vehicleId" WITH =,
    tsrange("startsAt", "endsAt") WITH &&
  ) WHERE ("status" IN ('BOOKED', 'OUT'));

ALTER TABLE "Trip" ADD CONSTRAINT "Trip_driver_no_overlap"
  EXCLUDE USING gist (
    "driverId" WITH =,
    tsrange("startsAt", "endsAt") WITH &&
  ) WHERE ("status" IN ('BOOKED', 'OUT'));

-- One set of keys: a vehicle or a driver can only be on one open trip.
CREATE UNIQUE INDEX "Trip_vehicle_out_once" ON "Trip" ("vehicleId") WHERE "status" = 'OUT';
CREATE UNIQUE INDEX "Trip_driver_out_once" ON "Trip" ("driverId") WHERE "status" = 'OUT';
