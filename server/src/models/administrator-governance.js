import mongoose from 'mongoose';
import { reference, schema } from './shared.js';

export const GOVERNANCE_ID = 'institutional-ownership';
const administratorGovernanceSchema = schema({
  _id: { type: String, enum: [GOVERNANCE_ID], required: true, immutable: true },
  owner: reference('Administrator', true),
  revision: { type: Number, min: 0, default: 0, required: true },
}, 'administrator_governance');

export const AdministratorGovernance = mongoose.model('AdministratorGovernance', administratorGovernanceSchema);
