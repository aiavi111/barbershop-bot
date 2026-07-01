import type { Scenes } from 'telegraf';
import type { User as AppUser, Barber as AppBarber } from '@prisma/client';
import type {
  BookingDraft,
  RescheduleDraft,
  CloseTimeDraft,
  VacationDraft,
  RegistrationDraft,
  AdminAddBookingDraft,
  AdminServiceDraft,
  AdminBarberAddDraft,
  AdminBarberScheduleDraft,
  ReviewDraft,
  TextPromptDraft,
} from '../types';

export interface WizardSessionData extends Scenes.WizardSessionData {
  bookingDraft?: BookingDraft;
  rescheduleDraft?: RescheduleDraft;
  closeTimeDraft?: CloseTimeDraft;
  vacationDraft?: VacationDraft;
  registrationDraft?: RegistrationDraft;
  adminAddBookingDraft?: AdminAddBookingDraft;
  adminServiceDraft?: AdminServiceDraft;
  adminBarberAddDraft?: AdminBarberAddDraft;
  adminBarberScheduleDraft?: AdminBarberScheduleDraft;
  reviewDraft?: ReviewDraft;
  textPromptDraft?: TextPromptDraft;
}

/**
 * The bot's context type: Telegraf's WizardContext (gives us ctx.scene + ctx.wizard for
 * FSM scenes) plus `dbUser`, populated by the auth middleware on every update.
 */
export type BarberWithUser = AppBarber & { user: AppUser };

export interface BotContext extends Scenes.WizardContext<WizardSessionData> {
  dbUser?: AppUser | null;
  /** Populated by attachBarberMiddleware whenever dbUser.role === BARBER. */
  barber?: BarberWithUser | null;
}
