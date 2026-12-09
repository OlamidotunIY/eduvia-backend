-- AlterTable
ALTER TABLE `curriculum_profiles` MODIFY `jurisdictionCode` VARCHAR(191) NOT NULL;

-- CreateTable
CREATE TABLE `ai_conversations` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NULL,
    `status` ENUM('active', 'archived') NOT NULL DEFAULT 'active',
    `summary` TEXT NULL,
    `last_message_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_conversations_org_id_teacher_id_status_last_message_at_idx`(`org_id`, `teacher_id`, `status`, `last_message_at`),
    INDEX `ai_conversations_teacher_id_updated_at_idx`(`teacher_id`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_messages` (
    `id` VARCHAR(191) NOT NULL,
    `conversation_id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `role` ENUM('teacher', 'assistant', 'system', 'tool_summary') NOT NULL,
    `content` TEXT NOT NULL,
    `input_mode` ENUM('text', 'voice') NOT NULL DEFAULT 'text',
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_messages_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    INDEX `ai_messages_org_id_created_at_idx`(`org_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_teacher_preferences` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `tone` VARCHAR(191) NOT NULL DEFAULT 'warm',
    `voice_enabled` BOOLEAN NOT NULL DEFAULT false,
    `custom_notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_teacher_preferences_teacher_id_idx`(`teacher_id`),
    UNIQUE INDEX `ai_teacher_preferences_org_id_teacher_id_key`(`org_id`, `teacher_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `conversation_id` VARCHAR(191) NULL,
    `correlation_id` VARCHAR(191) NOT NULL,
    `event_type` ENUM('turn_completed', 'turn_refused', 'turn_failed', 'tool_executed', 'proposal_created', 'proposal_approved', 'proposal_rejected', 'proposal_executed', 'proposal_failed', 'delegation_policy_updated', 'context_fetched') NOT NULL,
    `tool_name` VARCHAR(191) NULL,
    `provider` VARCHAR(191) NULL,
    `model` VARCHAR(191) NULL,
    `tokens_used` INTEGER NULL,
    `outcome` ENUM('success', 'denied', 'failed') NOT NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_audit_logs_org_id_teacher_id_created_at_idx`(`org_id`, `teacher_id`, `created_at`),
    INDEX `ai_audit_logs_correlation_id_idx`(`correlation_id`),
    INDEX `ai_audit_logs_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_teacher_delegation_policies` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `category` ENUM('classroom_management', 'lesson_scheduling', 'student_enrollment', 'lesson_planning', 'messaging', 'reports_and_assessments') NOT NULL,
    `mode` ENUM('always_ask', 'pre_authorized', 'restricted_autonomous') NOT NULL DEFAULT 'always_ask',
    `constraints` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_teacher_delegation_policies_teacher_id_idx`(`teacher_id`),
    UNIQUE INDEX `ai_teacher_delegation_policies_org_id_teacher_id_category_key`(`org_id`, `teacher_id`, `category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_action_proposals` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `conversation_id` VARCHAR(191) NULL,
    `correlation_id` VARCHAR(191) NOT NULL,
    `idempotency_key` VARCHAR(191) NOT NULL,
    `tool_name` VARCHAR(191) NOT NULL,
    `category` ENUM('classroom_management', 'lesson_scheduling', 'student_enrollment', 'lesson_planning', 'messaging', 'reports_and_assessments') NOT NULL,
    `risk_level` ENUM('low', 'medium', 'high', 'irreversible') NOT NULL,
    `required_permission` VARCHAR(191) NOT NULL,
    `arguments` JSON NOT NULL,
    `arguments_hash` VARCHAR(64) NOT NULL,
    `human_summary` TEXT NOT NULL,
    `status` ENUM('pending_approval', 'approved', 'rejected', 'executed', 'failed', 'expired') NOT NULL DEFAULT 'pending_approval',
    `rejection_reason` TEXT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `approved_at` DATETIME(3) NULL,
    `rejected_at` DATETIME(3) NULL,
    `executed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_action_proposals_org_id_teacher_id_status_created_at_idx`(`org_id`, `teacher_id`, `status`, `created_at`),
    INDEX `ai_action_proposals_conversation_id_created_at_idx`(`conversation_id`, `created_at`),
    INDEX `ai_action_proposals_expires_at_idx`(`expires_at`),
    UNIQUE INDEX `ai_action_proposals_org_id_teacher_id_idempotency_key_key`(`org_id`, `teacher_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_action_executions` (
    `id` VARCHAR(191) NOT NULL,
    `proposal_id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `teacher_id` VARCHAR(191) NOT NULL,
    `tool_name` VARCHAR(191) NOT NULL,
    `status` ENUM('succeeded', 'failed') NOT NULL,
    `auto_executed` BOOLEAN NOT NULL DEFAULT false,
    `result` JSON NULL,
    `error_message` TEXT NULL,
    `executed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_action_executions_proposal_id_idx`(`proposal_id`),
    INDEX `ai_action_executions_org_id_teacher_id_executed_at_idx`(`org_id`, `teacher_id`, `executed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_knowledge_documents` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NULL,
    `scope` ENUM('global', 'organization') NOT NULL DEFAULT 'organization',
    `doc_type` ENUM('platform_guide', 'business_rule', 'org_policy', 'curriculum_ref') NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `source_uri` VARCHAR(512) NOT NULL,
    `content` LONGTEXT NOT NULL,
    `content_hash` VARCHAR(64) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `status` ENUM('pending', 'indexed', 'failed', 'deleted') NOT NULL DEFAULT 'pending',
    `chunk_count` INTEGER NOT NULL DEFAULT 0,
    `error_message` TEXT NULL,
    `created_by` VARCHAR(191) NOT NULL,
    `indexed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `ai_knowledge_documents_org_id_status_idx`(`org_id`, `status`),
    INDEX `ai_knowledge_documents_scope_status_idx`(`scope`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `org_ai_token_balances` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `billing_period_month` VARCHAR(191) NOT NULL,
    `monthly_limit` INTEGER NOT NULL DEFAULT 0,
    `monthly_used` INTEGER NOT NULL DEFAULT 0,
    `purchased_balance` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `org_ai_token_balances_org_id_key`(`org_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `org_ai_token_transactions` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `type` ENUM('allocation_reset', 'plan_upgrade_adjustment', 'top_up_purchase', 'ai_usage') NOT NULL,
    `delta` INTEGER NOT NULL,
    `balance_after` INTEGER NOT NULL,
    `correlation_id` VARCHAR(191) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `org_ai_token_transactions_org_id_created_at_idx`(`org_id`, `created_at`),
    INDEX `org_ai_token_transactions_correlation_id_idx`(`correlation_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `curriculum_profiles_jurisdictionCode_shortCode_key` ON `curriculum_profiles`(`jurisdictionCode`, `shortCode`);

-- AddForeignKey
ALTER TABLE `ai_messages` ADD CONSTRAINT `ai_messages_conversation_id_fkey` FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ai_action_executions` ADD CONSTRAINT `ai_action_executions_proposal_id_fkey` FOREIGN KEY (`proposal_id`) REFERENCES `ai_action_proposals`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
