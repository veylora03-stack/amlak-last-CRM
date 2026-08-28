-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'MANAGER', 'CONSULTANT', 'VIEWER');

-- CreateEnum
CREATE TYPE "CustomerSource" AS ENUM ('DIVAR', 'IN_PERSON', 'PREVIOUS_CUSTOMER', 'DIRECT_CALL', 'CUSTOMER_REFERRAL', 'COLLEAGUE_REFERRAL', 'SOCIAL_MEDIA', 'WEBSITE', 'OTHER');

-- CreateEnum
CREATE TYPE "CustomerRoleType" AS ENUM ('LANDLORD', 'TENANT', 'SELLER', 'BUYER', 'BUY_REQUESTER', 'RENT_REQUESTER', 'OWNER', 'REFERRER');

-- CreateEnum
CREATE TYPE "PropertyType" AS ENUM ('APARTMENT', 'VILLA', 'YARD_HOUSE', 'SHOP', 'COMMERCIAL', 'OFFICE', 'LAND', 'GARDEN', 'OLD_HOUSE', 'OTHER', 'STUDIO', 'DUPLEX', 'PENTHOUSE', 'SUITE', 'LOFT', 'MANSION', 'COTTAGE', 'BUNGALOW', 'TOWNHOUSE', 'CONDOMINIUM', 'PENTHOUSE_APARTMENT', 'GARDEN_APARTMENT', 'BASEMENT_APARTMENT', 'ROOFTOP_APARTMENT', 'TERRACED_HOUSE', 'HALF_FLOOR', 'FULL_FLOOR', 'STOREFRONT', 'SHOWROOM', 'WAREHOUSE', 'FACTORY', 'WORKSHOP', 'BOUTIQUE', 'KIOSK', 'MALL_SHOP', 'MARKET_STALL', 'INDUSTRIAL_UNIT', 'COLD_STORAGE', 'MINI_WAREHOUSE', 'LOGISTICS_CENTER', 'COWORKING', 'EXECUTIVE_SUITE', 'MEDICAL_OFFICE', 'CLINIC', 'DENTAL_OFFICE', 'CONSULTING_ROOM', 'AGRICULTURAL_LAND', 'RESIDENTIAL_LAND', 'COMMERCIAL_LAND', 'INDUSTRIAL_LAND', 'VACANT_LOT', 'ORCHARD', 'VINEYARD', 'FARM', 'RANCH', 'RECREATIONAL', 'RESORT', 'HOTEL', 'MOTEL', 'GUESTHOUSE', 'EDUCATIONAL', 'RELIGIOUS', 'HEALTHCARE', 'GOVERNMENT', 'PARKING_LOT', 'PARKING_GARAGE', 'SWIMMING_POOL', 'SPORTS_COMPLEX', 'CINEMA', 'THEATER', 'RESTAURANT', 'CAFE', 'BAKERY', 'GYM', 'BEAUTY_SALON', 'BARBERSHOP', 'PHARMACY', 'LABORATORY', 'DATA_CENTER', 'GREENHOUSE', 'POULTRY_FARM', 'DAIRY_FARM', 'STABLE', 'KENNEL', 'NURSERY', 'KINDERGARTEN', 'MIXED_USE_RESIDENTIAL_COMMERCIAL', 'MIXED_USE_OFFICE_COMMERCIAL', 'MIXED_USE_HOTEL_COMMERCIAL', 'SERVICED_APARTMENT', 'ASSISTED_LIVING', 'NURSING_HOME', 'DORMITORY', 'HOSTEL', 'STUDENT_HOUSING', 'MILITARY_HOUSING', 'STAFF_HOUSING', 'LABOR_CAMP', 'SUPERMARKET', 'HYPERMARKET', 'CONVENIENCE_STORE', 'AUTO_DEALER', 'GAS_STATION', 'CAR_WASH', 'SERVICE_STATION', 'LAUNDROMAT', 'DRY_CLEANER', 'PRINTING_SHOP', 'PHOTO_STUDIO', 'TAILOR_SHOP', 'JEWELRY_SHOP', 'ELECTRONICS_SHOP', 'FURNITURE_SHOP', 'CARPET_SHOP', 'HARDWARE_STORE', 'BUILDING_MATERIALS', 'WHOLESALE', 'DISTRIBUTION_CENTER', 'STEEL_MILL', 'CEMENT_PLANT', 'FOOD_PROCESSING', 'TEXTILE_FACTORY', 'CARPET_FACTORY', 'CERAMIC_FACTORY', 'GLASS_FACTORY', 'WOODWORKING', 'METALWORKING', 'PLASTIC_FACTORY', 'CHEMICAL_PLANT', 'PHARMACEUTICAL_FACTORY', 'PAINT_FACTORY', 'RICE_FIELD', 'WHEAT_FIELD', 'COTTON_FIELD', 'SUGARCANE_FIELD', 'TEA_GARDEN', 'SAFFRON_FARM', 'PISTACHIO_ORCHARD', 'WALNUT_ORCHARD', 'ALMOND_ORCHARD', 'DATE_ORCHARD', 'CITRUS_ORCHARD', 'APPLE_ORCHARD', 'GRAPE_ORCHARD', 'OLIVE_ORCHARD', 'POMEGRANATE_ORCHARD', 'FIG_ORCHARD', 'CHERRY_ORCHARD', 'PEACH_ORCHARD', 'APRICOT_ORCHARD', 'TIMESHARE', 'VACATION_HOME', 'BEACH_HOUSE', 'MOUNTAIN_CABIN', 'LAKE_HOUSE', 'ISLAND_PROPERTY', 'HERITAGE_BUILDING', 'HISTORIC_PROPERTY', 'MONUMENT', 'RUINS', 'BASEMENT', 'CELLAR', 'UNDERGROUND_STORAGE', 'TUNNEL', 'UNDER_CONSTRUCTION', 'PRE_SALE', 'OFF_PLAN', 'READY_TO_USE', 'RENOVATED', 'NEEDS_RENOVATION', 'DEMOLITION_CANDIDATE', 'TRANSIT_STATION', 'TELECOM_TOWER', 'POWER_SUBSTATION', 'WATER_TREATMENT', 'WASTE_MANAGEMENT', 'SOLAR_FARM', 'WIND_FARM', 'EVENT_VENUE', 'CONFERENCE_CENTER', 'EXHIBITION_HALL', 'CONVENTION_CENTER', 'BANQUET_HALL', 'WEDDING_HALL', 'NIGHTCLUB', 'LOUNGE', 'CLUB', 'SPORTS_CLUB', 'FITNESS_CENTER', 'YOGA_STUDIO', 'MARTIAL_ARTS_STUDIO', 'DANCE_STUDIO', 'MUSIC_STUDIO', 'RECORDING_STUDIO', 'ART_STUDIO', 'GALLERY', 'MUSEUM', 'LIBRARY', 'ARCHIVE', 'RESEARCH_CENTER', 'INNOVATION_HUB', 'ACCELERATOR', 'INCUBATOR', 'TECH_PARK', 'BUSINESS_PARK', 'INDUSTRIAL_PARK', 'FREE_ZONE', 'SPECIAL_ECONOMIC_ZONE', 'CO_WORKING_SPACE', 'VIRTUAL_OFFICE', 'EXECUTIVE_CENTER', 'BUSINESS_CENTER', 'TRADE_CENTER', 'FINANCIAL_CENTER', 'BANK_BRANCH', 'INSURANCE_OFFICE', 'REAL_ESTATE_OFFICE', 'TRAVEL_AGENCY', 'EMPLOYMENT_AGENCY', 'NOTARY_OFFICE', 'LAW_FIRM', 'ACCOUNTING_FIRM', 'CONSULTING_FIRM', 'ADVERTISING_AGENCY', 'DESIGN_STUDIO', 'IT_COMPANY', 'SOFTWARE_COMPANY', 'STARTUP_OFFICE', 'ATTIC_APARTMENT', 'GARDEN_LEVEL', 'SPLIT_LEVEL', 'BI_LEVEL', 'TRIPLEX', 'QUADPLEX', 'MICRO_APARTMENT', 'CO_LIVING', 'CO_HOUSING', 'INTENTIONAL_COMMUNITY', 'ECO_VILLAGE', 'TINY_HOUSE', 'CONTAINER_HOME', 'MODULAR_HOME', 'PREFAB_HOME', 'MOBILE_HOME', 'HOUSEBOAT', 'YURT', 'CABIN', 'CHALET', 'LODGE', 'HUT', 'SHELTER');

