-- Phase 2: Database & Schema Fixes
-- B1: Add missing FK indexes for join performance
-- B2: Remove useless index on encrypted phonePrimary
-- B3: Formalize consultantId relations
-- B4: Add deletedAt to Region and Neighborhood
-- B5: Remove redundant User.email index (covered by @unique)

-- B2: Remove useless index on Customer.phonePrimary (encrypted, cannot be searched)
DROP INDEX IF EXISTS `Customer_phonePrimary_idx`;

-- B5: Remove redundant index on User.email (already covered by @unique constraint)
DROP INDEX IF EXISTS `User_email_idx`;

-- B1: Add missing FK indexes
CREATE INDEX `Customer_createdById_idx` ON `Customer`(`createdById`);
CREATE INDEX `ContactLog_userId_idx` ON `ContactLog`(`userId`);
CREATE INDEX `FollowUp_userId_idx` ON `FollowUp`(`userId`);
CREATE INDEX `Property_landlordId_idx` ON `Property`(`landlordId`);
CREATE INDEX `Property_consultantId_idx` ON `Property`(`consultantId`);
CREATE INDEX `Property_createdById_idx` ON `Property`(`createdById`);
CREATE INDEX `CustomerRequirement_reviewerId_idx` ON `CustomerRequirement`(`reviewerId`);
CREATE INDEX `CustomerRequirement_consultantId_idx` ON `CustomerRequirement`(`consultantId`);
CREATE INDEX `RentalContract_createdById_idx` ON `RentalContract`(`createdById`);
CREATE INDEX `Lead_regionId_idx` ON `Lead`(`regionId`);
CREATE INDEX `Lead_customerId_idx` ON `Lead`(`customerId`);
CREATE INDEX `Deal_propertyId_idx` ON `Deal`(`propertyId`);
CREATE INDEX `Task_createdById_idx` ON `Task`(`createdById`);
CREATE INDEX `Attachment_customerId_idx` ON `Attachment`(`customerId`);
CREATE INDEX `Attachment_propertyId_idx` ON `Attachment`(`propertyId`);
CREATE INDEX `Attachment_contractId_idx` ON `Attachment`(`contractId`);
CREATE INDEX `Attachment_contactLogId_idx` ON `Attachment`(`contactLogId`);
CREATE INDEX `RequirementRegion_regionId_idx` ON `RequirementRegion`(`regionId`);
CREATE INDEX `RequirementNeighborhood_neighborhoodId_idx` ON `RequirementNeighborhood`(`neighborhoodId`);

-- B3: Add indexes on consultantId in DivarCustomerInfo and InternalCustomerInfo
CREATE INDEX `DivarCustomerInfo_consultantId_idx` ON `DivarCustomerInfo`(`consultantId`);
CREATE INDEX `InternalCustomerInfo_consultantId_idx` ON `InternalCustomerInfo`(`consultantId`);

-- B4: Add deletedAt to Region and Neighborhood
ALTER TABLE `Region` ADD COLUMN `deletedAt` DATETIME;
ALTER TABLE `Neighborhood` ADD COLUMN `deletedAt` DATETIME;
CREATE INDEX `Region_deletedAt_idx` ON `Region`(`deletedAt`);
CREATE INDEX `Neighborhood_deletedAt_idx` ON `Neighborhood`(`deletedAt`);
CREATE INDEX `Neighborhood_isActive_idx` ON `Neighborhood`(`isActive`);
