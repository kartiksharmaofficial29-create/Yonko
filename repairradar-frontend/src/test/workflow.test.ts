import { describe, it, expect } from 'vitest';
import {
  getAllowedTransitions,
  canAssignTechnician,
  canCreateFaultReport,
  canManageMachines,
  canManageTechnicians,
  canManageKnowledgeBase,
  canAccessAnalytics,
  TICKET_STATUS_META,
  TICKET_PRIORITY_META,
  CATEGORY_META,
} from '@/utils/workflow';
import type { UserRole } from '@/types';

describe('Workflow & Role Permission Enforcement', () => {
  describe('Supervisor Role', () => {
    const role: UserRole = 'supervisor';

    it('allows supervisors to create fault reports', () => {
      expect(canCreateFaultReport(role)).toBe(true);
    });

    it('allows supervisors to assign technicians', () => {
      expect(canAssignTechnician(role)).toBe(true);
    });

    it('allows supervisors to manage machines and knowledge base', () => {
      expect(canManageMachines(role)).toBe(true);
      expect(canManageKnowledgeBase(role)).toBe(true);
      expect(canAccessAnalytics(role)).toBe(true);
    });

    it('does NOT allow supervisors to provision technicians (Admin only)', () => {
      expect(canManageTechnicians(role)).toBe(false);
    });

    it('allows supervisors to transition tickets through review, assignment, and close', () => {
      expect(getAllowedTransitions('open', role)).toContain('assigned');
      expect(getAllowedTransitions('open', role)).toContain('under_review');
      expect(getAllowedTransitions('open', role)).toContain('closed');
      expect(getAllowedTransitions('resolved', role)).toEqual(['closed']);
    });
  });

  describe('Technician Role (Strictly Least-Privileged)', () => {
    const role: UserRole = 'technician';

    it('strictly forbids technicians from creating fault reports', () => {
      expect(canCreateFaultReport(role)).toBe(false);
    });

    it('strictly forbids technicians from assigning technicians', () => {
      expect(canAssignTechnician(role)).toBe(false);
    });

    it('strictly forbids technicians from managing machines, technicians, or analytics', () => {
      expect(canManageMachines(role)).toBe(false);
      expect(canManageTechnicians(role)).toBe(false);
      expect(canManageKnowledgeBase(role)).toBe(false);
      expect(canAccessAnalytics(role)).toBe(false);
    });

    it('restricts technician transitions strictly to in_progress, on_hold, and resolved', () => {
      expect(getAllowedTransitions('open', role)).toEqual([]);
      expect(getAllowedTransitions('under_review', role)).toEqual([]);
      expect(getAllowedTransitions('assigned', role)).toEqual(['in_progress', 'on_hold']);
      expect(getAllowedTransitions('in_progress', role)).toEqual(['on_hold', 'resolved']);
      expect(getAllowedTransitions('on_hold', role)).toEqual(['in_progress']);
      // Cannot close tickets
      expect(getAllowedTransitions('resolved', role)).toEqual([]);
      expect(getAllowedTransitions('closed', role)).toEqual([]);
    });
  });

  describe('Admin Role', () => {
    const role: UserRole = 'admin';

    it('allows admins full operational and provisioning capabilities', () => {
      expect(canCreateFaultReport(role)).toBe(true);
      expect(canAssignTechnician(role)).toBe(true);
      expect(canManageMachines(role)).toBe(true);
      expect(canManageTechnicians(role)).toBe(true);
      expect(canManageKnowledgeBase(role)).toBe(true);
      expect(canAccessAnalytics(role)).toBe(true);
    });

    it('allows admins to transition tickets and close resolved tickets', () => {
      expect(getAllowedTransitions('resolved', role)).toEqual(['closed']);
    });
  });

  describe('Metadata Validation', () => {
    it('defines standard industrial categories with codes', () => {
      expect(CATEGORY_META.mechanical.code).toBe('MECH');
      expect(CATEGORY_META.electrical.code).toBe('ELEC');
      expect(CATEGORY_META.hydraulic.code).toBe('HYDR');
      expect(CATEGORY_META.pneumatic.code).toBe('PNEU');
      expect(CATEGORY_META.unknown.code).toBe('UNKN');
    });

    it('defines priorities from P1 Critical down to P4 Low', () => {
      expect(TICKET_PRIORITY_META.critical.code).toBe('P1');
      expect(TICKET_PRIORITY_META.high.code).toBe('P2');
      expect(TICKET_PRIORITY_META.medium.code).toBe('P3');
      expect(TICKET_PRIORITY_META.low.code).toBe('P4');
    });

    it('defines standard ticket lifecycle status codes', () => {
      expect(TICKET_STATUS_META.open.label).toBe('Open');
      expect(TICKET_STATUS_META.assigned.label).toBe('Assigned');
      expect(TICKET_STATUS_META.in_progress.label).toBe('In Progress');
      expect(TICKET_STATUS_META.resolved.label).toBe('Resolved');
      expect(TICKET_STATUS_META.closed.label).toBe('Closed');
    });
  });
});
