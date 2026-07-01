/**
 * Draft/view-model types for each wizard scene. These are plain serializable objects
 * (no class instances, no BigInt, no Date-with-methods beyond what JSON round-trips
 * fine) because wizard drafts are persisted to Postgres as JSON between messages
 * (see bot/session/prismaSessionStore.ts).
 *
 * Every multi-stage scene uses ONE Telegraf wizard step plus its own `stage` field to
 * drive an internal state machine (see bot/scenes/common/sceneHelpers.ts for why:
 * Telegraf's cursor/step model makes "render vs. process" and back-navigation
 * needlessly fiddly for a 4-5 stage flow, whereas a single dispatcher step keyed off
 * `draft.stage` makes back/cancel/re-render trivial and uniform across every scene).
 */

export type BookingEntryPoint = 'NORMAL' | 'FROM_BARBER' | 'FROM_SERVICE';
export type BookingStage = 'SERVICE' | 'BARBER' | 'DATE' | 'TIME' | 'CONFIRM';

export interface BookingDraft {
  stage: BookingStage;
  entryPoint: BookingEntryPoint;
  serviceId?: string;
  barberId?: string;
  dateKey?: string; // "YYYY-MM-DD", shop-local
  slotMinutes?: number; // minutes since midnight, shop-local
  wizardMessageId?: number;
}

export type RescheduleStage = 'DATE' | 'TIME' | 'CONFIRM';

export interface RescheduleDraft {
  stage: RescheduleStage;
  bookingId: string;
  dateKey?: string;
  slotMinutes?: number;
  wizardMessageId?: number;
}

export type CloseTimeStage = 'DATE' | 'START' | 'END' | 'CONFIRM';

export interface CloseTimeDraft {
  stage: CloseTimeStage;
  dateKey?: string;
  startMinutes?: number;
  endMinutes?: number;
  wizardMessageId?: number;
}

export type VacationStage = 'START' | 'END' | 'CONFIRM';

export interface VacationDraft {
  stage: VacationStage;
  startDateKey?: string;
  endDateKey?: string;
  wizardMessageId?: number;
}

export interface RegistrationDraft {
  phone?: string;
}

export type AdminAddBookingStage = 'BARBER' | 'SERVICE' | 'NAME' | 'PHONE' | 'DATE' | 'TIME' | 'CONFIRM';

export interface AdminAddBookingDraft {
  stage: AdminAddBookingStage;
  barberId?: string;
  serviceId?: string;
  clientName?: string;
  clientPhone?: string;
  dateKey?: string;
  slotMinutes?: number;
  wizardMessageId?: number;
}

export type AdminServiceStage = 'NAME' | 'PRICE' | 'DURATION' | 'CONFIRM';

export interface AdminServiceDraft {
  mode: 'ADD' | 'EDIT';
  stage: AdminServiceStage;
  serviceId?: string;
  name?: string;
  price?: number;
  durationMin?: number;
  wizardMessageId?: number;
}

export type AdminBarberAddStage = 'USERNAME' | 'DISPLAY_NAME' | 'SERVICES' | 'CONFIRM';

export interface AdminBarberAddDraft {
  stage: AdminBarberAddStage;
  username?: string;
  foundUserId?: string;
  displayName?: string;
  selectedServiceIds: string[];
  wizardMessageId?: number;
}

export type AdminBarberScheduleStage = 'WEEKDAY' | 'SHIFT_INPUT';

export interface AdminBarberScheduleDraft {
  stage: AdminBarberScheduleStage;
  barberId: string;
  weekday?: number;
  wizardMessageId?: number;
}

export interface ReviewDraft {
  bookingId: string;
  rating: number;
}

export type TextPromptIntent = 'BARBER_NAME' | 'CONTACTS';

export interface TextPromptDraft {
  intent: TextPromptIntent;
  barberId?: string;
}
