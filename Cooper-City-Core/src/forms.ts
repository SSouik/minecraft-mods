// Opening a form (@minecraft/server-ui) so it also shows on phones and iPads (2027-01-01).
//
// On touch, the tap that opens a form (the interact button on a townsperson, a tap with a kit or a coin) is still
// closing its own screen when the script calls form.show(). The game then answers at once with canceled and
// cancelationReason UserBusy, and nothing shows. The PC is fast enough that the first try works. So every form in
// Cooper City opens through showForm(): it tries again every RETRY_TICKS while the player is busy, up to MAX_TRIES,
// and gives up if the player left. Any other answer (a choice, closed with the X) goes back to the caller.
//
// `/scriptevent furn:form_retry_check <id> <busy times> [tries]` runs showForm() on a fake form that is busy that many
// times, then answers furn:form_retry_result (JSON: id, shows, canceled, reason) for the GameTests.

import { Player, system } from "@minecraft/server";
import { FormCancelationReason } from "@minecraft/server-ui";

/** Ticks between two tries while the player is busy (20 ticks = 1 s). */
export const RETRY_TICKS = 5;
/** Tries at most (with RETRY_TICKS 5: about 10 s), then the form is given up. */
export const MAX_TRIES = 40;

const CHECK_EVENT = "furn:form_retry_check";
const CHECK_RESULT_EVENT = "furn:form_retry_result";

/** What showForm() needs of a form: ActionFormData, ModalFormData and MessageFormData all have it. */
export interface Showable<R extends { canceled: boolean; cancelationReason?: FormCancelationReason }> {
  show(player: Player): Promise<R>;
}

/** The player is still there (a fake player in the check has no isValid). */
function present(player: Player): boolean {
  return (player as { isValid?: boolean }).isValid !== false;
}

/**
 * Shows `form` to `player`, trying again while the player is busy with another screen. The first try is in
 * system.run, so it is never inside an event handler. Resolves with the last answer (canceled with UserBusy when it
 * gave up), or undefined when the player left or the form could not be shown.
 */
export function showForm<R extends { canceled: boolean; cancelationReason?: FormCancelationReason }>(
  player: Player,
  form: Showable<R>,
  options: { tries?: number; delayTicks?: number } = {},
): Promise<R | undefined> {
  const tries = Math.max(1, options.tries ?? MAX_TRIES);
  const delay = Math.max(1, options.delayTicks ?? RETRY_TICKS);
  return new Promise((resolve) => {
    const attempt = (left: number): void => {
      if (!present(player)) return resolve(undefined);
      let shown: Promise<R>;
      try {
        shown = form.show(player);
      } catch {
        return resolve(undefined);
      }
      shown.then(
        (response) => {
          if (response.canceled && response.cancelationReason === FormCancelationReason.UserBusy && left > 1) {
            system.runTimeout(() => attempt(left - 1), delay);
          } else resolve(response);
        },
        () => resolve(undefined),
      );
    };
    system.run(() => attempt(tries));
  });
}

/** Called once by main.ts: the check for the GameTests. */
export function registerForms(): void {
  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message }) => {
      if (id !== CHECK_EVENT) return;
      const [check, busyText, triesText] = message.trim().split(/\s+/);
      let busy = Math.max(0, Number(busyText) || 0);
      let shows = 0;
      const fake: Showable<{ canceled: boolean; cancelationReason?: FormCancelationReason }> = {
        show: () => {
          shows++;
          if (busy > 0) {
            busy--;
            return Promise.resolve({ canceled: true, cancelationReason: FormCancelationReason.UserBusy });
          }
          return Promise.resolve({ canceled: false });
        },
      };
      const tries = triesText ? Number(triesText) : undefined;
      void showForm({} as Player, fake, { tries }).then((r) =>
        system.sendScriptEvent(CHECK_RESULT_EVENT, JSON.stringify({ id: check, shows, canceled: r?.canceled ?? true, reason: r?.cancelationReason ?? "" })),
      );
    },
    { namespaces: ["furn"] },
  );
}
