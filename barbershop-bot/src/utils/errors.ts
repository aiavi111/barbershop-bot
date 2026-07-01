/**
 * Domain errors. Handlers catch these specifically and turn them into a friendly
 * Telegram message; anything else falls through to the global error handler.
 */

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Thrown when two clients race for the same slot and this request lost. */
export class SlotTakenError extends AppError {
  constructor() {
    super('SLOT_TAKEN');
  }
}

/** Thrown when a slot that looked free is no longer valid (e.g. barber closed it, past notice window). */
export class SlotUnavailableError extends AppError {
  constructor(reason = 'SLOT_UNAVAILABLE') {
    super(reason);
  }
}

export class NotFoundError extends AppError {
  constructor(entity: string) {
    super(`${entity}_NOT_FOUND`);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message);
  }
}
