import mongoose from 'mongoose';
import { bounded, optionalDate, order, slug, text } from '../validators/fields.js';
import { embedded, ownership, PUB_STATES, reference, schema, softDelete, strings } from './shared.js';

export const RECRUITMENT_TYPES = ['CORE_TEAM', 'PERMANENT_VOLUNTEER', 'EVENT_VOLUNTEER'];
export const RECRUITMENT_STATUSES = ['draft', 'scheduled', 'open', 'closed', 'archived'];
export const FORM_FIELD_TYPES = ['short_text', 'long_text', 'number', 'single_select', 'multi_select', 'dropdown', 'checkbox', 'url'];

const positionSchema = embedded({
  key: slug(),
  title: text(120, true),
  description: text(600),
  department: text(80),
  capacity: { type: Number, min: 1, max: 500, default: null },
});

const formFieldSchema = embedded({
  key: slug(),
  label: text(150, true),
  type: { type: String, enum: FORM_FIELD_TYPES, required: true },
  helpText: text(300),
  required: { type: Boolean, default: false },
  options: bounded(text(120, true), 40),
  minLength: { type: Number, min: 0, max: 5000, default: null },
  maxLength: { type: Number, min: 1, max: 5000, default: null },
  minValue: { type: Number, default: null },
  maxValue: { type: Number, default: null },
  displayOrder: order(),
});

const evaluationCriterionSchema = embedded({
  key: slug(),
  name: text(120, true),
  description: text(400),
  maxScore: { type: Number, min: 1, max: 100, default: 10, required: true },
  weight: { type: Number, min: 0.1, max: 10, default: 1 },
});

const recruitmentDriveSchema = schema({
  title: text(180, true),
  slug: { ...slug(), required: true },
  description: text(4000),
  recruitmentType: { type: String, enum: RECRUITMENT_TYPES, required: true },
  academicSession: reference('AcademicSession'),
  event: reference('Event'),
  opensAt: optionalDate(),
  closesAt: optionalDate(),
  eligibility: text(1500),
  positions: bounded(positionSchema, 30),
  technicalAreas: strings(80, 20),
  intakeCapacity: { type: Number, min: 1, max: 5000, default: null },
  instructions: text(3000),
  formVersion: { type: Number, min: 1, default: 1, required: true },
  formFields: bounded(formFieldSchema, 40),
  evaluationCriteriaVersion: { type: Number, min: 1, default: 1, required: true },
  evaluationCriteria: bounded(evaluationCriterionSchema, 20),
  publicationStatus: { type: String, enum: PUB_STATES, default: 'draft', required: true },
  recruitmentStatus: { type: String, enum: RECRUITMENT_STATUSES, default: 'draft', required: true },
  publishedAt: optionalDate(),
  closedAt: optionalDate(),
  ...ownership,
  ...softDelete,
}, 'recruitment_drives');

recruitmentDriveSchema.pre('validate', function validateDrive() {
  if (this.recruitmentType === 'EVENT_VOLUNTEER' && !this.event) {
    this.invalidate('event', 'An associated event is required for EVENT_VOLUNTEER recruitment.');
  }
  if (this.opensAt && this.closesAt && this.closesAt <= this.opensAt) {
    this.invalidate('closesAt', 'Closing timestamp must be after opening timestamp.');
  }
  const fieldKeys = new Set();
  for (const field of this.formFields ?? []) {
    if (fieldKeys.has(field.key)) {
      this.invalidate('formFields', `Duplicate form field key: ${field.key}`);
      break;
    }
    fieldKeys.add(field.key);
  }
  const criterionKeys = new Set();
  for (const crit of this.evaluationCriteria ?? []) {
    if (criterionKeys.has(crit.key)) {
      this.invalidate('evaluationCriteria', `Duplicate evaluation criterion key: ${crit.key}`);
      break;
    }
    criterionKeys.add(crit.key);
  }
});

recruitmentDriveSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });
recruitmentDriveSchema.index({ recruitmentType: 1, publicationStatus: 1, recruitmentStatus: 1 });
recruitmentDriveSchema.index({ event: 1, recruitmentType: 1 }, { sparse: true });
recruitmentDriveSchema.index({ opensAt: 1, closesAt: 1 });

export const RecruitmentDrive = mongoose.model('RecruitmentDrive', recruitmentDriveSchema);
