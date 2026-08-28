-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CONSULTANT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "city" TEXT NOT NULL DEFAULT 'اصفهان',
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Neighborhood" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "regionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subNeighborhood" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Neighborhood_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phonePrimary" TEXT NOT NULL,
    "phoneSecondary" TEXT,
    "phoneFixed" TEXT,
    "nationalId" TEXT,
    "address" TEXT,
    "regionId" TEXT,
    "birthDate" TEXT,
    "gender" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "importance" INTEGER NOT NULL DEFAULT 0,
    "cooperationStatus" TEXT,
    "lastContactDate" DATETIME,
    "nextFollowUpDate" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    CONSTRAINT "Customer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Customer_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    CONSTRAINT "CustomerRole_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    CONSTRAINT "CustomerTag_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerSourceRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'DIRECT_CALL',
    CONSTRAINT "CustomerSourceRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DivarCustomerInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    CONSTRAINT "DivarCustomerInfo_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InternalCustomerInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "visitReason" TEXT,
    "visitResult" TEXT,
    "visitDate" TEXT,
    "nextFollowUpDate" TEXT,
    "consultantId" TEXT,
    CONSTRAINT "InternalCustomerInfo_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ContactLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactType" TEXT NOT NULL,
    "answered" BOOLEAN NOT NULL DEFAULT false,
    "contactedPerson" TEXT,
    "summary" TEXT,
    "customerResponse" TEXT,
    "result" TEXT,
    "cooperationStatus" TEXT,
    "nextAction" TEXT,
    "nextFollowUpDate" DATETIME,
    "userId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" DATETIME,
    CONSTRAINT "ContactLog_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ContactLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT,
    "contractId" TEXT,
    "propertyId" TEXT,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" DATETIME NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" DATETIME,
    "userId" TEXT,
    "contactedPerson" TEXT,
    "wasAnswered" BOOLEAN NOT NULL DEFAULT false,
    "callResult" TEXT,
    "callSummary" TEXT,
    "nextFollowUpDate" DATETIME,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" DATETIME,
    CONSTRAINT "FollowUp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FollowUp_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "RentalContract" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FollowUp_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FollowUp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Property" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "propertyType" TEXT NOT NULL,
    "listingType" TEXT NOT NULL DEFAULT 'rental',
    "regionId" TEXT NOT NULL,
    "neighborhoodId" TEXT,
    "address" TEXT,
    "direction" TEXT,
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
    "occupancyStatus" TEXT,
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
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    "lastFollowUpAt" DATETIME,
    CONSTRAINT "Property_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Property_neighborhoodId_fkey" FOREIGN KEY ("neighborhoodId") REFERENCES "Neighborhood" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_landlordId_fkey" FOREIGN KEY ("landlordId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Property_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RentalInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "propertyId" TEXT NOT NULL,
    "transferType" TEXT NOT NULL DEFAULT 'MORTGAGE_AND_RENT',
    "mortgageAmount" BIGINT NOT NULL DEFAULT 0,
    "rentAmount" BIGINT NOT NULL DEFAULT 0,
    "convertible" BOOLEAN NOT NULL DEFAULT false,
    "minMortgage" BIGINT,
    "maxRent" BIGINT,
    "paymentConditions" TEXT,
    "paymentMethod" TEXT,
    "onlyFamily" BOOLEAN NOT NULL DEFAULT false,
    "singlesAllowed" BOOLEAN NOT NULL DEFAULT false,
    "petAllowed" BOOLEAN NOT NULL DEFAULT false,
    "businessRestriction" TEXT,
    "landlordConditions" TEXT,
    "fileStatus" TEXT NOT NULL DEFAULT 'AVAILABLE',
    CONSTRAINT "RentalInfo_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SaleInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "propertyId" TEXT NOT NULL,
    "totalPrice" BIGINT NOT NULL DEFAULT 0,
    "pricePerSqm" BIGINT NOT NULL DEFAULT 0,
    "manualPricePerSqm" BOOLEAN NOT NULL DEFAULT false,
    "hasLoan" BOOLEAN NOT NULL DEFAULT false,
    "loanAmount" BIGINT,
    "exchangeable" BOOLEAN NOT NULL DEFAULT false,
    "exchangeConditions" TEXT,
    "deedType" TEXT,
    "evacuationDate" TEXT,
    "occupancyStatus" TEXT,
    "fileStatus" TEXT NOT NULL DEFAULT 'AVAILABLE',
    CONSTRAINT "SaleInfo_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PropertyStatusHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "propertyId" TEXT NOT NULL,
    "oldStatus" TEXT,
    "newStatus" TEXT NOT NULL,
    "changedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedBy" TEXT,
    "note" TEXT,
    CONSTRAINT "PropertyStatusHistory_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerRequirement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "requirementType" TEXT NOT NULL DEFAULT 'RENT',
    "propertyType" TEXT,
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
    "deadline" DATETIME,
    "deadlineReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "reviewedAt" DATETIME,
    "reviewerId" TEXT,
    "consultantId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CustomerRequirement_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CustomerRequirement_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CustomerRequirement_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequirementRegion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requirementId" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,
    CONSTRAINT "RequirementRegion_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RequirementRegion_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequirementNeighborhood" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requirementId" TEXT NOT NULL,
    "neighborhoodId" TEXT NOT NULL,
    CONSTRAINT "RequirementNeighborhood_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RequirementNeighborhood_neighborhoodId_fkey" FOREIGN KEY ("neighborhoodId") REFERENCES "Neighborhood" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RequirementAmenity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requirementId" TEXT NOT NULL,
    "amenity" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "RequirementAmenity_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PropertyMatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requirementId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "matchScore" REAL NOT NULL,
    "matchedCriteria" TEXT,
    "unmatchedCriteria" TEXT,
    "matchReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "proposedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME,
    "rejectedReason" TEXT,
    "introducedResult" TEXT,
    CONSTRAINT "PropertyMatch_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PropertyMatch_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RentalContract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "landlordId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "consultantId" TEXT,
    "requirementId" TEXT,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "evacuationDate" DATETIME,
    "deliveryDate" DATETIME,
    "durationMonths" INTEGER NOT NULL,
    "mortgageAmount" BIGINT NOT NULL DEFAULT 0,
    "rentAmount" BIGINT NOT NULL DEFAULT 0,
    "paymentMethod" TEXT,
    "conditions" TEXT,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isExtended" BOOLEAN NOT NULL DEFAULT false,
    "replacementContractId" TEXT,
    "scanFile" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdById" TEXT,
    CONSTRAINT "RentalContract_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RentalContract_landlordId_fkey" FOREIGN KEY ("landlordId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RentalContract_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RentalContract_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RentalContract_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "CustomerRequirement" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RentalContract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "customerId" TEXT,
    "propertyId" TEXT,
    "contractId" TEXT,
    "contactLogId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Attachment_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Attachment_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "RentalContract" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Attachment_contactLogId_fkey" FOREIGN KEY ("contactLogId") REFERENCES "ContactLog" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "oldValue" TEXT,
    "newValue" TEXT,
    "ipAddress" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SavedFilter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "filter" TEXT NOT NULL,
    CONSTRAINT "SavedFilter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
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
CREATE INDEX "User_email_idx" ON "User"("email");
