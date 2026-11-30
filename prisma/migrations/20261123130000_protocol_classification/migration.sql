CREATE TYPE "ProtocolObjective" AS ENUM ('WEIGHT_LOSS', 'HYPERTROPHY', 'CONDITIONING');
CREATE TYPE "TrainingLocation" AS ENUM ('GYM', 'HOME');
CREATE TYPE "TrainingSplit" AS ENUM ('ABC', 'ABCD', 'ABCDE', 'FULL_BODY', 'UPPER_LOWER', 'ANTERIOR_POSTERIOR');
CREATE TYPE "TrainingMethod" AS ENUM ('TRADITIONAL', 'CIRCUIT', 'SUPERSET', 'MIXED');
CREATE TYPE "PrescriptionProfile" AS ENUM ('ADAPTATION', 'STANDARD', 'ADVANCED_METHODS');
CREATE TYPE "ProtocolReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "protocols"
  ADD COLUMN "objective" "ProtocolObjective" NOT NULL DEFAULT 'HYPERTROPHY',
  ADD COLUMN "training_location" "TrainingLocation" NOT NULL DEFAULT 'GYM',
  ADD COLUMN "training_split" "TrainingSplit",
  ADD COLUMN "training_method" "TrainingMethod" NOT NULL DEFAULT 'TRADITIONAL',
  ADD COLUMN "prescription_profile" "PrescriptionProfile" NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN "review_status" "ProtocolReviewStatus" NOT NULL DEFAULT 'PENDING';
UPDATE "protocols" SET
  "objective" = CASE WHEN "code" IN ('EMG-001', 'EMG-002') THEN 'WEIGHT_LOSS'::"ProtocolObjective" WHEN "code" IN ('EMG-003', 'CAS-001') THEN 'CONDITIONING'::"ProtocolObjective" ELSE 'HYPERTROPHY'::"ProtocolObjective" END,
  "training_location" = CASE WHEN "code" = 'CAS-001' THEN 'HOME'::"TrainingLocation" ELSE 'GYM'::"TrainingLocation" END,
  "training_split" = CASE
    WHEN "code" IN ('EMG-001', 'HPA-001', 'HPA-007', 'CAS-001') THEN 'ABC'::"TrainingSplit"
    WHEN "code" IN ('EMG-002', 'HPA-004', 'HPA-010') THEN 'ANTERIOR_POSTERIOR'::"TrainingSplit"
    WHEN "code" IN ('EMG-003', 'HPA-005', 'HPA-011') THEN 'FULL_BODY'::"TrainingSplit"
    WHEN "code" IN ('HPA-002', 'HPA-008') THEN 'ABCD'::"TrainingSplit"
    WHEN "code" IN ('HPA-003', 'HPA-009') THEN 'ABCDE'::"TrainingSplit"
    WHEN "code" IN ('HPA-006', 'HPA-012') THEN 'UPPER_LOWER'::"TrainingSplit"
    ELSE NULL END,
  "training_method" = CASE WHEN "code" = 'CAS-001' THEN 'CIRCUIT'::"TrainingMethod" WHEN "code" IN ('HPA-007', 'HPA-009', 'HPA-010', 'HPA-011', 'HPA-012') THEN 'SUPERSET'::"TrainingMethod" WHEN "code" IN ('EMG-001', 'EMG-002', 'EMG-003') THEN 'MIXED'::"TrainingMethod" ELSE 'TRADITIONAL'::"TrainingMethod" END,
  "prescription_profile" = CASE WHEN "code" IN ('HPA-001', 'HPA-002', 'HPA-003', 'HPA-004', 'HPA-005', 'HPA-006') THEN 'ADAPTATION'::"PrescriptionProfile" WHEN "code" IN ('HPA-007', 'HPA-008', 'HPA-009', 'HPA-010', 'HPA-011', 'HPA-012') THEN 'ADVANCED_METHODS'::"PrescriptionProfile" ELSE 'STANDARD'::"PrescriptionProfile" END,
  "review_status" = 'PENDING'::"ProtocolReviewStatus";
