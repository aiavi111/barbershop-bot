import { Scenes } from 'telegraf';
import type { BotContext } from './types';
import { registrationScene } from './scenes/registration.scene';
import { bookingScene } from './scenes/booking.scene';
import { rescheduleScene } from './scenes/reschedule.scene';
import { reviewCommentScene } from './scenes/reviewComment.scene';
import { closeTimeScene } from './scenes/closeTime.scene';
import { vacationScene } from './scenes/vacation.scene';
import { nluConfirmScene } from './scenes/nluConfirm.scene';
import { textPromptScene } from './scenes/textPrompt.scene';
import { adminAddBookingScene } from './scenes/adminAddBooking.scene';
import { adminBarberAddScene } from './scenes/adminBarberAdd.scene';
import { adminBarberScheduleScene } from './scenes/adminBarberSchedule.scene';
import { adminServiceScene } from './scenes/adminService.scene';

export const stage = new Scenes.Stage<BotContext>([
  registrationScene,
  bookingScene,
  rescheduleScene,
  reviewCommentScene,
  closeTimeScene,
  vacationScene,
  nluConfirmScene,
  textPromptScene,
  adminAddBookingScene,
  adminBarberAddScene,
  adminBarberScheduleScene,
  adminServiceScene,
]);