-- CreateEnum
CREATE TYPE "PropertyDirection" AS ENUM ('NORTH', 'SOUTH', 'EAST', 'WEST', 'NORTH_SOUTH', 'MULTI_DIRECTION', 'CORNER', 'OTHER');

-- CreateEnum
CREATE TYPE "OccupancyStatus" AS ENUM ('EMPTY', 'OWNER_OCCUPIED', 'TENANT_OCCUPIED', 'BEING_EVACUATED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "RentalTransferType" AS ENUM ('FULL_MORTGAGE', 'MORTGAGE_AND_RENT');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD', 'CHECK', 'BANK_DRAFT', 'OTHER');

-- CreateEnum
CREATE TYPE "RentalFileStatus" AS ENUM ('AVAILABLE', 'UNDER_REVIEW', 'RESERVED', 'NEGOTIATING', 'RENTED_BY_US', 'RENTED_BY_OTHERS', 'OWNER_WITHDRAWN', 'AD_EXPIRED', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SaleFileStatus" AS ENUM ('AVAILABLE', 'UNDER_REVIEW', 'RESERVED', 'NEGOTIATING', 'SOLD_BY_US', 'SOLD_BY_OTHERS', 'OWNER_WITHDRAWN', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "DeedType" AS ENUM ('SINGLE_PAGE_UNIQUE', 'SINGLE_PAGE_NO_UNIQUE', 'BOOKLET', 'SALE_CONTRACT', 'POWER_OF_ATTORNEY', 'PROMISSORY', 'SIX_DANG', 'JOINT', 'OTHER');

-- CreateEnum
CREATE TYPE "RequirementType" AS ENUM ('BUY', 'RENT');

-- CreateEnum
CREATE TYPE "RequirementStatus" AS ENUM ('NEW', 'UNREVIEWED', 'UNDER_REVIEW', 'MATCH_FOUND', 'NO_MATCH', 'OPTION_PROPOSED', 'CUSTOMER_CONTACTED', 'VISIT_ARRANGED', 'AWAITING_DECISION', 'DEAL_DONE', 'CANCELLED', 'DEADLINE_EXPIRED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('INBOUND_CALL', 'OUTBOUND_CALL', 'SMS', 'IN_PERSON', 'MESSENGER', 'OTHER');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'NEAR_END', 'EXPIRED', 'EXTENDED', 'NOT_EXTENDED', 'DEFINITE_EVACUATION', 'TERMINATED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RenewalResult" AS ENUM ('WILL_RENEW', 'WILL_NOT_RENEW', 'TENANT_EVACUATING', 'OWNER_SELLING', 'NEW_PRICE_PROPOSED', 'AWAITING_DECISION', 'NO_RESPONSE', 'NEEDS_FOLLOWUP');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CONTRACT_NEAR_END', 'REQUEST_NEAR_DEADLINE', 'REQUEST_EXPIRED', 'FOLLOWUP_TODAY', 'FOLLOWUP_OVERDUE', 'DIVAR_UNCONTACTED', 'PROPERTY_MATCHED', 'STATUS_CHANGED', 'CONTRACT_NOT_EXTENDED');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'COLD_CALL', 'EMAIL', 'ADVERTISEMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "DealStage" AS ENUM ('QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSING', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "ActivityType" AS ENUM ('CALL', 'EMAIL', 'MEETING', 'NOTE', 'TASK_COMPLETED', 'DEAL_UPDATED', 'LEAD_UPDATED', 'OTHER');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "AutomationTriggerType" AS ENUM ('LEAD_CREATED', 'LEAD_STATUS_CHANGED', 'DEAL_STAGE_CHANGED', 'TASK_OVERDUE', 'ACTIVITY_CREATED', 'SCHEDULED');

-- CreateEnum
CREATE TYPE "AutomationActionType" AS ENUM ('UPDATE_LEAD_STATUS', 'CREATE_TASK', 'SEND_NOTIFICATION', 'ASSIGN_LEAD', 'ADD_TAG', 'UPDATE_DEAL_STAGE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CONSULTANT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'اصفهان',
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Neighborhood" (
    "id" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subNeighborhood" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Neighborhood_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phonePrimary" TEXT NOT NULL,
    "phoneSecondary" TEXT,
    "phoneFixed" TEXT,
    "phoneHash" TEXT,
    "nationalId" TEXT,
    "nationalIdHash" TEXT,
    "address" TEXT,
    "regionId" TEXT,
    "birthDate" TEXT,
    "gender" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "importance" INTEGER NOT NULL DEFAULT 0,
    "cooperationStatus" TEXT,
    "lastContactDate" TIMESTAMP(3),
    "nextFollowUpDate" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerRole" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "role" "CustomerRoleType" NOT NULL,

    CONSTRAINT "CustomerRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerTag" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,

    CONSTRAINT "CustomerTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerSourceRecord" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "source" "CustomerSource" NOT NULL DEFAULT 'DIRECT_CALL',

    CONSTRAINT "CustomerSourceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DivarCustomerInfo" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "divarAdCode" TEXT,
    "divarAdLink" TEXT,
    "divarAdTitle" TEXT,
    "divarViewDate" TEXT,
    "entryDate" TEXT,
    "contacted" BOOLEAN NOT NULL DEFAULT false,
    "smsSent" BOOLEAN NOT NULL DEFAULT false,
    "firstContactMethod" TEXT,
    "cooperationOffered" BOOLEAN NOT NULL DEFAULT false,
    "cooperationResult" TEXT,
    "cooperationType" TEXT,
    "conversationResult" TEXT,
    "nextFollowUpDate" TEXT,
    "consultantId" TEXT,

    CONSTRAINT "DivarCustomerInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InternalCustomerInfo" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "visitReason" TEXT,
    "visitResult" TEXT,
    "visitDate" TEXT,
    "nextFollowUpDate" TEXT,
    "consultantId" TEXT,

    CONSTRAINT "InternalCustomerInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactLog" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactType" "ContactType" NOT NULL,
    "answered" BOOLEAN NOT NULL DEFAULT false,
    "contactedPerson" TEXT,
    "summary" TEXT,
    "customerResponse" TEXT,
    "result" TEXT,
    "cooperationStatus" TEXT,
    "nextAction" TEXT,
    "nextFollowUpDate" TIMESTAMP(3),
    "userId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ContactLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "contractId" TEXT,
    "propertyId" TEXT,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "userId" TEXT,
    "contactedPerson" TEXT,
    "wasAnswered" BOOLEAN NOT NULL DEFAULT false,
    "callResult" TEXT,
    "callSummary" TEXT,
    "nextFollowUpDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "propertyType" "PropertyType" NOT NULL,
    "listingType" TEXT NOT NULL DEFAULT 'rental',
    "regionId" TEXT NOT NULL,
    "neighborhoodId" TEXT,
    "address" TEXT,
    "direction" "PropertyDirection",
    "yearBuilt" INTEGER,
    "buildingFacade" TEXT,
    "buildingArea" INTEGER,
    "landArea" INTEGER,
    "receptionArea" INTEGER,
    "bedrooms" INTEGER,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "unitsPerFloor" INTEGER,
    "unitNumber" TEXT,
    "passageWidth" TEXT,
    "lengthBr" TEXT,
    "landDimensions" TEXT,
    "hasBasement" BOOLEAN NOT NULL DEFAULT false,
    "occupancyStatus" "OccupancyStatus",
    "maxOccupants" INTEGER,
    "hasParking" BOOLEAN NOT NULL DEFAULT false,
    "parkingCount" INTEGER NOT NULL DEFAULT 0,
    "hasElevator" BOOLEAN NOT NULL DEFAULT false,
    "hasStorage" BOOLEAN NOT NULL DEFAULT false,
    "storageArea" INTEGER,
    "hasBalcony" BOOLEAN NOT NULL DEFAULT false,
    "balconyArea" INTEGER,
    "hasPhone" BOOLEAN NOT NULL DEFAULT false,
    "utilities" TEXT,
    "dishwasherPlace" TEXT,
    "heatingType" TEXT,
    "coolingType" TEXT,
    "bathroomType" TEXT,
    "hasIranianToilet" BOOLEAN NOT NULL DEFAULT false,
    "hasWesternToilet" BOOLEAN NOT NULL DEFAULT false,
    "kitchenType" TEXT,
    "hasCabinet" BOOLEAN NOT NULL DEFAULT false,
    "hasFaucets" BOOLEAN NOT NULL DEFAULT false,
    "floorType" TEXT,
    "hasCurtain" BOOLEAN NOT NULL DEFAULT false,
    "hasWallpaper" BOOLEAN NOT NULL DEFAULT false,
    "hasWallCloset" BOOLEAN NOT NULL DEFAULT false,
    "hasVideoIntercom" BOOLEAN NOT NULL DEFAULT false,
    "isRenovated" BOOLEAN NOT NULL DEFAULT false,
    "otherFeatures" TEXT,
    "internalNotes" TEXT,
    "publicDescription" TEXT,
    "landlordId" TEXT,
    "landlordPhonePrimary" TEXT,
    "landlordPhoneSecondary" TEXT,
    "source" TEXT,
    "divarLink" TEXT,
    "consultantId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "lastFollowUpAt" TIMESTAMP(3),

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalInfo" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "transferType" "RentalTransferType" NOT NULL DEFAULT 'MORTGAGE_AND_RENT',
    "mortgageAmount" BIGINT NOT NULL DEFAULT 0,
    "rentAmount" BIGINT NOT NULL DEFAULT 0,
    "convertible" BOOLEAN NOT NULL DEFAULT false,
    "minMortgage" BIGINT,
    "maxRent" BIGINT,
    "paymentConditions" TEXT,
    "paymentMethod" "PaymentMethod",
    "onlyFamily" BOOLEAN NOT NULL DEFAULT false,
    "singlesAllowed" BOOLEAN NOT NULL DEFAULT false,
    "petAllowed" BOOLEAN NOT NULL DEFAULT false,
    "businessRestriction" TEXT,
    "landlordConditions" TEXT,
    "fileStatus" "RentalFileStatus" NOT NULL DEFAULT 'AVAILABLE',

    CONSTRAINT "RentalInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleInfo" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "totalPrice" BIGINT NOT NULL DEFAULT 0,
    "pricePerSqm" BIGINT NOT NULL DEFAULT 0,
    "manualPricePerSqm" BOOLEAN NOT NULL DEFAULT false,
    "hasLoan" BOOLEAN NOT NULL DEFAULT false,
    "loanAmount" BIGINT,
    "exchangeable" BOOLEAN NOT NULL DEFAULT false,
    "exchangeConditions" TEXT,
    "deedType" "DeedType",
    "evacuationDate" TEXT,
    "occupancyStatus" "OccupancyStatus",
    "fileStatus" "SaleFileStatus" NOT NULL DEFAULT 'AVAILABLE',

    CONSTRAINT "SaleInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyStatusHistory" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "oldStatus" TEXT,
    "newStatus" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedBy" TEXT,
    "note" TEXT,

    CONSTRAINT "PropertyStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerRequirement" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "requirementType" "RequirementType" NOT NULL DEFAULT 'RENT',
    "propertyType" "PropertyType",
    "minArea" INTEGER,
    "maxArea" INTEGER,
    "preferredArea" INTEGER,
    "minBedrooms" INTEGER,
    "maxBedrooms" INTEGER,
    "preferredBedrooms" INTEGER,
    "allowedFloors" TEXT,
    "disallowedFloors" TEXT,
    "minYearBuilt" INTEGER,
    "maxYearBuilt" INTEGER,
    "preferredDirections" TEXT,
    "minBuyBudget" BIGINT,
    "maxBuyBudget" BIGINT,
    "minMortgage" BIGINT,
    "maxMortgage" BIGINT,
    "minRent" BIGINT,
    "maxRent" BIGINT,
    "convertible" BOOLEAN NOT NULL DEFAULT false,
    "parkingRequired" BOOLEAN NOT NULL DEFAULT false,
    "elevatorRequired" BOOLEAN NOT NULL DEFAULT false,
    "storageRequired" BOOLEAN NOT NULL DEFAULT false,
    "balconyRequired" BOOLEAN NOT NULL DEFAULT false,
    "requiredFeatures" TEXT,
    "preferredFeatures" TEXT,
    "unacceptableItems" TEXT,
    "occupantCount" INTEGER,
    "familyOrSingle" TEXT,
    "petAllowed" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "urgency" INTEGER NOT NULL DEFAULT 0,
    "deadline" TIMESTAMP(3),
    "deadlineReason" TEXT,
    "status" "RequirementStatus" NOT NULL DEFAULT 'NEW',
    "reviewedAt" TIMESTAMP(3),
    "reviewerId" TEXT,
    "consultantId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementRegion" (
    "id" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,

    CONSTRAINT "RequirementRegion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementNeighborhood" (
    "id" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "neighborhoodId" TEXT NOT NULL,

    CONSTRAINT "RequirementNeighborhood_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementAmenity" (
    "id" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "amenity" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RequirementAmenity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyMatch" (
    "id" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "matchScore" DOUBLE PRECISION NOT NULL,
    "matchedCriteria" TEXT,
    "unmatchedCriteria" TEXT,
    "matchReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "rejectedReason" TEXT,
    "introducedResult" TEXT,

    CONSTRAINT "PropertyMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RentalContract" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "landlordId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "consultantId" TEXT,
    "requirementId" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "evacuationDate" TIMESTAMP(3),
    "deliveryDate" TIMESTAMP(3),
    "durationMonths" INTEGER NOT NULL,
    "mortgageAmount" BIGINT NOT NULL DEFAULT 0,
    "rentAmount" BIGINT NOT NULL DEFAULT 0,
    "paymentMethod" "PaymentMethod",
    "conditions" TEXT,
    "description" TEXT,
    "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "isExtended" BOOLEAN NOT NULL DEFAULT false,
    "replacementContractId" TEXT,
    "scanFile" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "RentalContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "customerId" TEXT,
    "propertyId" TEXT,
    "contractId" TEXT,
    "contactLogId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "oldValue" TEXT,
    "newValue" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedFilter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "filter" TEXT NOT NULL,

    CONSTRAINT "SavedFilter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phonePrimary" TEXT NOT NULL,
    "phoneSecondary" TEXT,
    "phoneHash" TEXT,
    "email" TEXT,
    "company" TEXT,
    "title" TEXT,
    "source" "LeadSource" NOT NULL DEFAULT 'DIRECT_CALL',
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "score" INTEGER NOT NULL DEFAULT 0,
    "estimatedValue" BIGINT,
    "description" TEXT,
    "regionId" TEXT,
    "assignedUserId" TEXT,
    "customerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadTag" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,

    CONSTRAINT "LeadTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadScoreHistory" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "oldScore" INTEGER NOT NULL,
    "newScore" INTEGER NOT NULL,
    "reason" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadScoreHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "stage" "DealStage" NOT NULL DEFAULT 'QUALIFICATION',
    "value" BIGINT NOT NULL DEFAULT 0,
    "probability" INTEGER NOT NULL DEFAULT 0,
    "leadId" TEXT,
    "customerId" TEXT,
    "propertyId" TEXT,
    "assignedUserId" TEXT,
    "expectedCloseDate" TIMESTAMP(3),
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealStageHistory" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "oldStage" "DealStage",
    "newStage" "DealStage" NOT NULL,
    "note" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedBy" TEXT,

    CONSTRAINT "DealStageHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL,
    "type" "ActivityType" NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "duration" INTEGER,
    "location" TEXT,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "leadId" TEXT,
    "dealId" TEXT,
    "customerId" TEXT,
    "propertyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "TaskStatus" NOT NULL DEFAULT 'TODO',
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "dueDate" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "assignedUserId" TEXT,
    "createdById" TEXT,
    "leadId" TEXT,
    "dealId" TEXT,
    "customerId" TEXT,
    "propertyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationTrigger" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "type" "AutomationTriggerType" NOT NULL,
    "condition" TEXT,

    CONSTRAINT "AutomationTrigger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationAction" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "type" "AutomationActionType" NOT NULL,
    "params" TEXT,

    CONSTRAINT "AutomationAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationExecutionLog" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "error" TEXT,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomationExecutionLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_deletedAt_idx" ON "User"("deletedAt");

-- CreateIndex
CREATE INDEX "User_isActive_idx" ON "User"("isActive");

-- CreateIndex
CREATE INDEX "Region_isActive_idx" ON "Region"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Region_city_name_key" ON "Region"("city", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Neighborhood_regionId_name_key" ON "Neighborhood"("regionId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_code_key" ON "Customer"("code");

-- CreateIndex
CREATE INDEX "Customer_phonePrimary_idx" ON "Customer"("phonePrimary");

-- CreateIndex
CREATE INDEX "Customer_code_idx" ON "Customer"("code");

-- CreateIndex
CREATE INDEX "Customer_regionId_idx" ON "Customer"("regionId");

-- CreateIndex
CREATE INDEX "Customer_fullName_idx" ON "Customer"("fullName");

-- CreateIndex
CREATE INDEX "Customer_cooperationStatus_idx" ON "Customer"("cooperationStatus");

-- CreateIndex
CREATE INDEX "Customer_deletedAt_idx" ON "Customer"("deletedAt");

-- CreateIndex
CREATE INDEX "Customer_isActive_idx" ON "Customer"("isActive");

-- CreateIndex
CREATE INDEX "Customer_phoneHash_idx" ON "Customer"("phoneHash");

-- CreateIndex
CREATE INDEX "Customer_nationalIdHash_idx" ON "Customer"("nationalIdHash");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerRole_customerId_role_key" ON "CustomerRole"("customerId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerTag_customerId_tag_key" ON "CustomerTag"("customerId", "tag");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerSourceRecord_customerId_key" ON "CustomerSourceRecord"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "DivarCustomerInfo_customerId_key" ON "DivarCustomerInfo"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "InternalCustomerInfo_customerId_key" ON "InternalCustomerInfo"("customerId");

-- CreateIndex
CREATE INDEX "ContactLog_customerId_idx" ON "ContactLog"("customerId");

-- CreateIndex
CREATE INDEX "ContactLog_date_idx" ON "ContactLog"("date");

-- CreateIndex
CREATE INDEX "ContactLog_deletedAt_idx" ON "ContactLog"("deletedAt");

-- CreateIndex
CREATE INDEX "FollowUp_customerId_idx" ON "FollowUp"("customerId");

-- CreateIndex
CREATE INDEX "FollowUp_contractId_idx" ON "FollowUp"("contractId");

-- CreateIndex
CREATE INDEX "FollowUp_propertyId_idx" ON "FollowUp"("propertyId");

-- CreateIndex
CREATE INDEX "FollowUp_dueDate_idx" ON "FollowUp"("dueDate");

-- CreateIndex
CREATE INDEX "FollowUp_completed_idx" ON "FollowUp"("completed");

-- CreateIndex
CREATE INDEX "FollowUp_deletedAt_idx" ON "FollowUp"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Property_code_key" ON "Property"("code");

-- CreateIndex
CREATE INDEX "Property_code_idx" ON "Property"("code");

-- CreateIndex
CREATE INDEX "Property_regionId_idx" ON "Property"("regionId");

-- CreateIndex
CREATE INDEX "Property_neighborhoodId_idx" ON "Property"("neighborhoodId");

-- CreateIndex
CREATE INDEX "Property_propertyType_idx" ON "Property"("propertyType");

-- CreateIndex
CREATE INDEX "Property_listingType_idx" ON "Property"("listingType");

-- CreateIndex
CREATE INDEX "Property_isActive_idx" ON "Property"("isActive");

-- CreateIndex
CREATE INDEX "Property_deletedAt_idx" ON "Property"("deletedAt");

-- CreateIndex
CREATE INDEX "Property_address_idx" ON "Property"("address");

-- CreateIndex
CREATE UNIQUE INDEX "RentalInfo_propertyId_key" ON "RentalInfo"("propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "SaleInfo_propertyId_key" ON "SaleInfo"("propertyId");

-- CreateIndex
CREATE INDEX "PropertyStatusHistory_propertyId_idx" ON "PropertyStatusHistory"("propertyId");

-- CreateIndex
CREATE INDEX "PropertyStatusHistory_changedAt_idx" ON "PropertyStatusHistory"("changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerRequirement_code_key" ON "CustomerRequirement"("code");

-- CreateIndex
CREATE INDEX "CustomerRequirement_customerId_idx" ON "CustomerRequirement"("customerId");

-- CreateIndex
CREATE INDEX "CustomerRequirement_code_idx" ON "CustomerRequirement"("code");

-- CreateIndex
CREATE INDEX "CustomerRequirement_status_idx" ON "CustomerRequirement"("status");

-- CreateIndex
CREATE INDEX "CustomerRequirement_deadline_idx" ON "CustomerRequirement"("deadline");

-- CreateIndex
CREATE INDEX "CustomerRequirement_requirementType_idx" ON "CustomerRequirement"("requirementType");

-- CreateIndex
CREATE INDEX "CustomerRequirement_isActive_idx" ON "CustomerRequirement"("isActive");

-- CreateIndex
CREATE INDEX "CustomerRequirement_deletedAt_idx" ON "CustomerRequirement"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementRegion_requirementId_regionId_key" ON "RequirementRegion"("requirementId", "regionId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementNeighborhood_requirementId_neighborhoodId_key" ON "RequirementNeighborhood"("requirementId", "neighborhoodId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementAmenity_requirementId_amenity_key" ON "RequirementAmenity"("requirementId", "amenity");

-- CreateIndex
CREATE INDEX "PropertyMatch_requirementId_idx" ON "PropertyMatch"("requirementId");

-- CreateIndex
CREATE INDEX "PropertyMatch_propertyId_idx" ON "PropertyMatch"("propertyId");

-- CreateIndex
CREATE INDEX "PropertyMatch_matchScore_idx" ON "PropertyMatch"("matchScore");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyMatch_requirementId_propertyId_key" ON "PropertyMatch"("requirementId", "propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "RentalContract_code_key" ON "RentalContract"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RentalContract_requirementId_key" ON "RentalContract"("requirementId");

-- CreateIndex
CREATE INDEX "RentalContract_propertyId_idx" ON "RentalContract"("propertyId");

-- CreateIndex
CREATE INDEX "RentalContract_landlordId_idx" ON "RentalContract"("landlordId");

-- CreateIndex
CREATE INDEX "RentalContract_tenantId_idx" ON "RentalContract"("tenantId");

-- CreateIndex
CREATE INDEX "RentalContract_status_idx" ON "RentalContract"("status");

-- CreateIndex
CREATE INDEX "RentalContract_endDate_idx" ON "RentalContract"("endDate");

-- CreateIndex
CREATE INDEX "RentalContract_consultantId_idx" ON "RentalContract"("consultantId");

-- CreateIndex
CREATE INDEX "Notification_userId_idx" ON "Notification"("userId");

-- CreateIndex
CREATE INDEX "Notification_isRead_idx" ON "Notification"("isRead");

-- CreateIndex
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_idx" ON "AuditLog"("entityType");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "SavedFilter_userId_idx" ON "SavedFilter"("userId");

-- CreateIndex
CREATE INDEX "SavedFilter_module_idx" ON "SavedFilter"("module");

-- CreateIndex
CREATE UNIQUE INDEX "AppSetting_key_key" ON "AppSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_code_key" ON "Lead"("code");

-- CreateIndex
CREATE INDEX "Lead_code_idx" ON "Lead"("code");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Lead_source_idx" ON "Lead"("source");

-- CreateIndex
CREATE INDEX "Lead_assignedUserId_idx" ON "Lead"("assignedUserId");

-- CreateIndex
CREATE INDEX "Lead_phoneHash_idx" ON "Lead"("phoneHash");

-- CreateIndex
CREATE INDEX "Lead_isActive_idx" ON "Lead"("isActive");

-- CreateIndex
CREATE INDEX "Lead_deletedAt_idx" ON "Lead"("deletedAt");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- CreateIndex
CREATE INDEX "LeadTag_leadId_idx" ON "LeadTag"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "LeadTag_leadId_tag_key" ON "LeadTag"("leadId", "tag");

-- CreateIndex
CREATE INDEX "LeadScoreHistory_leadId_idx" ON "LeadScoreHistory"("leadId");

-- CreateIndex
CREATE INDEX "LeadScoreHistory_changedAt_idx" ON "LeadScoreHistory"("changedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Deal_code_key" ON "Deal"("code");

-- CreateIndex
CREATE INDEX "Deal_code_idx" ON "Deal"("code");

-- CreateIndex
CREATE INDEX "Deal_stage_idx" ON "Deal"("stage");

-- CreateIndex
CREATE INDEX "Deal_leadId_idx" ON "Deal"("leadId");

-- CreateIndex
CREATE INDEX "Deal_customerId_idx" ON "Deal"("customerId");

-- CreateIndex
CREATE INDEX "Deal_assignedUserId_idx" ON "Deal"("assignedUserId");

-- CreateIndex
CREATE INDEX "Deal_isActive_idx" ON "Deal"("isActive");

-- CreateIndex
CREATE INDEX "Deal_deletedAt_idx" ON "Deal"("deletedAt");

-- CreateIndex
CREATE INDEX "Deal_createdAt_idx" ON "Deal"("createdAt");

-- CreateIndex
CREATE INDEX "DealStageHistory_dealId_idx" ON "DealStageHistory"("dealId");

-- CreateIndex
CREATE INDEX "DealStageHistory_changedAt_idx" ON "DealStageHistory"("changedAt");

-- CreateIndex
CREATE INDEX "Activity_type_idx" ON "Activity"("type");

-- CreateIndex
CREATE INDEX "Activity_userId_idx" ON "Activity"("userId");

-- CreateIndex
CREATE INDEX "Activity_leadId_idx" ON "Activity"("leadId");

-- CreateIndex
CREATE INDEX "Activity_dealId_idx" ON "Activity"("dealId");

-- CreateIndex
CREATE INDEX "Activity_customerId_idx" ON "Activity"("customerId");

-- CreateIndex
CREATE INDEX "Activity_propertyId_idx" ON "Activity"("propertyId");

-- CreateIndex
CREATE INDEX "Activity_startDate_idx" ON "Activity"("startDate");

-- CreateIndex
CREATE INDEX "Activity_isCompleted_idx" ON "Activity"("isCompleted");

-- CreateIndex
CREATE INDEX "Task_status_idx" ON "Task"("status");

-- CreateIndex
CREATE INDEX "Task_priority_idx" ON "Task"("priority");

-- CreateIndex
CREATE INDEX "Task_assignedUserId_idx" ON "Task"("assignedUserId");

-- CreateIndex
CREATE INDEX "Task_leadId_idx" ON "Task"("leadId");

-- CreateIndex
CREATE INDEX "Task_dealId_idx" ON "Task"("dealId");

-- CreateIndex
CREATE INDEX "Task_customerId_idx" ON "Task"("customerId");

-- CreateIndex
CREATE INDEX "Task_propertyId_idx" ON "Task"("propertyId");

-- CreateIndex
CREATE INDEX "Task_dueDate_idx" ON "Task"("dueDate");

-- CreateIndex
CREATE INDEX "AutomationRule_isActive_idx" ON "AutomationRule"("isActive");

-- CreateIndex
CREATE INDEX "AutomationTrigger_ruleId_idx" ON "AutomationTrigger"("ruleId");

-- CreateIndex
CREATE INDEX "AutomationTrigger_type_idx" ON "AutomationTrigger"("type");

-- CreateIndex
CREATE INDEX "AutomationAction_ruleId_idx" ON "AutomationAction"("ruleId");

-- CreateIndex
CREATE INDEX "AutomationAction_type_idx" ON "AutomationAction"("type");

-- CreateIndex
CREATE INDEX "AutomationExecutionLog_ruleId_idx" ON "AutomationExecutionLog"("ruleId");

-- CreateIndex
CREATE INDEX "AutomationExecutionLog_executedAt_idx" ON "AutomationExecutionLog"("executedAt");

-- CreateIndex
CREATE INDEX "AutomationExecutionLog_success_idx" ON "AutomationExecutionLog"("success");

-- AddForeignKey
ALTER TABLE "Neighborhood" ADD CONSTRAINT "Neighborhood_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRole" ADD CONSTRAINT "CustomerRole_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerTag" ADD CONSTRAINT "CustomerTag_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerSourceRecord" ADD CONSTRAINT "CustomerSourceRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DivarCustomerInfo" ADD CONSTRAINT "DivarCustomerInfo_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InternalCustomerInfo" ADD CONSTRAINT "InternalCustomerInfo_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactLog" ADD CONSTRAINT "ContactLog_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactLog" ADD CONSTRAINT "ContactLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "RentalContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_neighborhoodId_fkey" FOREIGN KEY ("neighborhoodId") REFERENCES "Neighborhood"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_landlordId_fkey" FOREIGN KEY ("landlordId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalInfo" ADD CONSTRAINT "RentalInfo_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleInfo" ADD CONSTRAINT "SaleInfo_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyStatusHistory" ADD CONSTRAINT "PropertyStatusHistory_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRequirement" ADD CONSTRAINT "CustomerRequirement_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRequirement" ADD CONSTRAINT "CustomerRequirement_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerRequirement" ADD CONSTRAINT "CustomerRequirement_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRegion" ADD CONSTRAINT "RequirementRegion_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementRegion" ADD CONSTRAINT "RequirementRegion_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementNeighborhood" ADD CONSTRAINT "RequirementNeighborhood_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementNeighborhood" ADD CONSTRAINT "RequirementNeighborhood_neighborhoodId_fkey" FOREIGN KEY ("neighborhoodId") REFERENCES "Neighborhood"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequirementAmenity" ADD CONSTRAINT "RequirementAmenity_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyMatch" ADD CONSTRAINT "PropertyMatch_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyMatch" ADD CONSTRAINT "PropertyMatch_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_landlordId_fkey" FOREIGN KEY ("landlordId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RentalContract" ADD CONSTRAINT "RentalContract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "RentalContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_contactLogId_fkey" FOREIGN KEY ("contactLogId") REFERENCES "ContactLog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedFilter" ADD CONSTRAINT "SavedFilter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTag" ADD CONSTRAINT "LeadTag_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadScoreHistory" ADD CONSTRAINT "LeadScoreHistory_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationTrigger" ADD CONSTRAINT "AutomationTrigger_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationAction" ADD CONSTRAINT "AutomationAction_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationExecutionLog" ADD CONSTRAINT "AutomationExecutionLog_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutomationRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

